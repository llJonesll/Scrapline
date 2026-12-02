import {
  BUILDINGS,
  HAND_CRAFT_RECIPES,
  ITEM_IDS,
  TECHS,
  getRecipesForBuilding,
  isProcessorType,
} from '../core/data';
import type {
  BlueprintData,
  BuildingEntity,
  BuildingId,
  GameConfig,
  ItemId,
  ItemStack,
  WorldState,
} from '../core/types';
import type { AudioBusId, AudioVolumes } from '../audio/synth';
import { STARTER_BLUEPRINTS } from '../game/blueprints';
import { DAY_END_FRACTION, NIGHT_START_FRACTION } from '../game/combat';
import { computeOverclockPower } from '../game/power';
import {
  canStartTech,
  getActiveOrbitalPhase,
  getRollingRates,
} from '../game/progression';
import { hasSavedGame, serializeWorld } from '../game/save';
import {
  getAvailableBuildItemCount,
  hasCombinedCoreResources,
  hasResources,
  isBuildingUnlocked,
  isFeatureUnlocked,
  isPlayerNearCore,
  isRecipeUnlocked,
  isSuitUplinkUnlocked,
} from '../game/world';
import {
  type ColorblindMode as SpriteColorblindMode,
  getBuildingIconDataUrl,
  getItemIconDataUrl,
  statusColor,
} from '../render/sprites';
import {
  type ColorblindMode,
  type Locale,
  type LocalizationBundle,
  type UiScale,
  getBundle,
} from './i18n';

export type ToolSelection =
  | BuildingId
  | 'cursor'
  | 'mine'
  | 'deconstruct'
  | 'bp_copy'
  | 'bp_stamp';

export type ModalId =
  | 'none'
  | 'handcraft'
  | 'tech'
  | 'stats'
  | 'blueprints'
  | 'tweak'
  | 'save'
  | 'help'
  | 'victory'
  | 'gameover';

export type HotbarCategoryId =
  | 'all'
  | 'extraction'
  | 'logistics'
  | 'production'
  | 'power'
  | 'defense';

export const MAX_SAVE_FILE_BYTES = 4_000_000;
export const UI_SCALES: readonly UiScale[] = [1, 1.15, 1.3, 1.5];
export const COLORBLIND_MODES: readonly ColorblindMode[] = [
  'default',
  'protanopia',
  'deuteranopia',
  'tritanopia',
];

export interface HudActions {
  onStartNew: () => void;
  onContinueSave: () => void;
  onStartDemo: () => void;
  onNewPlanetSeed: () => void;
  onToggleLocale: () => void;
  onSetTextScale: (scale: UiScale) => void;
  onSetColorblindMode: (mode: ColorblindMode) => void;
  onToggleReducedMotion: () => void;
  onSelectTool: (tool: ToolSelection) => void;
  onSelectCategory: (category: HotbarCategoryId) => void;
  onSetSimSpeed: (speed: number) => void;
  onToggleAltMode: () => void;
  onTogglePowerOverlay: () => void;
  onToggleMute: () => void;
  onSetAudioVolume: (bus: AudioBusId, value: number) => void;
  onToggleAudioMono: () => void;
  onOpenModal: (modal: ModalId) => void;
  onSaveLocal: () => void;
  onImportSaveText: (json: string) => void;
  onStampBlueprint: (bp: BlueprintData) => void;
  onCopyBlueprint: (bp: BlueprintData) => void;
  onImportBlueprint: (raw: string) => void;
  onLoadPhaseStockpile: () => void;
  onSkipRocketAnimation: () => void;
  onSetMachineRecipe: (entityId: number, recipeId: string) => void;
  onSetMachineClock: (entityId: number, clock: number) => void;
  onRotateBuilding: (entityId: number) => void;
  onRemoveBuilding: (entityId: number) => void;
  onCloseInspector: () => void;
  onSetActiveTech: (techId: string) => void;
  onUnlockTech: (techId: string) => void;
  onSetConfigKnob: (key: keyof GameConfig, value: number) => void;
  onResetConfig: () => void;
  onDismissVictory: () => void;
  onPullCoreToBag: () => void;
  onPushBagToCore: () => void;
  onHandCraft: (recipeId: string) => void;
  onUseRepairKit: (buildingId?: number | null) => void;
  onFireSuitBlaster: () => void;
  onFeedBuildingFromBag: (entityId: number) => void;
  onWithdrawStorageToBag: (entityId: number) => void;
  onPlayUiTick: () => void;
  onPlayUiError: () => void;
  onPlaySaveSound: () => void;
}

export interface HudViewState {
  scene: 'title' | 'play';
  locale: Locale;
  uiScale: UiScale;
  colorblindMode: ColorblindMode;
  colorblind: boolean;
  reducedMotion: boolean;
  muted: boolean;
  audioMono: boolean;
  audioVolumes: AudioVolumes;
  simSpeed: number;
  showAltMode: boolean;
  showPowerOverlay: boolean;
  selectedTool: ToolSelection;
  activeCategory: HotbarCategoryId;
  selectedBuildingId: number | null;
  activeModal: ModalId;
  savedBlueprints: BlueprintData[];
  lastBpCode: string;
}

export const HOTBAR_CATEGORIES: Array<{
  id: HotbarCategoryId;
  items: BuildingId[];
}> = [
  {
    id: 'all',
    items: [
      'miner',
      'belt_mk1',
      'smelter',
      'assembler',
      'generator',
      'turret',
      'wall',
      'storage',
      'belt_mk2',
      'splitter',
      'merger',
      'tunnel',
      'inserter',
      'accumulator',
      'research_lab',
      'miner_mk2',
    ],
  },
  {
    id: 'extraction',
    items: ['miner', 'miner_mk2'],
  },
  {
    id: 'logistics',
    items: ['belt_mk1', 'belt_mk2', 'splitter', 'merger', 'tunnel', 'inserter', 'storage'],
  },
  {
    id: 'production',
    items: ['smelter', 'assembler', 'research_lab'],
  },
  {
    id: 'power',
    items: ['generator', 'accumulator'],
  },
  {
    id: 'defense',
    items: ['turret', 'wall'],
  },
];

const QUICK_BAG_ITEMS: readonly ItemId[] = [
  'scrap',
  'iron_plate',
  'iron_gear',
  'scrap_wire',
  'coal',
  'ammo_round',
  'piercing_ammo',
  'repair_kit',
];

const SVG_NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  return node;
}

function createEmblemSvg(): SVGSVGElement {
  const svg = svgEl('svg', {
    viewBox: '0 0 64 64',
    class: 'title-emblem',
    'aria-hidden': 'true',
  });
  svg.append(
    svgEl('polygon', {
      points: '32,4 58,18 58,46 32,60 6,46 6,18',
      fill: '#181c24',
      stroke: '#f59e0b',
      'stroke-width': '3',
    }),
    svgEl('circle', {
      cx: '32',
      cy: '32',
      r: '14',
      fill: 'none',
      stroke: '#38bdf8',
      'stroke-width': '3',
    }),
    svgEl('rect', {
      x: '26',
      y: '26',
      width: '12',
      height: '12',
      fill: '#9a4428',
      stroke: '#fde047',
      'stroke-width': '2',
    })
  );
  return svg;
}

function createCloseSvg(): SVGSVGElement {
  const svg = svgEl('svg', {
    viewBox: '0 0 16 16',
    class: 'icon-svg-sm',
    'aria-hidden': 'true',
  });
  svg.append(
    svgEl('line', {
      x1: '3',
      y1: '3',
      x2: '13',
      y2: '13',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
    }),
    svgEl('line', {
      x1: '13',
      y1: '3',
      x2: '3',
      y2: '13',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
    })
  );
  return svg;
}

function createToolSvg(kind: 'cursor' | 'mine' | 'deconstruct'): SVGSVGElement {
  const svg = svgEl('svg', {
    viewBox: '0 0 24 24',
    class: 'tool-svg',
    'aria-hidden': 'true',
  });
  if (kind === 'cursor') {
    svg.append(
      svgEl('polygon', {
        points: '5,3 19,12 12,13 15,20 12,21 9,14 5,18',
        fill: '#38bdf8',
        stroke: '#090d16',
        'stroke-width': '1.5',
      })
    );
  } else if (kind === 'mine') {
    svg.append(
      svgEl('line', { x1: '4', y1: '20', x2: '18', y2: '6', stroke: '#38bdf8', 'stroke-width': '2.5' }),
      svgEl('circle', { cx: '18', cy: '6', r: '3.5', fill: '#fde047' })
    );
  } else {
    svg.append(
      svgEl('line', { x1: '5', y1: '5', x2: '19', y2: '19', stroke: '#ef4444', 'stroke-width': '2.8' }),
      svgEl('line', { x1: '19', y1: '5', x2: '5', y2: '19', stroke: '#ef4444', 'stroke-width': '2.8' })
    );
  }
  return svg;
}

function queryFocusables(container: HTMLElement): HTMLElement[] {
  const nodes = container.querySelectorAll<HTMLElement>(
    'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
  );
  return Array.from(nodes).filter((n) => n.offsetParent !== null);
}

function nextCycleValue<T>(arr: readonly T[], cur: T): T {
  const idx = arr.indexOf(cur);
  return arr[(idx + 1) % arr.length];
}

function effectiveSpriteCb(view: HudViewState): SpriteColorblindMode {
  return view.colorblindMode === 'default' ? 'none' : view.colorblindMode;
}

interface ToastEntry {
  message: string;
  isError: boolean;
}

interface ActiveToast {
  message: string;
  node: HTMLElement;
  createdAtMs: number;
  timerId: number;
}

export class FactoryHud {
  private readonly root: HTMLElement;
  private readonly actions: HudActions;

  private readonly toastStackEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly topBarEl: HTMLElement;
  private readonly middleEl: HTMLElement;
  private readonly inspectorEl: HTMLElement;
  private readonly bottomWrapEl: HTMLElement;
  private readonly survivorBarEl: HTMLElement;
  private readonly hotbarEl: HTMLElement;
  private readonly slotsRowEl: HTMLElement;
  private readonly modalEl: HTMLElement;
  private readonly modalBoxEl: HTMLElement;

  private renderedModalId: ModalId = 'none';
  private renderedModalLocale: Locale | null = null;
  private renderedInspectorKey = '';

  private readonly activeToasts: ActiveToast[] = [];
  private readonly pendingToasts: ToastEntry[] = [];
  private readonly maxVisibleToasts = 3;

  public constructor(root: HTMLElement, actions: HudActions) {
    this.root = root;
    this.actions = actions;
    this.root.textContent = '';

    this.toastStackEl = el('div', 'hud-toast-stack');
    this.titleEl = el('section', 'title-overlay hidden');
    this.topBarEl = el('header', 'hud-topbar hidden');
    this.middleEl = el('div', 'hud-middle hidden');
    this.inspectorEl = el('aside', 'hud-inspector hidden');
    this.middleEl.append(this.inspectorEl);

    this.bottomWrapEl = el('div', 'hud-bottom-wrap hidden');
    this.survivorBarEl = el('div', 'survivor-bar');
    this.hotbarEl = el('footer', 'hud-hotbar');
    this.slotsRowEl = el('div', 'hotbar-slots');
    this.bottomWrapEl.append(this.survivorBarEl, this.hotbarEl);

    this.modalEl = el('div', 'modal-backdrop hidden');
    this.modalBoxEl = el('div', 'modal-box');
    this.modalBoxEl.tabIndex = -1;
    this.modalBoxEl.setAttribute('role', 'dialog');
    this.modalBoxEl.setAttribute('aria-modal', 'true');
    this.modalEl.append(this.modalBoxEl);
    this.modalEl.addEventListener('mousedown', (e) => {
      if (e.target === this.modalEl && this.renderedModalId !== 'gameover') {
        this.actions.onOpenModal('none');
      }
    });

    this.root.append(
      this.toastStackEl,
      this.titleEl,
      this.topBarEl,
      this.middleEl,
      this.bottomWrapEl,
      this.modalEl
    );
  }

  public showToast(message: string, isError = false): void {
    const now = Date.now();
    const recentDup = this.activeToasts.some(
      (t) => t.message === message && now - t.createdAtMs < 1200
    );
    if (recentDup) return;

    if (this.activeToasts.length >= this.maxVisibleToasts) {
      const queuedDup = this.pendingToasts.some((p) => p.message === message);
      if (!queuedDup && this.pendingToasts.length < 10) {
        this.pendingToasts.push({ message, isError });
      }
      return;
    }
    this.mountToast({ message, isError });
  }

  private mountToast(entry: ToastEntry): void {
    const node = el('div', `hud-toast ${entry.isError ? 'toast-error' : ''}`, entry.message);
    node.setAttribute('role', entry.isError ? 'alert' : 'status');
    this.toastStackEl.append(node);

    const durationMs = entry.isError ? 4200 : 3200;
    const active: ActiveToast = {
      message: entry.message,
      node,
      createdAtMs: Date.now(),
      timerId: window.setTimeout(() => this.removeToast(active), durationMs),
    };
    this.activeToasts.push(active);
  }

  private removeToast(active: ActiveToast): void {
    window.clearTimeout(active.timerId);
    const idx = this.activeToasts.indexOf(active);
    if (idx !== -1) this.activeToasts.splice(idx, 1);
    if (active.node.parentElement === this.toastStackEl) {
      this.toastStackEl.removeChild(active.node);
    }
    const next = this.pendingToasts.shift();
    if (next && this.activeToasts.length < this.maxVisibleToasts) {
      this.mountToast(next);
    }
  }

  public handleFocusTrapTab(shiftKey: boolean): boolean {
    if (this.renderedModalId === 'none') return false;
    const focusables = queryFocusables(this.modalBoxEl);
    if (focusables.length === 0) {
      this.modalBoxEl.focus();
      return true;
    }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (!active || !this.modalBoxEl.contains(active)) {
      (shiftKey ? last : first).focus();
      return true;
    }
    if (shiftKey && active === first) {
      last.focus();
      return true;
    }
    if (!shiftKey && active === last) {
      first.focus();
      return true;
    }
    return false;
  }

  public moveContainerFocus(container: 'title' | 'modal', delta: -1 | 1): void {
    const host = container === 'title' ? this.titleEl : this.modalBoxEl;
    const focusables = queryFocusables(host);
    if (focusables.length === 0) return;
    const active = document.activeElement as HTMLElement | null;
    const idx = active ? focusables.indexOf(active) : -1;
    const nextIdx =
      idx === -1
        ? delta > 0
          ? 0
          : focusables.length - 1
        : (idx + delta + focusables.length) % focusables.length;
    focusables[nextIdx].focus();
  }

  public adjustFocusedControl(delta: -1 | 1): boolean {
    const active = document.activeElement as HTMLElement | null;
    if (!active) return false;
    if (active instanceof HTMLInputElement && active.type === 'range') {
      const step = Number(active.step) || 1;
      const min = Number(active.min);
      const max = Number(active.max);
      const cur = Number(active.value);
      const next = Math.max(min, Math.min(max, cur + delta * step));
      if (next !== cur) {
        active.value = String(next);
        active.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return true;
    }
    return false;
  }

  public activateFocusedOrDefault(container: 'title' | 'modal'): boolean {
    const host = container === 'title' ? this.titleEl : this.modalBoxEl;
    const active = document.activeElement as HTMLElement | null;
    if (active && host.contains(active)) {
      active.click();
      return true;
    }
    const focusables = queryFocusables(host);
    if (focusables.length > 0) {
      focusables[0].click();
      return true;
    }
    return false;
  }

  public getHotbarSlotButtons(): HTMLButtonElement[] {
    return Array.from(this.slotsRowEl.querySelectorAll<HTMLButtonElement>('.hotbar-slot'));
  }

  public isRootInteractiveTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (!this.root.contains(target)) return false;
    const tag = target.tagName;
    return tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'A';
  }

  public isTitleInteractiveTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return this.titleEl.contains(target) && this.isRootInteractiveTarget(target);
  }

  public render(world: WorldState, config: GameConfig, view: HudViewState): void {
    if (view.scene === 'title') {
      this.titleEl.classList.remove('hidden');
      this.topBarEl.classList.add('hidden');
      this.middleEl.classList.add('hidden');
      this.bottomWrapEl.classList.add('hidden');
      this.inspectorEl.classList.add('hidden');
      this.modalEl.classList.add('hidden');
      this.renderedModalId = 'none';
      this.renderTitle(view);
      return;
    }

    this.titleEl.classList.add('hidden');
    this.topBarEl.classList.remove('hidden');
    this.middleEl.classList.remove('hidden');
    this.bottomWrapEl.classList.remove('hidden');

    if (world.gameOver && view.activeModal !== 'gameover') {
      view.activeModal = 'gameover';
    }

    this.renderTopBar(world, view);
    this.renderSurvivorBar(world, view);
    this.renderHotbar(world, config, view);
    this.renderInspector(world, config, view);
    this.renderModal(world, config, view);
  }

  private renderTitle(view: HudViewState): void {
    const t = getBundle(view.locale);
    this.titleEl.textContent = '';

    const card = el('div', 'title-card');
    card.append(
      createEmblemSvg(),
      el('h1', 'title-logo', 'SCRAPLINE'),
      el('p', 'title-sub', t.title_sub)
    );

    const actions = el('div', 'title-actions');
    const btnNew = el('button', 'btn btn-primary', t.btn_new_factory);
    btnNew.id = 'btn-new-factory';
    btnNew.type = 'button';
    btnNew.onclick = () => this.actions.onStartNew();

    const btnDemo = el('button', 'btn btn-accent', t.btn_demo);
    btnDemo.id = 'btn-demo-factory';
    btnDemo.type = 'button';
    btnDemo.onclick = () => this.actions.onStartDemo();

    const btnCont = el('button', 'btn btn-secondary', t.btn_continue);
    btnCont.id = 'btn-continue-save';
    btnCont.type = 'button';
    btnCont.disabled = !hasSavedGame();
    btnCont.onclick = () => this.actions.onContinueSave();

    actions.append(btnNew, btnDemo, btnCont);

    const prefs = el('div', 'title-prefs');
    const btnLang = el('button', 'btn btn-xs btn-ghost', t.btn_lang);
    btnLang.type = 'button';
    btnLang.onclick = () => this.actions.onToggleLocale();

    const btnScale = el(
      'button',
      'btn btn-xs btn-ghost',
      `${t.btn_scale}: ${Math.round(view.uiScale * 100)}%`
    );
    btnScale.type = 'button';
    btnScale.onclick = () => this.actions.onSetTextScale(nextCycleValue(UI_SCALES, view.uiScale));

    const btnCb = el(
      'button',
      'btn btn-xs btn-ghost',
      `${t.btn_color_mode}: ${t.cb_modes[view.colorblindMode]}`
    );
    btnCb.type = 'button';
    btnCb.onclick = () =>
      this.actions.onSetColorblindMode(nextCycleValue(COLORBLIND_MODES, view.colorblindMode));

    prefs.append(btnLang, btnScale, btnCb);
    card.append(actions, prefs, el('p', 'title-hint', t.title_hint));
    this.titleEl.append(card);
  }

  private renderTopBar(world: WorldState, view: HudViewState): void {
    const t = getBundle(view.locale);
    const cb = effectiveSpriteCb(view);
    this.topBarEl.textContent = '';

    // Left: Sector Milestone + Outpost Core Integrity
    const left = el('div', 'hud-group');
    const core = world.buildings[1];
    const coreHp = core ? Math.ceil(core.hp) : 0;
    const coreMax = core ? core.maxHp : 1000;

    const coreCard = el('div', 'hud-pill');
    coreCard.append(
      el('strong', undefined, `${t.core_hp_label}: `),
      el(
        'span',
        coreHp < coreMax * 0.4 ? 'badge-warn' : 'badge-ok',
        `${coreHp}/${coreMax}`
      )
    );
    left.append(coreCard);

    const phase = getActiveOrbitalPhase(world);
    const phaseCard = el('div', 'hud-pill');
    if (phase) {
      phaseCard.append(el('strong', undefined, `${t.phases[phase.id] ?? phase.id}: `));
      for (const req of phase.requirements) {
        const chip = el('span', 'req-chip');
        const img = el('img');
        img.src = getItemIconDataUrl(req.item, cb);
        img.alt = t.items[req.item];
        img.width = 16;
        img.height = 16;
        const deliv = world.phaseDelivered[req.item] ?? 0;
        chip.append(img, document.createTextNode(`${deliv}/${req.count}`));
        phaseCard.append(chip);
      }
      const loadBtn = el('button', 'btn btn-xs btn-accent', t.load_stockpile);
      loadBtn.type = 'button';
      loadBtn.onclick = () => this.actions.onLoadPhaseStockpile();
      phaseCard.append(loadBtn);
    } else {
      phaseCard.append(el('span', 'badge-ok', t.phase_complete));
    }
    left.append(phaseCard);

    // Center: Power + Day/Night Threat Wave Radar + Sim Speed
    const center = el('div', 'hud-group');
    const pwr = world.power;
    const pwrPill = el('div', 'hud-pill');
    const satPct = Math.round(pwr.satisfaction * 100);
    pwrPill.append(
      el(
        'span',
        satPct < 99 ? 'badge-warn' : 'badge-ok',
        `${pwr.generatedMw.toFixed(1)} / ${pwr.demandedMw.toFixed(1)} MW (${satPct}%)`
      )
    );
    center.append(pwrPill);

    const isNight = world.dayTime >= NIGHT_START_FRACTION;
    const isDusk = world.dayTime >= DAY_END_FRACTION && !isNight;
    const enemiesCount = world.enemies.length + world.wave.spawnsRemaining;
    const waveText = isNight
      ? `${t.nighttime} ${Math.max(1, world.wave.nightNumber)} — ${t.wave_night_label}: ${enemiesCount}`
      : isDusk
        ? `${t.wave_dusk_label} (${t.nighttime} ${world.wave.nightNumber + 1})`
        : `${t.wave_day_label} (${Math.round((world.dayTime / DAY_END_FRACTION) * 100)}%)`;

    const wavePill = el(
      'div',
      `hud-pill ${isNight || isDusk ? 'wave-badge-danger' : ''}`,
      waveText
    );
    center.append(wavePill);

    const speedWrap = el('div', 'speed-group');
    for (const spd of [0, 1, 2, 4]) {
      const sb = el(
        'button',
        `btn btn-xs ${view.simSpeed === spd ? 'btn-primary' : 'btn-ghost'}`,
        spd === 0 ? '||' : `${spd}x`
      );
      sb.type = 'button';
      sb.onclick = () => this.actions.onSetSimSpeed(spd);
      speedWrap.append(sb);
    }
    center.append(speedWrap);

    // Right: Modals & Overlays
    const right = el('div', 'hud-group');
    const addModalBtn = (id: string, label: string, modal: ModalId) => {
      const b = el(
        'button',
        `btn btn-xs ${view.activeModal === modal ? 'btn-primary' : 'btn-secondary'}`,
        label
      );
      b.id = id;
      b.type = 'button';
      b.onclick = () =>
        this.actions.onOpenModal(view.activeModal === modal ? 'none' : modal);
      right.append(b);
    };

    addModalBtn('btn-open-handcraft', t.btn_handcraft, 'handcraft');
    addModalBtn('btn-open-tech', t.btn_tech, 'tech');
    addModalBtn('btn-open-stats', t.btn_stats, 'stats');
    addModalBtn('btn-open-bp', t.btn_blueprints, 'blueprints');
    addModalBtn('btn-open-tweak', t.btn_tweak, 'tweak');

    const altBtn = el(
      'button',
      `btn btn-xs ${view.showAltMode ? 'btn-primary' : 'btn-ghost'}`,
      t.btn_alt
    );
    altBtn.type = 'button';
    altBtn.onclick = () => this.actions.onToggleAltMode();

    const pwrOverlayBtn = el(
      'button',
      `btn btn-xs ${view.showPowerOverlay ? 'btn-primary' : 'btn-ghost'}`,
      t.btn_power_overlay
    );
    pwrOverlayBtn.type = 'button';
    pwrOverlayBtn.onclick = () => this.actions.onTogglePowerOverlay();

    addModalBtn('btn-open-save', t.btn_save, 'save');
    addModalBtn('btn-open-help', t.btn_help, 'help');

    const muteBtn = el(
      'button',
      'btn btn-xs btn-ghost',
      `${t.btn_mute}${view.muted ? t.audio_off_suffix : ''}`
    );
    muteBtn.type = 'button';
    muteBtn.onclick = () => this.actions.onToggleMute();

    const langBtn = el('button', 'btn btn-xs btn-ghost', t.btn_lang);
    langBtn.type = 'button';
    langBtn.onclick = () => this.actions.onToggleLocale();

    right.append(altBtn, pwrOverlayBtn, muteBtn, langBtn);
    this.topBarEl.append(left, center, right);
  }

  private renderSurvivorBar(world: WorldState, view: HudViewState): void {
    const t = getBundle(view.locale);
    const cb = effectiveSpriteCb(view);
    const p = world.player;
    const uplink = isSuitUplinkUnlocked(world);
    const nearCore = isPlayerNearCore(world, 7.0);

    this.survivorBarEl.textContent = '';

    // 1. Vitals: Suit HP + Suit Energy + Uplink Status
    const vitals = el('div', 'survivor-vitals');

    const makeMeter = (label: string, cur: number, max: number, fillCls: string) => {
      const wrap = el('div', 'vital-meter');
      const track = el('div', 'vital-track');
      const fill = el('div', fillCls);
      fill.style.width = `${Math.max(0, Math.min(100, (cur / Math.max(1, max)) * 100))}%`;
      track.append(fill);
      wrap.append(
        el('span', undefined, `${label} ${Math.ceil(cur)}/${max}`),
        track
      );
      return wrap;
    };

    vitals.append(
      makeMeter(t.suit_hp_label, p.hp, p.maxHp, 'vital-fill-hp'),
      makeMeter(t.suit_energy_label, p.suitEnergy, p.maxSuitEnergy, 'vital-fill-en'),
      el(
        'span',
        `uplink-pill ${uplink ? 'active' : ''}`,
        uplink ? t.bag_uplink_badge : t.bag_separate_badge
      )
    );

    // 2. Quick Backpack / Shared Item Strip
    const bagStrip = el('div', 'bag-quick-items');
    for (const item of QUICK_BAG_ITEMS) {
      const avail = getAvailableBuildItemCount(world, item);
      if (avail <= 0 && item !== 'iron_plate' && item !== 'scrap' && item !== 'ammo_round') continue;
      const chip = el('span', 'bag-chip');
      chip.title = t.items[item];
      const img = el('img');
      img.src = getItemIconDataUrl(item, cb);
      img.alt = t.items[item];
      chip.append(img, document.createTextNode(String(avail)));
      bagStrip.append(chip);
    }

    // 3. Tactical Suit Action Buttons (also mobile-friendly)
    const actionsWrap = el('div', 'btn-row');
    if (!uplink) {
      const pullBtn = el('button', 'btn btn-xs btn-accent', t.btn_pull_core);
      pullBtn.id = 'btn-pull-core';
      pullBtn.type = 'button';
      pullBtn.disabled = !nearCore;
      pullBtn.onclick = () => this.actions.onPullCoreToBag();

      const pushBtn = el('button', 'btn btn-xs btn-secondary', t.btn_push_core);
      pushBtn.type = 'button';
      pushBtn.disabled = !nearCore;
      pushBtn.onclick = () => this.actions.onPushBagToCore();
      actionsWrap.append(pullBtn, pushBtn);
    }

    const repairCount = getAvailableBuildItemCount(world, 'repair_kit');
    const repBtn = el(
      'button',
      'btn btn-xs btn-secondary',
      `${t.btn_use_repair} (${repairCount})`
    );
    repBtn.type = 'button';
    repBtn.disabled = repairCount < 1;
    repBtn.onclick = () => this.actions.onUseRepairKit(view.selectedBuildingId);

    const blastBtn = el('button', 'btn btn-xs btn-primary', t.btn_fire_blaster);
    blastBtn.type = 'button';
    blastBtn.onclick = () => this.actions.onFireSuitBlaster();

    actionsWrap.append(repBtn, blastBtn);
    this.survivorBarEl.append(vitals, bagStrip, actionsWrap);
  }

  private renderHotbar(world: WorldState, config: GameConfig, view: HudViewState): void {
    const t = getBundle(view.locale);
    const cb = effectiveSpriteCb(view);
    const freeBuild = config.free_build.value >= 1;

    this.hotbarEl.textContent = '';

    const catRow = el('div', 'hotbar-cats');
    const catLabels: Record<HotbarCategoryId, string> = {
      all: t.cat_all,
      extraction: t.cat_extraction,
      logistics: t.cat_logistics,
      production: t.cat_production,
      power: t.cat_power,
      defense: t.cat_defense,
    };

    for (const c of HOTBAR_CATEGORIES) {
      const btn = el(
        'button',
        `cat-tab ${view.activeCategory === c.id ? 'active' : ''}`,
        catLabels[c.id]
      );
      btn.type = 'button';
      btn.onclick = () => this.actions.onSelectCategory(c.id);
      catRow.append(btn);
    }

    // Utility tools on right of category strip
    const toolsWrap = el('div', 'tool-strip');
    const makeUtilBtn = (tool: ToolSelection, label: string, svgKind: 'cursor' | 'mine' | 'deconstruct') => {
      const b = el('button', `tool-btn ${view.selectedTool === tool ? 'active' : ''}`);
      b.type = 'button';
      b.title = label;
      b.setAttribute('aria-label', label);
      b.append(createToolSvg(svgKind));
      b.onclick = () => this.actions.onSelectTool(tool);
      return b;
    };

    toolsWrap.append(
      makeUtilBtn('cursor', t.tool_cursor, 'cursor'),
      makeUtilBtn('mine', t.tool_mine, 'mine'),
      makeUtilBtn('deconstruct', t.tool_deconstruct, 'deconstruct')
    );
    catRow.append(toolsWrap);

    this.slotsRowEl.textContent = '';
    const activeCat =
      HOTBAR_CATEGORIES.find((c) => c.id === view.activeCategory) ?? HOTBAR_CATEGORIES[0];

    activeCat.items.forEach((bId, idx) => {
      const def = BUILDINGS[bId];
      const bInfo = t.buildings[bId];
      const unlocked = freeBuild || isBuildingUnlocked(world, bId);
      const affordable = freeBuild || hasResources(world, def.cost);

      const slot = el(
        'button',
        `hotbar-slot ${view.selectedTool === bId ? 'selected' : ''} ${!unlocked ? 'locked' : !affordable ? 'unaffordable' : ''}`
      );
      slot.type = 'button';
      const costStr = def.cost.map((c) => `${c.count} ${t.items[c.item]}`).join(', ');
      slot.title = `${bInfo.name} — ${bInfo.desc}${costStr ? ` | ${costStr}` : ''}`;

      if (idx < 10) {
        slot.append(el('span', 'slot-key', String((idx + 1) % 10)));
      }
      const img = el('img', 'slot-icon');
      img.src = getBuildingIconDataUrl(bId, cb);
      img.alt = bInfo.name;
      slot.append(img, el('span', 'slot-name', bInfo.name));

      slot.onclick = () => {
        if (!unlocked) {
          this.actions.onPlayUiError();
          this.showToast(t.msg_tech_locked, true);
          return;
        }
        this.actions.onSelectTool(bId);
      };
      this.slotsRowEl.append(slot);
    });

    this.hotbarEl.append(catRow, this.slotsRowEl);
  }

  private renderInspector(world: WorldState, config: GameConfig, view: HudViewState): void {
    const id = view.selectedBuildingId;
    const b: BuildingEntity | null = id !== null ? world.buildings[id] ?? null : null;
    if (!b) {
      this.inspectorEl.classList.add('hidden');
      this.renderedInspectorKey = '';
      return;
    }

    this.inspectorEl.classList.remove('hidden');
    const t = getBundle(view.locale);
    const cb = effectiveSpriteCb(view);
    const bInfo = t.buildings[b.type];

    // Key includes dynamic counts so buffers stay fresh at 4 Hz HUD tick
    const bufSig = JSON.stringify(b.inputBuffer) + JSON.stringify(b.outputBuffer) + JSON.stringify(b.inventory);
    const stateKey = `${b.id}:${b.type}:${b.status}:${Math.ceil(b.hp)}:${b.recipeId}:${b.clock}:${view.locale}:${bufSig}`;
    if (this.renderedInspectorKey === stateKey) return;
    this.renderedInspectorKey = stateKey;

    this.inspectorEl.textContent = '';
    const head = el('div', 'inspector-head');
    head.append(el('strong', undefined, `${bInfo.name} (#${b.id})`));
    const closeBtn = el('button', 'btn-icon');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', t.btn_close);
    closeBtn.append(createCloseSvg());
    closeBtn.onclick = () => this.actions.onCloseInspector();
    head.append(closeBtn);
    this.inspectorEl.append(head);

    const statusLine = el('div', 'inspector-status');
    const dot = el('span', 'status-dot');
    dot.style.background = statusColor(b.status, cb);
    statusLine.append(
      dot,
      el('span', undefined, `${t.statuses[b.status]} | HP ${Math.ceil(b.hp)}/${b.maxHp}`)
    );
    this.inspectorEl.append(statusLine, el('p', 'muted-note', bInfo.desc));

    if (isProcessorType(b.type)) {
      const recLabel = el('label', 'field-label', t.inspector_recipe);
      const select = el('select', 'field-select');
      const autoOpt = el('option', undefined, t.inspector_recipe_auto);
      autoOpt.value = 'auto';
      select.append(autoOpt);

      for (const r of getRecipesForBuilding(b.type)) {
        const unlocked = isRecipeUnlocked(world, r, config);
        const opt = el(
          'option',
          undefined,
          `${t.recipes[r.id] ?? r.id}${unlocked ? '' : ` (${t.status_locked_short})`}`
        );
        opt.value = r.id;
        opt.disabled = !unlocked;
        select.append(opt);
      }
      select.value = b.recipeId || 'auto';
      select.onchange = () => this.actions.onSetMachineRecipe(b.id, select.value);
      this.inspectorEl.append(recLabel, select);
    }

    // Overclock control if unlocked
    if (
      (isFeatureUnlocked(world, 'overclock') || config.free_build.value >= 1) &&
      BUILDINGS[b.type].power_mw > 0
    ) {
      const mw = computeOverclockPower(BUILDINGS[b.type].power_mw, b.clock, true);
      const clkLbl = el(
        'label',
        'field-label',
        `${t.inspector_overclock}: ${Math.round(b.clock * 100)}% (${mw.toFixed(1)} MW)`
      );
      const slider = el('input', 'field-range');
      slider.type = 'range';
      slider.min = '50';
      slider.max = '250';
      slider.step = '25';
      slider.value = String(Math.round(b.clock * 100));
      slider.onchange = () => this.actions.onSetMachineClock(b.id, Number(slider.value) / 100);
      this.inspectorEl.append(clkLbl, slider);
    }

    // Buffers display
    const bufWrap = el('div', 'inspector-buffers');
    const appendMapChips = (prefix: string, map: Partial<Record<ItemId, number>>) => {
      for (const [k, count] of Object.entries(map)) {
        if (!count || count <= 0) continue;
        const item = k as ItemId;
        const chip = el('span', 'bag-chip');
        const img = el('img');
        img.src = getItemIconDataUrl(item, cb);
        img.alt = t.items[item];
        chip.append(img, document.createTextNode(`${prefix}: ${count}`));
        bufWrap.append(chip);
      }
    };
    appendMapChips(t.buf_in, b.inputBuffer);
    appendMapChips('BAG', b.inventory);
    if (b.outputBuffer && b.outputBuffer.count > 0) {
      appendMapChips(t.buf_out, { [b.outputBuffer.item]: b.outputBuffer.count });
    }
    this.inspectorEl.append(bufWrap);

    // Quick manual feed / storage withdraw buttons
    const actRow = el('div', 'btn-row');
    if (b.type === 'turret' || b.type === 'generator') {
      const feedBtn = el('button', 'btn btn-xs btn-accent', t.btn_feed_machine);
      feedBtn.type = 'button';
      feedBtn.onclick = () => this.actions.onFeedBuildingFromBag(b.id);
      actRow.append(feedBtn);
    }
    if (b.type === 'storage') {
      const takeBtn = el('button', 'btn btn-xs btn-accent', t.btn_withdraw_storage);
      takeBtn.type = 'button';
      takeBtn.onclick = () => this.actions.onWithdrawStorageToBag(b.id);
      actRow.append(takeBtn);
    }
    if (b.type !== 'outpost_core') {
      const rotBtn = el('button', 'btn btn-xs btn-secondary', t.inspector_rotate);
      rotBtn.type = 'button';
      rotBtn.onclick = () => this.actions.onRotateBuilding(b.id);

      const delBtn = el('button', 'btn btn-xs btn-danger', t.inspector_dismantle);
      delBtn.type = 'button';
      delBtn.onclick = () => this.actions.onRemoveBuilding(b.id);
      actRow.append(rotBtn, delBtn);
    }
    this.inspectorEl.append(actRow);
  }

  private renderModal(world: WorldState, config: GameConfig, view: HudViewState): void {
    if (view.activeModal === 'none') {
      this.modalEl.classList.add('hidden');
      this.renderedModalId = 'none';
      return;
    }

    this.modalEl.classList.remove('hidden');
    // For dynamic modals (handcraft, stats, tech), rebuild cleanly on HUD refresh so counts stay live
    const isStaticModal =
      view.activeModal === 'tweak' ||
      view.activeModal === 'blueprints' ||
      view.activeModal === 'save' ||
      view.activeModal === 'help';

    if (
      isStaticModal &&
      this.renderedModalId === view.activeModal &&
      this.renderedModalLocale === view.locale
    ) {
      return;
    }

    this.renderedModalId = view.activeModal;
    this.renderedModalLocale = view.locale;

    const t = getBundle(view.locale);
    const cb = effectiveSpriteCb(view);
    this.modalBoxEl.textContent = '';

    const titleMap: Record<Exclude<ModalId, 'none'>, string> = {
      handcraft: t.handcraft_title,
      tech: t.btn_tech,
      stats: t.btn_stats,
      blueprints: t.btn_blueprints,
      tweak: t.tweak_title,
      save: t.save_title,
      help: t.help_title,
      victory: t.victory_title,
      gameover: t.gameover_title,
    };

    const head = el('div', 'modal-head');
    head.append(el('h2', undefined, titleMap[view.activeModal]));
    if (view.activeModal !== 'gameover') {
      const closeBtn = el('button', 'btn-icon');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', t.btn_close);
      closeBtn.append(createCloseSvg());
      closeBtn.onclick = () => this.actions.onOpenModal('none');
      head.append(closeBtn);
    }
    this.modalBoxEl.append(head);

    const body = el('div', 'modal-body');
    this.modalBoxEl.append(body);

    if (view.activeModal === 'handcraft') {
      body.append(el('p', 'muted-note', t.handcraft_hint));
      const grid = el('div', 'handcraft-grid');
      for (const r of HAND_CRAFT_RECIPES) {
        const card = el('div', 'handcraft-card');
        const out = r.outputs[0];
        const top = el('div', 'stock-item');
        const img = el('img');
        img.src = getItemIconDataUrl(out.item, cb);
        img.alt = t.items[out.item];
        img.width = 24;
        img.height = 24;
        top.append(img, el('strong', undefined, t.recipes[r.id] ?? r.id));

        const costRow = el('div', 'tech-costs');
        for (const inp of r.inputs) {
          const avail = getAvailableBuildItemCount(world, inp.item);
          costRow.append(
            el(
              'span',
              avail >= inp.count ? 'badge-ok' : 'badge-warn',
              `${t.items[inp.item]}: ${avail}/${inp.count}`
            )
          );
        }

        const canCraft = config.free_build.value >= 1 || hasResources(world, r.inputs);
        const btn = el('button', 'btn btn-xs btn-primary', `${t.btn_handcraft.split(' ')[0]} (+${out.count})`);
        btn.type = 'button';
        btn.disabled = !canCraft;
        btn.onclick = () => this.actions.onHandCraft(r.id);

        card.append(top, costRow, btn);
        grid.append(card);
      }
      body.append(grid);
      return;
    }

    if (view.activeModal === 'tech') {
      const list = el('div', 'tech-list');
      for (const tech of TECHS) {
        const done = world.unlockedTechs.includes(tech.id);
        const avail = canStartTech(world, tech.id);
        const info = t.techs[tech.id] ?? { name: tech.id, desc: '' };

        const card = el('div', `tech-card ${done ? 'done' : world.activeTechId === tech.id ? 'active' : ''}`);
        card.append(el('strong', undefined, info.name), el('p', 'muted-note', info.desc));

        const costs = el('div', 'tech-costs');
        const prog = world.techProgress[tech.id] ?? {};
        const rem: ItemStack[] = [];
        for (const c of tech.cost) {
          const delivered = done ? c.count : prog[c.item] ?? 0;
          if (c.count - delivered > 0) rem.push({ item: c.item, count: c.count - delivered });
          const chip = el('span', 'req-chip');
          const img = el('img');
          img.src = getItemIconDataUrl(c.item, cb);
          img.alt = t.items[c.item];
          img.width = 16;
          img.height = 16;
          chip.append(img, document.createTextNode(`${delivered}/${c.count}`));
          costs.append(chip);
        }
        card.append(costs);

        if (done) {
          card.append(el('span', 'badge-ok', t.unlocked));
        } else if (avail) {
          const row = el('div', 'btn-row');
          const unlockBtn = el('button', 'btn btn-xs btn-primary', t.btn_unlock_stockpile);
          unlockBtn.type = 'button';
          unlockBtn.disabled = !hasCombinedCoreResources(world, rem);
          unlockBtn.onclick = () => this.actions.onUnlockTech(tech.id);

          const focusBtn = el('button', 'btn btn-xs btn-secondary', t.tech_focus_lab);
          focusBtn.type = 'button';
          focusBtn.onclick = () => this.actions.onSetActiveTech(tech.id);
          row.append(unlockBtn, focusBtn);
          card.append(row);
        } else {
          card.append(el('span', 'muted-note', t.locked_prereq));
        }
        list.append(card);
      }
      body.append(list);
      return;
    }

    if (view.activeModal === 'stats') {
      const renderStockGrid = (map: Partial<Record<ItemId, number>>) => {
        const g = el('div', 'stock-grid');
        for (const item of ITEM_IDS) {
          const count = map[item] ?? 0;
          const cell = el('div', 'stock-item');
          const img = el('img');
          img.src = getItemIconDataUrl(item, cb);
          img.alt = t.items[item];
          img.width = 20;
          img.height = 20;
          cell.append(img, el('span', undefined, `${t.items[item]}: `), el('strong', undefined, String(count)));
          g.append(cell);
        }
        return g;
      };

      body.append(
        el('h3', 'section-title', t.stats_bag),
        renderStockGrid(world.player.inventory),
        el('h3', 'section-title', t.stats_stockpile),
        renderStockGrid(world.stockpile)
      );

      const rates = getRollingRates(world);
      body.append(el('h3', 'section-title', t.stats_rates));
      const rateGrid = el('div', 'stock-grid');
      for (const item of ITEM_IDS) {
        const prod = rates.producedPerMin[item] ?? 0;
        const cons = rates.consumedPerMin[item] ?? 0;
        if (prod === 0 && cons === 0) continue;
        const row = el('div', 'stock-item');
        row.append(
          el('span', undefined, `${t.items[item]}: `),
          el('span', 'rate-val pos', `+${prod}${t.unit_per_min}`),
          el('span', 'rate-val neg', ` -${cons}${t.unit_per_min}`)
        );
        rateGrid.append(row);
      }
      body.append(rateGrid);
      return;
    }

    if (view.activeModal === 'blueprints') {
      const capBtn = el('button', 'btn btn-accent', t.bp_capture);
      capBtn.type = 'button';
      capBtn.onclick = () => {
        this.actions.onOpenModal('none');
        this.actions.onSelectTool('bp_copy');
      };
      body.append(capBtn, el('h3', 'section-title', t.bp_import_export));

      const textArea = el('textarea', 'bp-textarea');
      textArea.value = view.lastBpCode;
      textArea.placeholder = 'SLBP1:...';
      const impBtn = el('button', 'btn btn-xs btn-primary', t.bp_import_btn);
      impBtn.type = 'button';
      impBtn.onclick = () => this.actions.onImportBlueprint(textArea.value);
      body.append(textArea, impBtn);

      if (view.savedBlueprints.length > 0) {
        body.append(el('h3', 'section-title', t.bp_saved), this.createBpGrid(view.savedBlueprints, t));
      }
      body.append(el('h3', 'section-title', t.bp_starters), this.createBpGrid(STARTER_BLUEPRINTS, t));
      return;
    }

    if (view.activeModal === 'tweak') {
      const list = el('div', 'tweak-list');
      for (const [key, knob] of Object.entries(config) as Array<
        [keyof GameConfig, GameConfig[keyof GameConfig]]
      >) {
        const row = el('div', 'tweak-row');
        const top = el('div', 'tweak-head');
        const valSpan = el('span', 'badge-ok', String(knob.value));
        top.append(el('strong', undefined, t.tweak_labels[key] ?? key), valSpan);
        const slider = el('input', 'field-range');
        slider.type = 'range';
        slider.min = String(knob.min);
        slider.max = String(knob.max);
        slider.step = String(knob.step);
        slider.value = String(knob.value);
        slider.oninput = () => {
          const val = Number(slider.value);
          valSpan.textContent = String(val);
          this.actions.onSetConfigKnob(key, val);
        };
        row.append(top, el('div', 'muted-note', t.tweak_descs[key] ?? knob.description), slider);
        list.append(row);
      }
      const resetBtn = el('button', 'btn btn-secondary', t.tweak_reset);
      resetBtn.type = 'button';
      resetBtn.onclick = () => {
        this.actions.onResetConfig();
        this.renderedModalId = 'none';
      };
      body.append(list, resetBtn);
      return;
    }

    if (view.activeModal === 'save') {
      const col = el('div', 'btn-col');
      const btnLocal = el('button', 'btn btn-primary', t.save_local);
      btnLocal.type = 'button';
      btnLocal.onclick = () => this.actions.onSaveLocal();

      const btnExport = el('button', 'btn btn-secondary', t.save_export);
      btnExport.type = 'button';
      btnExport.onclick = () => {
        const blob = new Blob([serializeWorld(world)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = el('a');
        a.href = url;
        a.download = `scrapline-tick-${world.tick}.json`;
        a.click();
        URL.revokeObjectURL(url);
        this.actions.onPlaySaveSound();
      };

      const fileInput = el('input');
      fileInput.type = 'file';
      fileInput.accept = '.json,application/json';
      fileInput.className = 'hidden';
      fileInput.onchange = () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        if (file.size > MAX_SAVE_FILE_BYTES) {
          this.showToast(t.msg_save_too_large, true);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            this.actions.onImportSaveText(reader.result);
          }
        };
        reader.readAsText(file);
      };

      const btnImport = el('button', 'btn btn-secondary', t.save_import);
      btnImport.type = 'button';
      btnImport.onclick = () => fileInput.click();

      const btnSeed = el('button', 'btn btn-accent', t.save_new_seed);
      btnSeed.type = 'button';
      btnSeed.onclick = () => this.actions.onNewPlanetSeed();

      col.append(btnLocal, btnExport, btnImport, fileInput, btnSeed);
      body.append(col);
      return;
    }

    if (view.activeModal === 'help') {
      const ul = el('ul', 'help-list');
      for (const line of t.help_lines) {
        ul.append(el('li', undefined, line));
      }
      body.append(ul);
      return;
    }

    if (view.activeModal === 'victory' || view.activeModal === 'gameover') {
      const isWin = view.activeModal === 'victory';
      body.append(el('p', undefined, isWin ? t.victory_desc : t.gameover_desc));
      const metrics = el('div', 'stock-grid');
      metrics.append(
        el('div', 'stock-item', `${t.victory_metric_ticks}: ${world.tick}`),
        el('div', 'stock-item', `${t.victory_metric_launches}: ${world.orbitalLaunches}`),
        el('div', 'stock-item', `${t.victory_metric_kills}: ${world.wave.totalKilled}`),
        el('div', 'stock-item', `${t.victory_metric_buildings}: ${Object.keys(world.buildings).length}`)
      );
      const cta = el(
        'button',
        'btn btn-primary',
        isWin ? t.victory_continue : t.gameover_restart
      );
      cta.type = 'button';
      cta.onclick = () => {
        if (isWin) this.actions.onDismissVictory();
        else this.actions.onStartNew();
      };
      body.append(metrics, cta);
    }
  }

  private createBpGrid(list: BlueprintData[], t: LocalizationBundle): HTMLElement {
    const grid = el('div', 'bp-grid');
    for (const bp of list) {
      const card = el('div', 'bp-card');
      const displayName = t.bp_starter_names[bp.name] ?? bp.name;
      card.append(
        el('strong', undefined, displayName),
        el('span', 'muted-note', `${bp.width}x${bp.height} (${bp.entries.length})`)
      );
      const row = el('div', 'btn-row');
      const stampBtn = el('button', 'btn btn-xs btn-accent', t.bp_stamp_btn);
      stampBtn.type = 'button';
      stampBtn.onclick = () => {
        this.actions.onOpenModal('none');
        this.actions.onStampBlueprint(bp);
      };
      const copyBtn = el('button', 'btn btn-xs btn-secondary', t.bp_copy_btn);
      copyBtn.type = 'button';
      copyBtn.onclick = () => this.actions.onCopyBlueprint(bp);
      row.append(stampBtn, copyBtn);
      card.append(row);
      grid.append(card);
    }
    return grid;
  }
}
