export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

export type ActiveTab = 'GALAXY_MAP' | 'MARKET';

export type LandingTab = 'OVERVIEW' | 'SHIPYARD' | 'CONTRACTS' | 'FLIGHT_SCHOOL' | 'CASINO' | 'BANK';

export type JobLicense = 'Freight Hauler' | 'Transit' | 'Bounty Hunter';

export type BountyTargetKind = 'wanted' | 'pirates' | 'blockade';

export type Difficulty = 'Frontier' | 'Tycoon' | 'Ironclad';
export type GalaxySize = 'Standard' | 'Vast';

export type SpectralClass = 'O' | 'B' | 'A' | 'F' | 'G' | 'K' | 'M';

export type EconomyType =
  | 'Agricultural'
  | 'Mining'
  | 'Refinery'
  | 'Industrial'
  | 'High-Tech'
  | 'Trade Hub'
  | 'Frontier';

export type SecurityLevel = 'High Security' | 'Contested' | 'Lawless';

export type PortAdministration = 'Core Republic' | 'Fringe Outpost';

export type CommodityClass =
  | 'Raw Materials'
  | 'Refined Goods'
  | 'Industrial'
  | 'Consumer & Agri'
  | 'High-Tech & Luxury';

export interface CommodityDef {
  id: string;
  name: string;
  category: CommodityClass;
  basePrice: number;
  volatility: number;
  massPerUnit: number;
  legal: boolean;
  description: string;
  imagePath?: string;
  isMineable?: boolean;
  miningOrigin?: string;
}

export interface ManufacturingRecipe {
  id: string;
  outputId: string;
  outputName: string;
  outputQuantity: number;
  inputs: { commodityId: string; quantity: number }[];
  processingFee: number;
  requiredEconomies: EconomyType[];
  minTechLevel: number;
  description: string;
  imagePath?: string;
}

export interface SupplyChainMetrics {
  regionalDemandDelta: number;
  shortageSeverity: 'Surplus' | 'Balanced' | 'Tight' | 'Critical Shortage';
  dominantPartnerName?: string;
  flowDirection?: 'importing' | 'exporting' | 'stable';
}

export interface MarketEntry {
  commodityId: string;
  stock: number;
  targetStock: number;
  dailyProduction: number;
  dailyConsumption: number;
  price: number;
  previousPrice: number;
  priceHistory: number[];
  playerPriceImpact: number;
  supplyChain?: SupplyChainMetrics;
}

export type SystemEventType =
  | 'Ore Boom'
  | 'Harvest Surplus'
  | 'Famine'
  | 'Industrial Boom'
  | 'Tech Surge'
  | 'Pirate Blockade'
  | 'Trade Festival'
  | 'Solar Storm'
  | 'Solar Flare'
  | 'Cargo Spill'
  | 'Smuggler Crackdown';

export interface SystemEvent {
  type: SystemEventType;
  description: string;
  daysRemaining: number;
  affectedClasses: CommodityClass[];
  priceMultiplier: number;
  productionMultiplier: number;
}

export interface SystemPortSpecs {
  worldType: string;
  dockingBay: string;
  governance: string;
  localAdvisory: string;
}

export interface StarSystem {
  id: string;
  name: string;
  x: number;
  y: number;
  spectralClass: SpectralClass;
  economy: EconomyType;
  techLevel: number;
  population: number; // in millions
  security: SecurityLevel;
  administration?: PortAdministration;
  salesTaxRate?: number;
  dockingFee?: number;
  neighbors: string[];
  market: Record<string, MarketEntry>;
  activeEvent: SystemEvent | null;
  hasShipyard: boolean;
  hasMiningCluster?: boolean;
  manufacturingOutputs: string[]; // recipe IDs active locally
  discovered: boolean;
  lastScannedDay: number | null;
  description?: string;
  portSpecs?: SystemPortSpecs;
  imagePath?: string; // Optional custom system landing image path
}

export interface ShipClass {
  id: string;
  name: string;
  role: string;
  imagePath: string;
  baseCost: number;
  cargoCapacity: number;
  passengerCapacity: number;
  maxFuel: number;
  maxHull: number;
  maxShields: number;
  jumpEfficiency: number; // fuel per 100ly
  enginePower: number; // escape & transit speed
  firepower: number; // pirate defense
  upgradeSlots: number;
  description: string;
}

export interface ShipUpgrade {
  id: string;
  name: string;
  cost: number;
  description: string;
  cargoBonus?: number;
  passengerBonus?: number;
  fuelBonus?: number;
  hullBonus?: number;
  shieldBonus?: number;
  efficiencyBonus?: number;
  engineBonus?: number;
  firepowerBonus?: number;
  scannerRange?: number;
  unlocksTradeLedger?: boolean;
  stealthMode?: 'jammer' | 'cloak';
  stealthFuelOverheadPct?: number;
  authorityCatchChance?: number;
  category?: 'cargo' | 'cabin' | 'propulsion' | 'defense' | 'navigation' | 'stealth' | 'mining';
  miningYieldBonus?: number;
  miningCooldownReduction?: number;
  miningRareBonus?: number;
}

export interface CargoHoldItem {
  commodityId: string;
  quantity: number;
  avgCost: number;
}

export interface PlayerShip {
  classId: string;
  customName: string;
  hull: number;
  fuel: number;
  upgrades: string[];
  stealthActive?: boolean;
  cargo: Record<string, CargoHoldItem>;
}

export type ContractLoadMode = 'auto' | 'manual';

export interface Contract {
  id: string;
  title: string;
  type: 'Haulage' | 'Urgent Supply' | 'Taxi' | 'Bounty' | 'Pirate Sweep' | 'Blockade';
  licenseRequired: JobLicense;
  loadMode?: ContractLoadMode;
  originSystemId: string;
  destinationSystemId: string;
  commodityId?: string;
  quantity?: number;
  passengers?: number;
  bountyKind?: BountyTargetKind;
  targetName?: string;
  targetVesselClass?: string;
  offense?: string;
  targetNeutralized?: boolean;
  rewardCredits: number;
  deadlineDay: number;
  acceptedDay?: number;
  status: 'Available' | 'Active' | 'Completed' | 'Expired';
  isPriority?: boolean;
  isShadowRun?: boolean;
}

export interface MarketSnapshot {
  systemId: string;
  day: number;
  prices: Record<string, number>;
  stocks: Record<string, number>;
}

export interface LogEntry {
  id: string;
  day: number;
  type: 'trade' | 'travel' | 'event' | 'combat' | 'contract';
  message: string;
}

export interface EncounterOption {
  id: string;
  label: string;
  description: string;
  outcomeType: 'pay' | 'flee' | 'fight' | 'aid' | 'salvage' | 'ignore' | 'bribe' | 'comply' | 'jettison';
  costCredits?: number;
  riskText: string;
  highlightTone?: 'emerald' | 'amber' | 'cyan';
  badgeText?: string;
}

export interface TravelEncounter {
  id: string;
  title: string;
  kind: 'pirate' | 'distress' | 'salvage' | 'customs' | 'anomaly' | 'bounty';
  description: string;
  systemId: string;
  fromSystemId?: string;
  isBlockade?: boolean;
  stealthBreached?: boolean;
  elitePursuer?: boolean;
  bountyContractId?: string;
  bountyKind?: BountyTargetKind;
  bountyTargetName?: string;
  bountyVesselClass?: string;
  bountyOffense?: string;
  bountyScale?: {
    hull: number;
    shields: number;
    firepower: number;
    enginePower: number;
    salvageCredits: number;
  };
  options: EncounterOption[];
}

export type CombatSubsystem = 'weapons' | 'engines' | 'shields';
export type SubsystemCondition = 'Nominal' | 'Impaired' | 'Offline';
export type CombatActionType = 'fire' | 'target_system' | 'boost_shields' | 'disengage';

export interface CombatVesselState {
  name: string;
  shipClass: string;
  hull: number;
  maxHull: number;
  shields: number;
  maxShields: number;
  firepower: number;
  enginePower: number;
  shieldBraced: boolean;
  subsystems: Record<CombatSubsystem, SubsystemCondition>;
  subsystemHits: Record<CombatSubsystem, number>;
}

export interface CombatLogLine {
  id: string;
  turn: number;
  actor: 'player' | 'enemy' | 'system';
  text: string;
  tone?: 'good' | 'warn' | 'info';
}

export interface CombatState {
  encounterId: string;
  systemId: string;
  isBlockade: boolean;
  enemyKind: 'pirate' | 'blockade' | 'patrol' | 'bounty';
  bountyContractId?: string;
  bountyKind?: BountyTargetKind;
  bountyTargetName?: string;
  turn: number;
  player: CombatVesselState;
  enemy: CombatVesselState;
  bountyCredits: number;
  hullBefore: number;
  log: CombatLogLine[];
  status: 'ongoing' | 'victory' | 'disengaged' | 'defeat';
}

export interface EncounterResultSummary {
  isCombat: boolean;
  victory: boolean;
  outcomeLabel: string;
  headline: string;
  summary: string;
  systemName: string;
  shipName: string;
  shipClassName: string;
  hullBefore: number;
  hullAfter: number;
  maxHull: number;
  creditsDelta: number;
  creditsAfter: number;
  fuelDelta: number;
  cargoNote?: string;
  specialNote?: string;
  tone: 'good' | 'warn' | 'info';
}

export interface TravelAnimationState {
  path: string[];
  currentHopIndex: number;
  progress: number; // 0 to 1 for current hop
  finalDestinationId: string;
}

export type SaveSlotId = 'slot_1' | 'slot_2' | 'slot_3' | 'slot_4';

export type MilestoneCategory =
  | 'Commerce'
  | 'Exploration & Fleet'
  | 'Industry & Guilds'
  | 'Security & Combat';

export interface CareerStats {
  piratesDefeated: number;
  blockadesBroken: number;
  itemsManufactured: number;
  contractsCompleted: number;
  peakCredits: number;
}

export interface MiningCooldownRecord {
  lastMinedDay: number;
  cooldownDays: number;
}

export interface StarportWarehouseItem {
  commodityId: string;
  quantity: number;
  avgCost: number;
}

export interface StarportWarehouse {
  systemId: string;
  capacityTons: number;
  rentedAtDay: number;
  dailyUpkeep: number;
  items: Record<string, StarportWarehouseItem>;
}

export interface TradeRouteResult {
  commodityId: string;
  commodityName: string;
  category: CommodityClass;
  buySystemId: string;
  buySystemName: string;
  buyPrice: number;
  sellSystemId: string;
  sellSystemName: string;
  sellPrice: number;
  unitProfit: number;
  availableStock: number;
  capacityUsed: number;
  totalGrossRevenue: number;
  totalPurchaseCost: number;
  totalGrossProfit: number;
  distance: number;
  fuelCostCredits: number;
  travelDays: number;
  netProfit: number;
  profitPerDay: number;
  profitPerTon: number;
  destinationSecurity: SecurityLevel;
  destinationAdmin?: PortAdministration;
  salesTaxRate?: number;
  salesTaxCredits?: number;
}

export interface ShipMortgageState {
  active: boolean;
  lenderName: string;
  originalPrincipal: number;
  principal: number;
  dailyInterestRate: number;
  minPrincipalRate: number;
  minPrincipalFloor: number;
  totalPaid: number;
  totalInterestPaid: number;
  totalPrincipalPaid: number;
  missedPayments: number;
  charteredDay: number;
}

export interface PlayerState {
  captainName: string;
  portraitPath?: string;
  credits: number;
  bankBalance?: number;
  bankInterestEarned?: number;
  debt: number;
  mortgage?: ShipMortgageState | null;
  syndicateDebt?: number;
  transponderJumps?: number;
  netProfit: number;
  casinoNetProfit?: number;
  tradesCompleted: number;
  systemsVisited: number;
  visitedSystemIds?: string[];
  currentSystemId: string;
  ship: PlayerShip;
  licenses: JobLicense[];
  flightSchoolAttempts?: Partial<Record<JobLicense, boolean>>;
  activeContracts: Contract[];
  intelCache: Record<string, MarketSnapshot>;
  miningCooldownsBySystem?: Record<string, MiningCooldownRecord>;
  careerStats?: CareerStats;
  unlockedMilestones?: Record<string, number>;
  activeTitleId?: string;
  warehouses?: Record<string, StarportWarehouse>;
}

export interface FlightExamResult {
  passed: boolean;
  score: number;
  peakLockPct?: number;
  faresCompleted?: number;
  targetFares?: number;
  gatesCleared?: number;
  targetGates?: number;
  timeElapsed: number;
  hullRemaining: number;
  maxHull: number;
  summary: string;
  failReason?: string;
}

export interface GalaxyState {
  seed: string;
  size: GalaxySize;
  difficulty: Difficulty;
  day: number;
  systems: Record<string, StarSystem>;
  systemOrder: string[];
  availableContracts: Record<string, Contract[]>;
  logs: LogEntry[];
}

export interface SaveGamePayload {
  version: number;
  savedAt: string;
  player: PlayerState;
  galaxy: GalaxyState;
}

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  savedAt: string;
  captainName: string;
  shipName: string;
  shipClassId: string;
  shipClassName: string;
  credits: number;
  day: number;
  difficulty: Difficulty;
  seed: string;
  currentSystemName: string;
  milestoneCount: number;
  totalMilestones: number;
  activeTitle?: string;
}
