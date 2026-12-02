/**
 * Top-down pixel-art & Canvas 2D renderer for Scrapline:
 * - Offscreen cached 96x96 ash terrain + SpriteForge resource overlays (auto-refreshed as PNGs load)
 * - Buildings, animated Outpost Core (3x3), sliding conveyor items & articulated inserter arms
 * - Playable Survivor avatar, interaction range ring, mining beam, turrets, projectiles & enemies
 * - Atmospheric Day / Dusk / Night lighting with suit flashlight & industrial machine glows
 * - Interactive 96x96 minimap with live hostile wave radar
 */
import {
  BUILDINGS,
  DIR_DX,
  DIR_DY,
  DT,
  HUB_ORIGIN,
  HUB_SIZE,
  PLAYER_INTERACT_RANGE,
  RECIPES,
  WORLD_SIZE,
  isBeltType,
  isMinerType,
  isProcessorType,
  oppositeDir,
} from '../core/data';
import type {
  BlueprintData,
  BuildingId,
  Direction,
  ItemId,
  ResourceType,
  WorldState,
} from '../core/types';
import { DAY_END_FRACTION, NIGHT_START_FRACTION } from '../game/combat';
import { canPlaceBuilding, getBuildingAt, inBounds, isHubTile, tileIndex } from '../game/world';
import {
  PARTICLE_COLOR_INDEX,
  type ParticleBurstKind,
  ParticlePool,
} from './particles';
import {
  drawSpriteFrame,
  getLoadedSprite,
  getSpriteLoadStats,
  initSpriteLoader,
} from './spriteLoader';
import {
  type BuildingGlyphOptions,
  type ColorblindMode,
  drawBuildingGlyph,
  drawItemIcon,
  drawTopDownEntity,
  statusColor,
} from './sprites';

export const BASE_TILE_PX = 32;

export type { ColorblindMode } from './sprites';
export type { ParticleBurstKind } from './particles';

export interface CameraState {
  x: number; // world center in tile coordinates
  y: number;
  zoom: number;
}

export interface RenderOptions {
  showAltMode: boolean;
  showPowerOverlay?: boolean;
  colorblind: boolean;
  selectedTool: BuildingId | 'cursor' | 'mine' | 'deconstruct' | 'bp_copy' | 'bp_stamp';
  toolDir: Direction;
  hoverTile: { x: number; y: number } | null;
  dragPath: Array<{ x: number; y: number; dir: Direction }>;
  activeBlueprint: BlueprintData | null;
  copyStart: { x: number; y: number } | null;
  selectedBuildingId: number | null;
  mineBeam: { tx: number; ty: number; timer: number } | null;
  simAlpha?: number;
  reducedMotion?: boolean;
  colorblindMode?: ColorblindMode;
  uiScale?: number;
}

interface OreColors {
  base: string;
  fleck: string;
  rgb: readonly [number, number, number];
  spriteKey: string;
}

const ORE_PALETTE: Record<Exclude<ResourceType, 'none'>, OreColors> = {
  scrap_pile: { base: '#4a2b1d', fleck: '#d46b3e', rgb: [212, 107, 62], spriteKey: 'terrain_scrap' },
  iron_ore: { base: '#273a4f', fleck: '#93c5fd', rgb: [147, 197, 253], spriteKey: 'terrain_iron' },
  coal: { base: '#161920', fleck: '#64748b', rgb: [100, 116, 139], spriteKey: 'terrain_coal' },
  energy_crystal: { base: '#123847', fleck: '#67e8f9', rgb: [103, 232, 249], spriteKey: 'terrain_crystal' },
};

const TUNNEL_DASH: number[] = [5, 4];
const GLOW_TEX_SIZE = 128;

const FONT_CACHE = new Map<number, string>();
function getMonoFont(px: number): string {
  let font = FONT_CACHE.get(px);
  if (!font) {
    font = `bold ${px}px monospace`;
    FONT_CACHE.set(px, font);
  }
  return font;
}

function effectiveCbMode(opts: RenderOptions): ColorblindMode {
  if (opts.colorblindMode && opts.colorblindMode !== 'none') return opts.colorblindMode;
  return opts.colorblind ? 'deuteranopia' : 'none';
}

function oreParticleColorIdx(res: ResourceType): number {
  switch (res) {
    case 'scrap_pile':
      return PARTICLE_COLOR_INDEX.copper_ore;
    case 'iron_ore':
      return PARTICLE_COLOR_INDEX.iron_ore;
    case 'coal':
      return PARTICLE_COLOR_INDEX.coal;
    case 'energy_crystal':
      return PARTICLE_COLOR_INDEX.cyan;
    default:
      return PARTICLE_COLOR_INDEX.amber;
  }
}

function drawOreFallbackShapes(
  ctx: CanvasRenderingContext2D,
  res: Exclude<ResourceType, 'none'>,
  px: number,
  py: number,
  tilePx: number,
  pal: OreColors,
  x: number,
  y: number
): void {
  ctx.fillStyle = pal.base;
  ctx.fillRect(px + 2, py + 2, tilePx - 4, tilePx - 4);
  ctx.fillStyle = pal.fleck;
  const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  for (let k = 0; k < 4; k++) {
    const ox = ((h >> (k * 4)) & 7) / 10 + 0.16;
    const oy = ((h >> (k * 4 + 2)) & 7) / 10 + 0.16;
    const cx = px + ox * tilePx * 0.72 + tilePx * 0.1;
    const cy = py + oy * tilePx * 0.72 + tilePx * 0.1;
    const s = tilePx * 0.14;
    if (res === 'energy_crystal') {
      ctx.fillRect(cx - s * 0.4, cy - s, s * 0.8, s * 2);
    } else {
      ctx.fillRect(cx - s * 0.6, cy - s * 0.6, s * 1.2, s * 1.2);
    }
  }
}

const reusableGlyphOpts: BuildingGlyphOptions = {
  active: false,
  status: 'idle',
  energyRatio: 0,
  tunnelMode: undefined,
  colorblind: 'none',
  aimAngle: 0,
  muzzleFlash: false,
  reducedMotion: false,
};

export class FactoryRenderer {
  private minimapBounds = { x: 0, y: 0, w: 144, h: 144 };
  public readonly particles = new ParticlePool();

  private terrainCanvas: HTMLCanvasElement | null = null;
  private cachedTerrainSeed = Number.NaN;
  private cachedTerrainSize = -1;
  private cachedTerrainLoadedCount = -1;

  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapCtx: CanvasRenderingContext2D | null = null;
  private minimapImgData: ImageData | null = null;
  private lastMinimapTimeSec = -999;

  private glowCyan: HTMLCanvasElement | null = null;
  private glowOrange: HTMLCanvasElement | null = null;

  private lastRenderTimeSec = -1;
  private prevRocketTimer = 0;
  private fxRngState = 0x9e3779b9;

  public constructor() {
    initSpriteLoader();
  }

  public dispose(): void {
    this.terrainCanvas = null;
    this.cachedTerrainSeed = Number.NaN;
    this.cachedTerrainLoadedCount = -1;
    this.minimapCanvas = null;
    this.minimapCtx = null;
    this.minimapImgData = null;
    this.glowCyan = null;
    this.glowOrange = null;
    this.particles.clear();
  }

  public spawnBurst(worldX: number, worldY: number, kind: ParticleBurstKind): void {
    this.particles.spawnBurst(worldX, worldY, kind);
  }

  private nextFxRand(): number {
    this.fxRngState = (Math.imul(this.fxRngState, 1664525) + 1013904223) >>> 0;
    return this.fxRngState / 4294967296;
  }

  public screenToWorld(
    sx: number,
    sy: number,
    viewW: number,
    viewH: number,
    cam: CameraState
  ): { x: number; y: number } {
    const tilePx = BASE_TILE_PX * cam.zoom;
    const wx = (sx - viewW * 0.5) / tilePx + cam.x;
    const wy = (sy - viewH * 0.5) / tilePx + cam.y;
    return { x: wx, y: wy };
  }

  public screenToTile(
    sx: number,
    sy: number,
    viewW: number,
    viewH: number,
    cam: CameraState
  ): { x: number; y: number } {
    const w = this.screenToWorld(sx, sy, viewW, viewH, cam);
    return { x: Math.floor(w.x), y: Math.floor(w.y) };
  }

  public hitTestMinimap(sx: number, sy: number, cam: CameraState): boolean {
    const m = this.minimapBounds;
    if (sx < m.x || sx > m.x + m.w || sy < m.y || sy > m.y + m.h) return false;
    cam.x = ((sx - m.x) / m.w) * WORLD_SIZE;
    cam.y = ((sy - m.y) / m.h) * WORLD_SIZE;
    return true;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    world: WorldState,
    cam: CameraState,
    timeSec: number,
    opts: RenderOptions
  ): void {
    initSpriteLoader();
    const dt =
      this.lastRenderTimeSec < 0
        ? 0
        : Math.max(0, Math.min(0.05, timeSec - this.lastRenderTimeSec));
    this.lastRenderTimeSec = timeSec;

    const cbMode = effectiveCbMode(opts);
    const reducedMotion = Boolean(opts.reducedMotion);
    const simAlpha = reducedMotion ? 0 : Math.max(0, Math.min(1, opts.simAlpha ?? 0));

    this.particles.update(dt, reducedMotion);

    ctx.fillStyle = '#141314';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.imageSmoothingEnabled = false;

    const tilePx = BASE_TILE_PX * cam.zoom;
    const offsetX = viewW * 0.5 - cam.x * tilePx;
    const offsetY = viewH * 0.5 - cam.y * tilePx;

    const minX = Math.max(0, Math.floor(-offsetX / tilePx) - 1);
    const maxX = Math.min(world.size - 1, Math.ceil((viewW - offsetX) / tilePx) + 1);
    const minY = Math.max(0, Math.floor(-offsetY / tilePx) - 1);
    const maxY = Math.min(world.size - 1, Math.ceil((viewH - offsetY) / tilePx) + 1);

    ctx.save();
    ctx.translate(offsetX, offsetY);

    // 1. Industrial Ash Terrain & Scrap/Ore/Crystal Patches
    this.drawTerrain(ctx, world, minX, maxX, minY, maxY, tilePx);

    // 2. Factory Buildings & Defense Structures
    this.drawBuildings(ctx, world, minX, maxX, minY, maxY, tilePx, timeSec, dt, opts, cbMode, reducedMotion);

    // 3. 3x3 Outpost Core
    this.drawOutpostCore(ctx, world, tilePx, timeSec, dt, reducedMotion);

    // 4. Sliding Belt Items & Inserter Arms
    this.drawItemsAndInserterArms(ctx, world, minX, maxX, minY, maxY, tilePx, cbMode, simAlpha);

    // 5. Playable Survivor, Hostile Enemies & Ballistic Projectiles
    this.drawEntitiesAndProjectiles(ctx, world, minX, maxX, minY, maxY, tilePx, timeSec, reducedMotion);

    // 6. Alt-Mode Recipe / Ammo Badges & Tunnel Links
    if (opts.showAltMode) {
      this.drawAltModeOverlays(ctx, world, minX, maxX, minY, maxY, tilePx, cbMode);
    }

    // 7. Power Overlay
    if (opts.showPowerOverlay) {
      this.drawPowerOverlay(ctx, world, minX, maxX, minY, maxY, tilePx);
    }

    // 8. Atmospheric Dusk/Night Tint, Suit Flashlight & Furnace Glows
    this.drawDayNightGlow(ctx, world, minX, maxX, minY, maxY, tilePx);

    // 9. Build Range, Placement Ghosts, Belt Drag & Survivor Mining Laser
    this.drawInteractionOverlays(ctx, world, tilePx, opts, cbMode);

    // 10. Pooled Particles
    this.particles.render(ctx, minX, maxX, minY, maxY, tilePx, reducedMotion);

    ctx.restore();

    // 11. Interactive Minimap + Hostile Wave Direction Indicator
    this.drawMinimap(ctx, viewW, viewH, world, cam, timeSec, opts.uiScale ?? 1);
  }

  private ensureTerrainCache(world: WorldState): boolean {
    if (typeof document === 'undefined') return false;
    const stats = getSpriteLoadStats();
    if (
      this.terrainCanvas &&
      this.cachedTerrainSeed === world.seed &&
      this.cachedTerrainSize === world.size &&
      this.cachedTerrainLoadedCount === stats.loaded
    ) {
      return true;
    }

    // shortcut: terrain offscreen cache assumes WORLD_SIZE = 96 at 32px/tile (3072x3072); switch to chunked 512px tile cache if world exceeds 96x96
    const sizePx = world.size * BASE_TILE_PX;
    if (!this.terrainCanvas || this.terrainCanvas.width !== sizePx) {
      this.terrainCanvas = document.createElement('canvas');
      this.terrainCanvas.width = sizePx;
      this.terrainCanvas.height = sizePx;
    }

    const tctx = this.terrainCanvas.getContext('2d');
    if (!tctx) return false;
    tctx.imageSmoothingEnabled = false;

    tctx.fillStyle = '#333030';
    tctx.fillRect(0, 0, sizePx, sizePx);

    for (let y = 0; y < world.size; y++) {
      for (let x = 0; x < world.size; x++) {
        const px = x * BASE_TILE_PX;
        const py = y * BASE_TILE_PX;
        const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;

        const ashDrawn = drawSpriteFrame(
          tctx,
          'terrain_ash',
          hash & 3,
          px,
          py,
          BASE_TILE_PX,
          BASE_TILE_PX,
          0
        );
        if (!ashDrawn && (x + y) % 2 === 0) {
          tctx.fillStyle = '#383434';
          tctx.fillRect(px, py, BASE_TILE_PX, BASE_TILE_PX);
        }

        const res = world.resources[y * world.size + x];
        if (res === 'none') continue;
        const pal = ORE_PALETTE[res];
        const patchDrawn = drawSpriteFrame(
          tctx,
          pal.spriteKey,
          hash & 1,
          px,
          py,
          BASE_TILE_PX,
          BASE_TILE_PX,
          0
        );
        if (!patchDrawn) {
          drawOreFallbackShapes(tctx, res, px, py, BASE_TILE_PX, pal, x, y);
        }
      }
    }

    this.cachedTerrainSeed = world.seed;
    this.cachedTerrainSize = world.size;
    this.cachedTerrainLoadedCount = stats.loaded;
    return true;
  }

  private drawTerrain(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    tilePx: number
  ): void {
    if (this.ensureTerrainCache(world) && this.terrainCanvas) {
      const sx = minX * BASE_TILE_PX;
      const sy = minY * BASE_TILE_PX;
      const sw = (maxX - minX + 1) * BASE_TILE_PX;
      const sh = (maxY - minY + 1) * BASE_TILE_PX;
      if (sw > 0 && sh > 0) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          this.terrainCanvas,
          sx,
          sy,
          sw,
          sh,
          minX * tilePx,
          minY * tilePx,
          (maxX - minX + 1) * tilePx,
          (maxY - minY + 1) * tilePx
        );
      }
    }

    if (tilePx >= 20) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = minX; x <= maxX + 1; x++) {
        ctx.moveTo(x * tilePx, minY * tilePx);
        ctx.lineTo(x * tilePx, (maxY + 1) * tilePx);
      }
      for (let y = minY; y <= maxY + 1; y++) {
        ctx.moveTo(minX * tilePx, y * tilePx);
        ctx.lineTo((maxX + 1) * tilePx, y * tilePx);
      }
      ctx.stroke();
    }
  }

  private drawBuildings(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    tilePx: number,
    timeSec: number,
    dt: number,
    opts: RenderOptions,
    cbMode: ColorblindMode,
    reducedMotion: boolean
  ): void {
    const accCap = BUILDINGS.accumulator.energy_capacity_mj ?? 180;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (isHubTile(x, y)) continue;
        const b = getBuildingAt(world, x, y);
        if (!b) continue;

        const px = x * tilePx;
        const py = y * tilePx;
        const isWorking = b.status === 'working';

        reusableGlyphOpts.active = isWorking;
        reusableGlyphOpts.status = b.status;
        reusableGlyphOpts.energyRatio = b.energyMj / accCap;
        reusableGlyphOpts.tunnelMode = b.tunnelMode;
        reusableGlyphOpts.colorblind = cbMode;
        reusableGlyphOpts.aimAngle = b.aimAngle;
        reusableGlyphOpts.muzzleFlash = b.muzzleTimer > 0;
        reusableGlyphOpts.reducedMotion = reducedMotion;

        drawBuildingGlyph(ctx, b.type, b.dir, px, py, tilePx, timeSec, reusableGlyphOpts);

        // Industrial sparks/smoke on active machines
        if (!reducedMotion && dt > 0 && isWorking) {
          if (b.type === 'smelter' || b.type === 'generator') {
            if (this.nextFxRand() < dt * 1.3) {
              this.particles.spawnBurst(x + 0.5, y + 0.4, 'ember');
            }
          } else if (isMinerType(b.type)) {
            if (this.nextFxRand() < dt * 1.6) {
              const res = world.resources[tileIndex(x, y)];
              this.particles.spawnBurst(x + 0.5, y + 0.5, 'ore_chip', oreParticleColorIdx(res));
            }
          } else if (b.type === 'assembler') {
            if (this.nextFxRand() < dt * 1.2) {
              this.particles.spawnBurst(x + 0.5, y + 0.5, 'spark', PARTICLE_COLOR_INDEX.cyan);
            }
          }
        }

        // Craft / extraction progress bar
        if (tilePx >= 22 && (isProcessorType(b.type) || isMinerType(b.type)) && b.craftProgress > 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillRect(px + tilePx * 0.14, py + tilePx * 0.84, tilePx * 0.72, tilePx * 0.09);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(
            px + tilePx * 0.14,
            py + tilePx * 0.84,
            tilePx * 0.72 * Math.min(1, b.craftProgress),
            tilePx * 0.09
          );
        }

        // Structural HP bar if damaged
        if (b.hp < b.maxHp) {
          const ratio = Math.max(0, b.hp / b.maxHp);
          ctx.fillStyle = 'rgba(0,0,0,0.78)';
          ctx.fillRect(px + 2, py - 5, tilePx - 4, 4);
          ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
          ctx.fillRect(px + 2, py - 5, (tilePx - 4) * ratio, 4);
        }

        // Selected building highlight + Turret range ring
        if (opts.selectedBuildingId === b.id) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = Math.max(2, tilePx * 0.06);
          ctx.strokeRect(px + 1, py + 1, tilePx - 2, tilePx - 2);

          if (b.type === 'turret') {
            const rPx = (BUILDINGS.turret.range ?? 7.5) * tilePx;
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(px + tilePx * 0.5, py + tilePx * 0.5, rPx, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    }
  }

  private drawOutpostCore(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    tilePx: number,
    timeSec: number,
    dt: number,
    reducedMotion: boolean
  ): void {
    const hx = HUB_ORIGIN * tilePx;
    const hy = HUB_ORIGIN * tilePx;
    const size = HUB_SIZE * tilePx;

    const coreSprite = getLoadedSprite('machine_outpost_core');
    const frameIdx =
      coreSprite && !reducedMotion
        ? Math.floor(timeSec * (coreSprite.meta.fps ?? 4)) % coreSprite.meta.frames
        : 0;

    const drawn = drawSpriteFrame(ctx, 'machine_outpost_core', frameIdx, hx, hy, size, size, 0);
    if (!drawn) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(2, tilePx * 0.08);
      ctx.fillRect(hx + 2, hy + 2, size - 4, size - 4);
      ctx.strokeRect(hx + 2, hy + 2, size - 4, size - 4);
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(hx + size * 0.5, hy + size * 0.5, size * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Core HP bar when under attack or damaged
    const core = world.buildings[1];
    if (core && core.hp < core.maxHp) {
      const ratio = Math.max(0, core.hp / core.maxHp);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.fillRect(hx + 4, hy - 9, size - 8, 6);
      ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(hx + 4, hy - 9, (size - 8) * ratio, 6);
    }

    // Sector Milestone stabilization pulse VFX
    if (!reducedMotion && world.rocketTimer > 0) {
      const hubCenter = HUB_ORIGIN + HUB_SIZE * 0.5;
      if (this.prevRocketTimer <= 0) {
        this.particles.spawnBurst(hubCenter, hubCenter, 'shockwave');
      }
      if (dt > 0 && this.nextFxRand() < dt * 8) {
        this.particles.spawnBurst(hubCenter, hubCenter, 'hub_pulse');
      }
    }
    this.prevRocketTimer = world.rocketTimer;
  }

  private drawItemsAndInserterArms(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    tilePx: number,
    cbMode: ColorblindMode,
    simAlpha: number
  ): void {
    const itemSize = Math.max(10, tilePx * 0.54);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const b = getBuildingAt(world, x, y);
        if (!b) continue;

        if (isBeltType(b.type) || b.type === 'splitter' || b.type === 'merger') {
          if (b.slots.length === 0) continue;
          const speed = BUILDINGS[b.type].speed ?? 2.2;
          const dxOut = DIR_DX[b.dir];
          const dyOut = DIR_DY[b.dir];

          for (let s = b.slots.length - 1; s >= 0; s--) {
            const slot = b.slots[s];
            const interp = Math.min(1, slot.progress + speed * DT * simAlpha);
            const fromDir = slot.sourceDir ?? oppositeDir(b.dir);
            const startX = x + 0.5 + DIR_DX[fromDir] * 0.45;
            const startY = y + 0.5 + DIR_DY[fromDir] * 0.45;
            const midX = x + 0.5;
            const midY = y + 0.5;
            const endX = x + 0.5 + dxOut * 0.48;
            const endY = y + 0.5 + dyOut * 0.48;

            let wx: number;
            let wy: number;
            if (interp < 0.5) {
              const t = interp * 2;
              wx = startX + (midX - startX) * t;
              wy = startY + (midY - startY) * t;
            } else {
              const t = (interp - 0.5) * 2;
              wx = midX + (endX - midX) * t;
              wy = midY + (endY - midY) * t;
            }
            drawItemIcon(ctx, slot.item, wx * tilePx, wy * tilePx, itemSize, cbMode);
          }
          continue;
        }

        if (b.type === 'inserter') {
          const cx = (x + 0.5) * tilePx;
          const cy = (y + 0.5) * tilePx;
          const t = b.inserterProgress;
          const dirX = DIR_DX[b.dir];
          const dirY = DIR_DY[b.dir];
          const reach = (t - 0.5) * 1.45 * tilePx;
          const tipX = cx + dirX * reach;
          const tipY = cy + dirY * reach;

          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = Math.max(2, tilePx * 0.1);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();

          if (b.inserterItem) {
            drawItemIcon(ctx, b.inserterItem, tipX, tipY, itemSize * 0.9, cbMode);
          }
        }
      }
    }
  }

  private drawEntitiesAndProjectiles(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    tilePx: number,
    timeSec: number,
    reducedMotion: boolean
  ): void {
    // 1. Hostile Enemies
    for (let i = 0; i < world.enemies.length; i++) {
      const e = world.enemies[i];
      if (e.x < minX - 1 || e.x > maxX + 2 || e.y < minY - 1 || e.y > maxY + 2) continue;
      const ex = e.x * tilePx;
      const ey = e.y * tilePx;
      const scale = e.type === 'drone_heavy' ? 1.28 : 1.05;
      const sizePx = tilePx * scale;

      drawTopDownEntity(
        ctx,
        e.type,
        ex,
        ey,
        sizePx,
        e.facingAngle,
        timeSec,
        !reducedMotion,
        e.hitFlash > 0
      );

      if (e.hp < e.maxHp) {
        const bw = tilePx * 0.85;
        const ratio = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(ex - bw * 0.5, ey - sizePx * 0.55, bw, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(ex - bw * 0.5, ey - sizePx * 0.55, bw * ratio, 4);
      }
    }

    // 2. Playable Survivor Avatar
    const p = world.player;
    const px = p.x * tilePx;
    const py = p.y * tilePx;

    if (p.moveTarget) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(p.moveTarget.x * tilePx, p.moveTarget.y * tilePx);
      ctx.stroke();
      ctx.restore();
    }

    if (p.respawnTimer <= 0) {
      const isMoving = Math.hypot(p.vx, p.vy) > 0.2;
      drawTopDownEntity(
        ctx,
        'survivor',
        px,
        py,
        tilePx * 1.12,
        p.facingAngle,
        timeSec,
        isMoving && !reducedMotion,
        p.hurtTimer > 0.12
      );
    } else {
      // Respawn hologram ring
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, tilePx * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Ballistic & Plasma Projectiles
    for (let i = 0; i < world.projectiles.length; i++) {
      const pr = world.projectiles[i];
      const x1 = pr.x * tilePx;
      const y1 = pr.y * tilePx;
      const x0 = (pr.x - pr.vx * 0.028) * tilePx;
      const y0 = (pr.y - pr.vy * 0.028) * tilePx;

      ctx.strokeStyle = pr.color;
      ctx.lineWidth = Math.max(2, tilePx * 0.09);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }

  private drawAltModeOverlays(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    tilePx: number,
    cbMode: ColorblindMode
  ): void {
    if (tilePx < 20) return;
    const badgeSize = Math.max(12, tilePx * 0.44);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const b = getBuildingAt(world, x, y);
        if (!b) continue;
        const cx = (x + 0.5) * tilePx;
        const cy = (y + 0.5) * tilePx;

        if (isProcessorType(b.type)) {
          const rId = b.recipeId !== 'auto' ? b.recipeId : b.lockedRecipeId;
          const rec = rId ? RECIPES[rId] : undefined;
          const outItem = rec?.outputs[0]?.item;
          if (outItem) {
            ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
            ctx.beginPath();
            ctx.arc(cx, cy, badgeSize * 0.62, 0, Math.PI * 2);
            ctx.fill();
            drawItemIcon(ctx, outItem, cx, cy, badgeSize, cbMode);
          }
          continue;
        }

        if (b.type === 'turret') {
          const ammo = (b.inputBuffer.ammo_round ?? 0) + (b.inputBuffer.piercing_ammo ?? 0);
          if (ammo <= 0 && b.energyMj <= 0) {
            // Clear NO AMMO warning badge
            ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
            ctx.fillRect(cx - tilePx * 0.36, cy - tilePx * 0.18, tilePx * 0.72, tilePx * 0.34);
            ctx.fillStyle = '#fde047';
            ctx.font = getMonoFont(Math.max(8, Math.round(tilePx * 0.24)));
            ctx.textAlign = 'center';
            ctx.fillText('AMMO!', cx, cy + tilePx * 0.08);
          } else if (tilePx >= 26) {
            const icon: ItemId = (b.inputBuffer.piercing_ammo ?? 0) > 0 ? 'piercing_ammo' : 'ammo_round';
            drawItemIcon(ctx, icon, cx - tilePx * 0.24, cy + tilePx * 0.26, badgeSize * 0.72, cbMode);
          }
          continue;
        }

        if (b.type === 'tunnel' && b.tunnelMode === 'entrance' && b.pairedId) {
          const exit = world.buildings[b.pairedId];
          if (exit) {
            ctx.save();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.setLineDash(TUNNEL_DASH);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo((exit.x + 0.5) * tilePx, (exit.y + 0.5) * tilePx);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }
  }

  private drawPowerOverlay(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    tilePx: number
  ): void {
    const hubCx = (HUB_ORIGIN + HUB_SIZE * 0.5) * tilePx;
    const hubCy = (HUB_ORIGIN + HUB_SIZE * 0.5) * tilePx;
    ctx.save();
    ctx.strokeStyle = world.power.satisfaction >= 0.99 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 1.5;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (isHubTile(x, y)) continue;
        const b = getBuildingAt(world, x, y);
        if (!b) continue;
        const def = BUILDINGS[b.type];
        if (def.power_mw <= 0 && def.generates_mw <= 0 && b.type !== 'accumulator') continue;

        const bx = (x + 0.5) * tilePx;
        const by = (y + 0.5) * tilePx;
        ctx.beginPath();
        ctx.moveTo(hubCx, hubCy);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private ensureGlowSprites(): void {
    if (typeof document === 'undefined' || (this.glowCyan && this.glowOrange)) return;
    const makeGlow = (rgbaInner: string, rgbaOuter: string): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = GLOW_TEX_SIZE;
      c.height = GLOW_TEX_SIZE;
      const gctx = c.getContext('2d');
      if (gctx) {
        const half = GLOW_TEX_SIZE * 0.5;
        const grad = gctx.createRadialGradient(half, half, 2, half, half, half);
        grad.addColorStop(0, rgbaInner);
        grad.addColorStop(0.5, rgbaOuter);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        gctx.fillStyle = grad;
        gctx.fillRect(0, 0, GLOW_TEX_SIZE, GLOW_TEX_SIZE);
      }
      return c;
    };
    this.glowCyan = makeGlow('rgba(56, 189, 248, 0.45)', 'rgba(14, 116, 144, 0.14)');
    this.glowOrange = makeGlow('rgba(251, 146, 60, 0.48)', 'rgba(194, 65, 12, 0.15)');
  }

  private drawDayNightGlow(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    tilePx: number
  ): void {
    const t = world.dayTime;
    let darkness = 0;
    if (t >= NIGHT_START_FRACTION) {
      darkness = 0.46;
    } else if (t >= DAY_END_FRACTION) {
      darkness = ((t - DAY_END_FRACTION) / (NIGHT_START_FRACTION - DAY_END_FRACTION)) * 0.46;
    } else if (t < 0.06) {
      darkness = ((0.06 - t) / 0.06) * 0.35;
    }

    if (darkness <= 0.02) return;

    ctx.fillStyle = `rgba(6, 10, 20, ${darkness.toFixed(3)})`;
    ctx.fillRect(
      minX * tilePx,
      minY * tilePx,
      (maxX - minX + 1) * tilePx,
      (maxY - minY + 1) * tilePx
    );

    this.ensureGlowSprites();
    if (!this.glowCyan || !this.glowOrange) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Outpost Core beacon + Survivor suit flashlight
    const coreR = tilePx * 7.5;
    ctx.drawImage(
      this.glowCyan,
      (HUB_ORIGIN + HUB_SIZE * 0.5) * tilePx - coreR,
      (HUB_ORIGIN + HUB_SIZE * 0.5) * tilePx - coreR,
      coreR * 2,
      coreR * 2
    );

    const pR = tilePx * 5.2;
    ctx.drawImage(
      this.glowCyan,
      world.player.x * tilePx - pR,
      world.player.y * tilePx - pR,
      pR * 2,
      pR * 2
    );

    // Active furnaces, generators, and turrets
    const mR = tilePx * 2.4;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const b = getBuildingAt(world, x, y);
        if (!b || b.status !== 'working') continue;
        if (b.type === 'smelter' || b.type === 'generator') {
          ctx.drawImage(this.glowOrange, (x + 0.5) * tilePx - mR, (y + 0.5) * tilePx - mR, mR * 2, mR * 2);
        } else if (b.type === 'assembler' || b.type === 'research_lab') {
          ctx.drawImage(this.glowCyan, (x + 0.5) * tilePx - mR, (y + 0.5) * tilePx - mR, mR * 2, mR * 2);
        }
      }
    }

    ctx.restore();
  }

  private drawInteractionOverlays(
    ctx: CanvasRenderingContext2D,
    world: WorldState,
    tilePx: number,
    opts: RenderOptions,
    cbMode: ColorblindMode
  ): void {
    const p = world.player;

    // Subtle Survivor reach ring when holding a building tool or mining laser
    if (opts.selectedTool !== 'cursor') {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(p.x * tilePx, p.y * tilePx, PLAYER_INTERACT_RANGE * tilePx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active mining laser beam from Survivor to mined resource deposit!
    if (opts.mineBeam && opts.mineBeam.timer > 0) {
      const tx = (opts.mineBeam.tx + 0.5) * tilePx;
      const ty = (opts.mineBeam.ty + 0.5) * tilePx;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(2.5, tilePx * 0.11);
      ctx.beginPath();
      ctx.moveTo(p.x * tilePx, p.y * tilePx);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(tx, ty, tilePx * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Belt drag path preview
    if (opts.dragPath.length > 0 && isBeltType(opts.selectedTool as BuildingId)) {
      const bType = opts.selectedTool as BuildingId;
      ctx.save();
      ctx.globalAlpha = 0.68;
      for (let i = 0; i < opts.dragPath.length; i++) {
        const step = opts.dragPath[i];
        drawBuildingGlyph(ctx, bType, step.dir, step.x * tilePx, step.y * tilePx, tilePx, 0, {
          colorblind: cbMode,
        });
      }
      ctx.restore();
      return;
    }

    const hover = opts.hoverTile;
    if (!hover || !inBounds(hover.x, hover.y)) return;

    if (opts.selectedTool === 'bp_copy' && opts.copyStart) {
      const x0 = Math.min(opts.copyStart.x, hover.x) * tilePx;
      const y0 = Math.min(opts.copyStart.y, hover.y) * tilePx;
      const w = (Math.abs(hover.x - opts.copyStart.x) + 1) * tilePx;
      const h = (Math.abs(hover.y - opts.copyStart.y) + 1) * tilePx;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeRect(x0, y0, w, h);
      return;
    }

    if (opts.selectedTool === 'bp_stamp' && opts.activeBlueprint) {
      ctx.save();
      ctx.globalAlpha = 0.62;
      for (let i = 0; i < opts.activeBlueprint.entries.length; i++) {
        const e = opts.activeBlueprint.entries[i];
        const gx = hover.x + e.dx;
        const gy = hover.y + e.dy;
        if (!inBounds(gx, gy)) continue;
        drawBuildingGlyph(ctx, e.type, e.dir, gx * tilePx, gy * tilePx, tilePx, 0, {
          colorblind: cbMode,
        });
      }
      ctx.restore();
      return;
    }

    if (opts.selectedTool in BUILDINGS) {
      const bType = opts.selectedTool as BuildingId;
      const check = canPlaceBuilding(world, bType, hover.x, hover.y);
      const inReach =
        Math.hypot(hover.x + 0.5 - p.x, hover.y + 0.5 - p.y) <= PLAYER_INTERACT_RANGE + 0.5;
      const gx = hover.x * tilePx;
      const gy = hover.y * tilePx;

      ctx.save();
      ctx.globalAlpha = 0.65;
      drawBuildingGlyph(ctx, bType, opts.toolDir, gx, gy, tilePx, 0, { colorblind: cbMode });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = !check.ok ? '#ef4444' : inReach ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx + 1, gy + 1, tilePx - 2, tilePx - 2);

      if (bType === 'turret') {
        const rPx = (BUILDINGS.turret.range ?? 7.5) * tilePx;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(gx + tilePx * 0.5, gy + tilePx * 0.5, rPx, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.strokeStyle = statusColor('working', cbMode);
      ctx.globalAlpha = 0.38;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hover.x * tilePx + 1, hover.y * tilePx + 1, tilePx - 2, tilePx - 2);
      ctx.globalAlpha = 1;
    }
  }

  private drawMinimap(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    world: WorldState,
    cam: CameraState,
    timeSec: number,
    uiScale: number
  ): void {
    if (typeof document === 'undefined' || viewW < 520 || viewH < 420) {
      this.minimapBounds = { x: -999, y: -999, w: 0, h: 0 };
      return;
    }

    const size = Math.round(136 * Math.min(1.2, uiScale));
    const mx = viewW - size - 14;
    const my = 62;
    this.minimapBounds = { x: mx, y: my, w: size, h: size };

    if (!this.minimapCanvas || this.minimapCanvas.width !== WORLD_SIZE) {
      this.minimapCanvas = document.createElement('canvas');
      this.minimapCanvas.width = WORLD_SIZE;
      this.minimapCanvas.height = WORLD_SIZE;
      this.minimapCtx = this.minimapCanvas.getContext('2d');
      this.minimapImgData = this.minimapCtx?.createImageData(WORLD_SIZE, WORLD_SIZE) ?? null;
    }

    if (this.minimapCtx && this.minimapImgData && timeSec - this.lastMinimapTimeSec >= 0.25) {
      this.lastMinimapTimeSec = timeSec;
      const data = this.minimapImgData.data;
      for (let i = 0; i < world.size * world.size; i++) {
        const off = i * 4;
        const gid = world.grid[i];
        if (gid === 1) {
          data[off] = 56;
          data[off + 1] = 189;
          data[off + 2] = 248;
          data[off + 3] = 255;
        } else if (gid > 1) {
          const b = world.buildings[gid];
          if (b?.type === 'turret') {
            data[off] = 245;
            data[off + 1] = 158;
            data[off + 2] = 11;
          } else {
            data[off] = 148;
            data[off + 1] = 163;
            data[off + 2] = 184;
          }
          data[off + 3] = 255;
        } else {
          const res = world.resources[i];
          if (res !== 'none') {
            const rgb = ORE_PALETTE[res].rgb;
            data[off] = rgb[0];
            data[off + 1] = rgb[1];
            data[off + 2] = rgb[2];
            data[off + 3] = 255;
          } else {
            data[off] = 34;
            data[off + 1] = 32;
            data[off + 2] = 33;
            data[off + 3] = 255;
          }
        }
      }
      this.minimapCtx.putImageData(this.minimapImgData, 0, 0);
    }

    ctx.save();
    ctx.fillStyle = 'rgba(12, 15, 20, 0.92)';
    ctx.strokeStyle = world.wave.waveActive ? '#ef4444' : '#475569';
    ctx.lineWidth = 2;
    ctx.fillRect(mx - 2, my - 2, size + 4, size + 4);
    ctx.strokeRect(mx - 2, my - 2, size + 4, size + 4);

    if (this.minimapCanvas) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.minimapCanvas, mx, my, size, size);
    }

    const scale = size / WORLD_SIZE;

    // Live enemy blips
    ctx.fillStyle = '#ef4444';
    for (let i = 0; i < world.enemies.length; i++) {
      const e = world.enemies[i];
      ctx.fillRect(mx + e.x * scale - 1.5, my + e.y * scale - 1.5, 3, 3);
    }

    // Dusk / Night incoming wave edge highlight
    if (world.wave.duskWarningIssued || world.wave.waveActive) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.65)';
      const edge = world.wave.spawnEdge;
      if (edge === 0) ctx.fillRect(mx, my, size, 4);
      else if (edge === 1) ctx.fillRect(mx + size - 4, my, 4, size);
      else if (edge === 2) ctx.fillRect(mx, my + size - 4, size, 4);
      else ctx.fillRect(mx, my, 4, size);
    }

    // Player marker
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(mx + world.player.x * scale, my + world.player.y * scale, 3, 0, Math.PI * 2);
    ctx.fill();

    // Camera viewport box
    const tilePx = BASE_TILE_PX * cam.zoom;
    const visW = (viewW / tilePx) * scale;
    const visH = (viewH / tilePx) * scale;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.max(mx, mx + cam.x * scale - visW * 0.5),
      Math.max(my, my + cam.y * scale - visH * 0.5),
      Math.min(size, visW),
      Math.min(size, visH)
    );

    ctx.restore();
  }
}
