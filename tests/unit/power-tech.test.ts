import { describe, expect, it } from 'vitest';
import { HUB_ORIGIN, createDefaultConfig } from '../../src/core/data';
import { computeOverclockPower, stepPower } from '../../src/game/power';
import {
  getRollingRates,
  tickWorld,
  unlockTechFromStockpile,
} from '../../src/game/progression';
import {
  createWorld,
  placeBuilding,
  setMachineClock,
} from '../../src/game/world';

describe('power grid, multi-fuel generators, overclocking, and tech progression', () => {
  it('applies c^1.6 overclock power scaling and linear craft speed boost', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    config.threat_mult.value = 0;
    const world = createWorld(300);

    world.unlockedTechs = [
      'tier_1_logistics',
      'tier_2_fortification',
      'tier_3_suit_uplink',
      'tier_4_heavy_industry',
    ];

    const smelter = placeBuilding(world, 'smelter', 10, 10, 1, config, {
      recipeId: 'smelt_iron',
    }).entity!;
    expect(setMachineClock(world, smelter.id, 2.0)).toBe(true);
    expect(computeOverclockPower(3, 2.0, true)).toBeCloseTo(3 * Math.pow(2, 1.6), 3);

    smelter.inputBuffer.iron_ore = 10;
    for (let t = 0; t < 16; t++) {
      tickWorld(world, config);
    }

    expect(smelter.outputBuffer?.item).toBe('iron_plate');
    expect(smelter.outputBuffer?.count).toBeGreaterThanOrEqual(1);
    expect(world.power.demandedMw).toBeGreaterThan(8.5);
  });

  it('scales machine speed proportionally during power brownouts (eta = 0.5)', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    config.threat_mult.value = 0;
    const world = createWorld(301);

    // Outpost Core supplies 18 MW; place 9 active assemblers (4 MW each = 36 MW) -> 18 / 36 = 0.5 satisfaction
    const assemblers = [];
    for (let i = 0; i < 9; i++) {
      const a = placeBuilding(world, 'assembler', 10 + i, 10, 0, config, {
        recipeId: 'craft_gear',
      }).entity!;
      a.inputBuffer.iron_plate = 6;
      assemblers.push(a);
    }

    for (let t = 0; t < 24; t++) {
      tickWorld(world, config);
    }

    expect(world.power.satisfaction).toBeCloseTo(0.5, 2);
    expect(assemblers[0].outputBuffer).toBeNull();
    expect(assemblers[0].craftProgress).toBeCloseTo(0.5, 1);
  });

  it('burns coal and emergency scrap in Generators and buffers surplus into Accumulators', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    config.threat_mult.value = 0;
    const world = createWorld(302);

    const gen = placeBuilding(world, 'generator', 10, 10, 0, config).entity!;
    const acc = placeBuilding(world, 'accumulator', 12, 10, 0, config).entity!;

    gen.inputBuffer.scrap = 2;
    for (let i = 0; i < 6; i++) stepPower(world, config, 0.5);
    expect(world.power.generatedMw).toBeCloseTo(18 + 25, 1);
    expect(acc.energyMj).toBeGreaterThan(35);

    // Drain fuel and place heavy load -> accumulator discharges to maintain 100% satisfaction
    gen.inputBuffer.scrap = 0;
    gen.fuelTimer = 0;
    for (let i = 0; i < 8; i++) {
      const s = placeBuilding(world, 'smelter', 10 + i, 14, 0, config, {
        recipeId: 'smelt_iron',
      }).entity!;
      s.status = 'working';
      s.craftProgress = 0.3;
    }

    const beforeMj = acc.energyMj;
    stepPower(world, config, 0.5);
    expect(world.power.satisfaction).toBe(1.0);
    expect(acc.energyMj).toBeLessThan(beforeMj);
  });

  it('unlocks techs and completes Milestone 1 via conveyor delivery to Outpost Core', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    config.threat_mult.value = 0;
    const world = createWorld(303);

    world.stockpile.iron_plate = 30;
    world.stockpile.iron_gear = 15;
    world.stockpile.scrap_wire = 20;
    expect(unlockTechFromStockpile(world, 'tier_1_logistics')).toBe(true);
    expect(world.unlockedTechs).toContain('tier_1_logistics');

    // Feed Milestone 1 requirements into Outpost Core at (HUB_ORIGIN - 1, HUB_ORIGIN + 1)
    const feed = placeBuilding(world, 'belt_mk2', HUB_ORIGIN - 1, HUB_ORIGIN + 1, 1, config).entity!;
    const reqs: Array<[keyof typeof world.stockpile, number]> = [
      ['iron_plate', 30],
      ['iron_gear', 15],
      ['ammo_round', 24],
      ['repair_kit', 5],
    ];
    for (const [item, count] of reqs) {
      for (let i = 0; i < count; i++) {
        feed.slots = [{ item, progress: 1.0 }];
        tickWorld(world, config);
      }
    }

    expect(world.orbitalLaunches).toBe(1);
    expect(world.phaseIndex).toBe(1);

    const smelter = placeBuilding(world, 'smelter', 16, 15, 1, config, {
      recipeId: 'smelt_iron',
    }).entity!;
    smelter.inputBuffer.iron_ore = 3;
    for (let t = 0; t < 35; t++) tickWorld(world, config);
    const rates = getRollingRates(world);
    expect(rates.producedPerMin.iron_plate ?? 0).toBeGreaterThanOrEqual(1);
  });
});
