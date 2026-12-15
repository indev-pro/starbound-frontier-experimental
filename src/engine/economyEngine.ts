import {
  COMMODITIES,
  COMMODITY_MAP,
  MANUFACTURING_RECIPES,
  SHIP_CLASSES,
  SHIP_UPGRADES,
} from '../data/commodities';
import {
  CommodityClass,
  Contract,
  GalaxyState,
  PlayerShip,
  PlayerState,
  SecurityLevel,
  ShipMortgageState,
  StarportWarehouse,
  StarSystem,
  SupplyChainMetrics,
  SystemEvent,
  SystemEventType,
  TradeRouteResult,
  TravelEncounter,
} from '../types/game';
import {
  computeMarketPrice,
  generateContractsForSystem,
  getEconomyProfile,
  getPortAdministration,
  getPortLedgerSpecs,
  type PortLedgerSpecs,
} from './galaxyGenerator';
import { SeededRNG } from './prng';

export { getPortAdministration, getPortLedgerSpecs, type PortLedgerSpecs };

export const BASE_MINING_COOLDOWN_DAYS = 4;
export const REPAIR_COST_PER_POINT = 8;

export const REPUBLIC_MORTGAGE_DAILY_INTEREST_RATE = 0.004; // 0.4% daily interest
export const REPUBLIC_MORTGAGE_MIN_PRINCIPAL_RATE = 0.0016; // ~0.16% daily principal slice (25,000 cr => 100 cr interest + 40 cr principal = 140 cr/day)
export const REPUBLIC_MORTGAGE_MIN_PRINCIPAL_FLOOR = 25;
export const DEFAULT_CHARTER_MORTGAGE_PRINCIPAL = 25000;

export interface MortgageDailyBreakdown {
  active: boolean;
  principal: number;
  dailyInterestRate: number;
  dailyInterest: number;
  scheduledPrincipal: number;
  minDailyPayment: number;
  nextDayPrincipal: number;
  nextDayInterest: number;
}

export function computeMortgageDailyBreakdown(
  principal: number,
  dailyInterestRate = REPUBLIC_MORTGAGE_DAILY_INTEREST_RATE,
  minPrincipalRate = REPUBLIC_MORTGAGE_MIN_PRINCIPAL_RATE,
  minPrincipalFloor = REPUBLIC_MORTGAGE_MIN_PRINCIPAL_FLOOR
): MortgageDailyBreakdown {
  const safePrincipal = Math.max(0, Math.round(principal));
  if (safePrincipal <= 0) {
    return {
      active: false,
      principal: 0,
      dailyInterestRate,
      dailyInterest: 0,
      scheduledPrincipal: 0,
      minDailyPayment: 0,
      nextDayPrincipal: 0,
      nextDayInterest: 0,
    };
  }
  const dailyInterest = Math.max(1, Math.round(safePrincipal * dailyInterestRate));
  const scheduledPrincipal =
    safePrincipal <= minPrincipalFloor
      ? safePrincipal
      : Math.min(
          safePrincipal,
          Math.max(minPrincipalFloor, Math.round(safePrincipal * minPrincipalRate))
        );
  const minDailyPayment = dailyInterest + scheduledPrincipal;
  const nextDayPrincipal = Math.max(0, safePrincipal - scheduledPrincipal);
  const nextDayInterest =
    nextDayPrincipal > 0 ? Math.max(1, Math.round(nextDayPrincipal * dailyInterestRate)) : 0;

  return {
    active: true,
    principal: safePrincipal,
    dailyInterestRate,
    dailyInterest,
    scheduledPrincipal,
    minDailyPayment,
    nextDayPrincipal,
    nextDayInterest,
  };
}

export function createRepublicCharterMortgage(
  principal: number,
  charteredDay = 1,
  dailyInterestRate = REPUBLIC_MORTGAGE_DAILY_INTEREST_RATE
): ShipMortgageState | null {
  const safePrincipal = Math.max(0, Math.round(principal));
  if (safePrincipal <= 0) return null;
  const safeRate = Math.max(0.0005, dailyInterestRate);
  return {
    active: true,
    lenderName: 'Republic Bank & Shipyard',
    originalPrincipal: safePrincipal,
    principal: safePrincipal,
    dailyInterestRate: safeRate,
    minPrincipalRate: REPUBLIC_MORTGAGE_MIN_PRINCIPAL_RATE,
    minPrincipalFloor: REPUBLIC_MORTGAGE_MIN_PRINCIPAL_FLOOR,
    totalPaid: 0,
    totalInterestPaid: 0,
    totalPrincipalPaid: 0,
    missedPayments: 0,
    charteredDay,
  };
}

export function getPlayerMortgageBreakdown(player: PlayerState): MortgageDailyBreakdown {
  const m = player.mortgage;
  if (!m || !m.active || m.principal <= 0) {
    return computeMortgageDailyBreakdown(0);
  }
  return computeMortgageDailyBreakdown(
    m.principal,
    m.dailyInterestRate,
    m.minPrincipalRate,
    m.minPrincipalFloor
  );
}

export function getTotalCentralBankObligation(player: PlayerState): number {
  const loanDebt = player.debt ?? 0;
  const mortgagePrincipal = player.mortgage?.active ? Math.max(0, player.mortgage.principal) : 0;
  return loanDebt + mortgagePrincipal;
}

export function applyMortgagePrincipalPayment(
  player: PlayerState,
  amount: number
): {
  ok: boolean;
  paid: number;
  remainingPrincipal: number;
  prevDailyInterest: number;
  nextDailyInterest: number;
  paidOff: boolean;
  player: PlayerState;
} {
  const m = player.mortgage;
  if (!m || !m.active || m.principal <= 0) {
    return {
      ok: false,
      paid: 0,
      remainingPrincipal: 0,
      prevDailyInterest: 0,
      nextDailyInterest: 0,
      paidOff: false,
      player,
    };
  }
  const pay = Math.min(Math.max(0, Math.floor(amount)), player.credits, m.principal);
  if (pay <= 0) {
    const prevBreakdown = computeMortgageDailyBreakdown(
      m.principal,
      m.dailyInterestRate,
      m.minPrincipalRate,
      m.minPrincipalFloor
    );
    return {
      ok: false,
      paid: 0,
      remainingPrincipal: m.principal,
      prevDailyInterest: prevBreakdown.dailyInterest,
      nextDailyInterest: prevBreakdown.dailyInterest,
      paidOff: false,
      player,
    };
  }

  const prevBreakdown = computeMortgageDailyBreakdown(
    m.principal,
    m.dailyInterestRate,
    m.minPrincipalRate,
    m.minPrincipalFloor
  );
  const nextPrincipal = Math.max(0, m.principal - pay);
  const nextBreakdown = computeMortgageDailyBreakdown(
    nextPrincipal,
    m.dailyInterestRate,
    m.minPrincipalRate,
    m.minPrincipalFloor
  );
  const paidOff = nextPrincipal <= 0;

  const nextMortgage: ShipMortgageState = {
    ...m,
    principal: nextPrincipal,
    active: !paidOff,
    totalPaid: m.totalPaid + pay,
    totalPrincipalPaid: m.totalPrincipalPaid + pay,
  };

  return {
    ok: true,
    paid: pay,
    remainingPrincipal: nextPrincipal,
    prevDailyInterest: prevBreakdown.dailyInterest,
    nextDailyInterest: nextBreakdown.dailyInterest,
    paidOff,
    player: {
      ...player,
      credits: player.credits - pay,
      mortgage: nextMortgage,
    },
  };
}

export function getFuelUnitCost(system: StarSystem): number {
  const isCore = getPortAdministration(system) === 'Core Republic';
  if (system.economy === 'Refinery') {
    return isCore ? 3 : 4;
  }
  return isCore ? 5 : 7;
}

export interface WarehouseTierDef {
  tier: number;
  capacityTons: number;
  leaseCost: number;
  dailyUpkeep: number;
  label: string;
}

export const WAREHOUSE_TIERS: WarehouseTierDef[] = [
  { tier: 1, capacityTons: 50, leaseCost: 1500, dailyUpkeep: 25, label: 'Standard Locker (50t)' },
  { tier: 2, capacityTons: 125, leaseCost: 3200, dailyUpkeep: 60, label: 'Commercial Bay (125t)' },
  { tier: 3, capacityTons: 250, leaseCost: 6000, dailyUpkeep: 120, label: 'Cargo Vault (250t)' },
  { tier: 4, capacityTons: 500, leaseCost: 11000, dailyUpkeep: 220, label: 'Industrial Hangar (500t)' },
];

export function getWarehouseUsedTons(warehouse?: StarportWarehouse | null): number {
  if (!warehouse || !warehouse.items) return 0;
  return Object.values(warehouse.items).reduce(
    (sum, item) => sum + (item.quantity > 0 ? item.quantity : 0),
    0
  );
}

export function rentWarehouseLocker(
  player: PlayerState,
  systemId: string,
  tierNumber: number,
  currentDay: number
): { ok: boolean; reason?: string; player: PlayerState; tier?: WarehouseTierDef } {
  const tier = WAREHOUSE_TIERS.find((t) => t.tier === tierNumber) ?? WAREHOUSE_TIERS[0];
  const existing = player.warehouses?.[systemId];
  if (existing && existing.capacityTons >= tier.capacityTons) {
    return {
      ok: false,
      reason: 'You already possess an equal or larger warehouse bay at this starport.',
      player,
    };
  }

  const upgradeCredit = existing ? Math.floor(existing.capacityTons * 12) : 0;
  const netCost = Math.max(0, tier.leaseCost - upgradeCredit);

  if (player.credits < netCost) {
    return {
      ok: false,
      reason: `Insufficient credits (${netCost.toLocaleString()} cr required).`,
      player,
    };
  }

  const newWarehouse: StarportWarehouse = {
    systemId,
    capacityTons: tier.capacityTons,
    rentedAtDay: currentDay,
    dailyUpkeep: tier.dailyUpkeep,
    items: existing?.items ?? {},
  };

  return {
    ok: true,
    tier,
    player: {
      ...player,
      credits: player.credits - netCost,
      warehouses: {
        ...(player.warehouses ?? {}),
        [systemId]: newWarehouse,
      },
    },
  };
}

export function depositToWarehouse(
  player: PlayerState,
  systemId: string,
  commodityId: string,
  quantity: number
): { ok: boolean; reason?: string; player: PlayerState; transferred: number } {
  const warehouse = player.warehouses?.[systemId];
  if (!warehouse) {
    return {
      ok: false,
      reason: 'No leased warehouse at this starport. Lease a bay first.',
      player,
      transferred: 0,
    };
  }
  const hold = player.ship.cargo[commodityId];
  if (!hold || hold.quantity <= 0) {
    return {
      ok: false,
      reason: 'No units of this commodity in ship cargo.',
      player,
      transferred: 0,
    };
  }

  const currentUsed = getWarehouseUsedTons(warehouse);
  const remainingSpace = Math.max(0, warehouse.capacityTons - currentUsed);
  if (remainingSpace <= 0) {
    return {
      ok: false,
      reason: 'Warehouse locker is at maximum capacity.',
      player,
      transferred: 0,
    };
  }

  const transferQty = Math.min(quantity, hold.quantity, remainingSpace);
  if (transferQty <= 0) {
    return {
      ok: false,
      reason: 'Invalid transfer amount.',
      player,
      transferred: 0,
    };
  }

  const prevHoldQty = hold.quantity;
  const nextHoldQty = prevHoldQty - transferQty;
  const nextCargo = { ...player.ship.cargo };
  if (nextHoldQty <= 0) {
    delete nextCargo[commodityId];
  } else {
    nextCargo[commodityId] = { ...hold, quantity: nextHoldQty };
  }

  const prevStored = warehouse.items[commodityId];
  const storedQty = (prevStored?.quantity ?? 0) + transferQty;
  const storedAvg = prevStored
    ? (prevStored.quantity * prevStored.avgCost + transferQty * hold.avgCost) / storedQty
    : hold.avgCost;

  const nextWarehouse: StarportWarehouse = {
    ...warehouse,
    items: {
      ...warehouse.items,
      [commodityId]: {
        commodityId,
        quantity: storedQty,
        avgCost: storedAvg,
      },
    },
  };

  return {
    ok: true,
    transferred: transferQty,
    player: {
      ...player,
      ship: {
        ...player.ship,
        cargo: nextCargo,
      },
      warehouses: {
        ...(player.warehouses ?? {}),
        [systemId]: nextWarehouse,
      },
    },
  };
}

export function withdrawFromWarehouse(
  player: PlayerState,
  systemId: string,
  commodityId: string,
  quantity: number,
  shipStats: ComputedShipStats
): { ok: boolean; reason?: string; player: PlayerState; transferred: number } {
  const warehouse = player.warehouses?.[systemId];
  if (!warehouse) {
    return {
      ok: false,
      reason: 'No warehouse bay located at this station.',
      player,
      transferred: 0,
    };
  }
  const stored = warehouse.items[commodityId];
  if (!stored || stored.quantity <= 0) {
    return {
      ok: false,
      reason: 'None of this commodity in warehouse storage.',
      player,
      transferred: 0,
    };
  }

  const freeCargo = Math.max(0, shipStats.cargoCapacity - shipStats.cargoUsed);
  if (freeCargo <= 0) {
    return {
      ok: false,
      reason: 'Ship cargo hold is completely full.',
      player,
      transferred: 0,
    };
  }

  const transferQty = Math.min(quantity, stored.quantity, freeCargo);
  if (transferQty <= 0) {
    return {
      ok: false,
      reason: 'Invalid transfer quantity.',
      player,
      transferred: 0,
    };
  }

  const remainingStored = stored.quantity - transferQty;
  const nextItems = { ...warehouse.items };
  if (remainingStored <= 0) {
    delete nextItems[commodityId];
  } else {
    nextItems[commodityId] = { ...stored, quantity: remainingStored };
  }

  const prevHold = player.ship.cargo[commodityId];
  const newHoldQty = (prevHold?.quantity ?? 0) + transferQty;
  const newAvgCost = prevHold
    ? (prevHold.quantity * prevHold.avgCost + transferQty * stored.avgCost) / newHoldQty
    : stored.avgCost;

  const nextCargo = {
    ...player.ship.cargo,
    [commodityId]: {
      commodityId,
      quantity: newHoldQty,
      avgCost: newAvgCost,
    },
  };

  const nextWarehouse: StarportWarehouse = {
    ...warehouse,
    items: nextItems,
  };

  return {
    ok: true,
    transferred: transferQty,
    player: {
      ...player,
      ship: {
        ...player.ship,
        cargo: nextCargo,
      },
      warehouses: {
        ...(player.warehouses ?? {}),
        [systemId]: nextWarehouse,
      },
    },
  };
}

export function getGalaxyWarehouseManifest(
  player: PlayerState,
  galaxy: GalaxyState
): {
  systemId: string;
  systemName: string;
  security: SecurityLevel;
  economy: string;
  capacityTons: number;
  usedTons: number;
  dailyUpkeep: number;
  totalValuation: number;
  items: {
    commodityId: string;
    name: string;
    quantity: number;
    avgCost: number;
    currentLocalPrice: number;
    valuation: number;
  }[];
}[] {
  const warehouses = player.warehouses ?? {};
  const entries: ReturnType<typeof getGalaxyWarehouseManifest> = [];

  for (const [sysId, wh] of Object.entries(warehouses)) {
    const sys = galaxy.systems[sysId];
    if (!sys) continue;

    const itemsList: ReturnType<typeof getGalaxyWarehouseManifest>[0]['items'] = [];
    let totalVal = 0;
    let usedTons = 0;

    for (const [cid, item] of Object.entries(wh.items)) {
      if (item.quantity <= 0) continue;
      const def = COMMODITY_MAP[cid];
      const localPrice = sys.market[cid]?.price ?? def?.basePrice ?? 100;
      const val = item.quantity * localPrice;
      totalVal += val;
      usedTons += item.quantity;
      itemsList.push({
        commodityId: cid,
        name: def?.name ?? cid,
        quantity: item.quantity,
        avgCost: Math.round(item.avgCost),
        currentLocalPrice: localPrice,
        valuation: val,
      });
    }

    entries.push({
      systemId: sysId,
      systemName: sys.name,
      security: sys.security,
      economy: sys.economy,
      capacityTons: wh.capacityTons,
      usedTons,
      dailyUpkeep: wh.dailyUpkeep,
      totalValuation: totalVal,
      items: itemsList.sort((a, b) => b.valuation - a.valuation),
    });
  }

  return entries.sort((a, b) => b.totalValuation - a.totalValuation);
}

export interface ComputedShipStats {
  shipClassName: string;
  role: string;
  imagePath: string;
  cargoCapacity: number;
  cargoUsed: number;
  openCargoUsed: number;
  tradeCargoUsed: number;
  minedResourceUsed: number;
  charterCargoUsed: number;
  passengerCapacity: number;
  maxFuel: number;
  maxHull: number;
  maxShields: number;
  jumpEfficiency: number;
  enginePower: number;
  firepower: number;
  scannerRange: number;
  hasTradeLedger: boolean;
  upgradeSlots: number;
  hasStealthModule: boolean;
  stealthMode: 'none' | 'jammer' | 'cloak';
  stealthActive: boolean;
  stealthFuelOverheadPct: number;
  authorityCatchChance: number;
  effectiveJumpEfficiency: number;
  miningYieldBonus: number;
  miningCooldownReduction: number;
  miningRareBonus: number;
  effectiveMiningCooldownDays: number;
}

export function getPassengersUsed(activeContracts: Contract[]): number {
  return activeContracts
    .filter((c) => c.status === 'Active' && c.type === 'Taxi')
    .reduce((sum, c) => sum + (c.passengers ?? 0), 0);
}

export function getLockedCharterCargoUsed(activeContracts: Contract[]): number {
  return activeContracts
    .filter((c) => c.status === 'Active' && c.loadMode === 'auto' && (c.quantity ?? 0) > 0)
    .reduce((sum, c) => sum + (c.quantity ?? 0), 0);
}

export function getShipStats(
  ship: PlayerShip,
  activeContracts: Contract[] = []
): ComputedShipStats {
  const base = SHIP_CLASSES.find((s) => s.id === ship.classId) ?? SHIP_CLASSES[0];
  let cargoCapacity = base.cargoCapacity;
  let passengerCapacity = base.passengerCapacity ?? 4;
  let maxFuel = base.maxFuel;
  let maxHull = base.maxHull;
  let maxShields = base.maxShields ?? 50;
  let jumpEfficiency = base.jumpEfficiency;
  let enginePower = base.enginePower;
  let firepower = base.firepower;
  let scannerRange = 0;
  let hasTradeLedger = false;
  let stealthMode: 'none' | 'jammer' | 'cloak' = 'none';
  let stealthFuelOverheadPct = 0;
  let authorityCatchChance = 1.0;
  let miningYieldBonus = 0;
  let miningCooldownReduction = 0;
  let miningRareBonus = 0;

  for (const upgId of ship.upgrades) {
    const upg = SHIP_UPGRADES.find((u) => u.id === upgId);
    if (!upg) continue;
    if (upg.cargoBonus) cargoCapacity += upg.cargoBonus;
    if (upg.passengerBonus) passengerCapacity += upg.passengerBonus;
    if (upg.fuelBonus) maxFuel += upg.fuelBonus;
    if (upg.hullBonus) maxHull += upg.hullBonus;
    if (upg.shieldBonus) maxShields += upg.shieldBonus;
    if (upg.efficiencyBonus) jumpEfficiency = Math.max(6, jumpEfficiency - upg.efficiencyBonus);
    if (upg.engineBonus) enginePower += upg.engineBonus;
    if (upg.firepowerBonus) firepower += upg.firepowerBonus;
    if (upg.scannerRange) scannerRange = Math.max(scannerRange, upg.scannerRange);
    if (upg.unlocksTradeLedger) hasTradeLedger = true;
    if (upg.miningYieldBonus) miningYieldBonus += upg.miningYieldBonus;
    if (upg.miningCooldownReduction) miningCooldownReduction += upg.miningCooldownReduction;
    if (upg.miningRareBonus) miningRareBonus += upg.miningRareBonus;
    if (upg.stealthMode === 'cloak') {
      stealthMode = 'cloak';
      stealthFuelOverheadPct = upg.stealthFuelOverheadPct ?? 0.15;
      authorityCatchChance = upg.authorityCatchChance ?? 0.06;
    } else if (upg.stealthMode === 'jammer' && stealthMode !== 'cloak') {
      stealthMode = 'jammer';
      stealthFuelOverheadPct = upg.stealthFuelOverheadPct ?? 0.1;
      authorityCatchChance = upg.authorityCatchChance ?? 0.14;
    }
  }

  const hasStealthModule = stealthMode !== 'none';
  const stealthActive = hasStealthModule && Boolean(ship.stealthActive);
  const effectiveJumpEfficiency = stealthActive
    ? Math.max(jumpEfficiency + 1, Math.round(jumpEfficiency * (1 + stealthFuelOverheadPct)))
    : jumpEfficiency;
  const effectiveMiningCooldownDays = Math.max(
    2,
    BASE_MINING_COOLDOWN_DAYS - miningCooldownReduction
  );

  let openCargoUsed = 0;
  let minedResourceUsed = 0;
  let tradeCargoUsed = 0;
  for (const item of Object.values(ship.cargo)) {
    if (item.quantity <= 0) continue;
    openCargoUsed += item.quantity;
    if (COMMODITY_MAP[item.commodityId]?.isMineable) {
      minedResourceUsed += item.quantity;
    } else {
      tradeCargoUsed += item.quantity;
    }
  }
  const charterCargoUsed = getLockedCharterCargoUsed(activeContracts);
  const cargoUsed = openCargoUsed + charterCargoUsed;

  return {
    shipClassName: base.name,
    role: base.role,
    imagePath: base.imagePath,
    cargoCapacity,
    cargoUsed,
    openCargoUsed,
    tradeCargoUsed,
    minedResourceUsed,
    charterCargoUsed,
    passengerCapacity,
    maxFuel,
    maxHull,
    maxShields,
    jumpEfficiency,
    enginePower,
    firepower,
    scannerRange,
    hasTradeLedger,
    upgradeSlots: base.upgradeSlots,
    hasStealthModule,
    stealthMode,
    stealthActive,
    stealthFuelOverheadPct,
    authorityCatchChance,
    effectiveJumpEfficiency,
    miningYieldBonus,
    miningCooldownReduction,
    miningRareBonus,
    effectiveMiningCooldownDays,
  };
}

export interface MiningOreVein {
  commodityId: string;
  name: string;
  weight: number;
  isRare: boolean;
}

export interface SystemMiningProfile {
  veins: MiningOreVein[];
  minYield: number;
  maxYield: number;
  cooldownDays: number;
  veinNote: string;
  isOreBoom: boolean;
}

export interface SystemMiningCooldownStatus {
  isReady: boolean;
  remainingDays: number;
  lastMinedDay: number | null;
  nextReadyDay: number | null;
  cooldownDays: number;
}

export function doesSystemHaveMiningCluster(system: StarSystem): boolean {
  if (typeof system.hasMiningCluster === 'boolean') {
    return system.hasMiningCluster;
  }
  if (system.economy === 'Mining') return true;
  let hash = 2166136261;
  const key = `${system.id}:${system.name}`;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const roll = ((hash >>> 0) % 1000) / 1000;
  switch (system.economy) {
    case 'Frontier':
      return roll < 0.85;
    case 'Refinery':
      return roll < 0.65;
    case 'Industrial':
      return roll < 0.5;
    case 'High-Tech':
      return roll < 0.25;
    case 'Agricultural':
      return roll < 0.2;
    case 'Trade Hub':
      return system.id === 'sys_0' ? false : roll < 0.15;
    default:
      return roll < 0.35;
  }
}

export function getSystemMiningProfile(
  system: StarSystem,
  shipStats: ComputedShipStats
): SystemMiningProfile {
  const rareBoost = 1 + Math.max(0, shipStats.miningRareBonus);
  const isOreBoom = system.activeEvent?.type === 'Ore Boom';
  const boomBonus = isOreBoom ? 3 : 0;

  const weightMap: Record<string, number> = {
    raw_ore: 32,
    water_ice: 24,
    silicates: 22,
    deuterium: 12,
    titanium_ore: 10,
    helium3: 8,
    resonant_crystal: 7,
  };

  // Economy specialization
  if (system.economy === 'Mining') {
    weightMap.raw_ore += 16;
    weightMap.titanium_ore += 20;
    weightMap.silicates += 8;
  } else if (system.economy === 'Refinery') {
    weightMap.deuterium += 18;
    weightMap.helium3 += 22;
    weightMap.water_ice += 8;
  } else if (system.economy === 'Industrial') {
    weightMap.titanium_ore += 18;
    weightMap.raw_ore += 10;
  } else if (system.economy === 'High-Tech') {
    weightMap.resonant_crystal += 20;
    weightMap.silicates += 14;
  } else if (system.economy === 'Frontier') {
    weightMap.resonant_crystal += 16;
    weightMap.helium3 += 10;
    weightMap.water_ice += 10;
  } else if (system.economy === 'Agricultural') {
    weightMap.water_ice += 22;
  }

  // Spectral class influence
  if (system.spectralClass === 'O' || system.spectralClass === 'B' || system.spectralClass === 'A') {
    weightMap.titanium_ore += 14;
  } else if (system.spectralClass === 'F' || system.spectralClass === 'G') {
    weightMap.helium3 += 14;
    weightMap.deuterium += 8;
  } else {
    weightMap.resonant_crystal += 14;
    weightMap.silicates += 8;
  }

  const rareIds = new Set(['titanium_ore', 'helium3', 'resonant_crystal', 'deuterium']);
  const veins: MiningOreVein[] = Object.entries(weightMap)
    .map(([commodityId, rawWeight]) => {
      const isRare = rareIds.has(commodityId);
      const adjusted = Math.round(rawWeight * (isRare ? rareBoost * (isOreBoom ? 1.25 : 1) : 1));
      return {
        commodityId,
        name: COMMODITY_MAP[commodityId]?.name ?? commodityId,
        weight: adjusted,
        isRare,
      };
    })
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4);

  const economyBaseMin = system.economy === 'Mining' ? 6 : system.economy === 'Frontier' ? 5 : 4;
  const economyBaseMax = system.economy === 'Mining' ? 10 : system.economy === 'Frontier' ? 8 : 7;
  const minYield = economyBaseMin + shipStats.miningYieldBonus + boomBonus;
  const maxYield = economyBaseMax + shipStats.miningYieldBonus + boomBonus;

  const veinNote = isOreBoom
    ? 'Ore Boom active — belt seams surging with boosted mineral yields.'
    : system.economy === 'Mining'
    ? 'Rich industrial quarry belt with dense titanium and ferrous seams.'
    : system.economy === 'Refinery'
    ? 'Outer gas-pocket ring ideal for skimming Helium-3 and Deuterium.'
    : system.economy === 'High-Tech' || system.spectralClass === 'K' || system.spectralClass === 'M'
    ? 'Fractured outer belt rich in Resonant Crystal and Rare Silicates.'
    : 'Mixed asteroid belt yielding industrial ores and volatile ices.';

  return {
    veins,
    minYield,
    maxYield,
    cooldownDays: shipStats.effectiveMiningCooldownDays,
    veinNote,
    isOreBoom,
  };
}

export function getSystemMiningCooldownStatus(
  player: PlayerState,
  systemId: string,
  currentDay: number,
  shipStats: ComputedShipStats
): SystemMiningCooldownStatus {
  const record = player.miningCooldownsBySystem?.[systemId];
  const cooldownDays = record
    ? Math.max(2, Math.min(record.cooldownDays, shipStats.effectiveMiningCooldownDays))
    : shipStats.effectiveMiningCooldownDays;

  if (!record || typeof record.lastMinedDay !== 'number') {
    return {
      isReady: true,
      remainingDays: 0,
      lastMinedDay: null,
      nextReadyDay: null,
      cooldownDays,
    };
  }

  const elapsed = Math.max(0, currentDay - record.lastMinedDay);
  const remainingDays = Math.max(0, cooldownDays - elapsed);
  return {
    isReady: remainingDays === 0,
    remainingDays,
    lastMinedDay: record.lastMinedDay,
    nextReadyDay: record.lastMinedDay + cooldownDays,
    cooldownDays,
  };
}

export interface MiningExtractionResult {
  ok: boolean;
  reason?: string;
  extracted: { commodityId: string; name: string; quantity: number }[];
  totalTons: number;
  nextReadyDay: number;
  cooldownDays: number;
  player: PlayerState;
  galaxy: GalaxyState;
}

export function extractFromMiningCluster(
  galaxy: GalaxyState,
  player: PlayerState,
  systemId: string
): MiningExtractionResult {
  const sys = galaxy.systems[systemId];
  const shipStats = getShipStats(player.ship, player.activeContracts);
  if (!sys) {
    return {
      ok: false,
      reason: 'System telemetry unavailable.',
      extracted: [],
      totalTons: 0,
      nextReadyDay: galaxy.day,
      cooldownDays: shipStats.effectiveMiningCooldownDays,
      player,
      galaxy,
    };
  }

  if (!doesSystemHaveMiningCluster(sys)) {
    return {
      ok: false,
      reason: `${sys.name} has no mineable asteroid belt or mining cluster.`,
      extracted: [],
      totalTons: 0,
      nextReadyDay: galaxy.day,
      cooldownDays: shipStats.effectiveMiningCooldownDays,
      player,
      galaxy,
    };
  }

  const cooldownStatus = getSystemMiningCooldownStatus(
    player,
    systemId,
    galaxy.day,
    shipStats
  );
  if (!cooldownStatus.isReady) {
    return {
      ok: false,
      reason: `Mining cluster depleted — ${cooldownStatus.remainingDays}d cooldown remaining (ready Day ${cooldownStatus.nextReadyDay}).`,
      extracted: [],
      totalTons: 0,
      nextReadyDay: cooldownStatus.nextReadyDay ?? galaxy.day,
      cooldownDays: cooldownStatus.cooldownDays,
      player,
      galaxy,
    };
  }

  const freeSpace = Math.max(0, shipStats.cargoCapacity - shipStats.cargoUsed);
  if (freeSpace <= 0) {
    return {
      ok: false,
      reason: 'Cargo hold full — sell, refine, or jettison cargo before extracting ore.',
      extracted: [],
      totalTons: 0,
      nextReadyDay: galaxy.day,
      cooldownDays: shipStats.effectiveMiningCooldownDays,
      player,
      galaxy,
    };
  }

  const profile = getSystemMiningProfile(sys, shipStats);
  const rng = new SeededRNG(
    `${galaxy.seed}_mine_${systemId}_d${galaxy.day}_${Object.keys(player.miningCooldownsBySystem ?? {}).length}`
  );

  const pickWeightedVein = (excludeId?: string): MiningOreVein => {
    const pool = excludeId
      ? profile.veins.filter((v) => v.commodityId !== excludeId)
      : profile.veins;
    const candidates = pool.length > 0 ? pool : profile.veins;
    const totalW = candidates.reduce((s, v) => s + v.weight, 0);
    let roll = rng.range(0, Math.max(1, totalW));
    for (const v of candidates) {
      roll -= v.weight;
      if (roll <= 0) return v;
    }
    return candidates[0];
  };

  const targetYield = Math.min(freeSpace, rng.int(profile.minYield, profile.maxYield));
  const primaryVein = pickWeightedVein();
  const secondarySplit =
    targetYield >= 5 && profile.veins.length > 1 && rng.next() < 0.6
      ? Math.max(1, Math.floor(targetYield * rng.range(0.28, 0.42)))
      : 0;
  const primaryQty = Math.max(1, targetYield - secondarySplit);

  const extracted: { commodityId: string; name: string; quantity: number }[] = [
    { commodityId: primaryVein.commodityId, name: primaryVein.name, quantity: primaryQty },
  ];
  if (secondarySplit > 0) {
    const secondaryVein = pickWeightedVein(primaryVein.commodityId);
    extracted.push({
      commodityId: secondaryVein.commodityId,
      name: secondaryVein.name,
      quantity: secondarySplit,
    });
  }

  const nextCargo = { ...player.ship.cargo };
  for (const item of extracted) {
    const prevHold = nextCargo[item.commodityId];
    const newQty = (prevHold?.quantity ?? 0) + item.quantity;
    const newAvgCost = prevHold ? (prevHold.quantity * prevHold.avgCost) / newQty : 0;
    nextCargo[item.commodityId] = {
      commodityId: item.commodityId,
      quantity: newQty,
      avgCost: newAvgCost,
    };
  }

  const cooldownDays = shipStats.effectiveMiningCooldownDays;
  const nextReadyDay = galaxy.day + cooldownDays;
  const nextPlayer: PlayerState = {
    ...player,
    miningCooldownsBySystem: {
      ...(player.miningCooldownsBySystem ?? {}),
      [systemId]: {
        lastMinedDay: galaxy.day,
        cooldownDays,
      },
    },
    ship: {
      ...player.ship,
      cargo: nextCargo,
    },
  };

  const summaryText = extracted.map((e) => `${e.quantity}t ${e.name}`).join(' + ');
  const nextGalaxy: GalaxyState = {
    ...galaxy,
    logs: [
      {
        id: `mine_${galaxy.day}_${systemId}_${Date.now()}`,
        day: galaxy.day,
        type: 'trade',
        message: `Extracted ${summaryText} from the ${sys.name} mining cluster (next ready Day ${nextReadyDay}).`,
      },
      ...galaxy.logs.slice(0, 59),
    ],
  };

  return {
    ok: true,
    extracted,
    totalTons: extracted.reduce((s, e) => s + e.quantity, 0),
    nextReadyDay,
    cooldownDays,
    player: nextPlayer,
    galaxy: nextGalaxy,
  };
}

export function isBankAvailableAtSystem(system: StarSystem): boolean {
  return getPortAdministration(system) === 'Core Republic';
}

export interface UnderworldFrontInfo {
  active: boolean;
  channelType: 'lawless' | 'blockade' | 'crackdown' | 'rotating' | 'dormant';
  frequencyLabel: string;
  summary: string;
  daysRemaining?: number;
}

const UNDERWORLD_ROTATION_DAYS = 4;

export function getActiveRotatingBrokerIds(
  systems: Record<string, StarSystem>,
  day: number,
  seed: string
): { ids: string[]; expiresDay: number; daysRemaining: number } {
  const safeDay = Math.max(1, day);
  const windowIdx = Math.floor((safeDay - 1) / UNDERWORLD_ROTATION_DAYS);
  const expiresDay = (windowIdx + 1) * UNDERWORLD_ROTATION_DAYS;
  const daysRemaining = expiresDay - safeDay + 1;

  const candidates = Object.values(systems)
    .filter(
      (s) =>
        s.security === 'Contested' ||
        (s.economy === 'Frontier' && s.security !== 'Lawless')
    )
    .sort((a, b) => a.id.localeCompare(b.id));

  if (candidates.length === 0) {
    return { ids: [], expiresDay, daysRemaining };
  }

  const rng = new SeededRNG(`${seed}_underworld_rot_${windowIdx}`);
  const pool = [...candidates];
  const count = Math.min(3, pool.length);
  const picked: string[] = [];
  for (let i = 0; i < count; i++) {
    const idx = rng.int(0, pool.length - 1);
    picked.push(pool[idx].id);
    pool.splice(idx, 1);
  }
  return { ids: picked, expiresDay, daysRemaining };
}

export function getUnderworldFrontInfo(
  system: StarSystem,
  day: number,
  seed: string,
  allSystems?: Record<string, StarSystem>
): UnderworldFrontInfo {
  if (system.security === 'Lawless') {
    return {
      active: true,
      channelType: 'lawless',
      frequencyLabel: 'OFF-GRID · LAWLESS RELAY',
      summary: 'Permanent shadow den operating outside High-Security patrol oversight.',
    };
  }

  if (system.activeEvent?.type === 'Pirate Blockade') {
    return {
      active: true,
      channelType: 'blockade',
      frequencyLabel: `ENCRYPTED · BLOCKADE DROP (${system.activeEvent.daysRemaining}d)`,
      summary: 'Smuggler skiffs running dark behind the blockade perimeter.',
      daysRemaining: system.activeEvent.daysRemaining,
    };
  }

  if (system.activeEvent?.type === 'Smuggler Crackdown') {
    return {
      active: true,
      channelType: 'crackdown',
      frequencyLabel: `ENCRYPTED · CRACKDOWN CELL (${system.activeEvent.daysRemaining}d)`,
      summary: 'Underground brokers surfaced encrypted channels to move hot stock.',
      daysRemaining: system.activeEvent.daysRemaining,
    };
  }

  if (allSystems) {
    const rot = getActiveRotatingBrokerIds(allSystems, day, seed);
    if (rot.ids.includes(system.id)) {
      return {
        active: true,
        channelType: 'rotating',
        frequencyLabel: `OFF-GRID FREQ · ${rot.daysRemaining}d WINDOW`,
        summary: `Rotating frontier broker relay active for ${rot.daysRemaining} more day${
          rot.daysRemaining === 1 ? '' : 's'
        }.`,
        daysRemaining: rot.daysRemaining,
      };
    }
  }

  return {
    active: false,
    channelType: 'dormant',
    frequencyLabel: 'OFF-GRID DORMANT',
    summary:
      'No active underworld frequency here. Scan Lawless ports, blockaded/crackdown sectors, or rotating frontier hubs.',
  };
}

export function isBlackMarketAvailableAtSystem(
  system: StarSystem,
  _player?: PlayerState,
  galaxy?: GalaxyState
): { available: boolean; reason?: string; front?: UnderworldFrontInfo } {
  const front = getUnderworldFrontInfo(
    system,
    galaxy?.day ?? 1,
    galaxy?.seed ?? 'default',
    galaxy?.systems
  );
  if (front.active) {
    return {
      available: true,
      front,
    };
  }
  return {
    available: false,
    front,
    reason: front.summary,
  };
}

export function getJumpCost(
  from: StarSystem,
  to: StarSystem,
  jumpEfficiency: number
): { distance: number; fuelCost: number; days: number } {
  const distance = Math.round(Math.hypot(to.x - from.x, to.y - from.y));
  const fuelCost = Math.max(6, Math.round((distance / 100) * jumpEfficiency));
  const days = Math.max(1, Math.ceil(distance / 170));
  return { distance, fuelCost, days };
}

export interface RoutePlan {
  path: string[];
  totalDistance: number;
  totalFuel: number;
  totalDays: number;
  reachable: boolean;
}

export function findShortestRoute(
  systems: Record<string, StarSystem>,
  startId: string,
  targetId: string,
  jumpEfficiency: number
): RoutePlan {
  if (startId === targetId) {
    return { path: [startId], totalDistance: 0, totalFuel: 0, totalDays: 0, reachable: true };
  }

  const distMap: Record<string, number> = {};
  const prevMap: Record<string, string | null> = {};
  const unvisited = new Set<string>(Object.keys(systems));

  for (const id of unvisited) {
    distMap[id] = Infinity;
    prevMap[id] = null;
  }
  distMap[startId] = 0;

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let bestDist = Infinity;
    for (const id of unvisited) {
      if (distMap[id] < bestDist) {
        bestDist = distMap[id];
        curr = id;
      }
    }
    if (!curr || bestDist === Infinity || curr === targetId) break;
    unvisited.delete(curr);

    const currSys = systems[curr];
    for (const neighborId of currSys.neighbors) {
      if (!unvisited.has(neighborId)) continue;
      const neighborSys = systems[neighborId];
      const edgeCost = Math.hypot(neighborSys.x - currSys.x, neighborSys.y - currSys.y);
      const alt = distMap[curr] + edgeCost;
      if (alt < distMap[neighborId]) {
        distMap[neighborId] = alt;
        prevMap[neighborId] = curr;
      }
    }
  }

  if (distMap[targetId] === Infinity) {
    return { path: [], totalDistance: 0, totalFuel: 0, totalDays: 0, reachable: false };
  }

  const path: string[] = [];
  let step: string | null = targetId;
  while (step) {
    path.unshift(step);
    step = prevMap[step];
  }

  let totalDistance = 0;
  let totalFuel = 0;
  let totalDays = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const hop = getJumpCost(systems[path[i]], systems[path[i + 1]], jumpEfficiency);
    totalDistance += hop.distance;
    totalFuel += hop.fuelCost;
    totalDays += hop.days;
  }

  return { path, totalDistance, totalFuel, totalDays, reachable: true };
}

export function calculateTradeRoutes(
  galaxy: GalaxyState,
  player: PlayerState,
  shipStats: ComputedShipStats,
  originSystemId?: string,
  options?: {
    maxJumps?: number;
    securityFilter?: SecurityLevel | 'All';
    minProfitPerTon?: number;
    commodityFilter?: string;
    customCapacityTons?: number;
  }
): TradeRouteResult[] {
  const originId = originSystemId ?? player.currentSystemId;
  const originSys = galaxy.systems[originId];
  if (!originSys) return [];

  const fuelCostPerUnit = getFuelUnitCost(originSys);
  const freeHold = Math.max(0, shipStats.cargoCapacity - shipStats.cargoUsed);
  const defaultCapacity = freeHold > 0 ? freeHold : shipStats.cargoCapacity;
  const effectiveCapacity =
    options?.customCapacityTons && options.customCapacityTons > 0
      ? options.customCapacityTons
      : defaultCapacity;

  const routes: TradeRouteResult[] = [];

  for (const comm of COMMODITIES) {
    if (!comm.legal) continue;
    if (
      options?.commodityFilter &&
      options.commodityFilter !== 'All' &&
      comm.id !== options.commodityFilter &&
      comm.category !== options.commodityFilter
    ) {
      continue;
    }

    const localEntry = originSys.market[comm.id];
    if (!localEntry || localEntry.stock <= 0) continue;
    const buyPrice = localEntry.price;

    for (const [destId, snapshot] of Object.entries(player.intelCache)) {
      if (destId === originId) continue;
      const destSys = galaxy.systems[destId];
      if (!destSys) continue;

      if (
        options?.securityFilter &&
        options.securityFilter !== 'All' &&
        destSys.security !== options.securityFilter
      ) {
        continue;
      }

      const sellPrice = snapshot.prices[comm.id];
      if (sellPrice === undefined || sellPrice <= buyPrice) continue;

      const unitProfit = sellPrice - buyPrice;
      if (options?.minProfitPerTon && unitProfit < options.minProfitPerTon) continue;

      const routePlan = findShortestRoute(
        galaxy.systems,
        originId,
        destId,
        shipStats.effectiveJumpEfficiency
      );
      if (!routePlan.reachable) continue;
      if (options?.maxJumps && routePlan.path.length - 1 > options.maxJumps) continue;

      const maxTons = Math.min(effectiveCapacity, localEntry.stock);
      if (maxTons <= 0) continue;

      const destLedger = getPortLedgerSpecs(destSys);
      const purchaseCost = maxTons * buyPrice;
      const grossRevenue = maxTons * sellPrice;
      const salesTaxCredits = Math.round(grossRevenue * destLedger.salesTaxRate);
      const fuelCredits = routePlan.totalFuel * fuelCostPerUnit;
      const grossProfit = grossRevenue - purchaseCost;
      const netProfit = grossRevenue - salesTaxCredits - purchaseCost - fuelCredits;

      if (netProfit <= 0) continue;

      routes.push({
        commodityId: comm.id,
        commodityName: comm.name,
        category: comm.category,
        buySystemId: originId,
        buySystemName: originSys.name,
        buyPrice,
        sellSystemId: destId,
        sellSystemName: destSys.name,
        sellPrice,
        unitProfit,
        availableStock: localEntry.stock,
        capacityUsed: maxTons,
        totalGrossRevenue: grossRevenue,
        totalPurchaseCost: purchaseCost,
        totalGrossProfit: grossProfit,
        distance: routePlan.totalDistance,
        fuelCostCredits: fuelCredits,
        travelDays: routePlan.totalDays,
        netProfit,
        profitPerDay: Math.round(netProfit / Math.max(1, routePlan.totalDays)),
        profitPerTon: Math.round(netProfit / Math.max(1, maxTons)),
        destinationSecurity: destSys.security,
        destinationAdmin: destLedger.administration,
        salesTaxRate: destLedger.salesTaxRate,
        salesTaxCredits,
      });
    }
  }

  return routes.sort((a, b) => b.netProfit - a.netProfit);
}

function maybeSpawnEvent(rng: SeededRNG): SystemEvent | null {
  const presets: {
    type: SystemEventType;
    desc: string;
    classes: CommodityClass[];
    priceMult: number;
    prodMult: number;
  }[] = [
    {
      type: 'Ore Boom',
      desc: 'Rich asteroid vein tapped; raw mineral prices plummeting.',
      classes: ['Raw Materials'],
      priceMult: 0.72,
      prodMult: 1.75,
    },
    {
      type: 'Famine',
      desc: 'Orbital crop blight spiking demand for food supplies.',
      classes: ['Consumer & Agri'],
      priceMult: 1.52,
      prodMult: 0.35,
    },
    {
      type: 'Pirate Blockade',
      desc: 'Corsair fleet enforcing a temporary blockade; local market closed and inbound ships face interception.',
      classes: ['Refined Goods', 'Industrial'],
      priceMult: 1.44,
      prodMult: 0.75,
    },
    {
      type: 'Tech Surge',
      desc: 'Fab throughput doubled by new lithography breakthrough.',
      classes: ['High-Tech & Luxury'],
      priceMult: 0.78,
      prodMult: 1.55,
    },
    {
      type: 'Solar Storm',
      desc: 'Coronal mass ejection forcing heavy coolant and fuel consumption.',
      classes: ['Refined Goods'],
      priceMult: 1.38,
      prodMult: 0.8,
    },
    {
      type: 'Trade Festival',
      desc: 'System-wide mercantile expo lifting luxury and spice prices.',
      classes: ['High-Tech & Luxury', 'Consumer & Agri'],
      priceMult: 1.3,
      prodMult: 1.1,
    },
  ];

  const pick = rng.pick(presets);
  return {
    type: pick.type,
    description: pick.desc,
    daysRemaining: rng.int(5, 11),
    affectedClasses: pick.classes,
    priceMultiplier: pick.priceMult,
    productionMultiplier: pick.prodMult,
  };
}

export function scanSystemsFromCurrent(
  galaxy: GalaxyState,
  player: PlayerState
): { galaxy: GalaxyState; player: PlayerState } {
  const shipStats = getShipStats(player.ship, player.activeContracts);
  const nextSystems = { ...galaxy.systems };
  const nextIntelCache = { ...player.intelCache };

  const visitedQueue: { id: string; depth: number }[] = [
    { id: player.currentSystemId, depth: 0 },
  ];
  const seen = new Set<string>([player.currentSystemId]);

  while (visitedQueue.length > 0) {
    const curr = visitedQueue.shift()!;
    const sys = nextSystems[curr.id];
    if (!sys) continue;

    nextSystems[curr.id] = {
      ...sys,
      discovered: true,
      lastScannedDay: galaxy.day,
    };

    const prices: Record<string, number> = {};
    const stocks: Record<string, number> = {};
    for (const [cid, m] of Object.entries(sys.market)) {
      prices[cid] = m.price;
      stocks[cid] = m.stock;
    }
    nextIntelCache[curr.id] = {
      systemId: curr.id,
      day: galaxy.day,
      prices,
      stocks,
    };

    if (curr.depth < shipStats.scannerRange) {
      for (const nId of sys.neighbors) {
        if (!seen.has(nId)) {
          seen.add(nId);
          visitedQueue.push({ id: nId, depth: curr.depth + 1 });
        }
      }
    }
  }

  return {
    galaxy: {
      ...galaxy,
      systems: nextSystems,
    },
    player: {
      ...player,
      intelCache: nextIntelCache,
    },
  };
}

export function advanceEconomyDays(
  galaxy: GalaxyState,
  player: PlayerState,
  days: number
): { galaxy: GalaxyState; player: PlayerState } {
  let nextGalaxy = {
    ...galaxy,
    systems: { ...galaxy.systems },
    availableContracts: { ...galaxy.availableContracts },
    logs: [...galaxy.logs],
  };
  let nextPlayer = {
    ...player,
    activeContracts: [...player.activeContracts],
    intelCache: { ...player.intelCache },
  };

  let totalBankInterest = 0;
  let totalSynVig = 0;
  let totalWarehouseUpkeep = 0;
  let totalMortgagePaid = 0;
  let totalMortgageInterest = 0;
  let totalMortgagePrincipal = 0;
  let totalMortgageShortfalls = 0;
  let mortgagePaidOffNow = false;
  let rotationNoticeSystems: string[] | null = null;

  for (let d = 0; d < days; d++) {
    nextGalaxy.day += 1;
    const rng = new SeededRNG(`${nextGalaxy.seed}_day_${nextGalaxy.day}`);
    const systemList = nextGalaxy.systemOrder.map((id) => nextGalaxy.systems[id]);

    if ((nextGalaxy.day - 1) % UNDERWORLD_ROTATION_DAYS === 0) {
      const rot = getActiveRotatingBrokerIds(
        nextGalaxy.systems,
        nextGalaxy.day,
        nextGalaxy.seed
      );
      rotationNoticeSystems = rot.ids
        .map((id) => nextGalaxy.systems[id]?.name)
        .filter((n): n is string => Boolean(n));
    }

    // Accrue daily compounding interest on bank vault deposits
    const currentBank = nextPlayer.bankBalance ?? 0;
    if (currentBank > 0) {
      const totalObligation = getTotalCentralBankObligation(nextPlayer);
      const dailyRate = totalObligation > 0 ? 0.008 : 0.015;
      const dailyInterest = Math.max(1, Math.round(currentBank * dailyRate));
      nextPlayer.bankBalance = currentBank + dailyInterest;
      nextPlayer.bankInterestEarned = (nextPlayer.bankInterestEarned ?? 0) + dailyInterest;
      totalBankInterest += dailyInterest;
    }

    // Deduct daily Republic Bank Charter Mortgage payment every midnight Day tick
    if (nextPlayer.mortgage && nextPlayer.mortgage.active && nextPlayer.mortgage.principal > 0) {
      const m = nextPlayer.mortgage;
      const breakdown = computeMortgageDailyBreakdown(
        m.principal,
        m.dailyInterestRate,
        m.minPrincipalRate,
        m.minPrincipalFloor
      );
      const due = breakdown.minDailyPayment;
      const walletAvail = Math.max(0, nextPlayer.credits);
      const vaultAvail = Math.max(0, nextPlayer.bankBalance ?? 0);
      const totalLiquidity = walletAvail + vaultAvail;

      const actualPaid = Math.min(due, totalLiquidity);
      const fromWallet = Math.min(walletAvail, actualPaid);
      const fromVault = actualPaid - fromWallet;
      nextPlayer.credits = walletAvail - fromWallet;
      if (fromVault > 0) {
        nextPlayer.bankBalance = vaultAvail - fromVault;
      }

      if (actualPaid >= due) {
        const nextPrincipal = Math.max(0, m.principal - breakdown.scheduledPrincipal);
        totalMortgagePaid += actualPaid;
        totalMortgageInterest += breakdown.dailyInterest;
        totalMortgagePrincipal += breakdown.scheduledPrincipal;
        if (nextPrincipal <= 0) {
          mortgagePaidOffNow = true;
        }
        nextPlayer.mortgage = {
          ...m,
          principal: nextPrincipal,
          active: nextPrincipal > 0,
          totalPaid: m.totalPaid + actualPaid,
          totalInterestPaid: m.totalInterestPaid + breakdown.dailyInterest,
          totalPrincipalPaid: m.totalPrincipalPaid + breakdown.scheduledPrincipal,
        };
      } else {
        const interestPaid = Math.min(actualPaid, breakdown.dailyInterest);
        const unpaidInterest = breakdown.dailyInterest - interestPaid;
        const principalPaid = Math.max(0, actualPaid - interestPaid);
        const nextPrincipal = Math.max(0, m.principal - principalPaid + unpaidInterest);
        totalMortgagePaid += actualPaid;
        totalMortgageInterest += interestPaid;
        totalMortgagePrincipal += principalPaid;
        totalMortgageShortfalls += 1;
        nextPlayer.mortgage = {
          ...m,
          principal: nextPrincipal,
          active: nextPrincipal > 0,
          totalPaid: m.totalPaid + actualPaid,
          totalInterestPaid: m.totalInterestPaid + interestPaid,
          totalPrincipalPaid: m.totalPrincipalPaid + principalPaid,
          missedPayments: m.missedPayments + 1,
        };
      }
    }

    // Compound Syndicate underworld credit tab at 3.5%/day
    const currentSynDebt = nextPlayer.syndicateDebt ?? 0;
    if (currentSynDebt > 0) {
      const dailyVig = Math.max(25, Math.round(currentSynDebt * 0.035));
      nextPlayer.syndicateDebt = currentSynDebt + dailyVig;
      totalSynVig += dailyVig;
    }

    // Deduct daily upkeep for starport warehouse lockers
    let dayWarehouseUpkeep = 0;
    if (nextPlayer.warehouses) {
      for (const wh of Object.values(nextPlayer.warehouses)) {
        dayWarehouseUpkeep += wh.dailyUpkeep;
      }
    }
    if (dayWarehouseUpkeep > 0) {
      totalWarehouseUpkeep += dayWarehouseUpkeep;
      const curBank = nextPlayer.bankBalance ?? 0;
      if (curBank >= dayWarehouseUpkeep) {
        nextPlayer.bankBalance = curBank - dayWarehouseUpkeep;
      } else {
        const rem = dayWarehouseUpkeep - curBank;
        nextPlayer.bankBalance = 0;
        nextPlayer.credits = Math.max(0, nextPlayer.credits - rem);
      }
    }

    for (const sys of systemList) {
      const updatedSys: StarSystem = {
        ...sys,
        market: { ...sys.market },
      };

      // Update active event
      if (updatedSys.activeEvent) {
        const rem = updatedSys.activeEvent.daysRemaining - 1;
        if (rem <= 0) {
          const prevEvt = updatedSys.activeEvent.type;
          if (prevEvt === 'Pirate Blockade') {
            nextGalaxy.logs.unshift({
              id: `evt_end_${nextGalaxy.day}_${updatedSys.id}`,
              day: nextGalaxy.day,
              type: 'event',
              message: `Pirate Blockade lifted at ${updatedSys.name}; orbital markets reopened.`,
            });
          }
          updatedSys.activeEvent = null;
        } else {
          updatedSys.activeEvent = { ...updatedSys.activeEvent, daysRemaining: rem };
        }
      } else if (rng.next() < 0.035) {
        const spawned = maybeSpawnEvent(rng);
        if (spawned) {
          updatedSys.activeEvent = spawned;
          nextGalaxy.logs.unshift({
            id: `evt_${nextGalaxy.day}_${updatedSys.id}`,
            day: nextGalaxy.day,
            type: 'event',
            message: `${spawned.type} reported in ${updatedSys.name}: ${spawned.description}`,
          });
        }
      }

      // Run daily manufacturing chains inside the system's market
      for (const recipeId of updatedSys.manufacturingOutputs) {
        const recipe = MANUFACTURING_RECIPES.find((r) => r.id === recipeId);
        if (!recipe) continue;
        const canRun = recipe.inputs.every(
          (inp) => (updatedSys.market[inp.commodityId]?.stock ?? 0) >= inp.quantity * 2
        );
        if (canRun) {
          for (const inp of recipe.inputs) {
            const m = updatedSys.market[inp.commodityId];
            updatedSys.market[inp.commodityId] = {
              ...m,
              stock: Math.max(0, m.stock - inp.quantity),
            };
          }
          const outM = updatedSys.market[recipe.outputId];
          if (outM) {
            updatedSys.market[recipe.outputId] = {
              ...outM,
              stock: Math.min(outM.targetStock * 2.5, outM.stock + recipe.outputQuantity),
            };
          }
        }
      }

      // Simulate production, consumption, neighbor supply chain flow, and price drift per commodity
      const sysAdmin = getPortAdministration(updatedSys);
      const isCorePort = sysAdmin === 'Core Republic';

      for (const comm of COMMODITIES) {
        const entry = updatedSys.market[comm.id];
        if (!entry) continue;
        const profile = getEconomyProfile(
          updatedSys.economy,
          updatedSys.techLevel,
          comm.category,
          comm.id,
          sysAdmin
        );
        const evtActive =
          updatedSys.activeEvent &&
          updatedSys.activeEvent.affectedClasses.includes(comm.category);
        const prodMult = evtActive ? updatedSys.activeEvent!.productionMultiplier : 1;
        const priceMult = evtActive ? updatedSys.activeEvent!.priceMultiplier : 1;

        // Evaluate neighbor trade pressure and supply chain links
        let neighborDemandPressure = 0;
        let dominantPartnerName: string | undefined = undefined;
        let maxPartnerDelta = 0;

        for (const neighborId of updatedSys.neighbors) {
          const neighbor = nextGalaxy.systems[neighborId];
          if (!neighbor) continue;
          const nEntry = neighbor.market[comm.id];
          if (!nEntry) continue;

          // Supply ratio of neighbor vs local
          const neighborRatio = nEntry.stock / Math.max(10, nEntry.targetStock);
          const localRatio = entry.stock / Math.max(10, entry.targetStock);

          // If neighbor is running dry (< 0.7 ratio) and local has surplus (> 0.8), local exports pressure outward
          if (neighborRatio < 0.7 && localRatio > 0.8) {
            const pull = Math.min(3, Math.max(0.5, (0.7 - neighborRatio) * 6));
            neighborDemandPressure += pull;
            if (pull > maxPartnerDelta) {
              maxPartnerDelta = pull;
              dominantPartnerName = neighbor.name;
            }
          }
          // If neighbor has surplus (> 1.3) and local is struggling (< 0.75), local receives import relief
          else if (neighborRatio > 1.3 && localRatio < 0.75) {
            const push = Math.min(3, Math.max(0.5, (neighborRatio - 1.3) * 4));
            neighborDemandPressure -= push;
            if (push > maxPartnerDelta) {
              maxPartnerDelta = push;
              dominantPartnerName = neighbor.name;
            }
          }
        }

        const netDelta =
          entry.dailyProduction * prodMult -
          entry.dailyConsumption -
          neighborDemandPressure +
          rng.range(isCorePort ? -1.5 : -3.2, isCorePort ? 1.5 : 3.2);

        // Mean reversion: Core hubs restock steadily; Fringe outposts stay volatile longer
        const reversion = (entry.targetStock - entry.stock) * (isCorePort ? 0.13 : 0.05);
        const nextStock = Math.max(
          0,
          Math.min(
            Math.round(entry.targetStock * (isCorePort ? 2.4 : 2.8)),
            Math.round(entry.stock + netDelta + reversion)
          )
        );

        // Decay player price impact toward 0
        const decayedImpact = entry.playerPriceImpact * (isCorePort ? 0.72 : 0.82);
        const nextImpact = Math.abs(decayedImpact) < 0.005 ? 0 : decayedImpact;

        // Neighbor demand pressure nudges price slightly
        const neighborPriceBias = Math.max(-0.25, Math.min(0.25, neighborDemandPressure * 0.04));

        const driftNoise =
          1 + rng.range(-0.04, 0.04) * comm.volatility * (isCorePort ? 1.3 : 3.3);
        const nextPrice = Math.max(
          8,
          Math.round(
            computeMarketPrice(
              comm.basePrice,
              nextStock,
              entry.targetStock,
              profile.priceBias + neighborPriceBias,
              nextImpact,
              priceMult,
              sysAdmin
            ) * driftNoise
          )
        );

        const nextHistory = [...entry.priceHistory.slice(-11), nextPrice];

        const stockRatio = nextStock / Math.max(1, entry.targetStock);
        const shortageSeverity: SupplyChainMetrics['shortageSeverity'] =
          stockRatio < 0.35
            ? 'Critical Shortage'
            : stockRatio < 0.72
            ? 'Tight'
            : stockRatio > 1.35
            ? 'Surplus'
            : 'Balanced';

        const flowDirection: SupplyChainMetrics['flowDirection'] =
          neighborDemandPressure > 0.8
            ? 'exporting'
            : neighborDemandPressure < -0.8
            ? 'importing'
            : 'stable';

        const supplyChain: SupplyChainMetrics = {
          regionalDemandDelta: Math.round(neighborDemandPressure * 10) / 10,
          shortageSeverity,
          dominantPartnerName,
          flowDirection,
        };

        updatedSys.market[comm.id] = {
          ...entry,
          stock: nextStock,
          previousPrice: entry.price,
          price: nextPrice,
          priceHistory: nextHistory,
          playerPriceImpact: nextImpact,
          supplyChain,
        };
      }

      nextGalaxy.systems[updatedSys.id] = updatedSys;

      // Periodically refresh available contracts
      if (nextGalaxy.day % 4 === 0 && rng.next() < 0.45) {
        nextGalaxy.availableContracts[updatedSys.id] = generateContractsForSystem(
          updatedSys,
          systemList,
          nextGalaxy.day,
          rng
        );
      }
    }

    // Expire overdue active contracts
    nextPlayer.activeContracts = nextPlayer.activeContracts.map((c) => {
      if (c.status === 'Active' && nextGalaxy.day > c.deadlineDay) {
        nextGalaxy.logs.unshift({
          id: `exp_${c.id}_${nextGalaxy.day}`,
          day: nextGalaxy.day,
          type: 'contract',
          message: `Contract expired: ${c.title}.`,
        });
        return { ...c, status: 'Expired' };
      }
      return c;
    });
  }

  if (totalMortgagePaid > 0 || totalMortgageShortfalls > 0) {
    const remPrincipal = nextPlayer.mortgage?.principal ?? 0;
    if (mortgagePaidOffNow) {
      nextGalaxy.logs.unshift({
        id: `mtg_paid_off_${nextGalaxy.day}`,
        day: nextGalaxy.day,
        type: 'trade',
        message: `Republic Bank Charter Mortgage paid in full! (-${totalMortgagePaid.toLocaleString()} cr final midnight settlement).`,
      });
    } else if (totalMortgageShortfalls > 0) {
      nextGalaxy.logs.unshift({
        id: `mtg_shortfall_${nextGalaxy.day}`,
        day: nextGalaxy.day,
        type: 'event',
        message: `Mortgage shortfall over ${days}d: auto-drafted ${totalMortgagePaid.toLocaleString()} cr; unpaid interest capitalized (Principal: ${remPrincipal.toLocaleString()} cr).`,
      });
    } else if (days === 1) {
      nextGalaxy.logs.unshift({
        id: `mtg_tick_${nextGalaxy.day}`,
        day: nextGalaxy.day,
        type: 'trade',
        message: `Midnight Mortgage Tick (Day ${nextGalaxy.day}): -${totalMortgagePaid.toLocaleString()} cr (${totalMortgageInterest.toLocaleString()} cr interest + ${totalMortgagePrincipal.toLocaleString()} cr principal · Bal: ${remPrincipal.toLocaleString()} cr).`,
      });
    } else {
      nextGalaxy.logs.unshift({
        id: `mtg_tick_${nextGalaxy.day}`,
        day: nextGalaxy.day,
        type: 'trade',
        message: `Mortgage Auto-Draft (${days}d): -${totalMortgagePaid.toLocaleString()} cr (${totalMortgageInterest.toLocaleString()} cr interest + ${totalMortgagePrincipal.toLocaleString()} cr principal · Bal: ${remPrincipal.toLocaleString()} cr).`,
      });
    }
  }

  if (totalBankInterest > 0) {
    nextGalaxy.logs.unshift({
      id: `bank_int_${nextGalaxy.day}`,
      day: nextGalaxy.day,
      type: 'trade',
      message: `Savings Vault accrued +${totalBankInterest.toLocaleString()} cr interest over ${days}d (Balance: ${(nextPlayer.bankBalance ?? 0).toLocaleString()} cr).`,
    });
  }

  if (totalSynVig > 0) {
    nextGalaxy.logs.unshift({
      id: `syn_vig_${nextGalaxy.day}`,
      day: nextGalaxy.day,
      type: 'trade',
      message: `Syndicate Tab accrued +${totalSynVig.toLocaleString()} cr vigorish over ${days}d (Owed: ${(nextPlayer.syndicateDebt ?? 0).toLocaleString()} cr).`,
    });
  }

  if (totalWarehouseUpkeep > 0) {
    nextGalaxy.logs.unshift({
      id: `wh_upkeep_${nextGalaxy.day}`,
      day: nextGalaxy.day,
      type: 'trade',
      message: `Starport warehouse locker leases accrued -${totalWarehouseUpkeep.toLocaleString()} cr daily upkeep over ${days}d.`,
    });
  }

  if (rotationNoticeSystems && rotationNoticeSystems.length > 0) {
    nextGalaxy.logs.unshift({
      id: `uw_rot_${nextGalaxy.day}`,
      day: nextGalaxy.day,
      type: 'event',
      message: `Off-grid encrypted relay frequencies shifted toward ${rotationNoticeSystems.join(', ')} (${UNDERWORLD_ROTATION_DAYS}d window).`,
    });
  }

  const scanned = scanSystemsFromCurrent(nextGalaxy, nextPlayer);
  scanned.galaxy.logs = scanned.galaxy.logs.slice(0, 60);
  return scanned;
}

export function createBountyContractEncounter(
  contract: Contract,
  system: StarSystem,
  player: PlayerState,
  day: number
): TravelEncounter {
  const stats = getShipStats(player.ship, player.activeContracts);
  const isWanted = contract.bountyKind === 'wanted';
  const isPriority = Boolean(contract.isPriority);
  const targetName = contract.targetName ?? (isWanted ? 'Wanted Fugitive' : `${system.name} Corsair Pack`);
  const vesselClass = contract.targetVesselClass ?? (isWanted ? 'Outlaw Gunship' : 'Corsair Raider Squadron');
  const offense = contract.offense ?? 'Armed Piracy & Republic Warrant';

  const baseHull = isWanted ? 96 : 82;
  const baseShields = isWanted ? 48 : 34;
  const hullScale = Math.round((baseHull + Math.min(40, stats.firepower * 4)) * (isPriority ? 1.15 : 1));
  const shieldScale = Math.round((baseShields + Math.min(28, stats.maxShields * 0.25)) * (isPriority ? 1.15 : 1));
  const firepowerScale = Math.max(3, (isWanted ? 4 : 3) + (isPriority ? 1 : 0) + (stats.firepower >= 8 ? 1 : 0));
  const engineScale = isWanted ? 7 : 6;
  const salvageCredits = (isWanted ? 420 : 320) + (isPriority ? 180 : 0);

  return {
    id: `enc_bounty_${day}_${contract.id}`,
    title: isWanted ? `Republic Warrant Ambush: ${targetName}` : `Pirate Pack Interdiction: ${targetName}`,
    kind: 'bounty',
    systemId: system.id,
    elitePursuer: isPriority,
    bountyContractId: contract.id,
    bountyKind: contract.bountyKind ?? 'wanted',
    bountyTargetName: targetName,
    bountyVesselClass: vesselClass,
    bountyOffense: offense,
    bountyScale: {
      hull: hullScale,
      shields: shieldScale,
      firepower: firepowerScale,
      enginePower: engineScale,
      salvageCredits,
    },
    description: `${targetName} (${vesselClass}) ambushed your arrival vector near ${system.name}! Republic Warrant Charge: ${offense}.`,
    options: [
      {
        id: 'fight',
        label: `Intercept ${targetName}`,
        description: `Lock weapons and execute your Galactic Republic bounty warrant (Firepower ${stats.firepower}, Shields ${stats.maxShields}).`,
        outcomeType: 'fight',
        riskText: stats.firepower >= firepowerScale ? 'Favorable Intercept' : 'Hostile Warrant Combat',
        highlightTone: 'amber',
        badgeText: 'REPUBLIC WARRANT',
      },
      {
        id: 'flee',
        label: 'Break Lock & Evasive Burn',
        description: `Divert power to engines to disengage and dock outside their firing lane (Engine ${stats.enginePower}).`,
        outcomeType: 'flee',
        riskText: stats.enginePower >= engineScale ? 'Moderate Escape Risk' : 'High Hull Risk',
      },
    ],
  };
}

export function createPirateBlockadeEncounter(
  system: StarSystem,
  player: PlayerState,
  day: number,
  contractId?: string
): TravelEncounter {
  const stats = getShipStats(player.ship, player.activeContracts);
  const daysLeft = system.activeEvent?.daysRemaining;
  const remainingNote = daysLeft ? ` (${daysLeft}d remaining)` : '';
  return {
    id: `enc_blockade_${day}_${system.id}`,
    title: 'Pirate Blockade Battle',
    kind: 'pirate',
    systemId: system.id,
    isBlockade: true,
    bountyContractId: contractId,
    bountyKind: contractId ? 'blockade' : undefined,
    description: `Blockade corsairs hold the orbital approaches around ${system.name}${remainingNote}. Armed gunships lock weapons as your ship advances into the blockade perimeter!`,
    options: [
      {
        id: 'fight',
        label: 'Engage Blockade Raiders',
        description: `Enter turn-based tactical combat to break the blockade (Firepower ${stats.firepower}, Shields ${stats.maxShields}).`,
        outcomeType: 'fight',
        riskText: stats.firepower >= 7 ? 'Favorable Odds' : 'Tactical Combat',
        highlightTone: 'amber',
        badgeText: contractId ? 'BLOCKADE WARRANT' : 'LIFT BLOCKADE',
      },
      {
        id: 'flee',
        label: 'Fall Back to Outer Perimeter',
        description: `Push engines to break weapon lock and return to outer dock orbit (Engine ${stats.enginePower}).`,
        outcomeType: 'flee',
        riskText: stats.enginePower >= 7 ? 'Moderate Risk' : 'High Hull Risk',
      },
    ],
  };
}

export function generateTravelEncounter(
  system: StarSystem,
  player: PlayerState,
  day: number,
  difficulty: GalaxyState['difficulty'],
  fromSystem?: StarSystem
): TravelEncounter | null {
  const stats = getShipStats(player.ship, player.activeContracts);

  // Auto-ambush for active Wanted Fugitive and Pirate Sweep Republic bounties at target system
  const matchingBounty = (player.activeContracts ?? []).find(
    (c) =>
      c.status === 'Active' &&
      c.destinationSystemId === system.id &&
      !c.targetNeutralized &&
      (c.bountyKind === 'wanted' || c.bountyKind === 'pirates')
  );
  if (matchingBounty) {
    return createBountyContractEncounter(matchingBounty, system, player, day);
  }

  // Pirate Blockades dock safely at perimeter lockdown; player manually engages blockade when ready
  if (system.activeEvent?.type === 'Pirate Blockade') {
    return null;
  }

  const rng = new SeededRNG(`enc_${system.id}_${day}_${player.tradesCompleted}`);

  const portAdmin = getPortAdministration(system);
  const baseChance =
    portAdmin === 'Fringe Outpost'
      ? system.security === 'Lawless'
        ? 0.38
        : 0.25
      : system.security === 'High Security'
      ? 0.14
      : 0.22;

  const diffMult = difficulty === 'Ironclad' ? 1.2 : difficulty === 'Frontier' ? 0.85 : 1.0;

  if (rng.next() > baseChance * diffMult) return null;

  const roll = rng.next();
  const hasIllegal = (player.ship.cargo['neural_stims']?.quantity ?? 0) > 0;
  const maskedByTransponder = (player.transponderJumps ?? 0) > 0;
  const stealthEngaged = stats.stealthActive;
  const arrivingFromWilds = fromSystem?.security === 'Lawless';

  // Late-game / high-heat apex threat: elite authority or bounty hunter who can pierce stealth
  const totalHoldValue = Object.values(player.ship.cargo).reduce(
    (s, item) => s + item.quantity * item.avgCost,
    0
  );
  const playerThreatHigh =
    player.credits >= 22000 ||
    totalHoldValue >= 12000 ||
    (player.careerStats?.piratesDefeated ?? 0) >= 4 ||
    (player.ship.cargo['neural_stims']?.quantity ?? 0) >= 4;

  // Authority Customs Inspection + Residual Stealth Catch Risk (Core Republic High-Security lanes only)
  const customsThreshold = arrivingFromWilds ? 0.65 : 0.52;

  if (
    portAdmin === 'Core Republic' &&
    system.security === 'High Security' &&
    roll < customsThreshold
  ) {
    if (stealthEngaged) {
      let catchChance = stats.authorityCatchChance;
      if (hasIllegal) catchChance += 0.04;

      const isCaught = rng.next() < catchChance;
      if (!isCaught) {
        if (stats.stealthMode === 'cloak' || rng.next() < 0.7) {
          return null;
        }
      } else {
        const stealthModuleName =
          stats.stealthMode === 'cloak' ? 'Phase Cloaking Module' : 'Subspace Scanner Jammer';
        const isApexAuthority = playerThreatHigh && rng.next() < 0.35;
        const bribeCost = Math.max(480, Math.round((hasIllegal ? 780 : 480) * (isApexAuthority ? 1.5 : 1)));
        const title = isApexAuthority
          ? 'Hunter-Seeker Squadron (Stealth Pierced)'
          : 'Authority Deep-Band Sweep (Stealth Compromised)';

        return {
          id: `enc_customs_breach_${day}`,
          title,
          kind: 'customs',
          systemId: system.id,
          fromSystemId: fromSystem?.id,
          stealthBreached: true,
          elitePursuer: isApexAuthority,
          description: isApexAuthority
            ? `An elite Sector Hunter-Seeker taskforce locked onto faint harmonic distortion from your ${stealthModuleName}!`
            : `Deep-band authority scanners near ${system.name} pierced your active ${stealthModuleName} emission envelope!`,
          options: [
            {
              id: 'comply',
              label: 'Power Down Stealth & Submit to Scan',
              description: hasIllegal
                ? 'Confiscates restricted stims and issues a heavy contraband + stealth violation fine.'
                : 'Assess a minor unlicensed ECM/cloaking citation (~420 cr) to clear patrol logs.',
              outcomeType: 'comply',
              riskText: hasIllegal ? 'Confiscation + Heavy Fine' : 'Citation (~420 cr)',
            },
            {
              id: 'bribe',
              label: `Wire Emergency Bribe (${bribeCost.toLocaleString()} cr)`,
              description: 'Pay off the patrol commander to erase the deep-scan telemetry anomaly.',
              outcomeType: 'bribe',
              costCredits: bribeCost,
              riskText: `Costs ${bribeCost.toLocaleString()} cr`,
            },
            {
              id: 'flee',
              label: 'Emergency Overdrive Burn',
              description: `Break patrol lock using boosted thrusters (Engine ${stats.enginePower}).`,
              outcomeType: 'flee',
              riskText: stats.enginePower >= 8 ? 'Favorable Odds' : 'Risky',
            },
            ...(isApexAuthority
              ? [
                  {
                    id: 'fight',
                    label: 'Engage Hunter Squadron',
                    description: `Fight the elite interceptor wing directly (Firepower ${stats.firepower}, Shields ${stats.maxShields}).`,
                    outcomeType: 'fight' as const,
                    riskText: 'Elite Combat',
                  },
                ]
              : []),
            ...(hasIllegal
              ? [
                  {
                    id: 'jettison',
                    label: 'Jettison Restricted Cargo',
                    description: 'Dump illegal stims before boarding to dodge confiscation penalties.',
                    outcomeType: 'jettison' as const,
                    riskText: 'Loss of Cargo',
                  },
                ]
              : []),
          ],
        };
      }
    }

    const inspectionFlavor = arrivingFromWilds
      ? `Inbound telemetry from a lawless corridor triggered a manifest sweep near ${system.name}.`
      : 'Routine sector customs inspection along the inbound hyperlane beacon.';
    const bribeCost = 350;
    const maskedByJammer = stats.stealthActive && stats.stealthMode === 'jammer';
    const isSpoofed = maskedByTransponder || maskedByJammer;
    return {
      id: `enc_customs_${day}`,
      title: 'Sector Customs Patrol',
      kind: 'customs',
      systemId: system.id,
      fromSystemId: fromSystem?.id,
      description:
        hasIllegal && !isSpoofed
          ? `${inspectionFlavor} Restricted Stims detected on initial hull sweep!`
          : hasIllegal && maskedByJammer
          ? `${inspectionFlavor} Your engaged Subspace Scanner Jammer scrambles the cargo scan cleanly.`
          : hasIllegal && maskedByTransponder
          ? `${inspectionFlavor} Your Forged Transponder masks the illicit stims in hold.`
          : inspectionFlavor,
      options: [
        ...(maskedByTransponder
          ? [
              {
                id: 'spoof_transponder',
                label: 'Spoof Transponder',
                description: hasIllegal
                  ? 'Broadcast forged sector ID telemetry to mask restricted stims and pass inspection cleanly.'
                  : 'Transmit forged sector credentials to clear inspection immediately.',
                outcomeType: 'comply' as const,
                riskText: 'Clears Inspection',
                highlightTone: 'emerald' as const,
                badgeText: `Forged ID · ${player.transponderJumps} jump${
                  (player.transponderJumps ?? 0) === 1 ? '' : 's'
                } left`,
              },
            ]
          : [
              {
                id: 'comply',
                label: 'Submit to Scan',
                description:
                  hasIllegal && !isSpoofed
                    ? 'Confiscates restricted cargo and issues a heavy fine.'
                    : maskedByJammer && hasIllegal
                    ? 'Scanner Jammer spoofs manifest telemetry; patrol waves you through.'
                    : 'Clean manifest clears inspection swiftly.',
                outcomeType: 'comply' as const,
                riskText: hasIllegal && !isSpoofed ? 'High Fine' : 'Safe',
              },
            ]),
        {
          id: 'bribe',
          label: `Offer Transit Expedite Fee (${bribeCost} cr)`,
          description: 'Bypass inspection quietly with a discreet dockside transfer.',
          outcomeType: 'bribe',
          costCredits: bribeCost,
          riskText: `Costs ${bribeCost} cr`,
        },
        {
          id: 'flee',
          label: 'Burn Thrusters',
          description: `Attempt to outrun patrol interceptors (Engine ${stats.enginePower}).`,
          outcomeType: 'flee',
          riskText: stats.enginePower >= 7 ? 'Favorable Odds' : 'Risky',
        },
        ...(hasIllegal
          ? [
              {
                id: 'jettison',
                label: 'Jettison Restricted Cargo',
                description: 'Dump illegal stims into deep space to evade confiscation and fines.',
                outcomeType: 'jettison' as const,
                riskText: 'Loss of Cargo',
              },
            ]
          : []),
      ],
    };
  }

  if (roll < 0.54) {
    // Active stealth heavily suppresses ordinary corsair interdictions, though rare Elite Hunters can pierce it
    const spawnApexHunter = playerThreatHigh && rng.next() < (stealthEngaged ? 0.14 : 0.18);
    if (stealthEngaged && !spawnApexHunter) {
      const evadeChance = stats.stealthMode === 'cloak' ? 0.9 : 0.62;
      if (rng.next() < evadeChance) {
        return null;
      }
    }

    const toll = Math.max(
      spawnApexHunter ? 650 : 250,
      Math.round(player.credits * (spawnApexHunter ? 0.18 : 0.14))
    );

    return {
      id: `enc_pirate_${day}`,
      title: spawnApexHunter
        ? stealthEngaged
          ? 'Apex Bounty Hunter (Cloak Pierced)'
          : 'Apex Bounty Hunter Intercept'
        : 'Corsair Interdiction',
      kind: 'pirate',
      systemId: system.id,
      fromSystemId: fromSystem?.id,
      stealthBreached: Boolean(spawnApexHunter && stealthEngaged),
      elitePursuer: spawnApexHunter,
      description: spawnApexHunter
        ? `A notorious Apex Enforcer gunship cuts across your vector near ${system.name}${
            stealthEngaged ? ', piercing your stealth field with military-grade tachyon optics!' : ', locking heavy plasma batteries onto your hull.'
          }`
        : `An armed corsair raider drops out of shadow near ${system.name}'s jump gate, demanding docking tribute.`,
      options: [
        {
          id: 'fight',
          label: spawnApexHunter ? 'Engage Apex Hunter' : 'Return Fire',
          description: `Engage with onboard defense systems (Firepower ${stats.firepower}).`,
          outcomeType: 'fight',
          riskText: spawnApexHunter ? 'High Threat Boss' : stats.firepower >= 7 ? 'Favorable' : 'Hull Risk',
        },
        {
          id: 'flee',
          label: 'Evasive Burn',
          description: `Divert power to engines and break lock (Engine ${stats.enginePower}).`,
          outcomeType: 'flee',
          riskText: stats.enginePower >= 7 ? 'High Escape' : 'Moderate Risk',
        },
        {
          id: 'pay',
          label: `Pay Tribute (${toll.toLocaleString()} cr)`,
          description: 'Transfer credits to clear the corridor without hull damage.',
          outcomeType: 'pay',
          costCredits: toll,
          riskText: 'Guaranteed Safe',
        },
      ],
    };
  }

  if (roll < 0.78) {
    return {
      id: `enc_salvage_${day}`,
      title: 'Drifting Freighter Hulk',
      kind: 'salvage',
      systemId: system.id,
      description:
        'Long-range sensors pick up an abandoned cargo barge tumbling outside the primary lane with intact containers.',
      options: [
        {
          id: 'salvage',
          label: 'Send Salvage Drone',
          description: 'Recover loose fuel, credits, or refined alloys from the wreck.',
          outcomeType: 'salvage',
          riskText: 'Minor Radiation Risk',
        },
        {
          id: 'ignore',
          label: 'Maintain Course',
          description: 'Log the coordinates and proceed directly to station docking.',
          outcomeType: 'ignore',
          riskText: 'Safe',
        },
      ],
    };
  }

  return {
    id: `enc_distress_${day}`,
    title: 'Distress Beacon',
    kind: 'distress',
    systemId: system.id,
    description:
      'A civilian mining skiff reports reactor failure near the outer moon and requests emergency fuel transfer.',
    options: [
      {
        id: 'aid',
        label: 'Transfer 10 Fuel & Assist',
        description: 'Stabilize their reactor for a modest reward.',
        outcomeType: 'aid',
        riskText: 'Costs 10 Fuel',
      },
      {
        id: 'ignore',
        label: 'Relay to System Control',
        description: 'Forward distress telemetry to local patrol and continue.',
        outcomeType: 'ignore',
        riskText: 'Safe',
      },
    ],
  };
}
