import { describe, expect, it } from 'vitest';
import { HUB_ORIGIN, createDefaultConfig } from '../../src/core/data';
import { stepSimulation } from '../../src/game/simulation';
import { createWorld, placeBuilding, tileIndex } from '../../src/game/world';

describe('production chains', () => {
  it('extracts scrap, recycles iron plates in a Smelter, crafts gears, and delivers them to the Outpost Core', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    config.threat_mult.value = 0;
    const world = createWorld(200);

    // Outpost Core sits at (46..48, 46..48); feed into West dock at (45, 47)
    const y = HUB_ORIGIN + 1;
    world.resources[tileIndex(HUB_ORIGIN - 5, y)] = 'scrap_pile';

    placeBuilding(world, 'miner', HUB_ORIGIN - 5, y, 1, config);
    placeBuilding(world, 'smelter', HUB_ORIGIN - 4, y, 1, config, { recipeId: 'auto' });
    placeBuilding(world, 'assembler', HUB_ORIGIN - 3, y, 1, config, { recipeId: 'craft_gear' });
    placeBuilding(world, 'belt_mk2', HUB_ORIGIN - 2, y, 1, config);
    placeBuilding(world, 'belt_mk2', HUB_ORIGIN - 1, y, 1, config);

    const startGears = world.stockpile.iron_gear ?? 0;

    for (let t = 0; t < 480; t++) {
      stepSimulation(world, config);
    }

    const endGears = world.stockpile.iron_gear ?? 0;
    expect(endGears - startGears).toBeGreaterThanOrEqual(3);
  });

  it('auto-locks multi-input Smelter recipes cleanly regardless of ingredient arrival order', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    const world = createWorld(201);
    world.unlockedTechs = ['tier_1_logistics', 'tier_2_fortification'];

    const inCoal = placeBuilding(world, 'storage', 10, 10, 0, config).entity!;
    const inPlates = placeBuilding(world, 'storage', 10, 12, 0, config).entity!;
    placeBuilding(world, 'inserter', 11, 10, 1, config);
    placeBuilding(world, 'inserter', 11, 12, 1, config);
    placeBuilding(world, 'belt_mk2', 12, 10, 2, config);
    placeBuilding(world, 'belt_mk2', 12, 12, 0, config);

    const smelter = placeBuilding(world, 'smelter', 12, 11, 1, config, {
      recipeId: 'auto',
    }).entity!;
    const outSteel = placeBuilding(world, 'storage', 13, 11, 0, config).entity!;

    inCoal.inventory.coal = 4;
    for (let t = 0; t < 30; t++) stepSimulation(world, config);
    expect(smelter.lockedRecipeId).toBe('forge_steel');

    inPlates.inventory.iron_plate = 8;
    for (let t = 0; t < 200; t++) stepSimulation(world, config);

    expect(outSteel.inventory.steel_plate).toBeGreaterThanOrEqual(2);
  });

  it('crafts Defense Cores in an Assembler once Tier 3 Suit Uplink is unlocked', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    const world = createWorld(202);
    world.unlockedTechs = ['tier_1_logistics', 'tier_2_fortification', 'tier_3_suit_uplink'];

    const assembler = placeBuilding(world, 'assembler', 15, 15, 1, config, {
      recipeId: 'craft_defense_core',
    }).entity!;
    const out = placeBuilding(world, 'storage', 16, 15, 0, config).entity!;

    assembler.inputBuffer.steel_plate = 4;
    assembler.inputBuffer.circuit = 4;
    assembler.inputBuffer.power_cell = 2;

    for (let t = 0; t < 240; t++) {
      stepSimulation(world, config);
    }

    expect(out.inventory.defense_core).toBe(2);
  });
});
