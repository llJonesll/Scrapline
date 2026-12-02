/**
 * Showcase Demo Outpost for Scrapline:
 * Pre-built scrap recycling, iron smelting, coal power generation, automated conveyor
 * ammunition ring feeding 4-quadrant Defense Turrets around the Outpost Core, and active scout drones!
 */
import { createDefaultConfig, HUB_ORIGIN } from '../core/data';
import type { Direction, GameConfig, ResourceType, WorldState } from '../core/types';
import { spawnWaveEnemy } from './combat';
import { tickWorld } from './progression';
import { createWorld, placeBuilding, tileIndex } from './world';

function paintRectResource(
  world: WorldState,
  x0: number,
  y0: number,
  w: number,
  h: number,
  res: ResourceType
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      world.resources[tileIndex(x, y)] = res;
    }
  }
}

function buildBeltRun(
  world: WorldState,
  pts: Array<[number, number, Direction]>,
  cfg: GameConfig,
  tier: 'belt_mk1' | 'belt_mk2' = 'belt_mk1'
): void {
  for (let i = 0; i < pts.length; i++) {
    const [x, y, dir] = pts[i];
    placeBuilding(world, tier, x, y, dir, cfg);
  }
}

export function createDemoWorld(baseConfig?: GameConfig): WorldState {
  const cfg = createDefaultConfig();
  if (baseConfig) {
    cfg.seed.value = baseConfig.seed.value;
  }
  cfg.free_build.value = 1;

  const world = createWorld(cfg.seed.value);
  world.unlockedTechs = ['tier_1_logistics', 'tier_2_fortification'];
  world.activeTechId = 'tier_3_suit_uplink';

  // Outpost Core is 3x3 at (46..48, 46..48), center (47.5, 47.5)
  const hx = HUB_ORIGIN; // 46
  const hy = HUB_ORIGIN; // 46

  paintRectResource(world, hx - 10, hy - 10, 24, 22, 'none');

  // 1. West Scrap Recycling -> Outpost Core West Intake (hx - 1, hy + 1)
  paintRectResource(world, hx - 8, hy, 3, 3, 'scrap_pile');
  placeBuilding(world, 'miner', hx - 7, hy + 1, 1, cfg);
  placeBuilding(world, 'belt_mk2', hx - 6, hy + 1, 1, cfg);
  placeBuilding(world, 'smelter', hx - 5, hy + 1, 1, cfg, { recipeId: 'recycle_scrap' });
  buildBeltRun(
    world,
    [
      [hx - 4, hy + 1, 1],
      [hx - 3, hy + 1, 1],
      [hx - 2, hy + 1, 1],
      [hx - 1, hy + 1, 1],
    ],
    cfg,
    'belt_mk2'
  );

  // 2. North Coal Patch -> Fuel Generator + Coal feed for Ammo Assembler
  paintRectResource(world, hx, hy - 9, 5, 3, 'coal');
  placeBuilding(world, 'miner', hx + 1, hy - 7, 2, cfg);
  placeBuilding(world, 'belt_mk2', hx + 1, hy - 6, 2, cfg);
  const gen = placeBuilding(world, 'generator', hx + 1, hy - 5, 2, cfg).entity!;
  gen.inputBuffer.coal = 16;

  placeBuilding(world, 'miner', hx + 3, hy - 7, 1, cfg);
  buildBeltRun(
    world,
    [
      [hx + 4, hy - 7, 1],
      [hx + 5, hy - 7, 1],
      [hx + 6, hy - 7, 2],
      [hx + 6, hy - 6, 2],
      [hx + 6, hy - 5, 2],
    ],
    cfg,
    'belt_mk2'
  );

  // 3. East Iron Vein -> Smelter -> Ammo Assembler (hx + 6, hy - 4, dir=1 East)
  paintRectResource(world, hx + 4, hy - 1, 3, 3, 'iron_ore');
  placeBuilding(world, 'miner', hx + 5, hy, 0, cfg);
  placeBuilding(world, 'smelter', hx + 5, hy - 1, 0, cfg, { recipeId: 'smelt_iron' });
  buildBeltRun(
    world,
    [
      [hx + 5, hy - 2, 0],
      [hx + 5, hy - 3, 0],
      [hx + 5, hy - 4, 1],
    ],
    cfg,
    'belt_mk2'
  );

  const ammoAsm = placeBuilding(world, 'assembler', hx + 6, hy - 4, 1, cfg, {
    recipeId: 'craft_ammo',
  }).entity!;
  ammoAsm.inputBuffer.iron_plate = 20;
  ammoAsm.inputBuffer.coal = 12;

  // Primary Splitter at (hx + 7, hy - 4, dir=1 East) distributing ammo to 4 perimeter Defense Turrets:
  placeBuilding(world, 'splitter', hx + 7, hy - 4, 1, cfg);

  // Branch A (East): NE Defense Turret at (hx + 8, hy - 4)
  const tNE = placeBuilding(world, 'turret', hx + 8, hy - 4, 1, cfg).entity!;
  tNE.inputBuffer.ammo_round = 18;

  // Branch B (North -> West): NW Defense Turret at (hx - 2, hy - 2) guarding North & West
  buildBeltRun(
    world,
    [
      [hx + 7, hy - 5, 0],
      [hx + 7, hy - 6, 0],
      [hx + 7, hy - 7, 0],
      [hx + 7, hy - 8, 0],
      [hx + 7, hy - 9, 0],
      [hx + 7, hy - 10, 3],
      [hx + 6, hy - 10, 3],
      [hx + 5, hy - 10, 3],
      [hx + 4, hy - 10, 3],
      [hx + 3, hy - 10, 3],
      [hx + 2, hy - 10, 3],
      [hx + 1, hy - 10, 3],
      [hx, hy - 10, 3],
      [hx - 1, hy - 10, 3],
      [hx - 2, hy - 10, 2],
      [hx - 2, hy - 9, 2],
      [hx - 2, hy - 8, 2],
      [hx - 2, hy - 7, 2],
      [hx - 2, hy - 6, 2],
      [hx - 2, hy - 5, 2],
      [hx - 2, hy - 4, 2],
      [hx - 2, hy - 3, 2],
    ],
    cfg,
    'belt_mk2'
  );
  const tNW = placeBuilding(world, 'turret', hx - 2, hy - 2, 3, cfg).entity!;
  tNW.inputBuffer.ammo_round = 18;

  // Branch C (South): Secondary Splitter at (hx + 7, hy + 4, dir=3 West) -> SE & S/SW Turrets
  buildBeltRun(
    world,
    [
      [hx + 7, hy - 3, 2],
      [hx + 7, hy - 2, 2],
      [hx + 7, hy - 1, 2],
      [hx + 7, hy, 2],
      [hx + 7, hy + 1, 2],
      [hx + 7, hy + 2, 2],
      [hx + 7, hy + 3, 2],
    ],
    cfg,
    'belt_mk2'
  );
  placeBuilding(world, 'splitter', hx + 7, hy + 4, 3, cfg);

  const tSE = placeBuilding(world, 'turret', hx + 7, hy + 5, 1, cfg).entity!;
  tSE.inputBuffer.ammo_round = 18;

  buildBeltRun(
    world,
    [
      [hx + 6, hy + 4, 3],
      [hx + 5, hy + 4, 3],
      [hx + 4, hy + 4, 3],
      [hx + 3, hy + 4, 3],
    ],
    cfg,
    'belt_mk2'
  );
  const tSW = placeBuilding(world, 'turret', hx + 2, hy + 4, 2, cfg).entity!;
  tSW.inputBuffer.ammo_round = 18;

  // Protective Scrap Barricade Walls on East flank
  for (let wy = hy - 3; wy <= hy + 1; wy++) {
    placeBuilding(world, 'wall', hx + 10, wy, 1, cfg);
  }

  // 4. South Gear Line -> Outpost Core South Intake (hx, hy + 3)
  paintRectResource(world, hx - 1, hy + 7, 3, 3, 'iron_ore');
  placeBuilding(world, 'miner', hx, hy + 8, 0, cfg);
  placeBuilding(world, 'smelter', hx, hy + 7, 0, cfg, { recipeId: 'smelt_iron' });
  placeBuilding(world, 'belt_mk2', hx, hy + 6, 0, cfg);
  placeBuilding(world, 'assembler', hx, hy + 5, 0, cfg, { recipeId: 'craft_gear' });
  placeBuilding(world, 'belt_mk2', hx, hy + 4, 0, cfg);
  placeBuilding(world, 'belt_mk2', hx, hy + 3, 0, cfg);

  // Warm up factory for 160 ticks (8s) so belts & turrets have live ammo flowing
  cfg.free_build.value = 0;
  const warmCfg = createDefaultConfig();
  warmCfg.threat_mult.value = 0;
  for (let t = 0; t < 160; t++) {
    tickWorld(world, warmCfg);
  }

  // Position Survivor beside Outpost Core inside turret umbrella & spawn East scouting pack
  world.player.x = hx + 3.5;
  world.player.y = hy + 1.5;
  world.dayTime = 0.74;
  world.wave.isNight = true;
  world.wave.nightNumber = 1;
  world.wave.waveActive = true;
  world.wave.spawnEdge = 1;

  for (let k = 0; k < 3; k++) {
    const drone = spawnWaveEnemy(world, 'drone_scout', 1);
    drone.x = hx + 15 + k * 1.5;
    drone.y = hy - 2 + k * 1.4;
  }

  return world;
}
