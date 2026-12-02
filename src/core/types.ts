export type Direction = 0 | 1 | 2 | 3; // 0: North, 1: East, 2: South, 3: West

export type ItemId =
  | 'scrap'
  | 'iron_ore'
  | 'coal'
  | 'energy_crystal'
  | 'iron_plate'
  | 'steel_plate'
  | 'power_cell'
  | 'iron_gear'
  | 'scrap_wire'
  | 'circuit'
  | 'ammo_round'
  | 'piercing_ammo'
  | 'repair_kit'
  | 'defense_core';

export type BuildingId =
  | 'belt_mk1'
  | 'belt_mk2'
  | 'tunnel'
  | 'splitter'
  | 'merger'
  | 'inserter'
  | 'storage'
  | 'miner'
  | 'miner_mk2'
  | 'smelter'
  | 'assembler'
  | 'generator'
  | 'accumulator'
  | 'turret'
  | 'wall'
  | 'research_lab'
  | 'outpost_core';

export type ResourceType =
  | 'none'
  | 'scrap_pile'
  | 'iron_ore'
  | 'coal'
  | 'energy_crystal';

export type EnemyId = 'drone_scout' | 'scrap_crawler' | 'drone_heavy';

export type BuildingStatus =
  | 'working'
  | 'idle'
  | 'no_power'
  | 'input_starved'
  | 'output_full'
  | 'no_resource'
  | 'unpaired';

export interface ItemStack {
  item: ItemId;
  count: number;
}

export interface ItemDef {
  id: ItemId;
  category: 'raw' | 'refined' | 'manufactured' | 'ammo' | 'survival';
  tier: number;
  color: string;
  accent: string;
  fuel_value: number;
  ammo_damage?: number;
  heal_amount?: number;
}

export interface RecipeDef {
  id: string;
  building: 'smelter' | 'assembler';
  required_tech?: string;
  hand_craftable?: boolean;
  inputs: ItemStack[];
  outputs: ItemStack[];
  duration: number;
}

export interface BuildingDef {
  id: BuildingId;
  category: 'logistics' | 'extraction' | 'production' | 'power' | 'defense' | 'special';
  size: number;
  tier: number;
  max_hp: number;
  speed?: number;
  max_span?: number;
  capacity?: number;
  range?: number;
  fire_rate?: number;
  power_mw: number;
  generates_mw: number;
  energy_capacity_mj?: number;
  charge_rate_mw?: number;
  fuel_burn_seconds?: number;
  requires_resource?: 'ore';
  cost: ItemStack[];
}

export interface EnemyDef {
  id: EnemyId;
  max_hp: number;
  speed: number;
  damage: number;
  attack_cooldown: number;
  range: number;
  scrap_drop: number;
  min_night: number;
  threat_cost: number;
}

export interface TechDef {
  id: string;
  tier: number;
  prerequisites: string[];
  cost: ItemStack[];
  unlocks_buildings: BuildingId[];
  unlocks_features: string[];
}

export interface OrbitalPhaseDef {
  phase: number;
  id: string;
  requirements: ItemStack[];
}

export interface ConfigKnob {
  value: number;
  min: number;
  max: number;
  step: number;
  description: string;
}

export type GameConfig = Record<
  | 'seed'
  | 'mining_speed_mult'
  | 'belt_speed_mult'
  | 'craft_speed_mult'
  | 'power_output_mult'
  | 'day_cycle_seconds'
  | 'threat_mult'
  | 'free_build',
  ConfigKnob
>;

export interface BeltSlot {
  item: ItemId;
  progress: number;
  sourceDir?: Direction;
}

export interface TunnelItem {
  item: ItemId;
  progress: number;
}

export interface BuildingEntity {
  id: number;
  type: BuildingId;
  x: number;
  y: number;
  dir: Direction;
  hp: number;
  maxHp: number;
  slots: BeltSlot[];
  tunnelMode?: 'entrance' | 'exit';
  pairedId?: number;
  tunnelQueue: TunnelItem[];
  splitterIndex: number;
  mergerIndex: number;
  inserterItem: ItemId | null;
  inserterProgress: number;
  inserterPhase: 'to_source' | 'to_target';
  recipeId: string;
  lockedRecipeId: string | null;
  craftProgress: number;
  clock: number;
  inputBuffer: Partial<Record<ItemId, number>>;
  outputBuffer: ItemStack | null;
  inventory: Partial<Record<ItemId, number>>;
  energyMj: number;
  fuelTimer: number;
  attackCooldown: number;
  aimAngle: number;
  muzzleTimer: number;
  status: BuildingStatus;
  activePowerMw: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingAngle: number;
  hp: number;
  maxHp: number;
  suitEnergy: number;
  maxSuitEnergy: number;
  inventory: Partial<Record<ItemId, number>>;
  moveTarget: { x: number; y: number } | null;
  pendingAction: {
    kind: 'mine' | 'interact' | 'build';
    tx: number;
    ty: number;
    building?: BuildingId;
    dir?: Direction;
  } | null;
  attackCooldown: number;
  mineCooldown: number;
  hurtTimer: number;
  respawnTimer: number;
}

export interface EnemyEntity {
  id: number;
  type: EnemyId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  facingAngle: number;
  attackCooldown: number;
  hitFlash: number;
}

export interface ProjectileEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  ttl: number;
  color: string;
  fromPlayer: boolean;
  piercing: boolean;
}

export interface WaveState {
  nightNumber: number;
  isNight: boolean;
  duskWarningIssued: boolean;
  waveActive: boolean;
  spawnsRemaining: number;
  spawnTimer: number;
  spawnEdge: Direction;
  totalKilled: number;
  rngState: number;
}

export interface PowerStats {
  generatedMw: number;
  demandedMw: number;
  storedMj: number;
  capacityMj: number;
  netMw: number;
  satisfaction: number;
  solarFactor: number;
}

export interface TelemetryBucket {
  produced: Partial<Record<ItemId, number>>;
  consumed: Partial<Record<ItemId, number>>;
}

export interface TelemetryState {
  buckets: TelemetryBucket[];
  bucketIndex: number;
  bucketTick: number;
  totalsProduced: Partial<Record<ItemId, number>>;
  totalsConsumed: Partial<Record<ItemId, number>>;
}

export interface BlueprintEntry {
  dx: number;
  dy: number;
  type: BuildingId;
  dir: Direction;
  recipeId?: string;
  clock?: number;
}

export interface BlueprintData {
  name: string;
  width: number;
  height: number;
  entries: BlueprintEntry[];
}

export interface SimulationAudioEvent {
  kind:
    | 'launch'
    | 'tech'
    | 'wave_warning'
    | 'wave_start'
    | 'turret_fire'
    | 'enemy_kill'
    | 'player_hurt'
    | 'core_hit'
    | 'game_over';
}

export interface WorldState {
  version: number;
  seed: number;
  size: number;
  tick: number;
  dayTime: number;
  nextEntityId: number;
  resources: ResourceType[];
  grid: number[]; // 0 = empty, >0 = BuildingEntity.id
  buildings: Record<number, BuildingEntity>;
  stockpile: Partial<Record<ItemId, number>>; // Outpost Core central storage
  player: PlayerState;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  wave: WaveState;
  unlockedTechs: string[];
  activeTechId: string | null;
  techProgress: Record<string, Partial<Record<ItemId, number>>>;
  phaseIndex: number;
  phaseDelivered: Partial<Record<ItemId, number>>;
  orbitalLaunches: number;
  victoryAchieved: boolean;
  victoryDismissed: boolean;
  gameOver: boolean;
  power: PowerStats;
  telemetry: TelemetryState;
  manualMineCount: number;
  rocketTimer: number;
}
