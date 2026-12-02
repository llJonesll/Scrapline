/**
 * Playable Survivor avatar simulation: top-down 8-directional & click/touch movement,
 * building collision, suit energy recharge near Outpost Core, pocket hand-crafting,
 * repair kit usage, and emergency suit plasma blaster.
 * Zero DOM dependencies.
 */
import {
  DEFAULT_CONFIG,
  HUB_ORIGIN,
  HUB_SIZE,
  ITEMS,
  PLAYER_INTERACT_RANGE,
  RECIPES,
  WORLD_SIZE,
} from '../core/data';
import type {
  GameConfig,
  ItemId,
  WorldState,
} from '../core/types';
import {
  addResources,
  consumeResources,
  getAvailableBuildItemCount,
  hasResources,
  isPlayerNearCore,
  isRecipeUnlocked,
  isTileWalkableForPlayer,
} from './world';

export const PLAYER_BASE_SPEED = 6.4; // tiles/sec
export const PLAYER_SPRINT_MULT = 1.45;
export const PLAYER_RADIUS = 0.32;

export interface PlayerMoveInput {
  moveX: number; // -1..1
  moveY: number; // -1..1
  sprint: boolean;
}

export function isWithinPlayerRange(world: WorldState, tx: number, ty: number, bonus = 0): boolean {
  const dx = tx + 0.5 - world.player.x;
  const dy = ty + 0.5 - world.player.y;
  return Math.hypot(dx, dy) <= PLAYER_INTERACT_RANGE + bonus;
}

function canOccupyPoint(world: WorldState, nx: number, ny: number): boolean {
  if (nx < 0.4 || ny < 0.4 || nx > WORLD_SIZE - 0.4 || ny > WORLD_SIZE - 0.4) {
    return false;
  }
  const r = PLAYER_RADIUS;
  const corners: readonly [number, number][] = [
    [nx - r, ny - r],
    [nx + r, ny - r],
    [nx - r, ny + r],
    [nx + r, ny + r],
  ];
  for (let i = 0; i < corners.length; i++) {
    const tx = Math.floor(corners[i][0]);
    const ty = Math.floor(corners[i][1]);
    if (!isTileWalkableForPlayer(world, tx, ty)) return false;
  }
  return true;
}

/**
 * Advances Survivor position, collision sliding, timers, and Outpost Core aura recharge.
 */
export function stepPlayer(
  world: WorldState,
  input: PlayerMoveInput,
  dt: number
): void {
  const p = world.player;
  if (world.gameOver) return;

  if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  if (p.mineCooldown > 0) p.mineCooldown = Math.max(0, p.mineCooldown - dt);
  if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);

  if (p.respawnTimer > 0) {
    p.respawnTimer = Math.max(0, p.respawnTimer - dt);
    if (p.respawnTimer <= 0) {
      p.hp = p.maxHp;
      p.suitEnergy = p.maxSuitEnergy;
      p.x = HUB_ORIGIN + HUB_SIZE * 0.5;
      p.y = HUB_ORIGIN + HUB_SIZE + 1.5;
    }
    return;
  }

  let dx = input.moveX;
  let dy = input.moveY;

  // Manual WASD/Arrow overrides click-to-move waypoint
  if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
    p.moveTarget = null;
    p.pendingAction = null;
  } else if (p.moveTarget) {
    const tx = p.moveTarget.x - p.x;
    const ty = p.moveTarget.y - p.y;
    const dist = Math.hypot(tx, ty);
    if (dist <= 0.2) {
      p.moveTarget = null;
    } else {
      dx = tx / dist;
      dy = ty / dist;
    }
  }

  const mag = Math.hypot(dx, dy);
  if (mag > 1e-4) {
    dx /= mag;
    dy /= mag;
    const canSprint = input.sprint && p.suitEnergy > 4;
    const speed = PLAYER_BASE_SPEED * (canSprint ? PLAYER_SPRINT_MULT : 1.0);
    if (canSprint) {
      p.suitEnergy = Math.max(0, p.suitEnergy - 11 * dt);
    }

    const stepX = dx * speed * dt;
    const stepY = dy * speed * dt;

    if (canOccupyPoint(world, p.x + stepX, p.y)) {
      p.x += stepX;
    }
    if (canOccupyPoint(world, p.x, p.y + stepY)) {
      p.y += stepY;
    }

    p.vx = dx * speed;
    p.vy = dy * speed;
    p.facingAngle = Math.atan2(dy, dx);
  } else {
    p.vx = 0;
    p.vy = 0;
  }

  // Passive suit energy recharge (fast near Outpost Core, trickle elsewhere)
  const nearCore = isPlayerNearCore(world, 7.0);
  const energyRegen = nearCore ? 18.0 : 3.5;
  p.suitEnergy = Math.min(p.maxSuitEnergy, p.suitEnergy + energyRegen * dt);

  if (nearCore && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 4.0 * dt);
  }
}

/**
 * Crafts a `hand_craftable` recipe directly using the Survivor's inventory (or shared Uplink).
 */
export function handCraftRecipe(
  world: WorldState,
  recipeId: string,
  config: GameConfig = DEFAULT_CONFIG
): { ok: boolean; output?: ItemId; reason?: string } {
  const recipe = RECIPES[recipeId];
  if (!recipe || !recipe.hand_craftable) {
    return { ok: false, reason: 'not_hand_craftable' };
  }
  if (!isRecipeUnlocked(world, recipe, config)) {
    return { ok: false, reason: 'locked' };
  }
  const freeBuild = config.free_build.value >= 1;
  if (!freeBuild && !hasResources(world, recipe.inputs)) {
    return { ok: false, reason: 'no_materials' };
  }

  if (!freeBuild) {
    consumeResources(world, recipe.inputs);
  }
  // Hand-crafted outputs always go into the Survivor's bag for immediate placement/use
  for (let i = 0; i < recipe.outputs.length; i++) {
    const out = recipe.outputs[i];
    world.player.inventory[out.item] = (world.player.inventory[out.item] ?? 0) + out.count;
  }
  world.player.suitEnergy = Math.max(0, world.player.suitEnergy - 3);
  return { ok: true, output: recipe.outputs[0]?.item };
}

/**
 * Consumes a `power_cell` to instantly restore +65 Suit Energy, or a `repair_kit` to heal/repair.
 */
export function rechargeSuitWithCell(world: WorldState): boolean {
  if (world.player.suitEnergy >= world.player.maxSuitEnergy - 1) return false;
  if (getAvailableBuildItemCount(world, 'power_cell') < 1) return false;
  consumeResources(world, [{ item: 'power_cell', count: 1 }]);
  world.player.suitEnergy = Math.min(world.player.maxSuitEnergy, world.player.suitEnergy + 65);
  return true;
}

export function useRepairKit(world: WorldState, targetBuildingId?: number | null): boolean {
  if (getAvailableBuildItemCount(world, 'repair_kit') < 1) return false;

  // 1. Specific building if damaged
  if (targetBuildingId !== undefined && targetBuildingId !== null) {
    const b = world.buildings[targetBuildingId];
    if (b && b.hp < b.maxHp) {
      consumeResources(world, [{ item: 'repair_kit', count: 1 }]);
      b.hp = Math.min(b.maxHp, b.hp + 150);
      return true;
    }
  }

  // 2. Player HP if injured
  const heal = ITEMS.repair_kit.heal_amount ?? 45;
  if (world.player.hp < world.player.maxHp) {
    consumeResources(world, [{ item: 'repair_kit', count: 1 }]);
    world.player.hp = Math.min(world.player.maxHp, world.player.hp + heal);
    return true;
  }

  // 3. Outpost Core or nearest damaged structure within range
  const core = world.buildings[1];
  if (core && core.hp < core.maxHp) {
    consumeResources(world, [{ item: 'repair_kit', count: 1 }]);
    core.hp = Math.min(core.maxHp, core.hp + 180);
    return true;
  }

  for (const key in world.buildings) {
    const b = world.buildings[key as unknown as number];
    if (b && b.hp < b.maxHp && isWithinPlayerRange(world, b.x, b.y, 2)) {
      consumeResources(world, [{ item: 'repair_kit', count: 1 }]);
      b.hp = Math.min(b.maxHp, b.hp + 150);
      return true;
    }
  }

  return false;
}

/**
 * Fires the Survivor's emergency plasma sidearm toward `(targetX, targetY)` or nearest enemy.
 */
export function fireSuitBlaster(
  world: WorldState,
  targetX?: number,
  targetY?: number
): boolean {
  const p = world.player;
  if (world.gameOver || p.respawnTimer > 0 || p.attackCooldown > 0) return false;
  if (p.suitEnergy < 5) return false;

  let aimX = targetX;
  let aimY = targetY;

  if (aimX === undefined || aimY === undefined) {
    let bestDist = 9.5;
    for (let i = 0; i < world.enemies.length; i++) {
      const e = world.enemies[i];
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        aimX = e.x;
        aimY = e.y;
      }
    }
  }

  const angle =
    aimX !== undefined && aimY !== undefined
      ? Math.atan2(aimY - p.y, aimX - p.x)
      : p.facingAngle;

  p.facingAngle = angle;
  p.attackCooldown = 0.28;
  p.suitEnergy = Math.max(0, p.suitEnergy - 5);

  const speed = 18.0;
  world.projectiles.push({
    id: world.nextEntityId++,
    x: p.x + Math.cos(angle) * 0.45,
    y: p.y + Math.sin(angle) * 0.45,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    damage: 13,
    ttl: 0.65,
    color: '#67e8f9',
    fromPlayer: true,
    piercing: false,
  });

  // Ensure helper import usage remains clean
  void addResources;
  return true;
}
