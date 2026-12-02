/**
 * Deterministic Day/Dusk/Night threat wave director, enemy AI navigation,
 * ammo-fed Defense Turret targeting, projectile ballistics, and Core defense state.
 * Zero DOM dependencies; uses `wave.rngState` (`mulberry32` step) exclusively.
 */
import {
  BUILDINGS,
  ENEMIES,
  HUB_ORIGIN,
  HUB_SIZE,
  ITEMS,
  WORLD_SIZE,
  transitionBuildingStatus,
} from '../core/data';
import type {
  BuildingEntity,
  Direction,
  EnemyEntity,
  EnemyId,
  GameConfig,
  SimulationAudioEvent,
  WorldState,
} from '../core/types';
import {
  getBuildingAt,
  getWorldBuildingLists,
  inBounds,
  isSuitUplinkUnlocked,
  removeBuilding,
} from './world';

export const DAY_END_FRACTION = 0.64;
export const NIGHT_START_FRACTION = 0.72;
export const AMMO_SHOTS_PER_ITEM = 3; // 1 ammo item grants 3 autocannon bursts ( encoded in fractional or direct damage )

function nextWaveRand(world: WorldState): number {
  let t = (world.wave.rngState + 0x6d2b79f5) | 0;
  world.wave.rngState = t >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pickEnemyArchetype(world: WorldState, night: number): EnemyId {
  const roll = nextWaveRand(world);
  if (night >= 3 && roll < 0.22) return 'drone_heavy';
  if (night >= 2 && roll < 0.58) return 'scrap_crawler';
  return 'drone_scout';
}

export function spawnWaveEnemy(world: WorldState, forcedType?: EnemyId, edgeOverride?: Direction): EnemyEntity {
  const edge = edgeOverride ?? world.wave.spawnEdge;
  const margin = 2.0;
  const span = WORLD_SIZE - 8;
  const offset = 4 + nextWaveRand(world) * span;

  let sx = margin;
  let sy = offset;
  if (edge === 0) {
    sx = offset;
    sy = margin;
  } else if (edge === 1) {
    sx = WORLD_SIZE - margin;
    sy = offset;
  } else if (edge === 2) {
    sx = offset;
    sy = WORLD_SIZE - margin;
  } else {
    sx = margin;
    sy = offset;
  }

  const night = Math.max(1, world.wave.nightNumber);
  const type = forcedType ?? pickEnemyArchetype(world, night);
  const def = ENEMIES[type];
  const hpScale = 1 + Math.max(0, night - 1) * 0.12;
  const maxHp = Math.round(def.max_hp * hpScale);

  const coreCx = HUB_ORIGIN + HUB_SIZE * 0.5;
  const coreCy = HUB_ORIGIN + HUB_SIZE * 0.5;

  const enemy: EnemyEntity = {
    id: world.nextEntityId++,
    type,
    x: sx,
    y: sy,
    hp: maxHp,
    maxHp,
    facingAngle: Math.atan2(coreCy - sy, coreCx - sx),
    attackCooldown: 0,
    hitFlash: 0,
  };
  world.enemies.push(enemy);
  return enemy;
}

function stepWaveDirector(
  world: WorldState,
  config: GameConfig,
  dt: number,
  events: SimulationAudioEvent[]
): void {
  const threatMult = config.threat_mult.value;
  const w = world.wave;
  const dayT = world.dayTime;

  if (threatMult <= 0) {
    w.isNight = dayT >= NIGHT_START_FRACTION;
    w.waveActive = false;
    w.spawnsRemaining = 0;
    return;
  }

  // Dusk warning window
  if (dayT >= DAY_END_FRACTION && dayT < NIGHT_START_FRACTION) {
    if (!w.duskWarningIssued) {
      w.duskWarningIssued = true;
      w.spawnEdge = (Math.floor(nextWaveRand(world) * 4) & 3) as Direction;
      events.push({ kind: 'wave_warning' });
    }
  }

  // Night onset
  if (dayT >= NIGHT_START_FRACTION && !w.isNight) {
    w.isNight = true;
    w.nightNumber += 1;
    w.waveActive = true;

    const allBuildings = getWorldBuildingLists(world).all;
    const factoryBonus = Math.min(10, Math.floor(allBuildings.length / 10));
    const baseCount = 3 + w.nightNumber * 2 + factoryBonus;
    w.spawnsRemaining = Math.max(2, Math.round(baseCount * threatMult));
    w.spawnTimer = 0.6;
    events.push({ kind: 'wave_start' });
  } else if (dayT < DAY_END_FRACTION && w.isNight) {
    w.isNight = false;
    w.duskWarningIssued = false;
  }

  if (w.spawnsRemaining > 0) {
    w.spawnTimer -= dt;
    if (w.spawnTimer <= 0) {
      // Alternate primary edge with occasional flanking drone
      const flank = nextWaveRand(world) < 0.25 ? (((w.spawnEdge + 1) & 3) as Direction) : w.spawnEdge;
      spawnWaveEnemy(world, undefined, flank);
      w.spawnsRemaining -= 1;
      w.spawnTimer = Math.max(0.45, 1.8 - w.nightNumber * 0.1);
    }
  }

  if (w.waveActive && w.spawnsRemaining <= 0 && world.enemies.length === 0) {
    w.waveActive = false;
  }
}

function stepTurrets(
  world: WorldState,
  dt: number,
  events: SimulationAudioEvent[]
): void {
  const turrets = getWorldBuildingLists(world).turrets;
  if (turrets.length === 0) return;

  const satisfaction = world.power.satisfaction;
  const turretDef = BUILDINGS.turret;
  const range = turretDef.range ?? 7.5;
  const rangeSq = range * range;
  const baseFireRate = turretDef.fire_rate ?? 2.2;

  for (let i = 0; i < turrets.length; i++) {
    const t = turrets[i];
    if (t.muzzleTimer > 0) t.muzzleTimer = Math.max(0, t.muzzleTimer - dt);
    if (t.attackCooldown > 0) t.attackCooldown = Math.max(0, t.attackCooldown - dt);

    if (satisfaction <= 0.05) {
      transitionBuildingStatus(t, 'no_power');
      continue;
    }

    const piercingCount = t.inputBuffer.piercing_ammo ?? 0;
    const standardCount = t.inputBuffer.ammo_round ?? 0;
    if (piercingCount <= 0 && standardCount <= 0 && t.energyMj <= 0) {
      transitionBuildingStatus(t, 'input_starved');
      continue;
    }

    if (world.enemies.length === 0) {
      transitionBuildingStatus(t, 'idle');
      continue;
    }

    // Acquire nearest enemy within range
    const cx = t.x + 0.5;
    const cy = t.y + 0.5;
    let bestEnemy: EnemyEntity | null = null;
    let bestDistSq = rangeSq;

    for (let j = 0; j < world.enemies.length; j++) {
      const e = world.enemies[j];
      const dx = e.x - cx;
      const dy = e.y - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        bestEnemy = e;
      }
    }

    if (!bestEnemy) {
      transitionBuildingStatus(t, 'idle');
      continue;
    }

    const distToEnemy = Math.sqrt(bestDistSq);
    const enemyDef = ENEMIES[bestEnemy.type];
    const leadSec = Math.min(0.35, (distToEnemy / 20.0) * 0.6);
    const leadX = bestEnemy.x + Math.cos(bestEnemy.facingAngle) * enemyDef.speed * leadSec;
    const leadY = bestEnemy.y + Math.sin(bestEnemy.facingAngle) * enemyDef.speed * leadSec;
    t.aimAngle = Math.atan2(leadY - cy, leadX - cx);
    transitionBuildingStatus(t, 'working');

    if (t.attackCooldown > 0) continue;

    // `t.energyMj` doubles as chambered burst sub-charges on turrets (each ammo item = AMMO_SHOTS_PER_ITEM shots)
    let usePiercing = t.lockedRecipeId === 'piercing';
    if (t.energyMj <= 0) {
      if (piercingCount > 0) {
        t.inputBuffer.piercing_ammo = piercingCount - 1;
        t.energyMj = AMMO_SHOTS_PER_ITEM;
        t.lockedRecipeId = 'piercing';
        usePiercing = true;
      } else if (standardCount > 0) {
        t.inputBuffer.ammo_round = standardCount - 1;
        t.energyMj = AMMO_SHOTS_PER_ITEM;
        t.lockedRecipeId = 'standard';
        usePiercing = false;
      } else {
        transitionBuildingStatus(t, 'input_starved');
        continue;
      }
    }

    t.energyMj = Math.max(0, t.energyMj - 1);
    const rate = baseFireRate * t.clock * Math.max(0.25, satisfaction);
    t.attackCooldown = 1 / rate;
    t.muzzleTimer = 0.12;

    const dmg = usePiercing
      ? (ITEMS.piercing_ammo.ammo_damage ?? 32)
      : (ITEMS.ammo_round.ammo_damage ?? 14);
    const speed = usePiercing ? 24.0 : 20.0;

    world.projectiles.push({
      id: world.nextEntityId++,
      x: cx + Math.cos(t.aimAngle) * 0.48,
      y: cy + Math.sin(t.aimAngle) * 0.48,
      vx: Math.cos(t.aimAngle) * speed,
      vy: Math.sin(t.aimAngle) * speed,
      damage: dmg,
      ttl: 0.55,
      color: usePiercing ? '#67e8f9' : '#fde047',
      fromPlayer: false,
      piercing: usePiercing,
    });

    events.push({ kind: 'turret_fire' });
  }
}

function damageBuilding(
  world: WorldState,
  b: BuildingEntity,
  damage: number,
  events: SimulationAudioEvent[]
): void {
  b.hp = Math.max(0, b.hp - damage);
  if (b.type === 'outpost_core') {
    events.push({ kind: 'core_hit' });
    if (b.hp <= 0) {
      world.gameOver = true;
      events.push({ kind: 'game_over' });
    }
    return;
  }

  if (b.hp <= 0) {
    removeBuilding(world, b.x, b.y, false);
  }
}

function stepEnemies(
  world: WorldState,
  dt: number,
  events: SimulationAudioEvent[]
): void {
  if (world.enemies.length === 0) return;

  const core = world.buildings[1];
  const coreCx = HUB_ORIGIN + HUB_SIZE * 0.5;
  const coreCy = HUB_ORIGIN + HUB_SIZE * 0.5;
  const player = world.player;

  for (let i = 0; i < world.enemies.length; i++) {
    const e = world.enemies[i];
    const def = ENEMIES[e.type];
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);

    // Choose target: nearby Survivor (within 4.5 tiles) or Outpost Core
    let targetX = coreCx;
    let targetY = coreCy;
    let targetingPlayer = false;

    if (player.respawnTimer <= 0) {
      const pDist = Math.hypot(player.x - e.x, player.y - e.y);
      if (pDist <= 4.5) {
        targetX = player.x;
        targetY = player.y;
        targetingPlayer = true;
      }
    }

    const dx = targetX - e.x;
    const dy = targetY - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1e-4) {
      e.facingAngle = Math.atan2(dy, dx);
    }

    // Attack player if within melee/short range
    if (targetingPlayer && dist <= def.range) {
      if (e.attackCooldown <= 0) {
        e.attackCooldown = def.attack_cooldown;
        player.hp = Math.max(0, player.hp - def.damage);
        player.hurtTimer = 0.3;
        events.push({ kind: 'player_hurt' });
        if (player.hp <= 0) {
          player.respawnTimer = 4.0;
        }
      }
      continue;
    }

    // Check if adjacent to Outpost Core
    if (core && Math.abs(e.x - coreCx) <= HUB_SIZE * 0.5 + def.range * 0.75 && Math.abs(e.y - coreCy) <= HUB_SIZE * 0.5 + def.range * 0.75) {
      if (e.attackCooldown <= 0) {
        e.attackCooldown = def.attack_cooldown;
        damageBuilding(world, core, def.damage, events);
      }
      continue;
    }

    // Advance toward target; if blocked by a defense/factory structure, attack that structure!
    const ux = dist > 1e-4 ? dx / dist : 0;
    const uy = dist > 1e-4 ? dy / dist : 0;
    const nextX = e.x + ux * def.speed * dt;
    const nextY = e.y + uy * def.speed * dt;
    const tx = Math.floor(nextX);
    const ty = Math.floor(nextY);

    const blocking = inBounds(tx, ty) ? getBuildingAt(world, tx, ty) : null;
    if (blocking && blocking.type !== 'belt_mk1' && blocking.type !== 'belt_mk2') {
      if (e.attackCooldown <= 0) {
        e.attackCooldown = def.attack_cooldown;
        damageBuilding(world, blocking, def.damage, events);
      }
    } else {
      e.x = Math.max(0.5, Math.min(WORLD_SIZE - 0.5, nextX));
      e.y = Math.max(0.5, Math.min(WORLD_SIZE - 0.5, nextY));
    }
  }
}

function stepProjectiles(
  world: WorldState,
  dt: number,
  events: SimulationAudioEvent[],
  onScrapDrop?: (world: WorldState, count: number) => void
): void {
  const projs = world.projectiles;
  if (projs.length === 0) return;

  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i];
    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.ttl -= dt;

    if (p.ttl <= 0 || p.x < 0 || p.y < 0 || p.x >= WORLD_SIZE || p.y >= WORLD_SIZE) {
      projs.splice(i, 1);
      continue;
    }

    const segX = p.x - prevX;
    const segY = p.y - prevY;
    const segLenSq = segX * segX + segY * segY;

    let consumed = false;
    for (let j = world.enemies.length - 1; j >= 0; j--) {
      const e = world.enemies[j];
      const hitRadius = e.type === 'drone_heavy' ? 0.65 : 0.52;
      const projT =
        segLenSq > 1e-8
          ? Math.max(0, Math.min(1, ((e.x - prevX) * segX + (e.y - prevY) * segY) / segLenSq))
          : 0;
      const closestX = prevX + segX * projT;
      const closestY = prevY + segY * projT;
      const dx = e.x - closestX;
      const dy = e.y - closestY;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        e.hp -= p.damage;
        e.hitFlash = 0.14;

        if (e.hp <= 0) {
          const drop = ENEMIES[e.type].scrap_drop;
          if (isSuitUplinkUnlocked(world)) {
            world.stockpile.scrap = (world.stockpile.scrap ?? 0) + drop;
          } else {
            world.player.inventory.scrap = (world.player.inventory.scrap ?? 0) + drop;
          }
          world.wave.totalKilled += 1;
          onScrapDrop?.(world, drop);
          world.enemies.splice(j, 1);
          events.push({ kind: 'enemy_kill' });
        }

        if (p.piercing) {
          // Piercing rounds punch through one target with 50% remaining damage
          p.damage *= 0.5;
          p.piercing = false;
        } else {
          consumed = true;
          break;
        }
      }
    }

    if (consumed) {
      projs.splice(i, 1);
    }
  }
}

/**
 * Steps the complete survival & automated defense loop for one simulation tick.
 */
export function stepCombat(
  world: WorldState,
  config: GameConfig,
  dt: number,
  events: SimulationAudioEvent[],
  onScrapDrop?: (world: WorldState, count: number) => void
): void {
  if (world.gameOver) return;
  stepWaveDirector(world, config, dt, events);
  stepTurrets(world, dt, events);
  stepEnemies(world, dt, events);
  stepProjectiles(world, dt, events, onScrapDrop);
}
