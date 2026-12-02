import type { WorldState } from './core/types';
import { isSuitUplinkUnlocked } from './game/world';
import type { ModalId, ToolSelection } from './ui/hud';
import type { ColorblindMode, Locale, UiScale } from './ui/i18n';

export const MAX_HOOK_STEP_SECONDS = 3600;

export interface GameUiSnapshot {
  locale: Locale;
  uiScale: UiScale;
  colorblindMode: ColorblindMode;
  reducedMotion: boolean;
  activeModal: ModalId;
  selectedTool: ToolSelection;
  showAltMode: boolean;
  showPowerOverlay: boolean;
  rocketTimer: number;
  hoverTile: { x: number; y: number } | null;
}

export interface GameHook {
  scene: () => 'title' | 'play' | 'figures';
  state: () => {
    tick: number;
    dayTime: number;
    night: number;
    waveActive: boolean;
    enemiesAlive: number;
    totalKilled: number;
    coreHp: number;
    player: {
      x: number;
      y: number;
      hp: number;
      suitEnergy: number;
      uplink: boolean;
      inventory: WorldState['player']['inventory'];
    };
    phase: number;
    orbitalLaunches: number;
    buildings: number;
    generatedMw: number;
    demandedMw: number;
    satisfaction: number;
    unlockedTechs: string[];
    stockpile: WorldState['stockpile'];
    victory: boolean;
    gameOver: boolean;
  };
  ui?: () => GameUiSnapshot;
  press: (key: string) => void;
  hold: (key: string, seconds: number) => void;
  step: (seconds: number) => void;
}

export interface HookController {
  getScene: () => 'title' | 'play' | 'figures';
  getWorld: () => WorldState;
  getUi?: () => GameUiSnapshot;
  pressKey: (key: string) => void;
  holdKey: (key: string, seconds: number) => void;
  stepSim: (seconds: number) => void;
}

export function installGameHook(ctrl: HookController): void {
  if (typeof window === 'undefined') return;
  const hook: GameHook = {
    scene: () => ctrl.getScene(),
    state: () => {
      const w = ctrl.getWorld();
      const core = w.buildings[1];
      return {
        tick: w.tick,
        dayTime: Number(w.dayTime.toFixed(3)),
        night: w.wave.nightNumber,
        waveActive: w.wave.waveActive,
        enemiesAlive: w.enemies.length,
        totalKilled: w.wave.totalKilled,
        coreHp: core ? Math.ceil(core.hp) : 0,
        player: {
          x: Number(w.player.x.toFixed(2)),
          y: Number(w.player.y.toFixed(2)),
          hp: Math.ceil(w.player.hp),
          suitEnergy: Math.ceil(w.player.suitEnergy),
          uplink: isSuitUplinkUnlocked(w),
          inventory: { ...w.player.inventory },
        },
        phase: w.phaseIndex + 1,
        orbitalLaunches: w.orbitalLaunches,
        buildings: Object.keys(w.buildings).length,
        generatedMw: Number(w.power.generatedMw.toFixed(2)),
        demandedMw: Number(w.power.demandedMw.toFixed(2)),
        satisfaction: Number(w.power.satisfaction.toFixed(3)),
        unlockedTechs: [...w.unlockedTechs],
        stockpile: { ...w.stockpile },
        victory: w.victoryAchieved,
        gameOver: w.gameOver,
      };
    },
    ...(ctrl.getUi ? { ui: () => ctrl.getUi!() } : {}),
    press: (key: string) => ctrl.pressKey(key),
    hold: (key: string, seconds: number) => {
      if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return;
      ctrl.holdKey(key, Math.min(60, seconds));
    },
    step: (seconds: number) => {
      if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return;
      ctrl.stepSim(Math.min(MAX_HOOK_STEP_SECONDS, seconds));
    },
  };

  (window as unknown as { game: GameHook }).game = hook;
}
