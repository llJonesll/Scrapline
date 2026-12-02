/**
 * World generation (96x96 explorative grid), spatial queries, progressive player/core inventory
 * (`suit_logistics_uplink`), building placement/dismantling, and tunnel pairing.
 * Zero DOM dependencies.
 */
import {
  BUILDINGS,
  CORE_TRANSFER_RANGE,
  DEFAULT_CONFIG,
  DIR_DX,
  DIR_DY,
  HUB_ORIGIN,
  HUB_SIZE,
  ITEMS,
  RECIPES,
  TECH_BY_ID,
  TECHS,
  TILE_COUNT,
  WORLD_SIZE,
  isBeltType,
  isProcessorType,
  resourceToItemId,
} from '../core/data';
import { createRng } from '../core/rng';
import type {
  BuildingEntity,
  BuildingId,
  Direction,
  GameConfig,
  ItemId,
  ItemStack,
  PlayerState,
  RecipeDef,
  ResourceType,
  TelemetryState,
  WaveState,
  WorldState,
} from '../core/types';

export const TELEMETRY_BUCKETS = 60;
export const CLOCK_MIN = 0.5;
export const CLOCK_MAX = 2.5;

export const STARTER_PLAYER_INVENTORY: Readonly<Partial<Record<ItemId, number>>> = {
  scrap: 16,
  iron_plate: 32,
  iron_gear: 10,
  scrap_wire: 10,
  coal: 10,
  ammo_round: 16,
  repair_kit: 2,
};

export const STARTER_CORE_STOCKPILE: Readonly<Partial<Record<ItemId, number>>> = {
  iron_plate: 20,
  iron_gear: 6,
  scrap_wire: 6,
  ammo_round: 20,
  coal: 8,
};

const OUTER_PATCH_WEIGHTS: readonly ResourceType[] = [
  'energy_crystal',
  'energy_crystal',
  'energy_crystal',
  'energy_crystal',
  'coal',
  'coal',
  'coal',
  'coal',
  'coal',
  'coal',
  'iron_ore',
  'iron_ore',
  'iron_ore',
  'iron_ore',
  'iron_ore',
  'iron_ore',
  'iron_ore',
  'iron_ore',
  'scrap_pile',
  'scrap_pile',
  'scrap_pile',
  'scrap_pile',
  'scrap_pile',
  'scrap_pile',
  'scrap_pile',
  'scrap_pile',
  'scrap_pile',
  'scrap_pile',
];

export interface WorldBuildingLists {
  readonly all: readonly BuildingEntity[];
  readonly inserters: readonly BuildingEntity[];
  readonly powerNodes: readonly BuildingEntity[];
  readonly accumulators: readonly BuildingEntity[];
  readonly turrets: readonly BuildingEntity[];
}

interface WorldBuildingCache {
  all: BuildingEntity[];
  inserters: BuildingEntity[];
  powerNodes: BuildingEntity[];
  accumulators: BuildingEntity[];
  turrets: BuildingEntity[];
  dirty: boolean;
  lastNextId: number;
  lastBuildingsRef: Record<number, BuildingEntity>;
}

const worldBuildingCaches = new WeakMap<WorldState, WorldBuildingCache>();

export function markWorldBuildingsDirty(world: WorldState): void {
  const cache = worldBuildingCaches.get(world);
  if (cache) cache.dirty = true;
}

function rebuildBuildingCache(world: WorldState, cache: WorldBuildingCache): void {
  cache.all.length = 0;
  cache.inserters.length = 0;
  cache.powerNodes.length = 0;
  cache.accumulators.length = 0;
  cache.turrets.length = 0;

  for (const key in world.buildings) {
    const b = world.buildings[key as unknown as number];
    if (b) cache.all.push(b);
  }

  cache.all.sort((a, b) => a.id - b.id);

  for (let i = 0; i < cache.all.length; i++) {
    const b = cache.all[i];
    if (b.type === 'inserter') {
      cache.inserters.push(b);
    }
    if (b.type === 'turret') {
      cache.turrets.push(b);
    }
    const def = BUILDINGS[b.type];
    if (
      b.type === 'outpost_core' ||
      b.type === 'generator' ||
      b.type === 'accumulator' ||
      (def && def.power_mw > 0)
    ) {
      cache.powerNodes.push(b);
    }
    if (b.type === 'accumulator') {
      cache.accumulators.push(b);
    }
  }

  cache.dirty = false;
  cache.lastNextId = world.nextEntityId;
  cache.lastBuildingsRef = world.buildings;
}

export function getWorldBuildingLists(world: WorldState): WorldBuildingLists {
  let cache = worldBuildingCaches.get(world);
  if (!cache) {
    cache = {
      all: [],
      inserters: [],
      powerNodes: [],
      accumulators: [],
      turrets: [],
      dirty: true,
      lastNextId: -1,
      lastBuildingsRef: world.buildings,
    };
    worldBuildingCaches.set(world, cache);
  }
  if (
    cache.dirty ||
    cache.lastNextId !== world.nextEntityId ||
    cache.lastBuildingsRef !== world.buildings
  ) {
    rebuildBuildingCache(world, cache);
  }
  return cache;
}

export function createTelemetryState(): TelemetryState {
  return {
    buckets: Array.from({ length: TELEMETRY_BUCKETS }, () => ({
      produced: {},
      consumed: {},
    })),
    bucketIndex: 0,
    bucketTick: 0,
    totalsProduced: {},
    totalsConsumed: {},
  };
}

export function createInitialPlayerState(): PlayerState {
  return {
    x: HUB_ORIGIN + HUB_SIZE * 0.5,
    y: HUB_ORIGIN + HUB_SIZE + 1.5,
    vx: 0,
    vy: 0,
    facingAngle: -Math.PI * 0.5,
    hp: 100,
    maxHp: 100,
    suitEnergy: 100,
    maxSuitEnergy: 100,
    inventory: { ...STARTER_PLAYER_INVENTORY },
    moveTarget: null,
    pendingAction: null,
    attackCooldown: 0,
    mineCooldown: 0,
    hurtTimer: 0,
    respawnTimer: 0,
  };
}

export function createInitialWaveState(seed: number): WaveState {
  return {
    nightNumber: 0,
    isNight: false,
    duskWarningIssued: false,
    waveActive: false,
    spawnsRemaining: 0,
    spawnTimer: 0,
    spawnEdge: 1,
    totalKilled: 0,
    rngState: (seed ^ 0x6d2b79f5) >>> 0 || 1,
  };
}

export function createBuildingEntity(
  id: number,
  type: BuildingId,
  x: number,
  y: number,
  dir: Direction
): BuildingEntity {
  const maxHp = BUILDINGS[type]?.max_hp ?? 100;
  return {
    id,
    type,
    x,
    y,
    dir,
    hp: maxHp,
    maxHp,
    slots: [],
    tunnelQueue: [],
    splitterIndex: 0,
    mergerIndex: 0,
    inserterItem: null,
    inserterProgress: 0,
    inserterPhase: 'to_source',
    recipeId: isProcessorType(type) ? 'auto' : '',
    lockedRecipeId: null,
    craftProgress: 0,
    clock: 1.0,
    inputBuffer: {},
    outputBuffer: null,
    inventory: {},
    energyMj: 0,
    fuelTimer: 0,
    attackCooldown: 0,
    aimAngle: 0,
    muzzleTimer: 0,
    status: 'idle',
    activePowerMw: 0,
  };
}

export function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < WORLD_SIZE && y < WORLD_SIZE;
}

export function tileIndex(x: number, y: number): number {
  return y * WORLD_SIZE + x;
}

export function isHubTile(x: number, y: number): boolean {
  return (
    x >= HUB_ORIGIN &&
    x < HUB_ORIGIN + HUB_SIZE &&
    y >= HUB_ORIGIN &&
    y < HUB_ORIGIN + HUB_SIZE
  );
}

export function getBuildingAt(world: WorldState, x: number, y: number): BuildingEntity | null {
  if (!inBounds(x, y)) return null;
  const id = world.grid[tileIndex(x, y)];
  return id > 0 ? world.buildings[id] ?? null : null;
}

export function isTileWalkableForPlayer(world: WorldState, tx: number, ty: number): boolean {
  if (!inBounds(tx, ty)) return false;
  const b = getBuildingAt(world, tx, ty);
  if (!b) return true;
  // Conveyors and underground tunnel hoods allow the Survivor to walk across factory lines
  return isBeltType(b.type) || b.type === 'tunnel';
}

function paintPatch(
  resources: ResourceType[],
  cx: number,
  cy: number,
  radius: number,
  type: ResourceType,
  rng: () => number
): void {
  const r2 = radius * radius;
  const coreCenter = HUB_ORIGIN + 1;
  for (let dy = -radius - 1; dy <= radius + 1; dy++) {
    for (let dx = -radius - 1; dx <= radius + 1; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (!inBounds(x, y)) continue;
      // Keep central 11x11 plaza around Outpost Core clear for starter logistics & turrets
      if (Math.abs(x - coreCenter) <= 5 && Math.abs(y - coreCenter) <= 5) {
        continue;
      }
      const distSq = dx * dx + dy * dy;
      if (distSq <= r2 * (0.72 + rng() * 0.45)) {
        resources[tileIndex(x, y)] = type;
      }
    }
  }
}

/**
 * Generates a fresh deterministic 96x96 post-industrial sector from `seed`.
 */
export function createWorld(seed = 42026): WorldState {
  const rng = createRng(seed);
  const resources: ResourceType[] = new Array<ResourceType>(TILE_COUNT).fill('none');
  const grid = new Array<number>(TILE_COUNT).fill(0);

  const hubCenter = HUB_ORIGIN + 1;

  // Guaranteed starter patches near Outpost Core for fast manual-to-automated onboarding
  const starterPatches: Array<{ type: ResourceType; angle: number; dist: number; r: number }> = [
    { type: 'scrap_pile', angle: Math.PI * 0.85, dist: 9, r: 3.4 },
    { type: 'scrap_pile', angle: Math.PI * 0.2, dist: 10, r: 2.8 },
    { type: 'iron_ore', angle: Math.PI * 1.18, dist: 10.5, r: 3.2 },
    { type: 'coal', angle: Math.PI * 1.62, dist: 11, r: 3.0 },
    { type: 'energy_crystal', angle: Math.PI * 0.52, dist: 14, r: 2.6 },
  ];

  for (const s of starterPatches) {
    const jitter = (rng() - 0.5) * 0.28;
    const cx = Math.round(hubCenter + Math.cos(s.angle + jitter) * s.dist);
    const cy = Math.round(hubCenter + Math.sin(s.angle + jitter) * s.dist);
    paintPatch(resources, cx, cy, Math.ceil(s.r), s.type, rng);
  }

  // Mid-ring energy crystal & rich iron/coal deposits
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng() * 0.5;
    const dist = 20 + rng() * 6;
    const cx = Math.round(hubCenter + Math.cos(a) * dist);
    const cy = Math.round(hubCenter + Math.sin(a) * dist);
    const rType: ResourceType = i % 2 === 0 ? 'energy_crystal' : 'iron_ore';
    paintPatch(resources, cx, cy, 3, rType, rng);
  }

  // Outer explorative sector patches
  for (let i = 0; i < OUTER_PATCH_WEIGHTS.length; i++) {
    const type = OUTER_PATCH_WEIGHTS[i];
    const cx = Math.floor(5 + rng() * (WORLD_SIZE - 10));
    const cy = Math.floor(5 + rng() * (WORLD_SIZE - 10));
    if (Math.hypot(cx - hubCenter, cy - hubCenter) < 16) continue;
    paintPatch(resources, cx, cy, 2 + Math.floor(rng() * 3), type, rng);
  }

  const coreGenMw = BUILDINGS.outpost_core.generates_mw;
  const world: WorldState = {
    version: 2,
    seed,
    size: WORLD_SIZE,
    tick: 0,
    dayTime: 0.08,
    nextEntityId: 2,
    resources,
    grid,
    buildings: {},
    stockpile: { ...STARTER_CORE_STOCKPILE },
    player: createInitialPlayerState(),
    enemies: [],
    projectiles: [],
    wave: createInitialWaveState(seed),
    unlockedTechs: [],
    activeTechId: TECHS[0].id,
    techProgress: {},
    phaseIndex: 0,
    phaseDelivered: {},
    orbitalLaunches: 0,
    victoryAchieved: false,
    victoryDismissed: false,
    gameOver: false,
    power: {
      generatedMw: coreGenMw,
      demandedMw: 0,
      storedMj: 0,
      capacityMj: 0,
      netMw: coreGenMw,
      satisfaction: 1,
      solarFactor: 1,
    },
    telemetry: createTelemetryState(),
    manualMineCount: 0,
    rocketTimer: 0,
  };

  // Place 3x3 Outpost Core at center
  const core = createBuildingEntity(1, 'outpost_core', HUB_ORIGIN, HUB_ORIGIN, 0);
  world.buildings[1] = core;
  for (let dy = 0; dy < HUB_SIZE; dy++) {
    for (let dx = 0; dx < HUB_SIZE; dx++) {
      world.grid[tileIndex(HUB_ORIGIN + dx, HUB_ORIGIN + dy)] = 1;
    }
  }

  return world;
}

export function isBuildingUnlocked(world: WorldState, type: BuildingId): boolean {
  const def = BUILDINGS[type];
  if (!def || def.tier === 0) return true;
  for (let i = 0; i < world.unlockedTechs.length; i++) {
    const tech = TECH_BY_ID[world.unlockedTechs[i]];
    if (tech && tech.unlocks_buildings.includes(type)) return true;
  }
  return false;
}

export function isFeatureUnlocked(world: WorldState, feature: string): boolean {
  for (let i = 0; i < world.unlockedTechs.length; i++) {
    const tech = TECH_BY_ID[world.unlockedTechs[i]];
    if (tech && tech.unlocks_features.includes(feature)) return true;
  }
  return false;
}

/**
 * Returns true once the player researches `tier_3_suit_uplink` (`suit_logistics_uplink`),
 * merging the Survivor's personal inventory with the Outpost Core stockpile!
 */
export function isSuitUplinkUnlocked(world: WorldState): boolean {
  return isFeatureUnlocked(world, 'suit_logistics_uplink');
}

export function isPlayerNearCore(world: WorldState, maxDist = CORE_TRANSFER_RANGE): boolean {
  const coreCx = HUB_ORIGIN + HUB_SIZE * 0.5;
  const coreCy = HUB_ORIGIN + HUB_SIZE * 0.5;
  return Math.hypot(world.player.x - coreCx, world.player.y - coreCy) <= maxDist;
}

export function isRecipeUnlocked(
  world: WorldState,
  recipe: RecipeDef,
  config: GameConfig = DEFAULT_CONFIG
): boolean {
  if (config.free_build.value >= 1) return true;
  if (!recipe.required_tech) return true;
  return world.unlockedTechs.includes(recipe.required_tech);
}

/**
 * Returns item count available to the player for building & hand-crafting:
 * - Separate `player.inventory` early on.
 * - Combined `player.inventory + world.stockpile` once `suit_logistics_uplink` is unlocked!
 */
export function getAvailableBuildItemCount(world: WorldState, item: ItemId): number {
  const personal = world.player.inventory[item] ?? 0;
  if (isSuitUplinkUnlocked(world)) {
    return personal + (world.stockpile[item] ?? 0);
  }
  return personal;
}

export function hasResources(world: WorldState, cost: ItemStack[]): boolean {
  for (let i = 0; i < cost.length; i++) {
    const stack = cost[i];
    if (getAvailableBuildItemCount(world, stack.item) < stack.count) return false;
  }
  return true;
}

export function consumeResources(world: WorldState, cost: ItemStack[]): void {
  const uplink = isSuitUplinkUnlocked(world);
  for (let i = 0; i < cost.length; i++) {
    const stack = cost[i];
    const inBag = world.player.inventory[stack.item] ?? 0;
    const fromBag = Math.min(inBag, stack.count);
    if (fromBag > 0) {
      world.player.inventory[stack.item] = inBag - fromBag;
    }
    const rem = stack.count - fromBag;
    if (rem > 0 && uplink) {
      world.stockpile[stack.item] = Math.max(0, (world.stockpile[stack.item] ?? 0) - rem);
    }
  }
}

export function addResources(world: WorldState, stacks: ItemStack[]): void {
  const uplink = isSuitUplinkUnlocked(world);
  const target = uplink ? world.stockpile : world.player.inventory;
  for (let i = 0; i < stacks.length; i++) {
    const stack = stacks[i];
    target[stack.item] = (target[stack.item] ?? 0) + stack.count;
  }
}

/**
 * Checks Combined Core Stockpile + Player Bag when unlocking Techs or loading Core Milestones.
 */
export function hasCombinedCoreResources(world: WorldState, cost: ItemStack[]): boolean {
  const allowPlayer = isSuitUplinkUnlocked(world) || isPlayerNearCore(world, CORE_TRANSFER_RANGE + 2);
  for (let i = 0; i < cost.length; i++) {
    const stack = cost[i];
    const total =
      (world.stockpile[stack.item] ?? 0) +
      (allowPlayer ? (world.player.inventory[stack.item] ?? 0) : 0);
    if (total < stack.count) return false;
  }
  return true;
}

export function consumeCombinedCoreResources(world: WorldState, cost: ItemStack[]): void {
  for (let i = 0; i < cost.length; i++) {
    const stack = cost[i];
    const inCore = world.stockpile[stack.item] ?? 0;
    const fromCore = Math.min(inCore, stack.count);
    if (fromCore > 0) {
      world.stockpile[stack.item] = inCore - fromCore;
    }
    const rem = stack.count - fromCore;
    if (rem > 0) {
      world.player.inventory[stack.item] = Math.max(
        0,
        (world.player.inventory[stack.item] ?? 0) - rem
      );
    }
  }
}

/**
 * Transfers all stored items from Outpost Core `stockpile` into the Survivor's personal inventory
 * (up to `maxPerItem`) when standing near the Core, bridging separate early-game inventories cleanly.
 */
export function collectFromCoreToPlayer(world: WorldState, maxPerItem = 100): number {
  if (!isSuitUplinkUnlocked(world) && !isPlayerNearCore(world, CORE_TRANSFER_RANGE + 1.5)) {
    return 0;
  }
  let moved = 0;
  for (const k in world.stockpile) {
    const item = k as ItemId;
    const avail = world.stockpile[item] ?? 0;
    if (avail <= 0) continue;
    const cur = world.player.inventory[item] ?? 0;
    const room = Math.max(0, maxPerItem - cur);
    const take = Math.min(avail, room);
    if (take > 0) {
      world.stockpile[item] = avail - take;
      world.player.inventory[item] = cur + take;
      moved += take;
    }
  }
  return moved;
}

/**
 * Deposits excess raw ores/scrap or milestone items from the Survivor's bag into the Outpost Core.
 */
export function depositPlayerToCore(world: WorldState): number {
  if (!isSuitUplinkUnlocked(world) && !isPlayerNearCore(world, CORE_TRANSFER_RANGE + 1.5)) {
    return 0;
  }
  let moved = 0;
  for (const k in world.player.inventory) {
    const item = k as ItemId;
    const count = world.player.inventory[item] ?? 0;
    if (count <= 0) continue;
    // Keep a handy working reserve of plates/ammo/repair kits in bag
    const keep =
      item === 'iron_plate'
        ? 20
        : item === 'ammo_round' || item === 'piercing_ammo'
          ? 12
          : item === 'repair_kit'
            ? 2
            : 0;
    const send = Math.max(0, count - keep);
    if (send > 0) {
      world.player.inventory[item] = count - send;
      world.stockpile[item] = (world.stockpile[item] ?? 0) + send;
      moved += send;
    }
  }
  return moved;
}

/**
 * Withdraws items from a `storage` buffer building into the Survivor's bag when nearby.
 */
export function withdrawFromStorageBuilding(world: WorldState, entityId: number): number {
  const b = world.buildings[entityId];
  if (!b || b.type !== 'storage') return 0;
  const dist = Math.hypot(world.player.x - (b.x + 0.5), world.player.y - (b.y + 0.5));
  if (!isSuitUplinkUnlocked(world) && dist > CORE_TRANSFER_RANGE + 2) return 0;

  let moved = 0;
  for (const k in b.inventory) {
    const item = k as ItemId;
    const count = b.inventory[item] ?? 0;
    if (count <= 0) continue;
    b.inventory[item] = 0;
    world.player.inventory[item] = (world.player.inventory[item] ?? 0) + count;
    moved += count;
  }
  return moved;
}

/**
 * Manually feeds fuel or ammo from the Survivor's inventory into a Generator or Turret.
 */
export function loadBuildingFromPlayer(world: WorldState, entityId: number): number {
  const b = world.buildings[entityId];
  if (!b) return 0;
  const dist = Math.hypot(world.player.x - (b.x + 0.5), world.player.y - (b.y + 0.5));
  if (!isSuitUplinkUnlocked(world) && dist > CORE_TRANSFER_RANGE + 2.5) return 0;

  let loaded = 0;
  if (b.type === 'turret') {
    const cap = BUILDINGS.turret.capacity ?? 40;
    const cur = (b.inputBuffer.ammo_round ?? 0) + (b.inputBuffer.piercing_ammo ?? 0);
    let room = Math.max(0, cap - cur);
    for (const ammo of ['piercing_ammo', 'ammo_round'] as const) {
      if (room <= 0) break;
      const avail = getAvailableBuildItemCount(world, ammo);
      const take = Math.min(room, avail, 20);
      if (take > 0) {
        consumeResources(world, [{ item: ammo, count: take }]);
        b.inputBuffer[ammo] = (b.inputBuffer[ammo] ?? 0) + take;
        room -= take;
        loaded += take;
      }
    }
    return loaded;
  }

  if (b.type === 'generator') {
    for (const fuel of ['power_cell', 'coal', 'scrap'] as const) {
      const avail = getAvailableBuildItemCount(world, fuel);
      const cur = b.inputBuffer[fuel] ?? 0;
      const take = Math.min(avail, Math.max(0, 15 - cur), 10);
      if (take > 0) {
        consumeResources(world, [{ item: fuel, count: take }]);
        b.inputBuffer[fuel] = cur + take;
        loaded += take;
        break;
      }
    }
  }

  return loaded;
}

export function canPlaceBuilding(
  world: WorldState,
  type: BuildingId,
  x: number,
  y: number,
  config: GameConfig = DEFAULT_CONFIG
): { ok: boolean; reason?: string } {
  if (type === 'outpost_core') return { ok: false, reason: 'hub_unique' };
  const def = BUILDINGS[type];
  if (!def) return { ok: false, reason: 'unknown_building' };
  if (!inBounds(x, y)) return { ok: false, reason: 'out_of_bounds' };
  if (world.grid[tileIndex(x, y)] !== 0) return { ok: false, reason: 'occupied' };

  const freeBuild = config.free_build.value >= 1;
  if (!freeBuild && !isBuildingUnlocked(world, type)) {
    return { ok: false, reason: 'locked' };
  }

  const res = world.resources[tileIndex(x, y)];
  if (def.requires_resource === 'ore') {
    if (res === 'none') {
      return { ok: false, reason: 'needs_ore' };
    }
  }

  if (!freeBuild && !hasResources(world, def.cost)) {
    return { ok: false, reason: 'no_materials' };
  }

  return { ok: true };
}

function pairUndergroundTunnel(world: WorldState, tunnel: BuildingEntity): void {
  const maxSpan = BUILDINGS.tunnel.max_span ?? 5;
  const backDir = ((tunnel.dir + 2) & 3) as Direction;
  const bdx = DIR_DX[backDir];
  const bdy = DIR_DY[backDir];

  for (let dist = 1; dist <= maxSpan; dist++) {
    const tx = tunnel.x + bdx * dist;
    const ty = tunnel.y + bdy * dist;
    if (!inBounds(tx, ty)) break;
    const other = getBuildingAt(world, tx, ty);
    if (
      other &&
      other.type === 'tunnel' &&
      other.dir === tunnel.dir &&
      other.tunnelMode === 'entrance' &&
      !other.pairedId
    ) {
      tunnel.tunnelMode = 'exit';
      tunnel.pairedId = other.id;
      other.pairedId = tunnel.id;
      return;
    }
  }

  const fdx = DIR_DX[tunnel.dir];
  const fdy = DIR_DY[tunnel.dir];
  for (let dist = 1; dist <= maxSpan; dist++) {
    const tx = tunnel.x + fdx * dist;
    const ty = tunnel.y + fdy * dist;
    if (!inBounds(tx, ty)) break;
    const other = getBuildingAt(world, tx, ty);
    if (other && other.type === 'tunnel' && other.dir === tunnel.dir && !other.pairedId) {
      tunnel.tunnelMode = 'entrance';
      tunnel.pairedId = other.id;
      other.tunnelMode = 'exit';
      other.pairedId = tunnel.id;
      if (other.tunnelQueue.length > 0) {
        for (let i = 0; i < other.tunnelQueue.length; i++) {
          const entry = other.tunnelQueue[i];
          if (tunnel.tunnelQueue.length < 10) {
            tunnel.tunnelQueue.push(entry);
          } else {
            world.player.inventory[entry.item] = (world.player.inventory[entry.item] ?? 0) + 1;
          }
        }
        other.tunnelQueue.length = 0;
      }
      return;
    }
  }

  tunnel.tunnelMode = 'entrance';
  tunnel.pairedId = undefined;
}

export function placeBuilding(
  world: WorldState,
  type: BuildingId,
  x: number,
  y: number,
  dir: Direction,
  config: GameConfig = DEFAULT_CONFIG,
  options?: { recipeId?: string; clock?: number }
): { ok: boolean; entity?: BuildingEntity; reason?: string } {
  const check = canPlaceBuilding(world, type, x, y, config);
  if (!check.ok) return { ok: false, reason: check.reason };

  const def = BUILDINGS[type];
  const freeBuild = config.free_build.value >= 1;
  if (!freeBuild) {
    consumeResources(world, def.cost);
  }

  const id = world.nextEntityId++;
  const entity = createBuildingEntity(id, type, x, y, dir);

  if (options?.recipeId && isProcessorType(type)) {
    if (options.recipeId === 'auto') {
      entity.recipeId = 'auto';
    } else {
      const recipe = RECIPES[options.recipeId];
      if (recipe && recipe.building === type && isRecipeUnlocked(world, recipe, config)) {
        entity.recipeId = options.recipeId;
      }
    }
  }
  if (options?.clock !== undefined && Number.isFinite(options.clock)) {
    const canClock = freeBuild || isFeatureUnlocked(world, 'overclock');
    entity.clock = canClock ? Math.max(CLOCK_MIN, Math.min(CLOCK_MAX, options.clock)) : 1.0;
  }

  world.buildings[id] = entity;
  world.grid[tileIndex(x, y)] = id;
  markWorldBuildingsDirty(world);

  // Nudge player softly out of solid newly built tile if overlapping
  if (!isBeltType(type) && type !== 'tunnel') {
    const px = Math.floor(world.player.x);
    const py = Math.floor(world.player.y);
    if (px === x && py === y) {
      world.player.y = Math.min(WORLD_SIZE - 1.2, y + 1.35);
    }
  }

  if (type === 'tunnel') {
    pairUndergroundTunnel(world, entity);
  }

  return { ok: true, entity };
}

function refundItemMap(world: WorldState, map: Partial<Record<ItemId, number>>): void {
  const dest = isSuitUplinkUnlocked(world) ? world.stockpile : world.player.inventory;
  for (const k in map) {
    const count = map[k as ItemId];
    if (count && count > 0) {
      const item = k as ItemId;
      dest[item] = (dest[item] ?? 0) + count;
    }
  }
}

export function removeBuilding(
  world: WorldState,
  x: number,
  y: number,
  refund = true
): boolean {
  if (!inBounds(x, y) || isHubTile(x, y)) return false;
  const b = getBuildingAt(world, x, y);
  if (!b) return false;

  if (b.type === 'tunnel' && b.pairedId) {
    const partner = world.buildings[b.pairedId];
    if (partner) {
      partner.pairedId = undefined;
    }
  }

  const dest = isSuitUplinkUnlocked(world) ? world.stockpile : world.player.inventory;

  if (refund) {
    addResources(world, BUILDINGS[b.type].cost);
    refundItemMap(world, b.inventory);
    refundItemMap(world, b.inputBuffer);
    for (let i = 0; i < b.slots.length; i++) {
      const item = b.slots[i].item;
      dest[item] = (dest[item] ?? 0) + 1;
    }
    for (let i = 0; i < b.tunnelQueue.length; i++) {
      const item = b.tunnelQueue[i].item;
      dest[item] = (dest[item] ?? 0) + 1;
    }
    if (b.inserterItem !== null) {
      dest[b.inserterItem] = (dest[b.inserterItem] ?? 0) + 1;
    }
    if (b.outputBuffer && b.outputBuffer.count > 0) {
      const outItem = b.outputBuffer.item;
      dest[outItem] = (dest[outItem] ?? 0) + b.outputBuffer.count;
    }
  }

  world.grid[tileIndex(x, y)] = 0;
  delete world.buildings[b.id];
  markWorldBuildingsDirty(world);
  return true;
}

export function rotateBuilding(world: WorldState, x: number, y: number, dir?: Direction): boolean {
  const b = getBuildingAt(world, x, y);
  if (!b || b.type === 'outpost_core') return false;
  b.dir = dir !== undefined ? dir : (((b.dir + 1) & 3) as Direction);
  if (b.type === 'tunnel') {
    if (b.pairedId) {
      const partner = world.buildings[b.pairedId];
      if (partner) partner.pairedId = undefined;
      b.pairedId = undefined;
    }
    pairUndergroundTunnel(world, b);
  }
  return true;
}

export function setMachineRecipe(
  world: WorldState,
  entityId: number,
  recipeId: string,
  config: GameConfig = DEFAULT_CONFIG
): boolean {
  const b = world.buildings[entityId];
  if (!b || !isProcessorType(b.type)) return false;
  if (recipeId !== 'auto') {
    const recipe = RECIPES[recipeId];
    if (!recipe || recipe.building !== b.type || !isRecipeUnlocked(world, recipe, config)) {
      return false;
    }
  }
  b.recipeId = recipeId;
  b.lockedRecipeId = null;
  b.craftProgress = 0;
  refundItemMap(world, b.inputBuffer);
  for (const k in b.inputBuffer) {
    b.inputBuffer[k as ItemId] = 0;
  }
  return true;
}

export function setMachineClock(
  world: WorldState,
  entityId: number,
  clock: number,
  bypassTech = false
): boolean {
  const b = world.buildings[entityId];
  if (!b) return false;
  if (!bypassTech && !isFeatureUnlocked(world, 'overclock')) return false;
  if (!Number.isFinite(clock)) return false;
  b.clock = Math.round(Math.max(CLOCK_MIN, Math.min(CLOCK_MAX, clock)) * 20) / 20;
  return true;
}

/**
 * Manual resource extraction into the Survivor's bag (`player.inventory` or shared via Uplink).
 */
export function mineTileManual(world: WorldState, x: number, y: number): ItemId | null {
  if (!inBounds(x, y)) return null;
  const res = world.resources[tileIndex(x, y)];
  const item = resourceToItemId(res);
  if (!item || !ITEMS[item]) return null;

  world.player.inventory[item] = (world.player.inventory[item] ?? 0) + 1;
  world.player.suitEnergy = Math.max(0, world.player.suitEnergy - 1.5);
  world.player.facingAngle = Math.atan2(y + 0.5 - world.player.y, x + 0.5 - world.player.x);
  world.manualMineCount += 1;
  return item;
}
