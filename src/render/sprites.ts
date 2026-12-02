/**
 * Unified SpriteForge pixel-art sprite renderer with clean Canvas 2D geometric fallbacks,
 * HUD icon dataURL caching, status LEDs, and complete `?scene=figures` asset gallery.
 */
import { BUILDING_IDS, BUILDINGS, ENEMY_IDS, ITEM_IDS, ITEMS } from '../core/data';
import type {
  BuildingId,
  BuildingStatus,
  Direction,
  EnemyId,
  ItemId,
} from '../core/types';
import {
  drawSpriteFrame,
  getLoadedSprite,
  initSpriteLoader,
} from './spriteLoader';

export type ColorblindMode = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

export interface BuildingGlyphOptions {
  active?: boolean;
  status?: BuildingStatus;
  energyRatio?: number;
  tunnelMode?: 'entrance' | 'exit';
  colorblind?: boolean | ColorblindMode;
  entryDir?: Direction;
  aimAngle?: number;
  muzzleFlash?: boolean;
  reducedMotion?: boolean;
}

export interface FiguresGalleryLabels {
  title?: string;
  itemsHeading?: string;
  buildingsHeading?: string;
  entitiesHeading?: string;
  terrainHeading?: string;
  items?: Partial<Record<ItemId, string>>;
  buildings?: Partial<Record<BuildingId, string | { name: string }>>;
  entities?: Partial<Record<EnemyId | 'survivor', string>>;
  reducedMotion?: boolean;
}

const MAX_ICON_CACHE = 256;
const itemIconCache = new Map<string, string>();
const buildingIconCache = new Map<string, string>();

export function resolveColorblindMode(cb?: boolean | ColorblindMode): ColorblindMode {
  if (!cb || cb === 'none') return 'none';
  if (cb === true) return 'deuteranopia';
  return cb;
}

export function clearIconCaches(): void {
  itemIconCache.clear();
  buildingIconCache.clear();
}

function cacheSet(cache: Map<string, string>, key: string, val: string): void {
  // shortcut: 256-entry FIFO dataURL cache cap; switch to LRU if dynamic skinning is added
  if (cache.size >= MAX_ICON_CACHE) {
    const first = cache.keys().next();
    if (!first.done) cache.delete(first.value);
  }
  cache.set(key, val);
}

export function statusColor(
  status: BuildingStatus,
  colorblind: boolean | ColorblindMode = false
): string {
  const mode = resolveColorblindMode(colorblind);
  if (mode === 'tritanopia') {
    switch (status) {
      case 'working':
        return '#10b981';
      case 'idle':
        return '#f472b6';
      case 'no_power':
        return '#ef4444';
      case 'input_starved':
        return '#fb7185';
      case 'output_full':
        return '#f8fafc';
      case 'no_resource':
        return '#dc2626';
      case 'unpaired':
        return '#e879f9';
    }
  }
  if (mode === 'protanopia' || mode === 'deuteranopia') {
    switch (status) {
      case 'working':
        return '#38bdf8';
      case 'idle':
        return '#facc15';
      case 'no_power':
        return '#fb7185';
      case 'input_starved':
        return '#fb923c';
      case 'output_full':
        return '#fde047';
      case 'no_resource':
        return '#f472b6';
      case 'unpaired':
        return '#c084fc';
    }
  }
  switch (status) {
    case 'working':
      return '#22c55e';
    case 'idle':
      return '#f59e0b';
    case 'no_power':
      return '#ef4444';
    case 'input_starved':
      return '#fb923c';
    case 'output_full':
      return '#eab308';
    case 'no_resource':
      return '#ef4444';
    case 'unpaired':
      return '#a855f7';
  }
}

const BUILDING_SPRITE_KEYS: Record<BuildingId, string> = {
  belt_mk1: 'machine_belt_mk1',
  belt_mk2: 'machine_belt_mk2',
  tunnel: 'machine_tunnel',
  splitter: 'machine_splitter',
  merger: 'machine_merger',
  inserter: 'machine_inserter',
  storage: 'machine_storage',
  miner: 'machine_miner',
  miner_mk2: 'machine_miner_mk2',
  smelter: 'machine_smelter',
  assembler: 'machine_assembler',
  generator: 'machine_generator',
  accumulator: 'machine_accumulator',
  turret: 'machine_turret_base',
  wall: 'machine_wall',
  research_lab: 'machine_research_lab',
  outpost_core: 'machine_outpost_core',
};

/**
 * Draws an item icon centered at `(cx, cy)` using the SpriteForge pixel-art PNG sheet
 * when ready, or a crisp procedural vector silhouette fallback.
 */
export function drawItemIcon(
  ctx: CanvasRenderingContext2D,
  item: ItemId,
  cx: number,
  cy: number,
  size: number,
  colorblind: boolean | ColorblindMode = false
): void {
  const def = ITEMS[item];
  if (!def) return;

  const spriteKey = `item_${item}`;
  if (drawSpriteFrame(ctx, spriteKey, 0, cx - size * 0.5, cy - size * 0.5, size, size, 0)) {
    return;
  }

  // Clean procedural Canvas 2D fallback
  void colorblind;
  const r = size * 0.42;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = def.color;
  ctx.strokeStyle = def.accent;
  ctx.lineWidth = Math.max(1, size * 0.08);

  if (def.category === 'ammo') {
    ctx.fillRect(-r * 0.65, -r * 0.4, r * 0.5, r * 1.1);
    ctx.fillRect(r * 0.15, -r * 0.4, r * 0.5, r * 1.1);
    ctx.fillStyle = def.accent;
    ctx.fillRect(-r * 0.55, -r * 0.85, r * 0.3, r * 0.45);
    ctx.fillRect(r * 0.25, -r * 0.85, r * 0.3, r * 0.45);
  } else if (def.category === 'raw') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, r * 0.2);
    ctx.lineTo(-r * 0.4, -r * 0.8);
    ctx.lineTo(r * 0.5, -r * 0.7);
    ctx.lineTo(r * 0.85, r * 0.3);
    ctx.lineTo(0, r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
    ctx.strokeRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
    ctx.fillStyle = def.accent;
    ctx.fillRect(-r * 0.3, -r * 0.3, r * 0.6, r * 0.6);
  }
  ctx.restore();
}

export function drawItemFromAtlas(
  ctx: CanvasRenderingContext2D,
  item: ItemId,
  cx: number,
  cy: number,
  size: number,
  colorblind: boolean | ColorblindMode = false
): void {
  drawItemIcon(ctx, item, cx, cy, size, colorblind);
}

/**
 * Draws a building at `(px, py)` of size `tilePx` (or `size * tilePx` for Outpost Core)
 * using SpriteForge pixel-art sprites + directional rotation + status LED, with full geometric fallback.
 */
export function drawBuildingGlyph(
  ctx: CanvasRenderingContext2D,
  type: BuildingId,
  dir: Direction,
  px: number,
  py: number,
  tilePx: number,
  timeSec: number,
  opts: BuildingGlyphOptions = {}
): void {
  const active = Boolean(opts.active);
  const reducedMotion = Boolean(opts.reducedMotion);
  const rotRad =
    type === 'outpost_core' ||
    type === 'storage' ||
    type === 'wall' ||
    type === 'turret' ||
    type === 'generator' ||
    type === 'accumulator' ||
    type === 'research_lab'
      ? 0
      : (dir * Math.PI) / 2;

  if (type === 'turret') {
    const baseDrawn = drawSpriteFrame(
      ctx,
      'machine_turret_base',
      0,
      px,
      py,
      tilePx,
      tilePx,
      0
    );
    const headAngle = opts.aimAngle ?? (dir * Math.PI) / 2 - Math.PI * 0.5;
    const headFrame = opts.muzzleFlash ? 1 : 0;
    const headDrawn = drawSpriteFrame(
      ctx,
      'machine_turret_head',
      headFrame,
      px,
      py,
      tilePx,
      tilePx,
      headAngle
    );
    if (!baseDrawn || !headDrawn) {
      drawGeometricBuildingFallback(ctx, type, dir, px, py, tilePx, headAngle);
    }
  } else {
    const key = BUILDING_SPRITE_KEYS[type];
    const sprite = getLoadedSprite(key);
    let frameIdx = 0;
    if (sprite && sprite.meta.frames > 1 && (active || type === 'belt_mk1' || type === 'belt_mk2' || type === 'outpost_core')) {
      const fps = sprite.meta.fps ?? 8;
      frameIdx = reducedMotion ? 0 : Math.floor(timeSec * fps) % sprite.meta.frames;
    }

    const drawn = drawSpriteFrame(ctx, key, frameIdx, px, py, tilePx, tilePx, rotRad);
    if (!drawn) {
      drawGeometricBuildingFallback(ctx, type, dir, px, py, tilePx);
    }
  }

  // Crisp status LED pip on non-belt/wall structures
  if (
    opts.status &&
    type !== 'belt_mk1' &&
    type !== 'belt_mk2' &&
    type !== 'wall' &&
    type !== 'outpost_core' &&
    tilePx >= 20
  ) {
    const ledR = Math.max(2, tilePx * 0.085);
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(px + tilePx - ledR * 1.9, py + ledR * 1.9, ledR + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = statusColor(opts.status, opts.colorblind);
    ctx.beginPath();
    ctx.arc(px + tilePx - ledR * 1.9, py + ledR * 1.9, ledR, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGeometricBuildingFallback(
  ctx: CanvasRenderingContext2D,
  type: BuildingId,
  dir: Direction,
  px: number,
  py: number,
  tilePx: number,
  aimAngle = 0
): void {
  ctx.save();
  ctx.translate(px + tilePx * 0.5, py + tilePx * 0.5);
  const half = tilePx * 0.44;

  if (type === 'belt_mk1' || type === 'belt_mk2') {
    ctx.rotate((dir * Math.PI) / 2);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-half * 0.72, -half, half * 1.44, half * 2);
    ctx.strokeStyle = type === 'belt_mk2' ? '#38bdf8' : '#f59e0b';
    ctx.lineWidth = Math.max(1.5, tilePx * 0.07);
    ctx.beginPath();
    ctx.moveTo(-half * 0.35, half * 0.25);
    ctx.lineTo(0, -half * 0.3);
    ctx.lineTo(half * 0.35, half * 0.25);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.fillStyle = type === 'wall' ? '#7c3a21' : '#334155';
  ctx.strokeStyle = type === 'turret' ? '#f59e0b' : '#94a3b8';
  ctx.lineWidth = Math.max(1.5, tilePx * 0.06);
  ctx.fillRect(-half, -half, half * 2, half * 2);
  ctx.strokeRect(-half, -half, half * 2, half * 2);

  if (type === 'turret') {
    ctx.rotate(aimAngle);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, -half * 0.22, half * 0.95, half * 0.44);
  }
  ctx.restore();
}

export function drawTopDownEntity(
  ctx: CanvasRenderingContext2D,
  kind: 'survivor' | EnemyId,
  cx: number,
  cy: number,
  sizePx: number,
  facingAngle: number,
  timeSec: number,
  moving = true,
  hitFlash = false
): void {
  const key = `entity_${kind}`;
  const sprite = getLoadedSprite(key);
  const frameIdx =
    sprite && moving ? Math.floor(timeSec * (sprite.meta.fps ?? 10)) % sprite.meta.frames : 0;

  const drawn = drawSpriteFrame(
    ctx,
    key,
    frameIdx,
    cx - sizePx * 0.5,
    cy - sizePx * 0.5,
    sizePx,
    sizePx,
    facingAngle
  );

  if (!drawn) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(facingAngle);
    ctx.fillStyle = kind === 'survivor' ? '#f59e0b' : '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, sizePx * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kind === 'survivor' ? '#38bdf8' : '#fde047';
    ctx.fillRect(sizePx * 0.12, -sizePx * 0.12, sizePx * 0.28, sizePx * 0.24);
    ctx.restore();
  }

  if (hitFlash) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, sizePx * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function getItemIconDataUrl(
  item: ItemId,
  colorblind: boolean | ColorblindMode = false
): string {
  if (typeof document === 'undefined') return '';
  const mode = resolveColorblindMode(colorblind);
  const spriteReady = Boolean(getLoadedSprite(`item_${item}`));
  const cacheKey = `${item}:${mode}:${spriteReady ? 1 : 0}`;
  const hit = itemIconCache.get(cacheKey);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const cctx = c.getContext('2d');
  if (!cctx) return '';
  cctx.imageSmoothingEnabled = false;
  drawItemIcon(cctx, item, 16, 16, 32, mode);
  const url = c.toDataURL('image/png');
  cacheSet(itemIconCache, cacheKey, url);
  return url;
}

export function getBuildingIconDataUrl(
  type: BuildingId,
  colorblind: boolean | ColorblindMode = false
): string {
  if (typeof document === 'undefined') return '';
  const mode = resolveColorblindMode(colorblind);
  const spriteKey = BUILDING_SPRITE_KEYS[type];
  const spriteReady = Boolean(getLoadedSprite(spriteKey));
  const cacheKey = `${type}:${mode}:${spriteReady ? 1 : 0}`;
  const hit = buildingIconCache.get(cacheKey);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = 36;
  c.height = 36;
  const cctx = c.getContext('2d');
  if (!cctx) return '';
  cctx.imageSmoothingEnabled = false;
  drawBuildingGlyph(cctx, type, 0, 2, 2, 32, 0, {
    active: false,
    colorblind: mode,
  });
  const url = c.toDataURL('image/png');
  cacheSet(buildingIconCache, cacheKey, url);
  return url;
}

function formatIdLabel(id: string): string {
  return id
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function drawTruncatedLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
): void {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let trimmed = text;
  while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  ctx.fillText(`${trimmed}…`, x, y);
}

/**
 * Renders the complete Scrapline Pixel-Art Asset Catalog (`?scene=figures`) side by side:
 * Items, Buildings, Top-Down Entities, and Terrain Patches.
 */
export function renderFiguresGallery(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  locale: 'pt-BR' | 'en' = 'pt-BR',
  timeSec = 0,
  labels?: FiguresGalleryLabels
): void {
  initSpriteLoader();
  const isPt = locale === 'pt-BR';
  const titleText =
    labels?.title ??
    (isPt
      ? 'SCRAPLINE — Catálogo de Sprites Pixel Art (SpriteForge) & Entidades'
      : 'SCRAPLINE — SpriteForge Pixel-Art Asset & Entity Catalog');
  const reducedMotion = Boolean(labels?.reducedMotion);

  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(titleText, 24, 30);

  const cols = Math.max(3, Math.floor((width - 48) / 195));
  const cellW = Math.floor((width - 48) / cols);
  const cellH = 54;

  let cursorY = 54;

  // 1. Items (14)
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(labels?.itemsHeading ?? `${isPt ? 'ITENS & MUNIÇÕES' : 'ITEMS & AMMO'} (${ITEM_IDS.length})`, 24, cursorY);
  cursorY += 10;

  for (let i = 0; i < ITEM_IDS.length; i++) {
    const item = ITEM_IDS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 24 + col * cellW;
    const y = cursorY + row * cellH;
    ctx.fillStyle = '#161b24';
    ctx.strokeStyle = '#283244';
    ctx.fillRect(x, y, cellW - 8, cellH - 6);
    ctx.strokeRect(x, y, cellW - 8, cellH - 6);
    drawItemIcon(ctx, item, x + 24, y + 24, 32);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    drawTruncatedLabel(ctx, labels?.items?.[item] ?? formatIdLabel(item), x + 48, y + 28, cellW - 60);
  }
  cursorY += Math.ceil(ITEM_IDS.length / cols) * cellH + 18;

  // 2. Buildings (17)
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    labels?.buildingsHeading ?? `${isPt ? 'MÁQUINAS & DEFESAS' : 'MACHINES & DEFENSES'} (${BUILDING_IDS.length})`,
    24,
    cursorY
  );
  cursorY += 10;

  for (let i = 0; i < BUILDING_IDS.length; i++) {
    const bType = BUILDING_IDS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 24 + col * cellW;
    const y = cursorY + row * cellH;
    ctx.fillStyle = '#161b24';
    ctx.strokeStyle = '#283244';
    ctx.fillRect(x, y, cellW - 8, cellH - 6);
    ctx.strokeRect(x, y, cellW - 8, cellH - 6);
    drawBuildingGlyph(ctx, bType, 0, x + 6, y + 6, 36, timeSec, {
      active: true,
      status: 'working',
      reducedMotion,
    });
    const rawLabel = labels?.buildings?.[bType];
    const bLabel =
      typeof rawLabel === 'string'
        ? rawLabel
        : rawLabel?.name ?? BUILDINGS[bType]?.id ?? formatIdLabel(bType);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    drawTruncatedLabel(ctx, bLabel, x + 48, y + 28, cellW - 60);
  }
  cursorY += Math.ceil(BUILDING_IDS.length / cols) * cellH + 18;

  // 3. Top-Down Entities & Terrain Patches
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    labels?.entitiesHeading ??
      (isPt ? 'ENTIDADES TOP-DOWN & TERRENOS (9)' : 'TOP-DOWN ENTITIES & TERRAIN (9)'),
    24,
    cursorY
  );
  cursorY += 10;

  const extraEntries: Array<{ kind: 'entity' | 'terrain'; id: string; label: string }> = [
    { kind: 'entity', id: 'survivor', label: isPt ? 'Sobrevivente (Jogador)' : 'Survivor (Player)' },
    ...ENEMY_IDS.map((eid) => ({
      kind: 'entity' as const,
      id: eid,
      label: labels?.entities?.[eid] ?? formatIdLabel(eid),
    })),
    { kind: 'terrain', id: 'terrain_ash', label: isPt ? 'Chão de Cinzas' : 'Ash Ground' },
    { kind: 'terrain', id: 'terrain_scrap', label: isPt ? 'Patch de Sucata' : 'Scrap Patch' },
    { kind: 'terrain', id: 'terrain_iron', label: isPt ? 'Veio de Ferro' : 'Iron Vein' },
    { kind: 'terrain', id: 'terrain_coal', label: isPt ? 'Veio de Carvão' : 'Coal Vein' },
    { kind: 'terrain', id: 'terrain_crystal', label: isPt ? 'Cristal Energético' : 'Energy Crystal' },
  ];

  for (let i = 0; i < extraEntries.length; i++) {
    const entry = extraEntries[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 24 + col * cellW;
    const y = cursorY + row * cellH;
    ctx.fillStyle = '#161b24';
    ctx.strokeStyle = '#283244';
    ctx.fillRect(x, y, cellW - 8, cellH - 6);
    ctx.strokeRect(x, y, cellW - 8, cellH - 6);

    if (entry.kind === 'entity') {
      drawTopDownEntity(
        ctx,
        entry.id as 'survivor' | EnemyId,
        x + 24,
        y + 24,
        36,
        0,
        timeSec,
        !reducedMotion,
        false
      );
    } else {
      drawSpriteFrame(ctx, 'terrain_ash', 0, x + 8, y + 8, 32, 32, 0);
      if (entry.id !== 'terrain_ash') {
        drawSpriteFrame(ctx, entry.id, 0, x + 8, y + 8, 32, 32, 0);
      }
    }

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    drawTruncatedLabel(ctx, entry.label, x + 48, y + 28, cellW - 60);
  }
}
