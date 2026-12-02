import { describe, expect, it } from 'vitest';
import { ORBITAL_PHASES, createDefaultConfig } from '../../src/core/data';
import type { SimulationAudioEvent } from '../../src/core/types';
import { createDemoWorld } from '../../src/game/demo';
import { stepPower } from '../../src/game/power';
import {
  getActiveOrbitalPhase,
  loadPhaseFromStockpile,
  stepResearchLab,
  tickWorld,
} from '../../src/game/progression';
import { deserializeWorld, serializeWorld } from '../../src/game/save';
import { stepSimulation } from '../../src/game/simulation';
import {
  createWorld,
  getBuildingAt,
  placeBuilding,
  removeBuilding,
  setMachineClock,
  setMachineRecipe,
  tileIndex,
} from '../../src/game/world';

describe('soak, performance, conservation, and regression tests', () => {
  it('runs a 3,600-tick full day/night survival soak on demo world without NaNs, overflows, or stalls', () => {
    const config = createDefaultConfig();
    const world = createDemoWorld(config);

    for (let t = 0; t < 3600; t++) {
      tickWorld(world, config);
    }

    expect(world.tick).toBe(3600 + 160);
    expect(Number.isFinite(world.power.generatedMw)).toBe(true);
    expect(Number.isFinite(world.power.demandedMw)).toBe(true);
    expect(world.power.satisfaction).toBeGreaterThanOrEqual(0);
    expect(world.power.satisfaction).toBeLessThanOrEqual(1);
    expect(world.power.storedMj).toBeGreaterThanOrEqual(0);
    expect(world.power.storedMj).toBeLessThanOrEqual(world.power.capacityMj + 1e-6);
    expect(Number.isFinite(world.player.x)).toBe(true);
    expect(Number.isFinite(world.player.y)).toBe(true);

    for (const b of Object.values(world.buildings)) {
      expect(Number.isFinite(b.craftProgress)).toBe(true);
      expect(Number.isFinite(b.energyMj)).toBe(true);
      expect(Number.isFinite(b.fuelTimer)).toBe(true);
      expect(Number.isFinite(b.activePowerMw)).toBe(true);
      expect(b.slots.length).toBeLessThanOrEqual(2);
      for (const s of b.slots) {
        expect(Number.isFinite(s.progress)).toBe(true);
        expect(s.progress).toBeGreaterThanOrEqual(0);
        expect(s.progress).toBeLessThanOrEqual(1);
      }
      expect(b.tunnelQueue.length).toBeLessThanOrEqual(b.pairedId ? 10 : 4);
      for (const q of b.tunnelQueue) {
        expect(Number.isFinite(q.progress)).toBe(true);
      }
      if (b.type === 'accumulator') {
        expect(b.energyMj).toBeGreaterThanOrEqual(0);
        expect(b.energyMj).toBeLessThanOrEqual(180 + 1e-6);
      }
    }
  });

  it('conserves 100% of items across saturated belts, splitters, mergers, tunnels, and inserters over 4,000 ticks', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    const world = createWorld(501);

    // Closed belt loop + tunnel + splitter + merger
    placeBuilding(world, 'belt_mk2', 10, 10, 1, config);
    const ent = placeBuilding(world, 'tunnel', 11, 10, 1, config).entity!;
    placeBuilding(world, 'tunnel', 14, 10, 1, config);
    const spl = placeBuilding(world, 'splitter', 15, 10, 1, config).entity!;
    placeBuilding(world, 'belt_mk2', 15, 9, 2, config);
    placeBuilding(world, 'belt_mk2', 16, 10, 2, config);
    placeBuilding(world, 'belt_mk2', 15, 11, 0, config);
    placeBuilding(world, 'merger', 16, 11, 2, config);
    placeBuilding(world, 'belt_mk2', 16, 12, 3, config);
    placeBuilding(world, 'belt_mk2', 15, 12, 3, config);
    placeBuilding(world, 'belt_mk2', 14, 12, 3, config);
    placeBuilding(world, 'belt_mk2', 13, 12, 3, config);
    placeBuilding(world, 'belt_mk2', 12, 12, 3, config);
    placeBuilding(world, 'belt_mk2', 11, 12, 3, config);
    placeBuilding(world, 'belt_mk2', 10, 12, 0, config);
    placeBuilding(world, 'belt_mk2', 10, 11, 0, config);

    // Seed 20 items around the loop
    const startBelt = getBuildingAt(world, 10, 10)!;
    startBelt.slots.push({ item: 'iron_plate', progress: 0.6 }, { item: 'iron_plate', progress: 0.1 });
    ent.tunnelQueue.push(
      { item: 'iron_plate', progress: 0.9 },
      { item: 'iron_plate', progress: 0.6 },
      { item: 'iron_plate', progress: 0.3 }
    );
    spl.slots.push({ item: 'iron_plate', progress: 0.8 });
    for (const [x, y] of [
      [16, 10],
      [16, 12],
      [15, 12],
      [14, 12],
      [13, 12],
      [12, 12],
      [11, 12],
    ]) {
      const b = getBuildingAt(world, x, y)!;
      b.slots.push({ item: 'iron_plate', progress: 0.7 }, { item: 'iron_plate', progress: 0.2 });
    }

    const countAll = () => {
      let total = 0;
      for (const b of Object.values(world.buildings)) {
        total += b.slots.length + b.tunnelQueue.length;
        if (b.inserterItem) total += 1;
        total += b.inventory.iron_plate ?? 0;
      }
      return total;
    };

    const initialTotal = countAll();
    expect(initialTotal).toBe(20);

    for (let t = 0; t < 4000; t++) {
      stepSimulation(world, config);
    }

    expect(countAll()).toBe(initialTotal);
  });

  it('meets < 5 ms/tick budget on a 500+ active entity megafactory across 1,200 ticks', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    config.threat_mult.value = 0; // pure megafactory logistics/power benchmark
    const world = createWorld(502);
    world.unlockedTechs = [
      'tier_1_logistics',
      'tier_2_fortification',
      'tier_3_suit_uplink',
      'tier_4_heavy_industry',
    ];

    // Build 20 parallel 28-tile production lines (~540 entities) in upper-west sector away from Core (46..48)
    for (let row = 0; row < 20; row++) {
      const y = 4 + row * 2;
      world.resources[tileIndex(4, y)] = 'iron_ore';
      placeBuilding(world, 'miner_mk2', 4, y, 1, config);
      placeBuilding(world, 'smelter', 5, y, 1, config, { recipeId: 'smelt_iron' });
      placeBuilding(world, 'assembler', 6, y, 1, config, { recipeId: 'craft_gear' });
      for (let x = 7; x <= 32; x++) {
        if (x === 14) {
          placeBuilding(world, 'tunnel', x, y, 1, config);
        } else if (x === 17) {
          placeBuilding(world, 'tunnel', x, y, 1, config);
        } else if (x === 15 || x === 16) {
          placeBuilding(world, 'accumulator', x, y, 0, config);
        } else if (x === 25) {
          placeBuilding(world, 'splitter', x, y, 1, config);
        } else if (x === 28) {
          placeBuilding(world, 'inserter', x, y, 1, config);
        } else if (x === 29) {
          placeBuilding(world, 'storage', x, y, 0, config);
        } else {
          placeBuilding(world, 'belt_mk2', x, y, 1, config);
        }
      }
    }
    // Power with fuel-fed generators
    for (let x = 4; x < 24; x++) {
      const gen = placeBuilding(world, 'generator', x, 2, 0, config).entity!;
      gen.inputBuffer.power_cell = 50;
    }

    expect(Object.keys(world.buildings).length).toBeGreaterThanOrEqual(500);

    // Warm up JIT
    for (let t = 0; t < 50; t++) tickWorld(world, config);

    const t0 = performance.now();
    for (let t = 0; t < 1200; t++) {
      tickWorld(world, config);
    }
    const elapsedMs = performance.now() - t0;
    const msPerTick = elapsedMs / 1200;

    expect(msPerTick).toBeLessThan(5.0);
  });

  it('maintains exact deterministic save/load parity mid-run across 1,500 ticks', () => {
    const config = createDefaultConfig();
    const w1 = createDemoWorld(config);
    for (let t = 0; t < 500; t++) tickWorld(w1, config);

    const saved = serializeWorld(w1);
    const res = deserializeWorld(saved);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const w2 = res.world;

    for (let t = 0; t < 1000; t++) {
      tickWorld(w1, config);
      tickWorld(w2, config);
    }

    expect(w2.tick).toBe(w1.tick);
    expect(w2.dayTime).toBe(w1.dayTime);
    expect(w2.stockpile).toEqual(w1.stockpile);
    expect(w2.player.inventory).toEqual(w1.player.inventory);
    expect(w2.power).toEqual(w1.power);
    expect(w2.telemetry).toEqual(w1.telemetry);
    expect(w2.wave).toEqual(w1.wave);
    expect(w2.phaseIndex).toBe(w1.phaseIndex);
    expect(w2.phaseDelivered).toEqual(w1.phaseDelivered);
    expect(Object.keys(w2.buildings).length).toBe(Object.keys(w1.buildings).length);
  });

  it('refunds items inside slots, tunnelQueue, inserterItem, inputBuffer, outputBuffer, and inventory on dismantle', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    const world = createWorld(503);

    const belt = placeBuilding(world, 'belt_mk1', 10, 10, 1, config).entity!;
    belt.slots.push({ item: 'iron_ore', progress: 0.4 }, { item: 'scrap', progress: 0.1 });

    const tun = placeBuilding(world, 'tunnel', 12, 10, 1, config).entity!;
    tun.tunnelQueue.push({ item: 'circuit', progress: 0.5 }, { item: 'circuit', progress: 0.2 });

    const ins = placeBuilding(world, 'inserter', 14, 10, 1, config).entity!;
    ins.inserterItem = 'iron_gear';

    const sm = placeBuilding(world, 'smelter', 16, 10, 1, config, { recipeId: 'smelt_iron' }).entity!;
    sm.inputBuffer.iron_ore = 4;
    sm.outputBuffer = { item: 'iron_plate', count: 3 };

    const st = placeBuilding(world, 'storage', 18, 10, 0, config).entity!;
    st.inventory.steel_plate = 7;

    // Before Suit Uplink, dismantle refunds go into player.inventory!
    const bag = world.player.inventory;
    const beforeOre = bag.iron_ore ?? 0;
    const beforeScrap = bag.scrap ?? 0;
    const beforeCircuit = bag.circuit ?? 0;
    const beforeGear = bag.iron_gear ?? 0;
    const beforePlate = bag.iron_plate ?? 0;
    const beforeSteel = bag.steel_plate ?? 0;

    // Building costs also refund on dismantle (belt_mk1: 1 iron_plate; tunnel: 4 iron_plate + 2 iron_gear;
    // inserter: 2 iron_plate + 1 iron_gear + 1 scrap_wire; smelter: 4 iron_plate + 4 scrap; storage: 5 iron_plate + 4 scrap)
    removeBuilding(world, 10, 10, true);
    removeBuilding(world, 12, 10, true);
    removeBuilding(world, 14, 10, true);
    removeBuilding(world, 16, 10, true);
    removeBuilding(world, 18, 10, true);

    expect((bag.iron_ore ?? 0) - beforeOre).toBe(5); // 1 belt + 4 smelter input
    expect((bag.scrap ?? 0) - beforeScrap).toBe(1 + 4 + 4); // 1 belt + smelter cost 4 + storage cost 4
    expect((bag.circuit ?? 0) - beforeCircuit).toBe(2);
    expect((bag.iron_gear ?? 0) - beforeGear).toBe(1 + 2 + 1); // 1 held + tunnel cost 2 + inserter cost 1
    expect((bag.iron_plate ?? 0) - beforePlate).toBe(3 + 1 + 4 + 2 + 4 + 5); // 3 output + building costs
    expect((bag.steel_plate ?? 0) - beforeSteel).toBe(7);
  });

  it('pairs tunnels bidirectionally, buffers up to 4 items while unpaired, and sustains >= 4.0/s over 5-tile span', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    const world = createWorld(504);

    // 1. Place EXIT at (15, 10) BEFORE ENTRANCE at (10, 10) (5 tiles span)
    const exit = placeBuilding(world, 'tunnel', 15, 10, 1, config).entity!;
    const entrance = placeBuilding(world, 'tunnel', 10, 10, 1, config).entity!;
    expect(entrance.tunnelMode).toBe('entrance');
    expect(exit.tunnelMode).toBe('exit');
    expect(entrance.pairedId).toBe(exit.id);
    expect(exit.pairedId).toBe(entrance.id);

    // 2. Test 4-item buffer on unpaired entrance, then attach exit afterward
    const feeder = placeBuilding(world, 'storage', 9, 14, 0, config).entity!;
    feeder.inventory.iron_plate = 10;
    placeBuilding(world, 'inserter', 10, 14, 1, config);
    const soloEnt = placeBuilding(world, 'tunnel', 11, 14, 1, config).entity!;
    for (let t = 0; t < 120; t++) stepSimulation(world, config);
    expect(soloEnt.status).toBe('unpaired');
    expect(soloEnt.tunnelQueue.length).toBe(4);

    // Now place downstream exit at (16, 14) and chest at (17, 14) -> buffered items flow out!
    const soloExit = placeBuilding(world, 'tunnel', 16, 14, 1, config).entity!;
    const outChest = placeBuilding(world, 'storage', 17, 14, 0, config).entity!;
    expect(soloEnt.pairedId).toBe(soloExit.id);
    for (let t = 0; t < 160; t++) stepSimulation(world, config);
    expect(outChest.inventory.iron_plate).toBe(10);

    // 3. Test 5-tile tunnel throughput with continuous feed >= 4.0/s (10s = 200 ticks -> >= 40 items)
    const feedBelt = placeBuilding(world, 'belt_mk2', 9, 10, 1, config).entity!;
    const throughputChest = placeBuilding(world, 'storage', 16, 10, 0, config).entity!;
    for (let t = 0; t < 200; t++) {
      if (feedBelt.slots.length === 0) {
        feedBelt.slots.push({ item: 'iron_plate', progress: 1.0 });
      }
      stepSimulation(world, config);
    }
    expect(throughputChest.inventory.iron_plate ?? 0).toBeGreaterThanOrEqual(40);

    // 4. Test splitter & merger 2-slot high-speed throughput without throttling
    const b2Feed = placeBuilding(world, 'belt_mk2', 10, 20, 1, config).entity!;
    placeBuilding(world, 'splitter', 11, 20, 1, config);
    placeBuilding(world, 'merger', 12, 20, 1, config);
    const b2Out = placeBuilding(world, 'storage', 13, 20, 0, config).entity!;
    for (let t = 0; t < 200; t++) {
      if (b2Feed.slots.length < 2) {
        b2Feed.slots.push({ item: 'scrap_wire', progress: 1.0 });
      }
      stepSimulation(world, config);
    }
    expect(b2Out.inventory.scrap_wire ?? 0).toBeGreaterThanOrEqual(45);
  });

  it('scales Research Lab with speed/clock/craftMult, filters needed tech items, and verifies coal/scrap burn & blackout recovery', () => {
    const config = createDefaultConfig();
    config.free_build.value = 1;
    const world = createWorld(505);

    // 1. Lab filtering & speed scaling
    world.activeTechId = 'tier_1_logistics'; // needs iron_plate, iron_gear, scrap_wire
    const lab = placeBuilding(world, 'research_lab', 16, 15, 0, config).entity!;

    const feedBelt = placeBuilding(world, 'belt_mk2', 15, 15, 1, config).entity!;
    feedBelt.slots.push({ item: 'coal', progress: 1.0 });
    stepSimulation(world, config);
    // Coal is NOT needed by tier_1_logistics so lab rejects it
    expect(lab.inputBuffer.coal ?? 0).toBe(0);
    expect(feedBelt.slots.length).toBe(1);

    // Now test stepResearchLab rate with clock=2.0, craft_speed_mult=2.0 -> 2.0 * 2.0 * 2.0 = 8.0/s
    expect(setMachineClock(world, lab.id, 2.0, true)).toBe(true);
    lab.inputBuffer.iron_plate = 5;
    config.craft_speed_mult.value = 2.0;
    const ev: SimulationAudioEvent[] = [];
    stepResearchLab(world, lab, 1.0, 0.05, ev, config);
    expect(lab.craftProgress).toBeCloseTo(8.0 * 0.05, 3);

    // 2. Fuel generator coal burn (150 MJ / 25 MW = 6.0s = 120 ticks per coal) & blackout recovery
    config.craft_speed_mult.value = 1.0;
    const wPower = createWorld(506);
    // 8 active assemblers (32 MW > 18 MW Outpost Core -> requires 25 MW generator for 100% satisfaction)
    for (let i = 0; i < 8; i++) {
      const c = placeBuilding(wPower, 'assembler', 10 + i, 12, 0, config, {
        recipeId: 'craft_gear',
      }).entity!;
      c.status = 'working';
      c.craftProgress = 0.2;
    }
    const gen = placeBuilding(wPower, 'generator', 10, 10, 0, config).entity!;
    gen.inputBuffer.coal = 1;
    stepPower(wPower, config, 0.05);
    expect(gen.fuelTimer).toBeCloseTo(6.0, 3); // 150 MJ / 25 MW = 6.0s
    expect(wPower.power.generatedMw).toBeCloseTo(43, 2); // 18 Core + 25 Generator
    expect(wPower.power.satisfaction).toBe(1.0);

    // Drain fuel completely over 120 ticks (6.0s) and starve
    for (let t = 0; t < 120; t++) stepPower(wPower, config, 0.05);
    expect(gen.fuelTimer).toBe(0);
    expect(gen.status).toBe('input_starved');
    expect(wPower.power.satisfaction).toBeCloseTo(18 / 32, 2);

    // Re-supply scrap (45 MJ / 25 MW = 1.8s) -> power recovers immediately to 100%
    gen.inputBuffer.scrap = 1;
    stepPower(wPower, config, 0.05);
    expect(gen.status).toBe('working');
    expect(wPower.power.generatedMw).toBeCloseTo(43, 2);
    expect(wPower.power.satisfaction).toBe(1.0);
  });

  it('enforces recipe tech gates, applies +50% sector_stabilization overdrive speed, and completes Milestones 1->3 victory', () => {
    const config = createDefaultConfig();
    const world = createWorld(507);
    world.player.inventory.iron_plate = 50;
    world.player.inventory.iron_gear = 50;
    world.player.inventory.scrap_wire = 50;
    world.unlockedTechs = ['tier_1_logistics'];

    // Tier 1 unlocked: assembler works, but craft_piercing_ammo (T2) and craft_defense_core (T3) must be gated
    const asm = placeBuilding(world, 'assembler', 12, 12, 1, config, {
      recipeId: 'craft_defense_core',
    }).entity!;
    expect(asm.recipeId).toBe('auto');
    expect(setMachineRecipe(world, asm.id, 'craft_piercing_ammo', config)).toBe(false);
    expect(setMachineRecipe(world, asm.id, 'craft_defense_core', config)).toBe(false);

    // Unlock T2 -> craft_piercing_ammo allowed, craft_defense_core still locked
    world.unlockedTechs.push('tier_2_fortification');
    expect(setMachineRecipe(world, asm.id, 'craft_piercing_ammo', config)).toBe(true);
    expect(setMachineRecipe(world, asm.id, 'craft_defense_core', config)).toBe(false);

    // Unlock T3 -> craft_defense_core allowed
    world.unlockedTechs.push('tier_3_suit_uplink');
    expect(setMachineRecipe(world, asm.id, 'craft_defense_core', config)).toBe(true);

    // Unlock sector_stabilization -> +50% global speed boost (1.5x)
    const belt = placeBuilding(world, 'belt_mk1', 15, 15, 1, config).entity!;
    belt.slots.push({ item: 'iron_ore', progress: 0 });
    stepSimulation(world, config);
    const baseStep = belt.slots[0].progress; // 2.2 * 0.05 = 0.11

    world.unlockedTechs.push('tier_4_heavy_industry', 'sector_stabilization');
    belt.slots = [{ item: 'iron_ore', progress: 0 }];
    stepSimulation(world, config);
    const overdriveStep = belt.slots[0].progress; // 2.2 * 1.5 * 0.05 = 0.165
    expect(overdriveStep).toBeCloseTo(baseStep * 1.5, 4);

    // Complete all 3 Sector Stabilization Milestones -> orbitalLaunches === 3 && victoryAchieved === true
    for (let p = 0; p < ORBITAL_PHASES.length; p++) {
      const phase = getActiveOrbitalPhase(world)!;
      for (const req of phase.requirements) {
        world.stockpile[req.item] = (world.stockpile[req.item] ?? 0) + req.count;
      }
      const ev: SimulationAudioEvent[] = [];
      loadPhaseFromStockpile(world, ev);
      expect(ev.some((e) => e.kind === 'launch')).toBe(true);
    }
    expect(world.orbitalLaunches).toBe(3);
    expect(world.victoryAchieved).toBe(true);
  });
});
