/**
 * Asynchronous pixel-art sprite sheet loader with relative base-URL resolution
 * and zero-crash fallback contract for Canvas 2D rendering.
 */

export interface SpriteSheetMeta {
  key: string;
  path: string;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  fps?: number;
  tileSpan?: number;
}

export interface LoadedSpriteSheet {
  meta: SpriteSheetMeta;
  image: HTMLImageElement;
  ready: boolean;
  failed: boolean;
}

const spriteRegistry = new Map<string, LoadedSpriteSheet>();
let preloadStarted = false;

export function resolveAssetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  let base = './';
  try {
    const envBase = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL;
    if (typeof envBase === 'string' && envBase.length > 0) {
      base = envBase.endsWith('/') ? envBase : `${envBase}/`;
    }
  } catch {
    base = './';
  }
  return `${base}${clean}`;
}

export const SCRAPLINE_SPRITE_CATALOG: readonly SpriteSheetMeta[] = [
  // Terrain (32x32 base cells)
  { key: 'terrain_ash', path: 'sprites/terrain/ash_ground.png', frameWidth: 32, frameHeight: 32, frames: 4 },
  { key: 'terrain_scrap', path: 'sprites/terrain/scrap_patch.png', frameWidth: 32, frameHeight: 32, frames: 2 },
  { key: 'terrain_iron', path: 'sprites/terrain/iron_vein.png', frameWidth: 32, frameHeight: 32, frames: 2 },
  { key: 'terrain_coal', path: 'sprites/terrain/coal_vein.png', frameWidth: 32, frameHeight: 32, frames: 2 },
  { key: 'terrain_crystal', path: 'sprites/terrain/crystal_vein.png', frameWidth: 32, frameHeight: 32, frames: 2 },

  // Machines
  { key: 'machine_outpost_core', path: 'sprites/machines/outpost_core.png', frameWidth: 96, frameHeight: 96, frames: 4, fps: 4, tileSpan: 3 },
  { key: 'machine_belt_mk1', path: 'sprites/machines/conveyor.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 10 },
  { key: 'machine_belt_mk2', path: 'sprites/machines/conveyor_mk2.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 16 },
  { key: 'machine_miner', path: 'sprites/machines/miner.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 8 },
  { key: 'machine_miner_mk2', path: 'sprites/machines/miner_mk2.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 12 },
  { key: 'machine_smelter', path: 'sprites/machines/smelter.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 6 },
  { key: 'machine_assembler', path: 'sprites/machines/assembler.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 8 },
  { key: 'machine_generator', path: 'sprites/machines/generator.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 8 },
  { key: 'machine_accumulator', path: 'sprites/machines/accumulator.png', frameWidth: 32, frameHeight: 32, frames: 2, fps: 3 },
  { key: 'machine_storage', path: 'sprites/machines/storage.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'machine_turret_base', path: 'sprites/machines/turret_base.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'machine_turret_head', path: 'sprites/machines/turret_head.png', frameWidth: 32, frameHeight: 32, frames: 2, fps: 10 },
  { key: 'machine_wall', path: 'sprites/machines/wall.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'machine_splitter', path: 'sprites/machines/splitter.png', frameWidth: 32, frameHeight: 32, frames: 2, fps: 6 },
  { key: 'machine_merger', path: 'sprites/machines/merger.png', frameWidth: 32, frameHeight: 32, frames: 2, fps: 6 },
  { key: 'machine_tunnel', path: 'sprites/machines/tunnel.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'machine_inserter', path: 'sprites/machines/inserter.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'machine_research_lab', path: 'sprites/machines/research_lab.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 6 },

  // Top-Down Entities
  { key: 'entity_survivor', path: 'sprites/entities/survivor.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 8 },
  { key: 'entity_drone_scout', path: 'sprites/entities/drone_scout.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 12 },
  { key: 'entity_scrap_crawler', path: 'sprites/entities/scrap_crawler.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 10 },
  { key: 'entity_drone_heavy', path: 'sprites/entities/drone_heavy.png', frameWidth: 32, frameHeight: 32, frames: 4, fps: 8 },

  // Resource & Crafted Items
  { key: 'item_scrap', path: 'sprites/items/scrap.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_iron_ore', path: 'sprites/items/iron_ore.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_coal', path: 'sprites/items/coal.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_energy_crystal', path: 'sprites/items/energy_crystal.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_iron_plate', path: 'sprites/items/iron_plate.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_steel_plate', path: 'sprites/items/steel_plate.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_iron_gear', path: 'sprites/items/iron_gear.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_scrap_wire', path: 'sprites/items/scrap_wire.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_circuit', path: 'sprites/items/circuit.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_ammo_round', path: 'sprites/items/ammo_round.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_piercing_ammo', path: 'sprites/items/piercing_ammo.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_repair_kit', path: 'sprites/items/repair_kit.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_power_cell', path: 'sprites/items/power_cell.png', frameWidth: 32, frameHeight: 32, frames: 1 },
  { key: 'item_defense_core', path: 'sprites/items/defense_core.png', frameWidth: 32, frameHeight: 32, frames: 1 },
];

export function initSpriteLoader(onAnyLoaded?: () => void): void {
  if (preloadStarted || typeof Image === 'undefined') return;
  preloadStarted = true;

  for (let i = 0; i < SCRAPLINE_SPRITE_CATALOG.length; i++) {
    const meta = SCRAPLINE_SPRITE_CATALOG[i];
    const img = new Image();
    const entry: LoadedSpriteSheet = {
      meta,
      image: img,
      ready: false,
      failed: false,
    };
    spriteRegistry.set(meta.key, entry);

    img.onload = () => {
      entry.ready = img.naturalWidth > 0 && img.naturalHeight > 0;
      if (entry.ready && onAnyLoaded) onAnyLoaded();
    };
    img.onerror = () => {
      entry.failed = true;
    };
    img.src = resolveAssetUrl(meta.path);
  }
}

export function getLoadedSprite(key: string): LoadedSpriteSheet | null {
  const entry = spriteRegistry.get(key);
  if (!entry || !entry.ready || entry.failed) return null;
  return entry;
}

export function getSpriteLoadStats(): { total: number; loaded: number; failed: number } {
  let loaded = 0;
  let failed = 0;
  for (const entry of spriteRegistry.values()) {
    if (entry.ready) loaded++;
    else if (entry.failed) failed++;
  }
  return { total: SCRAPLINE_SPRITE_CATALOG.length, loaded, failed };
}

/**
 * Draws a single frame from a loaded pixel-art sprite sheet with optional 90°/free rotation.
 * Returns `true` if drawn, or `false` so the caller can render its clean geometric fallback.
 */
export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  key: string,
  frameIndex: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  rotationRad = 0
): boolean {
  const entry = getLoadedSprite(key);
  if (!entry) return false;

  const { frameWidth, frameHeight, frames } = entry.meta;
  const col = ((frameIndex % frames) + frames) % frames;
  const sx = col * frameWidth;
  const sy = 0;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  if (Math.abs(rotationRad) > 1e-4) {
    ctx.save();
    ctx.translate(dx + dw * 0.5, dy + dh * 0.5);
    ctx.rotate(rotationRad);
    ctx.drawImage(
      entry.image,
      sx,
      sy,
      frameWidth,
      frameHeight,
      -dw * 0.5,
      -dh * 0.5,
      dw,
      dh
    );
    ctx.restore();
  } else {
    ctx.drawImage(entry.image, sx, sy, frameWidth, frameHeight, dx, dy, dw, dh);
  }

  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}
