import {
  BUILDING_IDS,
  BUILDINGS,
  DT,
  HUB_ORIGIN,
  HUB_SIZE,
  ITEM_IDS,
  createDefaultConfig,
  isBeltType,
  rotateDirCW,
} from './core/data';
import type {
  BlueprintData,
  BuildingId,
  Direction,
  GameConfig,
  SimulationAudioEvent,
  WorldState,
} from './core/types';
import { type AudioBusId, SoundEngine } from './audio/synth';
import {
  createBlueprint,
  decodeBlueprint,
  encodeBlueprint,
  placeBlueprint,
  rotateBlueprint,
} from './game/blueprints';
import { createDemoWorld } from './game/demo';
import {
  fireSuitBlaster,
  handCraftRecipe,
  isWithinPlayerRange,
  stepPlayer,
  useRepairKit,
} from './game/player';
import {
  canStartTech,
  loadPhaseFromStockpile,
  tickWorld,
  unlockTechFromStockpile,
} from './game/progression';
import { deserializeWorld, loadFromStorage, saveToStorage } from './game/save';
import {
  canPlaceBuilding,
  collectFromCoreToPlayer,
  createWorld,
  depositPlayerToCore,
  getBuildingAt,
  inBounds,
  loadBuildingFromPlayer,
  mineTileManual,
  placeBuilding,
  removeBuilding,
  rotateBuilding,
  setMachineClock,
  setMachineRecipe,
  tileIndex,
  withdrawFromStorageBuilding,
} from './game/world';
import { installGameHook } from './hook';
import { GamepadController } from './input/gamepad';
import {
  BASE_TILE_PX,
  type CameraState,
  FactoryRenderer,
  type RenderOptions,
} from './render/renderer';
import { clearIconCaches, type FiguresGalleryLabels, renderFiguresGallery } from './render/sprites';
import { initSpriteLoader } from './render/spriteLoader';
import './style.css';
import {
  COLORBLIND_MODES,
  FactoryHud,
  HOTBAR_CATEGORIES,
  type HotbarCategoryId,
  type HudActions,
  type HudViewState,
  type ModalId,
  type ToolSelection,
  UI_SCALES,
} from './ui/hud';
import { type ColorblindMode, type Locale, type UiScale, getBundle } from './ui/i18n';

const UI_PREFS_KEY = 'scrapline_ui_prefs_v1';

interface StoredUiPrefs {
  locale: Locale;
  uiScale: UiScale;
  colorblindMode: ColorblindMode;
  reducedMotion: boolean;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function systemPrefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

function parseLocaleParam(search: string): Locale | null {
  const raw = new URLSearchParams(search).get('lang');
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (lower === 'en' || lower.startsWith('en-')) return 'en';
  if (lower === 'pt' || lower === 'pt-br') return 'pt-BR';
  return null;
}

function loadInitialUiPrefs(): StoredUiPrefs {
  const defaults: StoredUiPrefs = {
    locale: 'pt-BR',
    uiScale: 1,
    colorblindMode: 'default',
    reducedMotion: systemPrefersReducedMotion(),
  };

  const storage = getSafeStorage();
  if (storage) {
    try {
      const raw = storage.getItem(UI_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          if (parsed.locale === 'pt-BR' || parsed.locale === 'en') {
            defaults.locale = parsed.locale;
          }
          if (typeof parsed.uiScale === 'number' && UI_SCALES.includes(parsed.uiScale as UiScale)) {
            defaults.uiScale = parsed.uiScale as UiScale;
          }
          if (
            typeof parsed.colorblindMode === 'string' &&
            COLORBLIND_MODES.includes(parsed.colorblindMode as ColorblindMode)
          ) {
            defaults.colorblindMode = parsed.colorblindMode as ColorblindMode;
          }
          if (typeof parsed.reducedMotion === 'boolean') {
            defaults.reducedMotion = parsed.reducedMotion;
          }
        }
      }
    } catch {
      // Ignore malformed stored preferences
    }
  }

  const urlLocale = parseLocaleParam(window.location.search);
  if (urlLocale) defaults.locale = urlLocale;
  return defaults;
}

function saveUiPrefs(view: HudViewState): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const payload: StoredUiPrefs = {
      locale: view.locale,
      uiScale: view.uiScale,
      colorblindMode: view.colorblindMode,
      reducedMotion: view.reducedMotion,
    };
    storage.setItem(UI_PREFS_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;
const ctx = canvas.getContext('2d')!;

const isFiguresScene = new URLSearchParams(window.location.search).get('scene') === 'figures';
const initialPrefs = loadInitialUiPrefs();

let config: GameConfig = createDefaultConfig();
let world: WorldState = createWorld(config.seed.value);
const sound = new SoundEngine();
const renderer = new FactoryRenderer();

// Preload all SpriteForge pixel-art sheets and refresh HUD icon caches when images finish loading
initSpriteLoader(() => {
  clearIconCaches();
  if (!isFiguresScene && view.scene === 'play') {
    renderHudNow();
  }
});

const cam: CameraState = {
  x: world.player.x,
  y: world.player.y,
  zoom: 1.35,
};
let camFollowPlayer = true;

const view: HudViewState = {
  scene: 'title',
  locale: initialPrefs.locale,
  uiScale: initialPrefs.uiScale,
  colorblindMode: initialPrefs.colorblindMode,
  colorblind: initialPrefs.colorblindMode !== 'default',
  reducedMotion: initialPrefs.reducedMotion,
  muted: sound.isMuted(),
  audioMono: sound.isMono(),
  audioVolumes: sound.getVolumes(),
  simSpeed: 1,
  showAltMode: true,
  showPowerOverlay: false,
  selectedTool: 'cursor',
  activeCategory: 'all',
  selectedBuildingId: null,
  activeModal: 'none',
  savedBlueprints: [],
  lastBpCode: '',
};

let toolDir: Direction = 1;
let hoverTile: { x: number; y: number } | null = null;
let dragPath: Array<{ x: number; y: number; dir: Direction }> = [];
let activeBlueprint: BlueprintData | null = null;
let copyStart: { x: number; y: number } | null = null;
let mineBeam: { tx: number; ty: number; timer: number } | null = null;

let isLeftDown = false;
let isRightDown = false;
let isPanDown = false;
let panLast = { x: 0, y: 0 };
const keysHeld = new Set<string>();

let simAccumulator = 0;
let autosaveTimer = 0;
let lastHudRenderMs = 0;

let knownUnlockedTechs = new Set<string>(world.unlockedTechs);
let powerWarnActive = world.power.satisfaction < 0.99;
let lastPowerToastMs = 0;
let victoryNotified = world.victoryAchieved;

const renderOpts: RenderOptions = {
  showAltMode: view.showAltMode,
  showPowerOverlay: view.showPowerOverlay,
  colorblind: view.colorblind,
  colorblindMode: view.colorblindMode === 'default' ? 'none' : view.colorblindMode,
  selectedTool: view.selectedTool,
  toolDir: 1,
  hoverTile: null,
  dragPath: [],
  activeBlueprint: null,
  copyStart: null,
  selectedBuildingId: null,
  mineBeam: null,
  simAlpha: 0,
  reducedMotion: view.reducedMotion,
  uiScale: view.uiScale,
};

let viewportW = window.innerWidth;
let viewportH = window.innerHeight;
let currentDpr = Math.max(1, window.devicePixelRatio || 1);

function getFiguresLabels(): FiguresGalleryLabels {
  const bundle = getBundle(view.locale);
  return {
    title: bundle.figures_title,
    itemsHeading: `${bundle.figures_items_heading} (${ITEM_IDS.length})`,
    buildingsHeading: `${bundle.figures_buildings_heading} (${BUILDING_IDS.length})`,
    items: bundle.items,
    buildings: bundle.buildings,
    entities: bundle.enemies,
    reducedMotion: view.reducedMotion,
  };
}

function applyUiPreferencesToDom(): void {
  const root = document.documentElement;
  root.lang = view.locale;
  document.title = getBundle(view.locale).page_title;
  root.style.setProperty('--ui-scale', String(view.uiScale));
  root.dataset.themeCb = view.colorblindMode;
  root.dataset.reducedMotion = view.reducedMotion ? 'true' : 'false';
}

function syncWorldTracking(w: WorldState): void {
  knownUnlockedTechs = new Set(w.unlockedTechs);
  powerWarnActive = w.power.satisfaction < 0.99;
  lastPowerToastMs = 0;
  victoryNotified = w.victoryAchieved;
}

function snapCameraToPlayer(zoom = 1.35): void {
  cam.x = world.player.x;
  cam.y = world.player.y;
  cam.zoom = zoom;
  camFollowPlayer = true;
}

function clearPointerAndDragState(): void {
  keysHeld.clear();
  isLeftDown = false;
  isRightDown = false;
  isPanDown = false;
  dragPath = [];
}

function renderHudNow(): void {
  hud.render(world, config, view);
}

function startNewFactory(): void {
  world = createWorld(config.seed.value);
  renderer.dispose();
  view.scene = 'play';
  view.selectedTool = 'cursor';
  view.selectedBuildingId = null;
  view.activeModal = 'none';
  hoverTile = null;
  copyStart = null;
  clearPointerAndDragState();
  snapCameraToPlayer(1.35);
  syncWorldTracking(world);
  renderHudNow();
}

const hudActions: HudActions = {
  onStartNew: () => {
    sound.unlock();
    sound.emit('ui_tick');
    startNewFactory();
  },
  onContinueSave: () => {
    sound.unlock();
    const t = getBundle(view.locale);
    const loaded = loadFromStorage();
    if (loaded) {
      world = loaded;
      renderer.dispose();
      view.scene = 'play';
      view.selectedTool = 'cursor';
      view.selectedBuildingId = null;
      view.activeModal = 'none';
      hoverTile = null;
      clearPointerAndDragState();
      snapCameraToPlayer(1.35);
      syncWorldTracking(world);
      sound.emit('ui_save');
      hud.showToast(t.msg_loaded);
    } else {
      sound.emit('ui_error');
      hud.showToast(t.msg_no_save_found, true);
    }
    renderHudNow();
  },
  onStartDemo: () => {
    sound.unlock();
    sound.emit('ui_tick');
    world = createDemoWorld(config);
    renderer.dispose();
    view.scene = 'play';
    view.selectedTool = 'cursor';
    view.selectedBuildingId = null;
    view.activeModal = 'none';
    hoverTile = null;
    clearPointerAndDragState();
    snapCameraToPlayer(1.15);
    syncWorldTracking(world);
    renderHudNow();
  },
  onNewPlanetSeed: () => {
    sound.unlock();
    sound.emit('ui_tick');
    config.seed.value = ((config.seed.value + 7919) % 999999) + 1;
    startNewFactory();
  },
  onToggleLocale: () => {
    sound.unlock();
    sound.emit('ui_tick');
    view.locale = view.locale === 'pt-BR' ? 'en' : 'pt-BR';
    applyUiPreferencesToDom();
    saveUiPrefs(view);
    renderHudNow();
  },
  onSetTextScale: (scale: UiScale) => {
    sound.unlock();
    sound.emit('ui_tick');
    view.uiScale = scale;
    applyUiPreferencesToDom();
    saveUiPrefs(view);
    renderHudNow();
  },
  onSetColorblindMode: (mode: ColorblindMode) => {
    sound.unlock();
    sound.emit('ui_tick');
    view.colorblindMode = mode;
    view.colorblind = mode !== 'default';
    applyUiPreferencesToDom();
    saveUiPrefs(view);
    renderHudNow();
  },
  onToggleReducedMotion: () => {
    sound.unlock();
    sound.emit('ui_tick');
    view.reducedMotion = !view.reducedMotion;
    applyUiPreferencesToDom();
    saveUiPrefs(view);
    renderHudNow();
  },
  onSelectTool: (tool: ToolSelection) => {
    sound.unlock();
    sound.emit('ui_tick');
    view.selectedTool = tool;
    if (tool !== 'cursor') view.selectedBuildingId = null;
    if (tool !== 'bp_copy') copyStart = null;
    renderHudNow();
  },
  onSelectCategory: (category: HotbarCategoryId) => {
    sound.unlock();
    sound.emit('ui_tick');
    view.activeCategory = category;
    renderHudNow();
  },
  onSetSimSpeed: (speed: number) => {
    sound.unlock();
    sound.emit(speed === 0 ? 'sim_pause' : 'ui_tick');
    view.simSpeed = speed;
    renderHudNow();
  },
  onToggleAltMode: () => {
    sound.unlock();
    sound.emit('alt_mode');
    view.showAltMode = !view.showAltMode;
    renderHudNow();
  },
  onTogglePowerOverlay: () => {
    sound.unlock();
    sound.emit('ui_tick');
    view.showPowerOverlay = !view.showPowerOverlay;
    renderHudNow();
  },
  onToggleMute: () => {
    sound.unlock();
    view.muted = sound.toggleMute();
    if (!view.muted) sound.emit('ui_tick');
    renderHudNow();
  },
  onSetAudioVolume: (bus: AudioBusId, value: number) => {
    sound.unlock();
    sound.setVolume(bus, value);
    view.audioVolumes = sound.getVolumes();
    renderHudNow();
  },
  onToggleAudioMono: () => {
    sound.unlock();
    sound.setMono(!sound.isMono());
    view.audioMono = sound.isMono();
    sound.emit('ui_tick');
    renderHudNow();
  },
  onOpenModal: (modal: ModalId) => {
    sound.unlock();
    sound.emit(modal === 'none' ? 'ui_modal_close' : 'ui_modal_open');
    view.activeModal = modal;
    if (modal !== 'none') clearPointerAndDragState();
    renderHudNow();
  },
  onSaveLocal: () => {
    sound.unlock();
    const t = getBundle(view.locale);
    if (saveToStorage(world)) {
      sound.emit('ui_save');
      hud.showToast(t.msg_saved);
    } else {
      sound.emit('ui_error');
      hud.showToast(t.msg_save_storage_failed, true);
    }
  },
  onImportSaveText: (json: string) => {
    sound.unlock();
    const res = deserializeWorld(json);
    const t = getBundle(view.locale);
    if (!res.ok) {
      sound.emit('ui_error');
      hud.showToast(t.msg_save_invalid, true);
      return;
    }
    world = res.world;
    renderer.dispose();
    view.selectedBuildingId = null;
    view.activeModal = 'none';
    hoverTile = null;
    clearPointerAndDragState();
    snapCameraToPlayer(1.35);
    syncWorldTracking(world);
    sound.emit('ui_save');
    hud.showToast(t.msg_loaded);
    renderHudNow();
  },
  onStampBlueprint: (bp: BlueprintData) => {
    sound.unlock();
    sound.emit('ui_tick');
    activeBlueprint = { ...bp, entries: bp.entries.map((e) => ({ ...e })) };
    view.selectedTool = 'bp_stamp';
    renderHudNow();
  },
  onCopyBlueprint: (bp: BlueprintData) => {
    sound.unlock();
    const code = encodeBlueprint(bp);
    view.lastBpCode = code;
    try {
      void navigator.clipboard?.writeText(code).catch(() => {});
    } catch {
      // Clipboard unavailable
    }
    sound.emit('bp_copy');
    hud.showToast(getBundle(view.locale).msg_bp_copied);
    renderHudNow();
  },
  onImportBlueprint: (raw: string) => {
    sound.unlock();
    const t = getBundle(view.locale);
    const res = decodeBlueprint(raw);
    if (!res.ok) {
      sound.emit('ui_error');
      hud.showToast(t.msg_bp_invalid, true);
      return;
    }
    view.savedBlueprints.unshift(res.blueprint);
    view.lastBpCode = raw.trim();
    activeBlueprint = {
      ...res.blueprint,
      entries: res.blueprint.entries.map((e) => ({ ...e })),
    };
    view.selectedTool = 'bp_stamp';
    view.activeModal = 'none';
    sound.emit('ui_tick');
    hud.showToast(t.msg_bp_imported);
    renderHudNow();
  },
  onLoadPhaseStockpile: () => {
    sound.unlock();
    const t = getBundle(view.locale);
    const ev: SimulationAudioEvent[] = [];
    const count = loadPhaseFromStockpile(world, ev);
    if (count > 0) {
      if (ev.some((e) => e.kind === 'launch')) {
        handleAudioEvents(ev);
      } else {
        sound.emit('hub_load');
        hud.showToast(t.msg_phase_loaded);
      }
      renderHudNow();
    } else {
      sound.emit('ui_error');
      hud.showToast(t.msg_no_materials, true);
    }
  },
  onSkipRocketAnimation: () => {
    if (world.rocketTimer <= 0) return;
    sound.unlock();
    sound.emit('ui_tick');
    world.rocketTimer = 0;
    hud.showToast(getBundle(view.locale).msg_launch_skipped);
    renderHudNow();
  },
  onSetMachineRecipe: (entityId: number, recipeId: string) => {
    sound.unlock();
    if (setMachineRecipe(world, entityId, recipeId, config)) {
      sound.emit('ui_tick');
    } else {
      sound.emit('ui_error');
      hud.showToast(getBundle(view.locale).msg_tech_locked, true);
    }
    renderHudNow();
  },
  onSetMachineClock: (entityId: number, clock: number) => {
    sound.unlock();
    if (setMachineClock(world, entityId, clock, config.free_build.value >= 1)) {
      sound.emit('ui_tick');
    } else {
      sound.emit('ui_error');
    }
    renderHudNow();
  },
  onRotateBuilding: (entityId: number) => {
    const b = world.buildings[entityId];
    if (!b) return;
    sound.unlock();
    if (rotateBuilding(world, b.x, b.y)) {
      sound.emit('build_rotate');
    }
    renderHudNow();
  },
  onRemoveBuilding: (entityId: number) => {
    const b = world.buildings[entityId];
    if (!b) return;
    sound.unlock();
    if (removeBuilding(world, b.x, b.y, true)) {
      sound.emit('build_remove');
      if (!view.reducedMotion) {
        renderer.spawnBurst(b.x + 0.5, b.y + 0.5, 'remove');
      }
      if (view.selectedBuildingId === entityId) {
        view.selectedBuildingId = null;
      }
      renderHudNow();
    }
  },
  onCloseInspector: () => {
    sound.unlock();
    sound.emit('ui_tick');
    view.selectedBuildingId = null;
    renderHudNow();
  },
  onSetActiveTech: (techId: string) => {
    if (!canStartTech(world, techId)) return;
    sound.unlock();
    sound.emit('ui_tick');
    world.activeTechId = techId;
    renderHudNow();
  },
  onUnlockTech: (techId: string) => {
    sound.unlock();
    const t = getBundle(view.locale);
    const ev: SimulationAudioEvent[] = [];
    if (unlockTechFromStockpile(world, techId, ev)) {
      handleAudioEvents(ev);
      renderHudNow();
    } else {
      sound.emit('ui_error');
      hud.showToast(t.msg_no_materials, true);
    }
  },
  onSetConfigKnob: (key: keyof GameConfig, value: number) => {
    const knob = config[key];
    if (!knob || typeof value !== 'number' || !Number.isFinite(value)) return;
    knob.value = Math.max(knob.min, Math.min(knob.max, value));
    renderHudNow();
  },
  onResetConfig: () => {
    sound.unlock();
    sound.emit('ui_tick');
    const defaults = createDefaultConfig();
    for (const key of Object.keys(defaults) as Array<keyof GameConfig>) {
      config[key].value = defaults[key].value;
    }
    renderHudNow();
  },
  onDismissVictory: () => {
    sound.unlock();
    sound.emit('ui_modal_close');
    world.victoryDismissed = true;
    view.activeModal = 'none';
    renderHudNow();
  },
  onPullCoreToBag: () => {
    sound.unlock();
    const t = getBundle(view.locale);
    const moved = collectFromCoreToPlayer(world);
    if (moved > 0) {
      sound.emit('hub_load');
      hud.showToast(t.msg_core_pulled);
    } else {
      sound.emit('ui_error');
      hud.showToast(t.msg_need_near_core, true);
    }
    renderHudNow();
  },
  onPushBagToCore: () => {
    sound.unlock();
    const t = getBundle(view.locale);
    const moved = depositPlayerToCore(world);
    if (moved > 0) {
      sound.emit('hub_load');
      hud.showToast(t.msg_core_pushed);
    } else {
      sound.emit('ui_tick');
    }
    renderHudNow();
  },
  onHandCraft: (recipeId: string) => {
    sound.unlock();
    const res = handCraftRecipe(world, recipeId, config);
    if (res.ok) {
      sound.emit('hand_craft');
      if (!view.reducedMotion) {
        renderer.spawnBurst(world.player.x, world.player.y, 'spark');
      }
    } else {
      sound.emit('ui_error');
      hud.showToast(getBundle(view.locale).msg_no_materials, true);
    }
    renderHudNow();
  },
  onUseRepairKit: (buildingId?: number | null) => {
    sound.unlock();
    const t = getBundle(view.locale);
    if (useRepairKit(world, buildingId)) {
      sound.emit('repair_weld');
      hud.showToast(t.msg_repaired);
    } else {
      sound.emit('ui_error');
    }
    renderHudNow();
  },
  onFireSuitBlaster: () => {
    sound.unlock();
    const aimX = hoverTile ? hoverTile.x + 0.5 : undefined;
    const aimY = hoverTile ? hoverTile.y + 0.5 : undefined;
    if (fireSuitBlaster(world, aimX, aimY)) {
      sound.emit('suit_blaster');
    } else {
      sound.emit('ui_error');
    }
    renderHudNow();
  },
  onFeedBuildingFromBag: (entityId: number) => {
    sound.unlock();
    const loaded = loadBuildingFromPlayer(world, entityId);
    if (loaded > 0) {
      sound.emit('hub_load');
    } else {
      sound.emit('ui_error');
      hud.showToast(getBundle(view.locale).msg_no_materials, true);
    }
    renderHudNow();
  },
  onWithdrawStorageToBag: (entityId: number) => {
    sound.unlock();
    const moved = withdrawFromStorageBuilding(world, entityId);
    if (moved > 0) {
      sound.emit('hub_load');
    } else {
      sound.emit('ui_error');
    }
    renderHudNow();
  },
  onPlayUiTick: () => {
    sound.unlock();
    sound.emit('ui_tick');
  },
  onPlayUiError: () => {
    sound.unlock();
    sound.emit('ui_error');
  },
  onPlaySaveSound: () => {
    sound.unlock();
    sound.emit('ui_save');
  },
};

applyUiPreferencesToDom();
const hud = new FactoryHud(hudRoot, hudActions);

const gamepad = new GamepadController(
  {
    onConnected: (id) => {
      const t = getBundle(view.locale);
      hud.showToast(`${t.msg_gamepad_connected}: ${id.slice(0, 32)}`);
    },
    onDisconnected: (id) => {
      const t = getBundle(view.locale);
      hud.showToast(`${t.msg_gamepad_disconnected}: ${id.slice(0, 32)}`, true);
    },
  },
  0.18
);

function handleAudioEvents(events: SimulationAudioEvent[]): void {
  const t = getBundle(view.locale);
  for (const ev of events) {
    switch (ev.kind) {
      case 'launch': {
        sound.emit('rocket_launch');
        hud.showToast(t.msg_rocket_launch);
        if (world.victoryAchieved) {
          if (!victoryNotified) {
            victoryNotified = true;
            sound.emit('victory_fanfare');
          }
          if (!world.victoryDismissed) {
            view.activeModal = 'victory';
          }
        }
        break;
      }
      case 'tech': {
        const newlyUnlocked = world.unlockedTechs.filter((id) => !knownUnlockedTechs.has(id));
        for (const id of newlyUnlocked) knownUnlockedTechs.add(id);
        sound.emit('tech_unlock');
        if (newlyUnlocked.length === 1 && t.techs[newlyUnlocked[0]]) {
          hud.showToast(`${t.msg_tech_unlocked}: ${t.techs[newlyUnlocked[0]].name}`);
        } else {
          hud.showToast(t.msg_tech_unlocked);
        }
        break;
      }
      case 'wave_warning':
        sound.emit('wave_warning');
        hud.showToast(t.msg_wave_warning, true);
        break;
      case 'wave_start':
        sound.emit('wave_start');
        hud.showToast(t.msg_wave_start, true);
        break;
      case 'turret_fire':
        sound.emit('turret_fire');
        break;
      case 'enemy_kill':
        sound.emit('enemy_kill');
        break;
      case 'player_hurt':
        sound.emit('player_hurt');
        break;
      case 'core_hit':
        sound.emit('core_hit');
        break;
      case 'game_over':
        sound.emit('game_over');
        view.activeModal = 'gameover';
        renderHudNow();
        break;
    }
  }
}

function checkPowerSatisfactionNotification(): void {
  if (view.scene !== 'play') return;
  const t = getBundle(view.locale);
  const sat = world.power.satisfaction;
  if (sat < 0.99 && !powerWarnActive) {
    const now = performance.now();
    if (lastPowerToastMs === 0 || now - lastPowerToastMs >= 9000) {
      powerWarnActive = true;
      lastPowerToastMs = now;
      sound.emit('power_brownout');
      hud.showToast(t.msg_power_low, true);
    }
  } else if (sat >= 0.995 && powerWarnActive) {
    powerWarnActive = false;
    sound.emit('power_restored');
    hud.showToast(t.msg_power_restored);
  }
}

function showPlacementFailure(reason?: string): void {
  const t = getBundle(view.locale);
  sound.emit('ui_error');
  if (reason === 'no_materials') hud.showToast(t.msg_no_materials, true);
  else if (reason === 'locked') hud.showToast(t.msg_tech_locked, true);
  else if (reason === 'needs_ore') hud.showToast(t.msg_needs_ore, true);
  else if (reason === 'out_of_range') hud.showToast(t.msg_out_of_range, true);
}

function executePendingPlayerAction(): void {
  const pending = world.player.pendingAction;
  if (!pending) return;
  if (!isWithinPlayerRange(world, pending.tx, pending.ty, 0.4)) return;

  world.player.pendingAction = null;
  world.player.moveTarget = null;

  if (pending.kind === 'mine') {
    const mined = mineTileManual(world, pending.tx, pending.ty);
    if (mined) {
      mineBeam = { tx: pending.tx, ty: pending.ty, timer: 0.28 };
      sound.emit('mine_hit');
      if (!view.reducedMotion) {
        renderer.spawnBurst(pending.tx + 0.5, pending.ty + 0.5, 'mine');
      }
      renderHudNow();
    }
    return;
  }

  if (pending.kind === 'interact') {
    const b = getBuildingAt(world, pending.tx, pending.ty);
    if (b) {
      view.selectedBuildingId = b.id;
      sound.emit('ui_tick');
      renderHudNow();
    }
    return;
  }

  if (pending.kind === 'build' && pending.building) {
    const res = placeBuilding(
      world,
      pending.building,
      pending.tx,
      pending.ty,
      pending.dir ?? toolDir,
      config
    );
    if (res.ok) {
      sound.emit('build_place');
      if (!view.reducedMotion) {
        renderer.spawnBurst(pending.tx + 0.5, pending.ty + 0.5, 'build');
      }
      renderHudNow();
    } else {
      showPlacementFailure(res.reason);
    }
  }
}

function advanceSimTicks(count: number): void {
  const moveX =
    (keysHeld.has('d') || keysHeld.has('arrowright') ? 1 : 0) -
    (keysHeld.has('a') || keysHeld.has('arrowleft') ? 1 : 0);
  const moveY =
    (keysHeld.has('s') || keysHeld.has('arrowdown') ? 1 : 0) -
    (keysHeld.has('w') || keysHeld.has('arrowup') ? 1 : 0);
  const sprint = keysHeld.has('shift');

  for (let i = 0; i < count; i++) {
    stepPlayer(world, { moveX, moveY, sprint }, DT);
    executePendingPlayerAction();
    const events = tickWorld(world, config);
    if (events.length > 0) handleAudioEvents(events);
  }
  checkPowerSatisfactionNotification();
}

function commitDragBelts(): void {
  if (dragPath.length === 0 || !isBeltType(view.selectedTool as BuildingId)) return;
  const tool = view.selectedTool as BuildingId;
  let placed = 0;
  let rotated = 0;
  const freeBuild = config.free_build.value >= 1;

  for (const step of dragPath) {
    if (!freeBuild && !isWithinPlayerRange(world, step.x, step.y, 1.5)) {
      showPlacementFailure('out_of_range');
      break;
    }
    const existing = getBuildingAt(world, step.x, step.y);
    if (existing && isBeltType(existing.type)) {
      if (rotateBuilding(world, step.x, step.y, step.dir)) {
        rotated++;
      }
      continue;
    }
    const res = placeBuilding(world, tool, step.x, step.y, step.dir, config);
    if (res.ok) {
      placed++;
      if (!view.reducedMotion) {
        renderer.spawnBurst(step.x + 0.5, step.y + 0.5, 'build');
      }
    } else if (res.reason && res.reason !== 'occupied') {
      showPlacementFailure(res.reason);
      break;
    }
  }
  if (placed > 0) sound.emit('build_place');
  else if (rotated > 0) sound.emit('build_rotate');
  dragPath = [];
  renderHudNow();
}

function dismantleAt(tx: number, ty: number): boolean {
  if (!inBounds(tx, ty)) return false;
  if (config.free_build.value < 1 && !isWithinPlayerRange(world, tx, ty, 1.5)) {
    showPlacementFailure('out_of_range');
    return false;
  }
  const target = getBuildingAt(world, tx, ty);
  if (!removeBuilding(world, tx, ty, true)) return false;
  if (target && view.selectedBuildingId === target.id) {
    view.selectedBuildingId = null;
  }
  sound.emit('build_remove');
  if (!view.reducedMotion) {
    renderer.spawnBurst(tx + 0.5, ty + 0.5, 'remove');
  }
  renderHudNow();
  return true;
}

function walkToTileAndQueue(
  tx: number,
  ty: number,
  action: NonNullable<WorldState['player']['pendingAction']>
): void {
  camFollowPlayer = true;
  world.player.moveTarget = { x: tx + 0.5, y: ty + 0.5 };
  world.player.pendingAction = action;
}

function handlePrimaryActionAt(tx: number, ty: number, worldPos?: { x: number; y: number }): void {
  if (!inBounds(tx, ty)) return;
  const t = getBundle(view.locale);
  const freeBuild = config.free_build.value >= 1;

  if (view.selectedTool === 'bp_copy') {
    if (!copyStart) {
      copyStart = { x: tx, y: ty };
      sound.emit('ui_tick');
      return;
    }
    const bp = createBlueprint(
      world,
      copyStart.x,
      copyStart.y,
      tx,
      ty,
      `${t.bp_prefix}-${view.savedBlueprints.length + 1}`
    );
    copyStart = null;
    if (bp.entries.length > 0) {
      view.savedBlueprints.unshift(bp);
      view.lastBpCode = encodeBlueprint(bp);
      activeBlueprint = bp;
      view.selectedTool = 'bp_stamp';
      sound.emit('bp_copy');
      hud.showToast(t.msg_bp_copied);
    } else {
      sound.emit('ui_error');
      view.selectedTool = 'cursor';
    }
    renderHudNow();
    return;
  }

  if (view.selectedTool === 'bp_stamp' && activeBlueprint) {
    const res = placeBlueprint(world, activeBlueprint, tx, ty, config);
    if (res.placed > 0) {
      sound.emit('bp_stamp');
    } else {
      sound.emit('ui_error');
    }
    renderHudNow();
    return;
  }

  if (view.selectedTool === 'deconstruct') {
    dismantleAt(tx, ty);
    return;
  }

  if (view.selectedTool === 'mine') {
    if (!isWithinPlayerRange(world, tx, ty, 0.5)) {
      walkToTileAndQueue(tx, ty, { kind: 'mine', tx, ty });
      return;
    }
    const mined = mineTileManual(world, tx, ty);
    if (mined) {
      mineBeam = { tx, ty, timer: 0.28 };
      sound.emit('mine_hit');
      if (!view.reducedMotion) renderer.spawnBurst(tx + 0.5, ty + 0.5, 'mine');
      renderHudNow();
    }
    return;
  }

  if (view.selectedTool in BUILDINGS) {
    const bType = view.selectedTool as BuildingId;
    if (isBeltType(bType)) {
      dragPath = [{ x: tx, y: ty, dir: toolDir }];
      return;
    }

    if (!freeBuild && !isWithinPlayerRange(world, tx, ty, 0.8)) {
      const check = canPlaceBuilding(world, bType, tx, ty, config);
      if (!check.ok && check.reason !== 'occupied') {
        showPlacementFailure(check.reason);
        return;
      }
      walkToTileAndQueue(tx, ty, { kind: 'build', tx, ty, building: bType, dir: toolDir });
      return;
    }

    const res = placeBuilding(world, bType, tx, ty, toolDir, config);
    if (res.ok) {
      sound.emit('build_place');
      if (!view.reducedMotion) renderer.spawnBurst(tx + 0.5, ty + 0.5, 'build');
      renderHudNow();
    } else if (res.reason !== 'occupied') {
      showPlacementFailure(res.reason);
    }
    return;
  }

  // Cursor Mode:
  // 1. Click enemy -> fire plasma blaster!
  const wx = worldPos?.x ?? tx + 0.5;
  const wy = worldPos?.y ?? ty + 0.5;
  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    if (Math.hypot(e.x - wx, e.y - wy) <= 1.1) {
      if (fireSuitBlaster(world, e.x, e.y)) {
        sound.emit('suit_blaster');
      }
      return;
    }
  }

  // 2. Click building -> inspect (or walk near it)
  const b = getBuildingAt(world, tx, ty);
  if (b) {
    view.selectedBuildingId = b.id;
    sound.emit('ui_tick');
    if (!isWithinPlayerRange(world, tx, ty, 1.5)) {
      camFollowPlayer = true;
      world.player.moveTarget = { x: tx + 0.5, y: ty + 1.2 };
    }
    renderHudNow();
    return;
  }

  view.selectedBuildingId = null;

  // 3. Click resource deposit -> mine manually (or walk into range & mine!)
  const res = world.resources[tileIndex(tx, ty)];
  if (res !== 'none') {
    if (isWithinPlayerRange(world, tx, ty, 0.5)) {
      const mined = mineTileManual(world, tx, ty);
      if (mined) {
        mineBeam = { tx, ty, timer: 0.28 };
        sound.emit('mine_hit');
        if (!view.reducedMotion) renderer.spawnBurst(tx + 0.5, ty + 0.5, 'mine');
      }
    } else {
      walkToTileAndQueue(tx, ty, { kind: 'mine', tx, ty });
    }
    renderHudNow();
    return;
  }

  // 4. Click open ground -> walk Survivor smoothly to point!
  camFollowPlayer = true;
  world.player.pendingAction = null;
  world.player.moveTarget = { x: wx, y: wy };
  renderHudNow();
}

function handleRotateAction(shiftKey: boolean): void {
  const steps = shiftKey ? 3 : 1;
  if (view.selectedTool === 'bp_stamp' && activeBlueprint) {
    activeBlueprint = rotateBlueprint(activeBlueprint, steps);
  } else if (view.selectedTool === 'cursor') {
    const hovered = hoverTile ? getBuildingAt(world, hoverTile.x, hoverTile.y) : null;
    const target =
      hovered ??
      (view.selectedBuildingId !== null ? world.buildings[view.selectedBuildingId] ?? null : null);
    if (target) {
      rotateBuilding(world, target.x, target.y);
    } else {
      toolDir = rotateDirCW(toolDir, steps);
    }
  } else {
    toolDir = rotateDirCW(toolDir, steps);
  }
  sound.emit('build_rotate');
  renderHudNow();
}

function handlePipetteAction(): void {
  if (!hoverTile) return;
  const b = getBuildingAt(world, hoverTile.x, hoverTile.y);
  if (b && b.type !== 'outpost_core') {
    view.selectedTool = b.type;
    toolDir = b.dir;
    sound.emit('ui_tick');
    renderHudNow();
  }
}

function cycleHotbarCategory(delta: -1 | 1): void {
  const idx = HOTBAR_CATEGORIES.findIndex((c) => c.id === view.activeCategory);
  const nextIdx =
    (Math.max(0, idx) + delta + HOTBAR_CATEGORIES.length) % HOTBAR_CATEGORIES.length;
  hudActions.onSelectCategory(HOTBAR_CATEGORIES[nextIdx].id);
}

function handleKeyPress(key: string, shiftKey = false, ctrlKey = false): void {
  if (view.scene === 'title') {
    if (key === 'Enter') {
      sound.unlock();
      sound.emit('ui_tick');
      startNewFactory();
    }
    return;
  }

  const lower = key.toLowerCase();

  if (key === 'Escape') {
    if (view.activeModal !== 'none' && view.activeModal !== 'gameover') {
      hudActions.onOpenModal('none');
    } else if (view.selectedTool !== 'cursor') {
      view.selectedTool = 'cursor';
      dragPath = [];
      copyStart = null;
      sound.emit('ui_tick');
      renderHudNow();
    } else if (view.selectedBuildingId !== null) {
      view.selectedBuildingId = null;
      sound.emit('ui_tick');
      renderHudNow();
    }
    return;
  }

  if (view.activeModal !== 'none') {
    if (lower === 'k' && view.activeModal === 'handcraft') hudActions.onOpenModal('none');
    else if (lower === 't' && view.activeModal === 'tech') hudActions.onOpenModal('none');
    else if (lower === 'p' && view.activeModal === 'stats') hudActions.onOpenModal('none');
    else if (lower === 'b' && view.activeModal === 'blueprints') hudActions.onOpenModal('none');
    else if (lower === 'g' && view.activeModal === 'tweak') hudActions.onOpenModal('none');
    else if ((lower === 'h' || key === '?') && view.activeModal === 'help') {
      hudActions.onOpenModal('none');
    }
    return;
  }

  if (ctrlKey && lower === 'c') {
    view.selectedTool = 'bp_copy';
    copyStart = null;
    sound.emit('ui_tick');
    renderHudNow();
    return;
  }

  if (lower === 'c') {
    hudActions.onPullCoreToBag();
    return;
  }
  if (lower === 'k') {
    hudActions.onOpenModal('handcraft');
    return;
  }
  if (lower === 'f') {
    hudActions.onFireSuitBlaster();
    return;
  }
  if (lower === 'x') {
    hudActions.onUseRepairKit(view.selectedBuildingId);
    return;
  }
  if (lower === 'e') {
    hudActions.onSelectTool(view.selectedTool === 'mine' ? 'cursor' : 'mine');
    return;
  }
  if (key === 'Alt') {
    hudActions.onToggleAltMode();
    return;
  }
  if (lower === 'v') {
    hudActions.onTogglePowerOverlay();
    return;
  }
  if (lower === 'r') {
    handleRotateAction(shiftKey);
    return;
  }
  if (lower === 'q') {
    handlePipetteAction();
    return;
  }
  if (key === 'Home') {
    snapCameraToPlayer(1.35);
    sound.emit('ui_tick');
    return;
  }
  if (key === '[') {
    cycleHotbarCategory(-1);
    return;
  }
  if (key === ']') {
    cycleHotbarCategory(1);
    return;
  }
  if (lower === 't') {
    hudActions.onOpenModal('tech');
    return;
  }
  if (lower === 'p') {
    hudActions.onOpenModal('stats');
    return;
  }
  if (lower === 'b') {
    hudActions.onOpenModal('blueprints');
    return;
  }
  if (lower === 'g') {
    hudActions.onOpenModal('tweak');
    return;
  }
  if (lower === 'h' || key === '?') {
    hudActions.onOpenModal('help');
    return;
  }
  if (lower === 'm') {
    hudActions.onToggleMute();
    return;
  }
  if (key === ' ') {
    if (world.rocketTimer > 0) {
      hudActions.onSkipRocketAnimation();
    } else {
      hudActions.onSetSimSpeed(view.simSpeed === 0 ? 1 : 0);
    }
    return;
  }

  if (/^[0-9]$/.test(key)) {
    const slots = hud.getHotbarSlotButtons();
    const idx = key === '0' ? 9 : Number(key) - 1;
    const btn = slots[idx];
    if (btn) btn.click();
  }
}

function getCanvasCoords(clientX: number, clientY: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
  };
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousedown', (e) => {
  if (view.scene !== 'play' || view.activeModal !== 'none') return;
  sound.unlock();

  const pos = getCanvasCoords(e.clientX, e.clientY);

  if (e.button === 1) {
    isPanDown = true;
    camFollowPlayer = false;
    panLast = { x: e.clientX, y: e.clientY };
    return;
  }

  if (e.button === 0 && renderer.hitTestMinimap(pos.x, pos.y, cam)) {
    camFollowPlayer = false;
    return;
  }

  const worldPos = renderer.screenToWorld(pos.x, pos.y, viewportW, viewportH, cam);
  const tile = { x: Math.floor(worldPos.x), y: Math.floor(worldPos.y) };
  hoverTile = tile;

  if (e.button === 0) {
    isLeftDown = true;
    handlePrimaryActionAt(tile.x, tile.y, worldPos);
  } else if (e.button === 2) {
    isRightDown = true;
    if (view.selectedTool !== 'cursor') {
      view.selectedTool = 'cursor';
      dragPath = [];
      copyStart = null;
      renderHudNow();
    } else {
      dismantleAt(tile.x, tile.y);
    }
  }
});

window.addEventListener('mousemove', (e) => {
  if (view.scene !== 'play' || view.activeModal !== 'none') return;
  if (isPanDown) {
    const tilePx = BASE_TILE_PX * cam.zoom;
    cam.x = Math.max(0, Math.min(world.size, cam.x - (e.clientX - panLast.x) / tilePx));
    cam.y = Math.max(0, Math.min(world.size, cam.y - (e.clientY - panLast.y) / tilePx));
    panLast = { x: e.clientX, y: e.clientY };
    return;
  }

  const pos = getCanvasCoords(e.clientX, e.clientY);
  const tile = renderer.screenToTile(pos.x, pos.y, viewportW, viewportH, cam);
  hoverTile = tile;

  if (isLeftDown && isBeltType(view.selectedTool as BuildingId) && inBounds(tile.x, tile.y)) {
    const last = dragPath[dragPath.length - 1];
    if (!last || last.x !== tile.x || last.y !== tile.y) {
      const cur = last ? { ...last } : { x: tile.x, y: tile.y, dir: toolDir };
      if (!last) dragPath.push(cur);
      while (cur.x !== tile.x || cur.y !== tile.y) {
        const dx = tile.x - cur.x;
        const dy = tile.y - cur.y;
        let nx = cur.x;
        let ny = cur.y;
        let stepDir: Direction = cur.dir;
        if (Math.abs(dx) >= Math.abs(dy)) {
          nx += Math.sign(dx);
          stepDir = dx > 0 ? 1 : 3;
        } else {
          ny += Math.sign(dy);
          stepDir = dy > 0 ? 2 : 0;
        }
        if (dragPath.length > 0) {
          dragPath[dragPath.length - 1].dir = stepDir;
        }
        toolDir = stepDir;
        dragPath.push({ x: nx, y: ny, dir: stepDir });
        sound.emit('belt_drag_step');
        cur.x = nx;
        cur.y = ny;
        cur.dir = stepDir;
      }
    }
  } else if (isRightDown && view.selectedTool === 'cursor' && inBounds(tile.x, tile.y)) {
    dismantleAt(tile.x, tile.y);
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0 && isLeftDown) {
    isLeftDown = false;
    commitDragBelts();
  }
  if (e.button === 2) isRightDown = false;
  if (e.button === 1) isPanDown = false;
});

// Touch support for mobile/tablet top-down movement & building placement
canvas.addEventListener(
  'touchstart',
  (e) => {
    if (view.scene !== 'play' || view.activeModal !== 'none' || e.touches.length === 0) return;
    e.preventDefault();
    sound.unlock();
    const touch = e.touches[0];
    const pos = getCanvasCoords(touch.clientX, touch.clientY);
    if (renderer.hitTestMinimap(pos.x, pos.y, cam)) {
      camFollowPlayer = false;
      return;
    }
    const worldPos = renderer.screenToWorld(pos.x, pos.y, viewportW, viewportH, cam);
    const tile = { x: Math.floor(worldPos.x), y: Math.floor(worldPos.y) };
    hoverTile = tile;
    isLeftDown = true;
    handlePrimaryActionAt(tile.x, tile.y, worldPos);
  },
  { passive: false }
);

canvas.addEventListener(
  'touchmove',
  (e) => {
    if (!isLeftDown || e.touches.length === 0) return;
    e.preventDefault();
    const touch = e.touches[0];
    const pos = getCanvasCoords(touch.clientX, touch.clientY);
    const tile = renderer.screenToTile(pos.x, pos.y, viewportW, viewportH, cam);
    hoverTile = tile;
    if (isBeltType(view.selectedTool as BuildingId) && inBounds(tile.x, tile.y)) {
      const last = dragPath[dragPath.length - 1];
      if (last && (last.x !== tile.x || last.y !== tile.y)) {
        const dx = tile.x - last.x;
        const dy = tile.y - last.y;
        const stepDir: Direction =
          Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
        last.dir = stepDir;
        toolDir = stepDir;
        dragPath.push({ x: tile.x, y: tile.y, dir: stepDir });
      }
    }
  },
  { passive: false }
);

canvas.addEventListener('touchend', () => {
  if (isLeftDown) {
    isLeftDown = false;
    commitDragBelts();
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    if (view.scene !== 'play' || view.activeModal !== 'none') return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    cam.zoom = Math.max(0.55, Math.min(2.6, cam.zoom * factor));
  },
  { passive: false }
);

window.addEventListener('keydown', (e) => {
  const targetEl = e.target as HTMLElement | null;
  const tag = targetEl?.tagName;
  const isTextOrFormInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

  if (e.key === 'Escape') {
    if (view.activeModal !== 'none' && view.activeModal !== 'gameover') {
      e.preventDefault();
      hudActions.onOpenModal('none');
      return;
    }
    if (isTextOrFormInput && targetEl) {
      targetEl.blur();
      return;
    }
    handleKeyPress('Escape', e.shiftKey, e.ctrlKey);
    return;
  }

  if (e.key === 'Tab' && view.activeModal !== 'none') {
    if (hud.handleFocusTrapTab(e.shiftKey)) e.preventDefault();
    return;
  }

  if (isTextOrFormInput) return;

  if (view.scene === 'title' && hud.isTitleInteractiveTarget(targetEl)) {
    if (e.key === 'Enter' || e.key === ' ') return;
  }

  if (
    view.scene === 'play' &&
    view.activeModal === 'none' &&
    hud.isRootInteractiveTarget(targetEl) &&
    (e.key === 'Enter' || e.key === ' ')
  ) {
    return;
  }

  if (e.key === 'Alt' || e.key === 'Backspace' || e.key === 'Home') e.preventDefault();

  if (view.activeModal === 'none') {
    const low = e.key.toLowerCase();
    keysHeld.add(low);
    if (
      low === 'w' ||
      low === 'a' ||
      low === 's' ||
      low === 'd' ||
      low.startsWith('arrow')
    ) {
      camFollowPlayer = true;
    }
  }

  handleKeyPress(e.key, e.shiftKey, e.ctrlKey);
});

window.addEventListener('keyup', (e) => {
  keysHeld.delete(e.key.toLowerCase());
});

window.addEventListener('blur', () => {
  clearPointerAndDragState();
});

function resizeCanvas(): void {
  currentDpr = Math.max(1, window.devicePixelRatio || 1);
  viewportW = Math.max(1, window.innerWidth);
  viewportH = Math.max(1, window.innerHeight);
  canvas.width = Math.round(viewportW * currentDpr);
  canvas.height = Math.round(viewportH * currentDpr);
  canvas.style.width = `${viewportW}px`;
  canvas.style.height = `${viewportH}px`;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

installGameHook({
  getScene: () => (isFiguresScene ? 'figures' : view.scene),
  getWorld: () => world,
  getUi: () => ({
    locale: view.locale,
    uiScale: view.uiScale,
    colorblindMode: view.colorblindMode,
    reducedMotion: view.reducedMotion,
    activeModal: view.activeModal,
    selectedTool: view.selectedTool,
    showAltMode: view.showAltMode,
    showPowerOverlay: view.showPowerOverlay,
    rocketTimer: world.rocketTimer,
    hoverTile: hoverTile ? { ...hoverTile } : null,
  }),
  pressKey: (k) => handleKeyPress(k),
  holdKey: (k, sec) => {
    const low = k.toLowerCase();
    keysHeld.add(low);
    camFollowPlayer = true;
    const ticks = Math.max(1, Math.round(sec / DT));
    advanceSimTicks(ticks);
    keysHeld.delete(low);
    cam.x = world.player.x;
    cam.y = world.player.y;
    renderHudNow();
  },
  stepSim: (sec) => {
    if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return;
    const capped = Math.min(3600, sec);
    const ticks = Math.max(1, Math.round(capped / DT));
    advanceSimTicks(ticks);
    renderHudNow();
  },
});

if (!isFiguresScene) {
  renderHudNow();
} else {
  hudRoot.classList.add('hidden');
}

function handleGamepadFrame(realDt: number): void {
  const gp = gamepad.poll(realDt);
  if (!gp.connected) return;

  if (view.scene === 'title') {
    const navDelta = gp.navStepY !== 0 ? gp.navStepY : gp.navStepX;
    if (navDelta !== 0) hud.moveContainerFocus('title', navDelta);
    if (gp.pressed.a || gp.pressed.start) {
      sound.unlock();
      hud.activateFocusedOrDefault('title');
    }
    return;
  }

  if (view.activeModal !== 'none') {
    if (gp.navStepY !== 0) hud.moveContainerFocus('modal', gp.navStepY);
    if (gp.pressed.a) {
      sound.unlock();
      hud.activateFocusedOrDefault('modal');
    }
    if (gp.pressed.b && view.activeModal !== 'gameover') {
      hudActions.onOpenModal('none');
    }
    return;
  }

  if (Math.abs(gp.panX) > 0.1 || Math.abs(gp.panY) > 0.1) {
    stepPlayer(world, { moveX: gp.panX, moveY: gp.panY, sprint: false }, realDt);
    camFollowPlayer = true;
  }
  if (Math.abs(gp.zoomDelta) > 0.05) {
    cam.zoom = Math.max(0.55, Math.min(2.6, cam.zoom * (1 + gp.zoomDelta * realDt * 1.4)));
  }
}

let prevTimeMs = performance.now();
function frameLoop(nowMs: number): void {
  const realDt = Math.min(0.1, Math.max(0, (nowMs - prevTimeMs) / 1000));
  prevTimeMs = nowMs;

  const latestDpr = Math.max(1, window.devicePixelRatio || 1);
  if (latestDpr !== currentDpr) resizeCanvas();
  ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);

  const renderTimeSec = view.reducedMotion ? 0.35 : nowMs / 1000;

  if (isFiguresScene) {
    sound.updateAmbient(0, 1, true);
    renderFiguresGallery(
      ctx,
      viewportW,
      viewportH,
      view.locale,
      renderTimeSec,
      getFiguresLabels()
    );
    requestAnimationFrame(frameLoop);
    return;
  }

  handleGamepadFrame(realDt);

  if (view.scene === 'play') {
    if (mineBeam && mineBeam.timer > 0) {
      mineBeam.timer = Math.max(0, mineBeam.timer - realDt);
    }

    if (view.simSpeed > 0 && view.activeModal !== 'gameover') {
      simAccumulator += realDt * view.simSpeed;
      let steps = 0;
      while (simAccumulator >= DT && steps < 12) {
        advanceSimTicks(1);
        simAccumulator -= DT;
        steps++;
      }
      if (steps === 12) simAccumulator = 0;
    }

    // Smooth exponential camera follow on the Survivor
    if (camFollowPlayer) {
      const lerp = 1 - Math.exp(-8.5 * realDt);
      cam.x += (world.player.x - cam.x) * lerp;
      cam.y += (world.player.y - cam.y) * lerp;
    }

    autosaveTimer += realDt;
    if (autosaveTimer >= 30 && !world.gameOver) {
      autosaveTimer = 0;
      saveToStorage(world);
    }

    if (nowMs - lastHudRenderMs > 220) {
      lastHudRenderMs = nowMs;
      renderHudNow();
    }
  }

  let activeMachines = 0;
  if (view.scene === 'play' && view.simSpeed > 0) {
    for (const k in world.buildings) {
      if (world.buildings[k as unknown as number]?.status === 'working') {
        activeMachines++;
      }
    }
  }
  sound.updateAmbient(
    activeMachines,
    world.power.satisfaction,
    view.scene !== 'play' || view.simSpeed === 0
  );

  renderOpts.showAltMode = view.showAltMode;
  renderOpts.showPowerOverlay = view.showPowerOverlay;
  renderOpts.colorblind = view.colorblind;
  renderOpts.colorblindMode = view.colorblindMode === 'default' ? 'none' : view.colorblindMode;
  renderOpts.selectedTool = view.selectedTool;
  renderOpts.toolDir = toolDir;
  renderOpts.hoverTile = hoverTile;
  renderOpts.dragPath = dragPath;
  renderOpts.activeBlueprint = activeBlueprint;
  renderOpts.copyStart = copyStart;
  renderOpts.selectedBuildingId = view.selectedBuildingId;
  renderOpts.mineBeam = mineBeam;
  renderOpts.simAlpha = view.simSpeed > 0 ? simAccumulator / DT : 0;
  renderOpts.reducedMotion = view.reducedMotion;
  renderOpts.uiScale = view.uiScale;

  const hubPreviewCam: CameraState =
    view.scene === 'title'
      ? { x: HUB_ORIGIN + HUB_SIZE * 0.5, y: HUB_ORIGIN + HUB_SIZE * 0.5, zoom: 1.4 }
      : cam;

  renderer.render(ctx, viewportW, viewportH, world, hubPreviewCam, renderTimeSec, renderOpts);

  requestAnimationFrame(frameLoop);
}

requestAnimationFrame(frameLoop);
