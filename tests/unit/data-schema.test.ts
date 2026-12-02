import { describe, expect, it } from 'vitest';
import rawConfig from '../../data/config.json';
import rawBuildings from '../../data/factory_buildings.json';
import rawItems from '../../data/factory_items.json';
import rawRecipes from '../../data/factory_recipes.json';
import rawTechs from '../../data/factory_techs.json';
import rawEnemies from '../../data/survival_enemies.json';
import configSchema from '../../data/schemas/config.schema.json';
import buildingsSchema from '../../data/schemas/factory_buildings.schema.json';
import itemsSchema from '../../data/schemas/factory_items.schema.json';
import recipesSchema from '../../data/schemas/factory_recipes.schema.json';
import techsSchema from '../../data/schemas/factory_techs.schema.json';
import enemiesSchema from '../../data/schemas/survival_enemies.schema.json';
import {
  BUILDING_IDS,
  BUILDING_STATUS_TRANSITIONS,
  BUILDINGS,
  DEFAULT_CONFIG,
  ENEMY_IDS,
  HUB_ORIGIN,
  HUB_SIZE,
  ITEM_IDS,
  ITEMS,
  ORBITAL_PHASES,
  RECIPES,
  RECIPES_BY_BUILDING,
  RECIPE_LIST,
  TECH_BY_ID,
  TECHS,
  createDefaultConfig,
  isProcessorType,
} from '../../src/core/data';
import type { BuildingStatus, ItemId } from '../../src/core/types';
import { createWorld, isHubTile, tileIndex } from '../../src/game/world';
import { getBundle } from '../../src/ui/i18n';

const SNAKE_CASE_RE = /^[a-z][a-z0-9_]*$/;
const ALL_STATUSES: readonly BuildingStatus[] = [
  'working',
  'idle',
  'no_power',
  'input_starved',
  'output_full',
  'no_resource',
  'unpaired',
];
const ACTIVE_FEATURE_GATES = new Set([
  'suit_logistics_uplink',
  'steel_metallurgy',
  'overclock',
  'orbital_overdrive',
]);

type JsonSchemaNode = {
  $ref?: string;
  $defs?: Record<string, JsonSchemaNode>;
  type?: string;
  required?: string[];
  additionalProperties?: boolean;
  properties?: Record<string, JsonSchemaNode>;
  patternProperties?: Record<string, JsonSchemaNode>;
  enum?: unknown[];
  pattern?: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minLength?: number;
  minItems?: number;
  minProperties?: number;
  items?: JsonSchemaNode;
};

function resolveRef(root: JsonSchemaNode, ref: string): JsonSchemaNode {
  const prefix = '#/$defs/';
  if (!ref.startsWith(prefix) || !root.$defs) {
    throw new Error(`Unsupported schema ref: ${ref}`);
  }
  const key = ref.slice(prefix.length);
  const target = root.$defs[key];
  if (!target) {
    throw new Error(`Missing schema $def: ${key}`);
  }
  return target;
}

function assertMatchesJsonSchema(
  value: unknown,
  node: JsonSchemaNode,
  root: JsonSchemaNode,
  path = '$'
): void {
  if (node.$ref) {
    assertMatchesJsonSchema(value, resolveRef(root, node.$ref), root, path);
    return;
  }

  if (node.enum) {
    expect(node.enum, `${path} enum`).toContain(value);
  }

  if (node.type === 'object') {
    expect(value !== null && typeof value === 'object' && !Array.isArray(value), `${path} object`).toBe(
      true
    );
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj);
    if (node.minProperties !== undefined) {
      expect(keys.length, `${path} minProperties`).toBeGreaterThanOrEqual(node.minProperties);
    }
    if (node.required) {
      for (const req of node.required) {
        expect(Object.prototype.hasOwnProperty.call(obj, req), `${path}.${req} required`).toBe(
          true
        );
      }
    }
    const patternEntries = node.patternProperties
      ? Object.entries(node.patternProperties).map(([pat, sub]) => [new RegExp(pat), sub] as const)
      : [];
    for (const k of keys) {
      const propSchema = node.properties?.[k];
      if (propSchema) {
        assertMatchesJsonSchema(obj[k], propSchema, root, `${path}.${k}`);
        continue;
      }
      let matchedPattern = false;
      for (const [re, sub] of patternEntries) {
        if (re.test(k)) {
          matchedPattern = true;
          assertMatchesJsonSchema(obj[k], sub, root, `${path}.${k}`);
        }
      }
      if (!matchedPattern && node.additionalProperties === false) {
        throw new Error(`Unexpected additional property ${path}.${k}`);
      }
    }
  } else if (node.type === 'array') {
    expect(Array.isArray(value), `${path} array`).toBe(true);
    const arr = value as unknown[];
    if (node.minItems !== undefined) {
      expect(arr.length, `${path} minItems`).toBeGreaterThanOrEqual(node.minItems);
    }
    if (node.items) {
      for (let i = 0; i < arr.length; i++) {
        assertMatchesJsonSchema(arr[i], node.items, root, `${path}[${i}]`);
      }
    }
  } else if (node.type === 'string') {
    expect(typeof value, `${path} string`).toBe('string');
    const str = value as string;
    if (node.minLength !== undefined) {
      expect(str.length, `${path} minLength`).toBeGreaterThanOrEqual(node.minLength);
    }
    if (node.pattern) {
      expect(str, `${path} pattern`).toMatch(new RegExp(node.pattern));
    }
  } else if (node.type === 'integer') {
    expect(typeof value === 'number' && Number.isInteger(value), `${path} integer`).toBe(true);
    const num = value as number;
    if (node.minimum !== undefined) expect(num, `${path} min`).toBeGreaterThanOrEqual(node.minimum);
    if (node.maximum !== undefined) expect(num, `${path} max`).toBeLessThanOrEqual(node.maximum);
  } else if (node.type === 'number') {
    expect(typeof value === 'number' && Number.isFinite(value), `${path} number`).toBe(true);
    const num = value as number;
    if (node.minimum !== undefined) expect(num, `${path} min`).toBeGreaterThanOrEqual(node.minimum);
    if (node.maximum !== undefined) expect(num, `${path} max`).toBeLessThanOrEqual(node.maximum);
    if (node.exclusiveMinimum !== undefined) {
      expect(num, `${path} exclusiveMin`).toBeGreaterThan(node.exclusiveMinimum);
    }
  } else if (node.type === 'boolean') {
    expect(typeof value, `${path} boolean`).toBe('boolean');
  }
}

describe('data schemas, zero-orphan invariants, tech DAG, i18n parity, and 96x96 worldgen', () => {
  it('enforces snake_case keys and valid config knob bounds across all data/*.json', () => {
    for (const [k, knob] of Object.entries(rawConfig)) {
      expect(k).toMatch(SNAKE_CASE_RE);
      expect(typeof knob.value).toBe('number');
      expect(knob.step).toBeGreaterThan(0);
      expect(knob.value).toBeGreaterThanOrEqual(knob.min);
      expect(knob.value).toBeLessThanOrEqual(knob.max);
      expect(knob.description.length).toBeGreaterThan(5);
    }
    for (const [k, def] of Object.entries(rawItems)) {
      expect(k).toMatch(SNAKE_CASE_RE);
      expect(def.id).toBe(k);
    }
    for (const [k, def] of Object.entries(rawBuildings)) {
      expect(k).toMatch(SNAKE_CASE_RE);
      expect(def.id).toBe(k);
    }
    for (const [k, def] of Object.entries(rawRecipes)) {
      expect(k).toMatch(SNAKE_CASE_RE);
      expect(def.id).toBe(k);
    }
    for (const [k, def] of Object.entries(rawEnemies)) {
      expect(k).toMatch(SNAKE_CASE_RE);
      expect(def.id).toBe(k);
    }
    expect(Object.isFrozen(DEFAULT_CONFIG)).toBe(true);
    const mutableCfg = createDefaultConfig();
    mutableCfg.free_build.value = 1;
    expect(DEFAULT_CONFIG.free_build.value).toBe(0);
  });

  it('guarantees zero orphaned items, recipes, buildings, enemies, or tech unlocks', () => {
    const producedItems = new Set<ItemId>();
    const consumedItems = new Set<ItemId>();

    for (const id of ITEM_IDS) {
      if (ITEMS[id].category === 'raw') producedItems.add(id);
      if (ITEMS[id].fuel_value > 0) consumedItems.add(id);
      if (ITEMS[id].ammo_damage && ITEMS[id].ammo_damage! > 0) consumedItems.add(id);
      if (ITEMS[id].heal_amount && ITEMS[id].heal_amount! > 0) consumedItems.add(id);
    }

    for (const recipe of RECIPE_LIST) {
      expect(BUILDINGS[recipe.building]).toBeDefined();
      expect(isProcessorType(recipe.building)).toBe(true);
      expect(RECIPES_BY_BUILDING[recipe.building]?.some((r) => r.id === recipe.id)).toBe(true);
      if (recipe.required_tech) {
        expect(TECH_BY_ID[recipe.required_tech]).toBeDefined();
      }
      for (const inp of recipe.inputs) {
        expect(ITEMS[inp.item]).toBeDefined();
        consumedItems.add(inp.item);
      }
      for (const out of recipe.outputs) {
        expect(ITEMS[out.item]).toBeDefined();
        producedItems.add(out.item);
      }
    }

    const unlockedByTech = new Set<string>();
    for (const tech of TECHS) {
      for (const c of tech.cost) {
        expect(ITEMS[c.item]).toBeDefined();
        consumedItems.add(c.item);
      }
      for (const bId of tech.unlocks_buildings) {
        expect(BUILDINGS[bId]).toBeDefined();
        unlockedByTech.add(bId);
      }
      for (const feat of tech.unlocks_features) {
        expect(ACTIVE_FEATURE_GATES.has(feat)).toBe(true);
      }
    }

    for (const bId of BUILDING_IDS) {
      const def = BUILDINGS[bId];
      for (const c of def.cost) {
        expect(ITEMS[c.item]).toBeDefined();
        consumedItems.add(c.item);
      }
      if (def.tier > 0) {
        expect(unlockedByTech.has(bId)).toBe(true);
      }
    }

    for (const phase of ORBITAL_PHASES) {
      for (const req of phase.requirements) {
        expect(ITEMS[req.item]).toBeDefined();
        consumedItems.add(req.item);
      }
    }

    for (const id of ITEM_IDS) {
      expect(producedItems.has(id), `${id} produced`).toBe(true);
      expect(consumedItems.has(id), `${id} consumed`).toBe(true);
    }
    expect(ENEMY_IDS.length).toBe(3);
  });

  it('validates all data/*.json files against data/schemas/*.schema.json structural rules', () => {
    assertMatchesJsonSchema(rawConfig, configSchema as JsonSchemaNode, configSchema as JsonSchemaNode);
    assertMatchesJsonSchema(rawItems, itemsSchema as JsonSchemaNode, itemsSchema as JsonSchemaNode);
    assertMatchesJsonSchema(
      rawBuildings,
      buildingsSchema as JsonSchemaNode,
      buildingsSchema as JsonSchemaNode
    );
    assertMatchesJsonSchema(
      rawRecipes,
      recipesSchema as JsonSchemaNode,
      recipesSchema as JsonSchemaNode
    );
    assertMatchesJsonSchema(rawTechs, techsSchema as JsonSchemaNode, techsSchema as JsonSchemaNode);
    assertMatchesJsonSchema(rawEnemies, enemiesSchema as JsonSchemaNode, enemiesSchema as JsonSchemaNode);
  });

  it('verifies tech DAG acyclicity and status transition table', () => {
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const dfs = (id: string) => {
      expect(visiting.has(id)).toBe(false);
      if (visited.has(id)) return;
      visiting.add(id);
      const tech = TECH_BY_ID[id];
      expect(tech).toBeDefined();
      for (const pre of tech.prerequisites) {
        const preTech = TECH_BY_ID[pre];
        expect(preTech).toBeDefined();
        expect(preTech.tier).toBeLessThan(tech.tier);
        dfs(pre);
      }
      visiting.delete(id);
      visited.add(id);
    };
    for (const tech of TECHS) dfs(tech.id);

    for (const st of ALL_STATUSES) {
      expect(BUILDING_STATUS_TRANSITIONS[st]).toContain(st);
    }
  });

  it('maintains 100% i18n key and entry parity between PT-BR and EN', () => {
    const pt = getBundle('pt-BR');
    const en = getBundle('en');

    expect(Object.keys(pt).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(pt.items).sort()).toEqual([...ITEM_IDS].sort());
    expect(Object.keys(en.items).sort()).toEqual([...ITEM_IDS].sort());
    expect(Object.keys(pt.buildings).sort()).toEqual([...BUILDING_IDS].sort());
    expect(Object.keys(en.buildings).sort()).toEqual([...BUILDING_IDS].sort());

    const recipeKeys = Object.keys(RECIPES).sort();
    expect(Object.keys(pt.recipes).sort()).toEqual(recipeKeys);
    expect(Object.keys(en.recipes).sort()).toEqual(recipeKeys);

    const techKeys = TECHS.map((t) => t.id).sort();
    expect(Object.keys(pt.techs).sort()).toEqual(techKeys);
    expect(Object.keys(en.techs).sort()).toEqual(techKeys);

    const phaseKeys = ORBITAL_PHASES.map((p) => p.id).sort();
    expect(Object.keys(pt.phases).sort()).toEqual(phaseKeys);
    expect(Object.keys(en.phases).sort()).toEqual(phaseKeys);

    const configKeys = Object.keys(rawConfig).sort();
    expect(Object.keys(pt.tweak_labels).sort()).toEqual(configKeys);
    expect(Object.keys(en.tweak_labels).sort()).toEqual(configKeys);
  });

  it('generates deterministic 96x96 terrain with clean central plaza and starter scrap/iron/coal/crystal patches', () => {
    const w1 = createWorld(42026);
    const w2 = createWorld(42026);
    expect(w1.size).toBe(96);
    expect(w1.resources).toEqual(w2.resources);

    for (let y = HUB_ORIGIN - 3; y <= HUB_ORIGIN + HUB_SIZE + 2; y++) {
      for (let x = HUB_ORIGIN - 3; x <= HUB_ORIGIN + HUB_SIZE + 2; x++) {
        expect(w1.resources[tileIndex(x, y)]).toBe('none');
        if (isHubTile(x, y)) {
          expect(w1.grid[tileIndex(x, y)]).toBe(1);
        }
      }
    }

    const counts: Record<string, number> = {};
    for (const res of w1.resources) {
      if (res !== 'none') counts[res] = (counts[res] ?? 0) + 1;
    }
    expect(counts.scrap_pile).toBeGreaterThan(20);
    expect(counts.iron_ore).toBeGreaterThan(20);
    expect(counts.coal).toBeGreaterThan(15);
    expect(counts.energy_crystal).toBeGreaterThan(15);
  });
});
