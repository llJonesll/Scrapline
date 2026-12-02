import { describe, expect, it } from 'vitest';
import { HUB_ORIGIN, createDefaultConfig } from '../../src/core/data';
import type { SimulationAudioEvent } from '../../src/core/types';
import {
  DAY_END_FRACTION,
  NIGHT_START_FRACTION,
  spawnWaveEnemy,
  stepCombat,
} from '../../src/game/combat';
import { tickWorld } from '../../src/game/progression';
import { createWorld, placeBuilding, tileIndex } from '../../src/game/world';

describe('automated defense turrets, ammo conveyor logistics, and night threat waves', () => {
  it('feeds crafted ammo_round along belts into a Defense Turret that eliminates incoming drones', () => {
    const cfg = createDefaultConfig();
    cfg.free_build.value = 1;
    cfg.threat_mult.value = 0; // manual spawn control for deterministic turret test
    const world = createWorld(801);

    // Build automated Iron -> Smelter + Coal -> Assembler (craft_ammo) -> Belt -> Turret chain on East Core approach
    const bx = HUB_ORIGIN + 4;
    const by = HUB_ORIGIN + 1;
    world.resources[tileIndex(bx, by)] = 'iron_ore';
    world.resources[tileIndex(bx + 2, by - 2)] = 'coal';

    placeBuilding(world, 'miner', bx, by, 1, cfg);
    placeBuilding(world, 'smelter', bx + 1, by, 1, cfg, { recipeId: 'smelt_iron' });
    placeBuilding(world, 'miner', bx + 2, by - 2, 2, cfg);
    placeBuilding(world, 'belt_mk1', bx + 2, by - 1, 2, cfg);
    placeBuilding(world, 'assembler', bx + 2, by, 1, cfg, { recipeId: 'craft_ammo' });
    placeBuilding(world, 'belt_mk1', bx + 3, by, 1, cfg);
    const turret = placeBuilding(world, 'turret', bx + 4, by, 1, cfg).entity!;

    // Add generator so satisfaction stays at 100%
    const gen = placeBuilding(world, 'generator', bx, by - 2, 0, cfg).entity!;
    gen.inputBuffer.power_cell = 10;

    // Move Survivor away from East flank so drone marches straight toward turret & Core
    world.player.x = HUB_ORIGIN - 2;
    world.player.y = HUB_ORIGIN + 1.5;

    // Before ammo arrives, turret reports 'input_starved'
    tickWorld(world, cfg);
    expect(turret.status).toBe('input_starved');

    // Run 220 ticks (11s) so ammo is crafted and conveyed into turret inputBuffer
    for (let t = 0; t < 220; t++) {
      tickWorld(world, cfg);
    }
    expect(turret.inputBuffer.ammo_round ?? 0).toBeGreaterThan(0);

    // Spawn a scout drone 6 tiles East of the turret marching West toward the Core
    const drone = spawnWaveEnemy(world, 'drone_scout', 1);
    drone.x = bx + 10.0;
    drone.y = by + 0.5;

    let fired = false;
    let killed = false;
    for (let t = 0; t < 120; t++) {
      const events = tickWorld(world, cfg);
      if (events.some((e) => e.kind === 'turret_fire')) fired = true;
      if (events.some((e) => e.kind === 'enemy_kill')) killed = true;
      if (world.enemies.length === 0) break;
    }

    expect(fired).toBe(true);
    expect(killed).toBe(true);
    expect(world.enemies.length).toBe(0);
    expect(world.wave.totalKilled).toBe(1);
    expect(world.player.inventory.scrap ?? 0).toBeGreaterThan(16); // dropped scrap looted
  });

  it('triggers Dusk wave_warning, Night wave_start spawns, wall blocking, and Game Over if Outpost Core falls', () => {
    const cfg = createDefaultConfig();
    const world = createWorld(802);

    // Advance into Dusk window -> emits wave_warning
    world.dayTime = DAY_END_FRACTION + 0.01;
    const duskEvents: SimulationAudioEvent[] = [];
    stepCombat(world, cfg, 0.05, duskEvents);
    expect(duskEvents.some((e) => e.kind === 'wave_warning')).toBe(true);
    expect(world.wave.duskWarningIssued).toBe(true);

    // Advance into Night onset -> emits wave_start and queues enemy spawns
    world.dayTime = NIGHT_START_FRACTION + 0.01;
    const nightEvents: SimulationAudioEvent[] = [];
    stepCombat(world, cfg, 0.05, nightEvents);
    expect(nightEvents.some((e) => e.kind === 'wave_start')).toBe(true);
    expect(world.wave.isNight).toBe(true);
    expect(world.wave.nightNumber).toBe(1);
    expect(world.wave.spawnsRemaining).toBeGreaterThan(0);

    // Place a heavy drone adjacent to Outpost Core with 10 HP remaining -> Core breach triggers game_over
    const core = world.buildings[1];
    core.hp = 10;
    const boss = spawnWaveEnemy(world, 'drone_heavy', 1);
    boss.x = HUB_ORIGIN + 1.5;
    boss.y = HUB_ORIGIN - 0.2;
    world.player.x = 5; // keep player out of aggro range so enemy hits Core
    world.player.y = 5;

    const breachEvents: SimulationAudioEvent[] = [];
    stepCombat(world, cfg, 0.05, breachEvents);
    expect(core.hp).toBe(0);
    expect(world.gameOver).toBe(true);
    expect(breachEvents.some((e) => e.kind === 'game_over')).toBe(true);
  });
});
