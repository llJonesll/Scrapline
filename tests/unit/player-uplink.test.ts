import { describe, expect, it } from 'vitest';
import { HUB_ORIGIN, HUB_SIZE, createDefaultConfig } from '../../src/core/data';
import {
  fireSuitBlaster,
  handCraftRecipe,
  rechargeSuitWithCell,
  stepPlayer,
  useRepairKit,
} from '../../src/game/player';
import { unlockTechFromStockpile } from '../../src/game/progression';
import {
  collectFromCoreToPlayer,
  createWorld,
  depositPlayerToCore,
  isSuitUplinkUnlocked,
  mineTileManual,
  placeBuilding,
  tileIndex,
} from '../../src/game/world';

describe('Survivor avatar movement, hand-crafting, and progressive Suit Logistics Uplink', () => {
  it('moves with WASD, walks across belts, collides with solid machines, and recharges Suit Energy near Core', () => {
    const cfg = createDefaultConfig();
    cfg.free_build.value = 1;
    const world = createWorld(701);

    const startX = 20.5;
    const startY = 20.5;
    world.player.x = startX;
    world.player.y = startY;
    world.player.suitEnergy = 50;

    // Place a walkable belt at (21, 20) and a solid smelter at (23, 20)
    placeBuilding(world, 'belt_mk1', 21, 20, 1, cfg);
    placeBuilding(world, 'smelter', 23, 20, 1, cfg);

    // Move East across the belt
    for (let i = 0; i < 12; i++) {
      stepPlayer(world, { moveX: 1, moveY: 0, sprint: false }, 0.05);
    }
    expect(world.player.x).toBeGreaterThan(21.2);

    // Keep moving East into solid smelter at x=23 -> blocked before x=23
    for (let i = 0; i < 20; i++) {
      stepPlayer(world, { moveX: 1, moveY: 0, sprint: false }, 0.05);
    }
    expect(world.player.x).toBeLessThan(23.0);

    // Move Survivor right next to Outpost Core -> fast energy & HP regen
    world.player.x = HUB_ORIGIN + HUB_SIZE * 0.5;
    world.player.y = HUB_ORIGIN + HUB_SIZE + 1.0;
    world.player.suitEnergy = 30;
    world.player.hp = 60;
    for (let i = 0; i < 20; i++) {
      stepPlayer(world, { moveX: 0, moveY: 0, sprint: false }, 0.05);
    }
    expect(world.player.suitEnergy).toBeGreaterThan(45);
    expect(world.player.hp).toBeGreaterThan(63);
  });

  it('starts with separate Survivor Bag vs Outpost Core stockpile, then unifies them after unlocking tier_3_suit_uplink', () => {
    const cfg = createDefaultConfig();
    const world = createWorld(702);

    expect(isSuitUplinkUnlocked(world)).toBe(false);

    // Empty player's personal iron_plate while keeping plenty in Outpost Core stockpile
    world.player.inventory = {};
    world.stockpile = {
      iron_plate: 50,
      iron_gear: 20,
      scrap_wire: 20,
      steel_plate: 30,
      circuit: 20,
      power_cell: 12,
      ammo_round: 30,
    };

    // Trying to build a belt_mk1 (cost: 1 iron_plate) fails while personal bag is empty!
    expect(placeBuilding(world, 'belt_mk1', 15, 15, 1, cfg).ok).toBe(false);

    // Manual mining adds directly to personal bag
    world.resources[tileIndex(14, 15)] = 'scrap_pile';
    expect(mineTileManual(world, 14, 15)).toBe('scrap');
    expect(mineTileManual(world, 14, 15)).toBe('scrap');
    expect(world.player.inventory.scrap).toBe(2);

    // Pocket hand-crafting converts 2 scrap -> 1 iron_plate in personal bag
    const hc = handCraftRecipe(world, 'recycle_scrap', cfg);
    expect(hc.ok).toBe(true);
    expect(world.player.inventory.iron_plate).toBe(1);

    // Now building belt_mk1 succeeds using personal bag!
    expect(placeBuilding(world, 'belt_mk1', 15, 15, 1, cfg).ok).toBe(true);
    expect(world.player.inventory.iron_plate).toBe(0);

    // Far away from Core (14, 15 vs Core 47.5, 47.5), collectFromCoreToPlayer returns 0
    world.player.x = 14.5;
    world.player.y = 15.5;
    expect(collectFromCoreToPlayer(world)).toBe(0);

    // Walk next to Core -> collectFromCoreToPlayer & depositPlayerToCore work
    world.player.x = HUB_ORIGIN + 1.5;
    world.player.y = HUB_ORIGIN + HUB_SIZE + 1.0;
    const collected = collectFromCoreToPlayer(world, 10);
    expect(collected).toBeGreaterThan(0);
    expect(world.player.inventory.iron_plate).toBe(10);

    world.player.inventory.scrap = 25;
    const deposited = depositPlayerToCore(world);
    expect(deposited).toBeGreaterThanOrEqual(25);
    expect(world.stockpile.scrap).toBe(25);

    // Unlock Tier 1 -> Tier 2 -> Tier 3 (`tier_3_suit_uplink`)
    // Replenish Core stockpile for tech costs
    world.stockpile = {
      iron_plate: 100,
      iron_gear: 40,
      scrap_wire: 60,
      ammo_round: 40,
      steel_plate: 50,
      circuit: 40,
      power_cell: 20,
    };
    world.player.inventory = {};

    expect(unlockTechFromStockpile(world, 'tier_1_logistics')).toBe(true);
    expect(unlockTechFromStockpile(world, 'tier_2_fortification')).toBe(true);
    expect(unlockTechFromStockpile(world, 'tier_3_suit_uplink')).toBe(true);
    expect(isSuitUplinkUnlocked(world)).toBe(true);

    // Move Survivor far away to corner (8, 8) with EMPTY personal bag:
    // Building & hand-crafting now seamlessly pull directly from Outpost Core via Suit Uplink!
    world.player.x = 8.5;
    world.player.y = 8.5;
    expect(world.player.inventory.iron_plate ?? 0).toBe(0);

    const beforeCorePlates = world.stockpile.iron_plate ?? 0;
    const remoteBuild = placeBuilding(world, 'turret', 9, 8, 1, cfg);
    expect(remoteBuild.ok).toBe(true);
    expect(world.stockpile.iron_plate).toBe(beforeCorePlates - 6);
  });

  it('supports Repair Kits, Power Cell recharge, and emergency Suit Plasma Blaster', () => {
    const world = createWorld(703);
    world.player.hp = 40;
    world.player.suitEnergy = 20;
    world.player.inventory.repair_kit = 2;
    world.player.inventory.power_cell = 1;

    expect(useRepairKit(world)).toBe(true);
    expect(world.player.hp).toBe(85);

    // Damage Outpost Core and repair it with second kit
    world.buildings[1].hp = 700;
    world.player.hp = 100;
    expect(useRepairKit(world, 1)).toBe(true);
    expect(world.buildings[1].hp).toBe(850);

    expect(rechargeSuitWithCell(world)).toBe(true);
    expect(world.player.suitEnergy).toBe(85);

    expect(fireSuitBlaster(world, world.player.x + 4, world.player.y)).toBe(true);
    expect(world.projectiles.length).toBe(1);
    expect(world.projectiles[0].fromPlayer).toBe(true);
  });
});
