import {
  COMMODITIES,
  MANUFACTURING_RECIPES,
  SHIP_CLASSES,
} from '../data/commodities';
import {
  CommodityClass,
  Contract,
  Difficulty,
  EconomyType,
  GalaxySize,
  GalaxyState,
  JobLicense,
  MarketEntry,
  PlayerState,
  PortAdministration,
  SecurityLevel,
  ShipMortgageState,
  SpectralClass,
  StarSystem,
  SupplyChainMetrics,
  SystemEvent,
  SystemEventType,
  SystemPortSpecs,
} from '../types/game';
import { SeededRNG } from './prng';

export interface PortLedgerSpecs {
  administration: PortAdministration;
  isCore: boolean;
  isAutomatedLedger: boolean;
  salesTaxRate: number;
  dockingFee: number;
  shortLabel: string;
  adminLabel: string;
  liquidityLabel: string;
  taxLabel: string;
  dockingLabel: string;
}

function hashPortKey(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getPortAdministration(
  system: Pick<StarSystem, 'id' | 'security' | 'economy' | 'administration'>
): PortAdministration {
  if (
    system.administration === 'Core Republic' ||
    system.administration === 'Fringe Outpost'
  ) {
    return system.administration;
  }
  if (system.id === 'sys_0') return 'Core Republic';
  if (system.security === 'High Security') return 'Core Republic';
  return 'Fringe Outpost';
}

export function formatSecurityLabel(security: SecurityLevel): string {
  if (security === 'Contested') return 'Frontier Space';
  return security;
}

export function getPortLedgerSpecs(
  system: Pick<
    StarSystem,
    'id' | 'name' | 'security' | 'economy' | 'techLevel' | 'administration' | 'salesTaxRate' | 'dockingFee'
  >
): PortLedgerSpecs {
  const administration = getPortAdministration(system);
  const isCore = administration === 'Core Republic';
  const hash = hashPortKey(`${system.id}:${system.name}`);

  let salesTaxRate: number;
  if (typeof system.salesTaxRate === 'number') {
    salesTaxRate = system.salesTaxRate;
  } else if (isCore) {
    salesTaxRate =
      system.economy === 'Trade Hub'
        ? 0.1
        : system.economy === 'High-Tech' || system.economy === 'Industrial'
        ? 0.09
        : 0.08;
  } else {
    salesTaxRate = 0;
  }

  let dockingFee: number;
  if (typeof system.dockingFee === 'number') {
    dockingFee = system.dockingFee;
  } else if (isCore) {
    if (system.id === 'sys_0') {
      dockingFee = 120;
    } else if (system.economy === 'Trade Hub') {
      dockingFee = 105 + (hash % 46); // 105-150 cr
    } else if (system.economy === 'High-Tech' || system.economy === 'Industrial') {
      dockingFee = 80 + (hash % 51); // 80-130 cr
    } else {
      dockingFee = 50 + (hash % 46); // 50-95 cr
    }
  } else {
    if (system.security === 'Lawless' || system.economy === 'Frontier') {
      dockingFee = 0;
    } else {
      dockingFee = system.techLevel <= 2 ? 0 : 8 + (hash % 8); // 0 or 8-15 cr
    }
  }

  const taxPct = Math.round(salesTaxRate * 100);
  return {
    administration,
    isCore,
    isAutomatedLedger: isCore,
    salesTaxRate,
    dockingFee,
    shortLabel: isCore ? 'Republic Space' : 'Frontier Space',
    adminLabel: isCore ? 'Republic Space Port' : 'Frontier Space Outpost',
    liquidityLabel: isCore
      ? 'High Liquidity · Thin Margins'
      : 'High Volatility · Fat Margins',
    taxLabel: isCore ? `${taxPct}% Sales Tax` : '0% Unmetered (Tax-Free)',
    dockingLabel: isCore
      ? `${dockingFee} cr Port Ledger`
      : dockingFee > 0
      ? `${dockingFee} cr Pad Fee`
      : '0 cr Free Pad',
  };
}

const SYSTEM_PREFIXES = [
  'Vega', 'Altair', 'Kepler', 'Cygnus', 'Aurelia', 'Draco', 'Lyra', 'Kestrel',
  'Hyperion', 'Tarsis', 'Nereus', 'Orion', 'Cetus', 'Helios', 'Vesper', 'Pallas',
  'Rigel', 'Solis', 'Thule', 'Valhalla', 'Calypso', 'Eridani', 'Perseus', 'Siren',
  'Arcturus', 'Corvus', 'Fornax', 'Hydra', 'Indus', 'Lacus', 'Monoceros', 'Norma',
  'Ophiuchus', 'Phoenix', 'Pictor', 'Pyxis', 'Scutum', 'Serpens', 'Taurus', 'Tucana',
  'Ursa', 'Volans', 'Vulpecula', 'Zuben', 'Aldebaran', 'Bellatrix', 'Canopus', 'Deneb',
];

const SYSTEM_SUFFIXES = [
  'Prime', 'Reach', 'Station', 'Crossing', 'Gate', 'Basin', 'Drift', 'Expanse',
  'Haven', 'Forge', 'Relay', 'Vault', 'Anchorage', 'Outpost', 'Core', 'Spire',
];

const ECONOMY_WEIGHTS: { type: EconomyType; weight: number }[] = [
  { type: 'Mining', weight: 20 },
  { type: 'Agricultural', weight: 18 },
  { type: 'Refinery', weight: 16 },
  { type: 'Industrial', weight: 18 },
  { type: 'High-Tech', weight: 12 },
  { type: 'Trade Hub', weight: 10 },
  { type: 'Frontier', weight: 12 },
];

const SPECTRAL_LIST: SpectralClass[] = ['O', 'B', 'A', 'F', 'G', 'K', 'M'];

function pickWeightedEconomy(rng: SeededRNG): EconomyType {
  const total = ECONOMY_WEIGHTS.reduce((s, e) => s + e.weight, 0);
  let r = rng.range(0, total);
  for (const item of ECONOMY_WEIGHTS) {
    r -= item.weight;
    if (r <= 0) return item.type;
  }
  return 'Trade Hub';
}

export function getEconomyProfile(
  economy: EconomyType,
  techLevel: number,
  category: CommodityClass,
  commodityId: string,
  administration?: PortAdministration
): { prod: number; cons: number; priceBias: number } {
  let prod = 4;
  let cons = 4;
  let priceBias = 1.0;

  switch (economy) {
    case 'Mining':
      if (category === 'Raw Materials') {
        prod = 22 + techLevel * 3;
        cons = 4;
        priceBias = 0.72;
      } else if (category === 'Industrial' || commodityId === 'medkits') {
        prod = 0;
        cons = 12 + techLevel * 2;
        priceBias = 1.24;
      } else if (category === 'Consumer & Agri') {
        prod = 1;
        cons = 11;
        priceBias = 1.18;
      }
      break;
    case 'Agricultural':
      if (category === 'Consumer & Agri') {
        prod = 24 + techLevel * 3;
        cons = 5;
        priceBias = 0.7;
      } else if (commodityId === 'water_ice') {
        prod = 6;
        cons = 15;
        priceBias = 1.15;
      } else if (category === 'Industrial') {
        prod = 0;
        cons = 10;
        priceBias = 1.22;
      }
      break;
    case 'Refinery':
      if (category === 'Refined Goods') {
        prod = 18 + techLevel * 3;
        cons = 5;
        priceBias = 0.76;
      } else if (category === 'Raw Materials') {
        prod = 1;
        cons = 18 + techLevel * 2;
        priceBias = 1.26;
      }
      break;
    case 'Industrial':
      if (category === 'Industrial') {
        prod = 16 + techLevel * 3;
        cons = 5;
        priceBias = 0.78;
      } else if (category === 'Refined Goods') {
        prod = 2;
        cons = 16 + techLevel * 2;
        priceBias = 1.24;
      } else if (category === 'Raw Materials') {
        prod = 0;
        cons = 14;
        priceBias = 1.18;
      }
      break;
    case 'High-Tech':
      if (category === 'High-Tech & Luxury') {
        prod = 12 + techLevel * 3;
        cons = 4;
        priceBias = 0.76;
      } else if (commodityId === 'microchips' || commodityId === 'robotics') {
        prod = 14 + techLevel * 2;
        cons = 5;
        priceBias = 0.82;
      } else if (commodityId === 'silicates' || commodityId === 'cryo_coolant') {
        prod = 0;
        cons = 16;
        priceBias = 1.3;
      } else if (commodityId === 'spices_lux') {
        prod = 0;
        cons = 10;
        priceBias = 1.32;
      }
      break;
    case 'Trade Hub':
      prod = 8 + techLevel * 2;
      cons = 8 + techLevel * 2;
      priceBias = 0.96;
      if (commodityId === 'spices_lux' || commodityId === 'quantum_cores') {
        cons = 13;
        priceBias = 1.14;
      }
      break;
    case 'Frontier':
      if (category === 'Raw Materials') {
        prod = 12;
        cons = 4;
        priceBias = 0.86;
      } else if (category === 'Consumer & Agri' || commodityId === 'medkits' || commodityId === 'fuel_cells') {
        prod = 1;
        cons = 14;
        priceBias = 1.32;
      }
      if (commodityId === 'neural_stims') {
        prod = 6;
        cons = 4;
        priceBias = 0.74;
      }
      break;
  }

  if (administration === 'Fringe Outpost') {
    // Fringe outposts dump raw local specialties cheap and run out of food, parts, medkits, and fuel fast
    const isEssentialSupply =
      commodityId === 'grain_rations' ||
      commodityId === 'synth_protein' ||
      commodityId === 'medkits' ||
      commodityId === 'fuel_cells' ||
      commodityId === 'machinery';
    const isLocalPrimaryExport =
      (economy === 'Mining' && category === 'Raw Materials') ||
      (economy === 'Agricultural' && category === 'Consumer & Agri') ||
      (economy === 'Refinery' && category === 'Refined Goods') ||
      (economy === 'Frontier' && category === 'Raw Materials');

    if (isLocalPrimaryExport) {
      prod = Math.round(prod * 1.15);
      cons = Math.max(1, Math.round(cons * 0.6));
      priceBias = Math.max(0.58, Number((priceBias * 0.88).toFixed(2)));
    } else if (isEssentialSupply) {
      prod = Math.max(0, Math.floor(prod * 0.5));
      cons = Math.round(cons * 1.25 + 2);
      priceBias = Math.min(1.48, Number((priceBias * 1.14).toFixed(2)));
    }
  } else if (administration === 'Core Republic') {
    // Core hubs maintain steadier, higher-liquidity supply & thinner structural spreads
    prod = Math.round(prod * 1.25 + 3);
    cons = Math.round(cons * 1.2 + 3);
    priceBias = Number((1 + (priceBias - 1) * 0.8).toFixed(3));
  }

  return { prod, cons, priceBias };
}

export function computeMarketPrice(
  basePrice: number,
  stock: number,
  targetStock: number,
  priceBias: number,
  playerImpact: number,
  eventMultiplier: number,
  administration?: PortAdministration
): number {
  const safeTarget = Math.max(12, targetStock);
  const ratio = stock / safeTarget;

  let scarcityFactor: number;
  let effectiveBias = priceBias;

  if (administration === 'Core Republic') {
    // High liquidity, thin margins: stable prices resist wild stock spikes
    effectiveBias = 1 + (priceBias - 1) * 0.65;
    scarcityFactor = Math.max(0.78, Math.min(1.26, 1.15 - ratio * 0.15));
  } else if (administration === 'Fringe Outpost') {
    // Low liquidity, high volatility: shallow reserves spike hard and surpluses dump cheap
    effectiveBias = 1 + (priceBias - 1) * 1.25;
    scarcityFactor = Math.max(0.45, Math.min(2.35, 1.58 - ratio * 0.58));
  } else {
    scarcityFactor = Math.max(0.52, Math.min(1.88, 1.35 - ratio * 0.35));
  }

  const raw = basePrice * effectiveBias * scarcityFactor * eventMultiplier * (1 + playerImpact);
  return Math.max(8, Math.round(raw));
}

function createInitialEvent(rng: SeededRNG, security: SecurityLevel): SystemEvent | null {
  if (rng.next() > 0.24) return null;
  const presets: {
    type: SystemEventType;
    desc: string;
    classes: CommodityClass[];
    priceMult: number;
    prodMult: number;
  }[] = [
    {
      type: 'Ore Boom',
      desc: 'New orbital seam discovered; raw extraction surging.',
      classes: ['Raw Materials'],
      priceMult: 0.74,
      prodMult: 1.7,
    },
    {
      type: 'Famine',
      desc: 'Hydroponic dome failure driving urgent demand for rations.',
      classes: ['Consumer & Agri'],
      priceMult: 1.48,
      prodMult: 0.4,
    },
    {
      type: 'Industrial Boom',
      desc: 'Dockyard expansion requiring heavy machinery and alloys.',
      classes: ['Industrial', 'Refined Goods'],
      priceMult: 1.32,
      prodMult: 1.25,
    },
    {
      type: 'Tech Surge',
      desc: 'Research breakthrough pushing high-tech fabrication.',
      classes: ['High-Tech & Luxury'],
      priceMult: 0.8,
      prodMult: 1.5,
    },
    {
      type: 'Trade Festival',
      desc: 'Sector-wide mercantile bazaar boosting consumer luxury demand.',
      classes: ['Consumer & Agri', 'High-Tech & Luxury'],
      priceMult: 1.26,
      prodMult: 1.1,
    },
    {
      type: 'Solar Flare',
      desc: 'Intense coronal mass ejection disrupting local electronics and fuel cells.',
      classes: ['Refined Goods', 'High-Tech & Luxury'],
      priceMult: 1.38,
      prodMult: 0.6,
    },
    {
      type: 'Cargo Spill',
      desc: 'Container collision in orbit flooding local markets with surplus raw goods.',
      classes: ['Raw Materials', 'Consumer & Agri'],
      priceMult: 0.72,
      prodMult: 1.4,
    },
    {
      type: 'Smuggler Crackdown',
      desc: 'Intensified customs enforcement clamping down on illicit shipments.',
      classes: ['High-Tech & Luxury'],
      priceMult: 1.55,
      prodMult: 0.8,
    },
  ];
  if (security !== 'High Security') {
    presets.push({
      type: 'Pirate Blockade',
      desc: 'Corsair fleet enforcing a temporary blockade; local market closed and inbound ships face interception.',
      classes: ['Refined Goods', 'Industrial'],
      priceMult: 1.44,
      prodMult: 0.75,
    });
  }
  const chosen = rng.pick(presets);
  return {
    type: chosen.type,
    description: chosen.desc,
    daysRemaining: chosen.type === 'Pirate Blockade' ? rng.int(4, 8) : rng.int(5, 14),
    affectedClasses: chosen.classes,
    priceMultiplier: chosen.priceMult,
    productionMultiplier: chosen.prodMult,
  };
}

const WORLD_TYPES_BY_ECONOMY: Record<EconomyType, string[]> = {
  Mining: ['Sub-Crust Mining Colony', 'Fractured Asteroid Belt', 'Basalt Core Quarry', 'Ring-Dredge Platform'],
  Agricultural: ['Terraced Agri-World', 'Hydroponic Ring Habitat', 'Temperate Bio-Dome Moon', 'Tidal Basin Colony'],
  Refinery: ['Gas Giant Refinery Ring', 'Deuterium Skimmer Array', 'Plasma Smelting Spire', 'Orbital Cracking Station'],
  Industrial: ['High-G Foundry Moon', 'Orbital Drydock Grid', 'Heavy Alloy Complex', 'Automated Assembly Belt'],
  'High-Tech': ['Cleanroom Spire Habitat', 'Zero-G Lithography Enclave', 'Orbital Research Array', 'Quantum Core Citadel'],
  'Trade Hub': ['Orbital Freeport', 'Meridian Exchange Spindle', 'Hyper-Junction Terminal', 'Freeport Concourse'],
  Frontier: ['Void-Border Outpost', 'Ice-Core Anchorage', 'Scrapper Haven', 'Deep-Rim Listening Post'],
};

const DOCKING_BAYS = [
  'Berth Ring Alpha',
  'Gantry Sector 4',
  'Cryo-Dock West',
  'Orbital Tether Hub',
  'Concourse Bay 12',
  'Spire Approach Dock 7',
  'Low-Orbit Freight Apron',
  'Slipway Bastion 3',
];

const GOVERNANCE_BY_ADMIN: Record<PortAdministration, string[]> = {
  'Core Republic': [
    'Republic Port Authority',
    'Unified Sector Customs Command',
    'Republic Civic Harbor Council',
  ],
  'Fringe Outpost': [
    'Unincorporated Outpost Trust',
    'Independent Prospectors Co-op',
    'Frontier Berth Assembly',
  ],
};

const PORT_ADVISORIES_BY_ADMIN: Record<PortAdministration, string[]> = {
  'Core Republic': [
    'Automated Republic Port Ledger active: standard docking fees and sales taxes deduct automatically.',
    'Full Republic customs sweeps, drydock shipyards, and Central Bank branch services online.',
    'Wired into the central Republic grid with deep inventories and steady exchange liquidity.',
  ],
  'Fringe Outpost': [
    'Far out on the Outer Rim beyond Republic jurisdiction — 0% sales tax and minimal oversight.',
    'Too far from central Republic territory for bank branches or drydocks; thin reserves swing prices sharply.',
    'Remote Outer Rim berth off the Republic grid — basic refueling and hull patch pad only.',
  ],
};

export function generateSystemLandingInfo(
  rng: SeededRNG,
  name: string,
  economy: EconomyType,
  security: SecurityLevel,
  techLevel: number,
  hasShipyard: boolean,
  administration?: PortAdministration
): { description: string; portSpecs: SystemPortSpecs } {
  const admin: PortAdministration =
    administration ?? (security === 'High Security' ? 'Core Republic' : 'Fringe Outpost');
  const worldType = rng.pick(WORLD_TYPES_BY_ECONOMY[economy]);
  const dockingBay = rng.pick(DOCKING_BAYS);
  const governance = rng.pick(GOVERNANCE_BY_ADMIN[admin]);
  const localAdvisory = rng.pick(PORT_ADVISORIES_BY_ADMIN[admin]);

  const openers = [
    `Heavy freight tugs guide incoming vessels toward ${name}'s ${worldType.toLowerCase()}, where illuminated docking gantries span the upper orbit.`,
    `Beacon relays pulse across the approach corridor of ${name}, marking a ${
      admin === 'Core Republic' ? 'Republic-chartered' : 'quiet unincorporated'
    } ${worldType.toLowerCase()} operated under ${governance}.`,
    `At ${name}, pressurized cargo locks and commuter shuttles cycle around the central ${worldType.toLowerCase()}.`,
  ];

  const economyFlavor: Record<EconomyType, string[]> = {
    Mining: [
      'Ore barges haul unrefined mineral pods straight from deep-ring extractors to crowded exchange silos.',
      'Station crews trade shifts around clattering mineral hoppers and plasma drill maintenance bays.',
    ],
    Agricultural: [
      'Warm amber grow-lights glow through curved viewport domes supplying neighboring sectors with bio-grain and protein.',
      'Atmospheric recyclers hum beneath vast hydroponic terraces while refrigerated cargo pods queue at dockside.',
    ],
    Refinery: [
      'Cracking towers vent pale deuterium vapor into space as stabilized fuel cells roll off pressurized conveyor lines.',
      'Tanker convoys moor along outer fueling booms to load refined alloys, coolants, and fusion canisters.',
    ],
    Industrial: [
      'Arc welders flash inside zero-g assembly scaffolds producing heavy mining rigs and reinforced plating.',
      'Autonomous loader drones weave between modular steel gantries and automated fabrication foundries.',
    ],
    'High-Tech': [
      'Vibration-damped cleanrooms orbit above the main concourse, fabricating precision microprocessors and medical suites.',
      'Encrypted courier shuttles frequent the high-tech spires, carrying delicate optical arrays and research prototypes.',
    ],
    'Trade Hub': [
      'Brokers from five sectors pack the concourse lounges, arbitrage boards updating with every arriving hyperlane convoy.',
      'Multi-berth freighters crowd the orbital concourse as guild factors auction surplus lots and charter contracts.',
    ],
    Frontier: [
      'Patched hull plates and jury-rigged beacons betray a rough-edged port built for deep-rim prospectors and drifters.',
      'Sparse traffic keeps the docking apron quiet, save for independent haulers bartering fuel and scarce provisions.',
    ],
  };

  const facilityNote = hasShipyard
    ? `Full Tech-${techLevel} Republic drydock gantries stand ready for hull refits, banking, and modular ship upgrades.`
    : `Remote Outer Rim pad at ${dockingBay} lies far beyond Republic territory—the Republic maintains no bank branches, drydock shipyards, or tax collectors out here, leaving basic refueling and hull patches only.`;

  const description = `${rng.pick(openers)} ${rng.pick(economyFlavor[economy])} ${facilityNote}`;

  return {
    description,
    portSpecs: {
      worldType,
      dockingBay,
      governance,
      localAdvisory,
    },
  };
}

const TAXI_PASSENGER_GROUPS = [
  'Mining Engineers',
  'Guild Envoys',
  'Research Team',
  'Colonist Group',
  'Trade Auditors',
  'Medical Relief Staff',
];

const WANTED_FUGITIVES: {
  name: string;
  vesselClass: string;
  offense: string;
}[] = [
  {
    name: 'Vex "Redline" Kael',
    vesselClass: 'Modified Outlaw Interceptor',
    offense: 'Tachyon Convoy Hijacking & Beacon Sabotage',
  },
  {
    name: 'Captain Thorne Halcyon',
    vesselClass: 'Armored Corsair Gunship',
    offense: 'Armed Republic Freighter Piracy',
  },
  {
    name: 'Sera Vos',
    vesselClass: 'Stealth Smuggler Cutter',
    offense: 'Contraband Weapons & Tax Evasion Warrant',
  },
  {
    name: 'Dax "Ironjaw" Rourke',
    vesselClass: 'Heavy Raider Corvette',
    offense: 'Outer Rim Station Extortion',
  },
  {
    name: 'Nyx Calder',
    vesselClass: 'Refitted Patrol Brig',
    offense: 'Stolen Republic Transponder & Piracy',
  },
  {
    name: 'Commander Krell',
    vesselClass: 'Syndicate Enforcer Gunship',
    offense: 'Multiple Hyperlane Ambush Assaults',
  },
  {
    name: 'Jett "Null" Mercer',
    vesselClass: 'Twin-Ion Raider Skiff',
    offense: 'Unlawful Minefield Deployment & Salvage Theft',
  },
  {
    name: 'Orin Vance-Rook',
    vesselClass: 'Converted Siege Frigate',
    offense: 'Armed Blockade Conspiracy & Fugitive Flight',
  },
];

const PIRATE_SWEEP_OFFENSES = [
  'Repeat Hyperlane Convoy Raids',
  'Unlawful Orbital Toll Extortion',
  'Armed Hijacking Along Fringe Lanes',
  'Harassing Mining Tenders & Supply Barges',
];

const PRIORITY_PREFIXES = [
  'Priority Supply Requisition',
  'Express Commercial Charter',
  'Critical Infrastructure Supply',
  'Priority Republic Warrant',
];

function buildBountyContract(
  system: StarSystem,
  others: StarSystem[],
  day: number,
  slotIndex: number,
  rng: SeededRNG,
  priority: boolean
): Contract {
  const blockadedTargets = others.filter((s) => s.activeEvent?.type === 'Pirate Blockade');
  const hostileTargets = others.filter(
    (s) => s.security === 'Lawless' || s.security === 'Contested'
  );
  const bountyPool = hostileTargets.length > 0 ? hostileTargets : others;

  const isCore = getPortAdministration(system) === 'Core Republic';
  const payoutScale = isCore ? 1 : 0.92;
  const tierMult = priority ? 1.42 : 1;

  if (blockadedTargets.length > 0 && (priority || rng.next() < 0.45)) {
    const dest = rng.pick(blockadedTargets);
    const dist = Math.hypot(dest.x - system.x, dest.y - system.y);
    const estDays = Math.max(6, Math.ceil(dist / 75) + 6);
    const reward = Math.round((1350 + dist * 3.8 + rng.int(220, 520)) * payoutScale * tierMult);
    return {
      id: `ctr_${system.id}_${day}_${priority ? 'pri_' : ''}${slotIndex}_${rng.int(100, 999)}`,
      title: `Break Pirate Blockade at ${dest.name}`,
      type: 'Blockade',
      licenseRequired: 'Bounty Hunter',
      originSystemId: system.id,
      destinationSystemId: dest.id,
      bountyKind: 'blockade',
      targetName: `${dest.name} Blockade Flagship`,
      targetVesselClass: 'Heavy Corsair Corvette',
      offense: 'Active Armed Orbital Blockade',
      targetNeutralized: false,
      rewardCredits: reward,
      deadlineDay: day + estDays,
      status: 'Available',
      isPriority: priority,
    };
  }

  const dest = rng.pick(bountyPool);
  const dist = Math.hypot(dest.x - system.x, dest.y - system.y);
  const estDays = Math.max(5, Math.ceil(dist / 75) + 5);

  if (rng.next() < 0.62) {
    const fugitive = rng.pick(WANTED_FUGITIVES);
    const reward = Math.round((920 + dist * 3.3 + rng.int(180, 420)) * payoutScale * tierMult);
    return {
      id: `ctr_${system.id}_${day}_${priority ? 'pri_' : ''}${slotIndex}_${rng.int(100, 999)}`,
      title: `${priority ? 'High-Value Warrant: ' : 'Wanted: '}${fugitive.name} (${dest.name})`,
      type: 'Bounty',
      licenseRequired: 'Bounty Hunter',
      originSystemId: system.id,
      destinationSystemId: dest.id,
      bountyKind: 'wanted',
      targetName: fugitive.name,
      targetVesselClass: fugitive.vesselClass,
      offense: fugitive.offense,
      targetNeutralized: false,
      rewardCredits: reward,
      deadlineDay: day + estDays,
      status: 'Available',
      isPriority: priority,
    };
  }

  const reward = Math.round((780 + dist * 3.0 + rng.int(140, 340)) * payoutScale * tierMult);
  return {
    id: `ctr_${system.id}_${day}_${priority ? 'pri_' : ''}${slotIndex}_${rng.int(100, 999)}`,
    title: `Pirate Sweep: ${dest.name} Corsair Pack`,
    type: 'Pirate Sweep',
    licenseRequired: 'Bounty Hunter',
    originSystemId: system.id,
    destinationSystemId: dest.id,
    bountyKind: 'pirates',
    targetName: `${dest.name} Corsair Pack`,
    targetVesselClass: 'Corsair Raider Squadron',
    offense: rng.pick(PIRATE_SWEEP_OFFENSES),
    targetNeutralized: false,
    rewardCredits: reward,
    deadlineDay: day + estDays,
    status: 'Available',
    isPriority: priority,
  };
}

export function generateContractsForSystem(
  system: StarSystem,
  allSystems: StarSystem[],
  day: number,
  rng: SeededRNG
): Contract[] {
  const others = allSystems.filter((s) => s.id !== system.id);
  if (others.length === 0) return [];

  const admin = getPortAdministration(system);
  const isCore = admin === 'Core Republic';

  const jobSlots: {
    kind: JobLicense;
    loadMode?: 'auto' | 'manual';
    priority?: boolean;
  }[] = isCore
    ? [
        ...rng.shuffle([
          { kind: 'Freight Hauler' as JobLicense, loadMode: 'auto' as const },
          { kind: 'Freight Hauler' as JobLicense, loadMode: 'manual' as const },
          { kind: 'Transit' as JobLicense },
          { kind: 'Bounty Hunter' as JobLicense },
        ]),
        // Core Republic stations operate at full capacity with an official Priority Charter
        {
          kind: rng.next() < 0.58 ? ('Freight Hauler' as JobLicense) : ('Bounty Hunter' as JobLicense),
          loadMode: rng.next() < 0.5 ? ('auto' as const) : ('manual' as const),
          priority: true,
        },
      ]
    : rng.shuffle([
        {
          kind: 'Freight Hauler' as JobLicense,
          loadMode: rng.next() < 0.5 ? ('auto' as const) : ('manual' as const),
        },
        {
          kind: rng.next() < 0.55 ? ('Transit' as JobLicense) : ('Bounty Hunter' as JobLicense),
          loadMode: 'manual' as const,
        },
      ]);

  const contracts: Contract[] = [];
  const legalPool = COMMODITIES.filter((c) => c.legal);

  for (let i = 0; i < jobSlots.length; i++) {
    const slot = jobSlots[i];
    if (slot.kind === 'Bounty Hunter') {
      contracts.push(
        buildBountyContract(system, others, day, i, rng, Boolean(slot.priority))
      );
      continue;
    }

    const dest = rng.pick(others);
    const dist = Math.hypot(dest.x - system.x, dest.y - system.y);
    const estDays = Math.max(4, Math.ceil(dist / 75) + 4);
    const payoutScale = isCore ? 1 : 0.85;

    if (slot.priority) {
      const tierMult = 1.48;
      const prefix = rng.pick(PRIORITY_PREFIXES);
      const commodity = rng.pick(legalPool);
      const qty = rng.int(10, 26);
      const isAuto = slot.loadMode === 'auto';
      const baseVal = isAuto
        ? 380 + qty * 28 + dist * 2.7
        : qty * commodity.basePrice * 0.56 + dist * 2.5;
      const reward = Math.round(baseVal * tierMult);
      contracts.push({
        id: `ctr_${system.id}_${day}_pri_${i}_${rng.int(100, 999)}`,
        title: `${prefix}: ${qty}t ${commodity.name} to ${dest.name}`,
        type: isAuto ? 'Haulage' : 'Urgent Supply',
        licenseRequired: 'Freight Hauler',
        loadMode: isAuto ? 'auto' : 'manual',
        originSystemId: system.id,
        destinationSystemId: dest.id,
        commodityId: commodity.id,
        quantity: qty,
        rewardCredits: reward,
        deadlineDay: day + estDays + 1,
        status: 'Available',
        isPriority: true,
      });
      continue;
    }

    if (slot.kind === 'Transit') {
      const passengers = isCore ? rng.int(1, 4) : rng.int(1, 2);
      const group = rng.pick(TAXI_PASSENGER_GROUPS);
      const reward = Math.round((240 + passengers * 145 + dist * 2.4) * payoutScale);
      contracts.push({
        id: `ctr_${system.id}_${day}_${i}_${rng.int(100, 999)}`,
        title: `Transit: ${passengers} ${group} to ${dest.name}`,
        type: 'Taxi',
        licenseRequired: 'Transit',
        originSystemId: system.id,
        destinationSystemId: dest.id,
        passengers,
        rewardCredits: reward,
        deadlineDay: day + estDays + 1,
        status: 'Available',
      });
    } else if (slot.loadMode === 'auto') {
      const commodity = rng.pick(legalPool);
      const qty = isCore ? rng.int(10, 26) : rng.int(5, 14);
      const reward = Math.round((320 + qty * 26 + dist * 2.6 + rng.int(40, 180)) * payoutScale);
      contracts.push({
        id: `ctr_${system.id}_${day}_${i}_${rng.int(100, 999)}`,
        title: `${isCore ? 'Charter Freight' : 'Local Haul'}: ${qty}t ${commodity.name} to ${dest.name}`,
        type: 'Haulage',
        licenseRequired: 'Freight Hauler',
        loadMode: 'auto',
        originSystemId: system.id,
        destinationSystemId: dest.id,
        commodityId: commodity.id,
        quantity: qty,
        rewardCredits: reward,
        deadlineDay: day + estDays + 2,
        status: 'Available',
      });
    } else {
      const commodity = rng.pick(legalPool);
      const qty = isCore ? rng.int(8, 22) : rng.int(4, 12);
      const type = rng.next() < 0.55 ? 'Haulage' : 'Urgent Supply';
      const urgencyMult = type === 'Urgent Supply' ? 1.48 : 1.18;
      const reward = Math.round(
        (qty * commodity.basePrice * 0.48 + dist * 2.4) * urgencyMult * payoutScale
      );
      contracts.push({
        id: `ctr_${system.id}_${day}_${i}_${rng.int(100, 999)}`,
        title: `${type}: ${qty}t ${commodity.name} to ${dest.name}`,
        type,
        licenseRequired: 'Freight Hauler',
        loadMode: 'manual',
        originSystemId: system.id,
        destinationSystemId: dest.id,
        commodityId: commodity.id,
        quantity: qty,
        rewardCredits: reward,
        deadlineDay: day + estDays + (type === 'Urgent Supply' ? 0 : 3),
        status: 'Available',
      });
    }
  }
  return contracts;
}

export function generateGalaxy(
  seed: string,
  size: GalaxySize,
  difficulty: Difficulty,
  captainName: string,
  startingShipId: string,
  shipName?: string,
  charterOptions?: {
    startingCredits?: number;
    mortgage?: ShipMortgageState | null;
    portraitPath?: string;
  }
): { galaxy: GalaxyState; player: PlayerState } {
  const rng = new SeededRNG(seed || 'MERIDIAN-7');
  const systemCount = size === 'Vast' ? 40 : 26;
  const mapWidth = size === 'Vast' ? 1520 : 1240;
  const mapHeight = size === 'Vast' ? 1040 : 840;
  const margin = 90;
  const targetSpacing = size === 'Vast' ? 132 : 128;
  const hardMinSpacing = 108;

  // Phase 1: Place coordinates using Mitchell's best-candidate sampling so systems never collapse to center
  const positions: { x: number; y: number }[] = [];
  for (let i = 0; i < systemCount; i++) {
    if (i === 0) {
      positions.push({
        x: mapWidth / 2 + rng.range(-35, 35),
        y: mapHeight / 2 + rng.range(-25, 25),
      });
      continue;
    }

    let bestX = rng.range(margin, mapWidth - margin);
    let bestY = rng.range(margin, mapHeight - margin);
    let bestMinDist = -1;

    for (let attempt = 0; attempt < 220; attempt++) {
      const cx = rng.range(margin, mapWidth - margin);
      const cy = rng.range(margin, mapHeight - margin);

      let nearest = Infinity;
      for (const p of positions) {
        const d = Math.hypot(p.x - cx, p.y - cy);
        if (d < nearest) nearest = d;
      }

      if (nearest > bestMinDist) {
        bestMinDist = nearest;
        bestX = cx;
        bestY = cy;
      }

      if (nearest >= targetSpacing) {
        break;
      }
    }

    positions.push({ x: bestX, y: bestY });
  }

  // Phase 2: Iterative relaxation pass guaranteeing hard minimum spacing across every seed
  for (let step = 0; step < 40; step++) {
    let moved = false;
    for (let a = 0; a < positions.length; a++) {
      for (let b = a + 1; b < positions.length; b++) {
        const dx = positions[b].x - positions[a].x;
        const dy = positions[b].y - positions[a].y;
        const dist = Math.hypot(dx, dy);
        if (dist < hardMinSpacing) {
          moved = true;
          const overlap = (hardMinSpacing - dist) * 0.55;
          const angle = dist > 0.001 ? Math.atan2(dy, dx) : ((a * 137.5 + b) % 360) * (Math.PI / 180);
          const ox = Math.cos(angle) * overlap;
          const oy = Math.sin(angle) * overlap;

          if (a !== 0) {
            positions[a].x = Math.max(margin, Math.min(mapWidth - margin, positions[a].x - ox));
            positions[a].y = Math.max(margin, Math.min(mapHeight - margin, positions[a].y - oy));
          }
          positions[b].x = Math.max(margin, Math.min(mapWidth - margin, positions[b].x + ox));
          positions[b].y = Math.max(margin, Math.min(mapHeight - margin, positions[b].y + oy));
        }
      }
    }
    if (!moved) break;
  }

  // Middle of the map = Republic Space core; Outer Rim = Frontier Space far from Republic territory
  const centerX = mapWidth / 2;
  const centerY = mapHeight / 2;
  const radialRanks = positions
    .map((p, idx) => {
      if (idx === 0) return { idx, score: -1 };
      const dx = (p.x - centerX) / (mapWidth * 0.46);
      const dy = (p.y - centerY) / (mapHeight * 0.46);
      return { idx, score: Math.hypot(dx, dy) };
    })
    .sort((a, b) => a.score - b.score);

  const radialRankIndexBySystem = new Map<number, number>(
    radialRanks.map((item, rankIdx) => [item.idx, rankIdx])
  );
  const coreQuota = Math.max(12, Math.round(systemCount * 0.62));
  const coreZoneSet = new Set<number>(
    radialRanks.slice(0, coreQuota).map((item) => item.idx)
  );

  const CORE_ECONOMIES: { type: EconomyType; weight: number }[] = [
    { type: 'Trade Hub', weight: 18 },
    { type: 'High-Tech', weight: 18 },
    { type: 'Industrial', weight: 22 },
    { type: 'Refinery', weight: 16 },
    { type: 'Agricultural', weight: 14 },
    { type: 'Mining', weight: 12 },
  ];
  const FRINGE_ECONOMIES: { type: EconomyType; weight: number }[] = [
    { type: 'Frontier', weight: 32 },
    { type: 'Mining', weight: 28 },
    { type: 'Agricultural', weight: 22 },
    { type: 'Refinery', weight: 12 },
    { type: 'Industrial', weight: 6 },
  ];
  const pickFromList = (list: { type: EconomyType; weight: number }[]): EconomyType => {
    const total = list.reduce((s, e) => s + e.weight, 0);
    let r = rng.range(0, total);
    for (const item of list) {
      r -= item.weight;
      if (r <= 0) return item.type;
    }
    return list[0].type;
  };
  void pickWeightedEconomy;

  const usedNames = new Set<string>();
  const systemsList: StarSystem[] = [];

  for (let i = 0; i < systemCount; i++) {
    const { x, y } = positions[i];
    const inCoreZone = i === 0 || coreZoneSet.has(i);

    let name = '';
    while (!name || usedNames.has(name)) {
      const prefix = rng.pick(SYSTEM_PREFIXES);
      const suffix = rng.next() > 0.42 ? ` ${rng.pick(SYSTEM_SUFFIXES)}` : '';
      name = `${prefix}${suffix}`;
    }
    usedNames.add(name);

    const economy: EconomyType =
      i === 0
        ? 'Trade Hub'
        : inCoreZone
        ? pickFromList(CORE_ECONOMIES)
        : pickFromList(FRINGE_ECONOMIES);
    const techLevel =
      economy === 'High-Tech'
        ? rng.int(4, 5)
        : economy === 'Trade Hub' || economy === 'Industrial'
        ? rng.int(3, 5)
        : economy === 'Frontier'
        ? rng.int(1, 3)
        : inCoreZone
        ? rng.int(3, 4)
        : rng.int(1, 3);

    let security: SecurityLevel = 'Contested';
    if (i === 0 || inCoreZone) {
      // Central Republic territory is strictly patrolled Republic Space
      security = 'High Security';
    } else {
      const rankIdx = radialRankIndexBySystem.get(i) ?? coreQuota;
      const outerProgress =
        systemCount > coreQuota
          ? (rankIdx - coreQuota) / Math.max(1, systemCount - coreQuota - 1)
          : 0;
      security =
        economy === 'Frontier' || outerProgress > 0.62
          ? rng.next() > 0.35
            ? 'Lawless'
            : 'Contested'
          : rng.next() > 0.32
          ? 'Contested'
          : 'Lawless';
    }

    const activeEvent = i === 0 ? null : createInitialEvent(rng, security);
    const sysName = i === 0 ? 'Meridian Nexus' : name;
    const administration: PortAdministration = inCoreZone
      ? 'Core Republic'
      : 'Fringe Outpost';
    const isCore = administration === 'Core Republic';
    const portLedger = getPortLedgerSpecs({
      id: `sys_${i}`,
      name: sysName,
      economy,
      security,
      techLevel,
      administration,
    });

    const population = isCore
      ? Math.round(rng.range(18, 52) * Math.max(2, techLevel) * 10) / 10
      : Math.round(rng.range(0.15, 1.35) * Math.max(1, techLevel) * 10) / 10;

    const market: Record<string, MarketEntry> = {};
    for (const comm of COMMODITIES) {
      if (!comm.legal) continue;
      const profile = getEconomyProfile(
        economy,
        techLevel,
        comm.category,
        comm.id,
        administration
      );
      const targetStock = isCore
        ? Math.max(95, Math.round(95 + profile.prod * 5.2 + techLevel * 18))
        : Math.max(14, Math.round(14 + profile.prod * 1.1 + techLevel * 2.5));
      const initialStock = isCore
        ? Math.max(
            24,
            Math.round(targetStock * rng.range(0.78, 1.24) + (profile.prod - profile.cons) * 0.8)
          )
        : Math.max(
            2,
            Math.round(targetStock * rng.range(0.28, 1.68) + (profile.prod - profile.cons) * 0.9)
          );
      const eventMult =
        activeEvent && activeEvent.affectedClasses.includes(comm.category)
          ? activeEvent.priceMultiplier
          : 1;
      const price = computeMarketPrice(
        comm.basePrice,
        initialStock,
        targetStock,
        profile.priceBias,
        0,
        eventMult,
        administration
      );
      const history: number[] = [];
      const histJitter = isCore ? 0.04 : 0.14;
      for (let h = 11; h >= 1; h--) {
        history.push(Math.max(8, Math.round(price * rng.range(1 - histJitter, 1 + histJitter))));
      }
      history.push(price);

      const stockRatio = initialStock / Math.max(1, targetStock);
      const shortageSeverity: SupplyChainMetrics['shortageSeverity'] =
        stockRatio < 0.35
          ? 'Critical Shortage'
          : stockRatio < 0.72
          ? 'Tight'
          : stockRatio > 1.35
          ? 'Surplus'
          : 'Balanced';

      market[comm.id] = {
        commodityId: comm.id,
        stock: initialStock,
        targetStock,
        dailyProduction: profile.prod,
        dailyConsumption: profile.cons,
        price,
        previousPrice: history[history.length - 2] ?? price,
        priceHistory: history,
        playerPriceImpact: 0,
        supplyChain: {
          regionalDemandDelta: 0,
          shortageSeverity,
          flowDirection: 'stable',
        },
      };
    }

    const manufacturingOutputs = MANUFACTURING_RECIPES.filter(
      (r) => r.requiredEconomies.includes(economy) && techLevel >= r.minTechLevel
    ).map((r) => r.id);

    const hasShipyard = isCore;
    const hasMiningCluster =
      i === 0
        ? false
        : economy === 'Mining'
        ? true
        : economy === 'Frontier'
        ? rng.next() < 0.85
        : economy === 'Refinery'
        ? rng.next() < 0.65
        : economy === 'Industrial'
        ? rng.next() < 0.5
        : economy === 'High-Tech'
        ? rng.next() < 0.25
        : economy === 'Agricultural'
        ? rng.next() < 0.2
        : rng.next() < 0.15;
    const landingInfo = generateSystemLandingInfo(
      rng,
      sysName,
      economy,
      security,
      techLevel,
      hasShipyard,
      administration
    );

    systemsList.push({
      id: `sys_${i}`,
      name: sysName,
      x: Math.round(x),
      y: Math.round(y),
      spectralClass: rng.pick(SPECTRAL_LIST),
      economy,
      techLevel,
      population,
      security,
      administration,
      salesTaxRate: portLedger.salesTaxRate,
      dockingFee: portLedger.dockingFee,
      neighbors: [],
      market,
      activeEvent,
      hasShipyard,
      hasMiningCluster,
      manufacturingOutputs,
      discovered: i === 0,
      lastScannedDay: i === 0 ? 1 : null,
      description: landingInfo.description,
      portSpecs: landingInfo.portSpecs,
    });
  }

  // Build connected graph via Prim's Minimum Spanning Tree + extra trade shortcuts
  const connected = new Set<number>([0]);
  const edges = new Set<string>();
  const addEdge = (a: number, b: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (edges.has(key)) return;
    edges.add(key);
    systemsList[a].neighbors.push(systemsList[b].id);
    systemsList[b].neighbors.push(systemsList[a].id);
  };

  const edgePairs: [number, number][] = [];
  const addEdgeChecked = (a: number, b: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (edges.has(key)) return;
    edgePairs.push([a, b]);
    addEdge(a, b);
  };

  while (connected.size < systemsList.length) {
    let bestA = 0;
    let bestB = 0;
    let bestD = Infinity;
    for (const a of connected) {
      for (let b = 0; b < systemsList.length; b++) {
        if (connected.has(b)) continue;
        const d = Math.hypot(
          systemsList[a].x - systemsList[b].x,
          systemsList[a].y - systemsList[b].y
        );
        if (d < bestD) {
          bestD = d;
          bestA = a;
          bestB = b;
        }
      }
    }
    connected.add(bestB);
    addEdgeChecked(bestA, bestB);
  }

  const segmentsCross = (a1: number, b1: number, a2: number, b2: number): boolean => {
    if (a1 === a2 || a1 === b2 || b1 === a2 || b1 === b2) return false;
    const p1 = systemsList[a1];
    const p2 = systemsList[b1];
    const p3 = systemsList[a2];
    const p4 = systemsList[b2];
    const ccw = (p: StarSystem, q: StarSystem, r: StarSystem) =>
      (r.y - p.y) * (q.x - p.x) > (q.y - p.y) * (r.x - p.x);
    return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
  };

  // Add secondary hyperlanes for strategic routing loops while avoiding ugly lane crossings
  for (let i = 0; i < systemsList.length; i++) {
    const sorted = systemsList
      .map((s, idx) => ({
        idx,
        dist: Math.hypot(s.x - systemsList[i].x, s.y - systemsList[i].y),
      }))
      .filter((item) => item.idx !== i)
      .sort((a, b) => a.dist - b.dist);

    for (let k = 0; k < Math.min(3, sorted.length); k++) {
      const target = sorted[k];
      if (
        target.dist < 290 &&
        systemsList[i].neighbors.length < 4 &&
        systemsList[target.idx].neighbors.length < 4 &&
        rng.next() < 0.68
      ) {
        const key = i < target.idx ? `${i}-${target.idx}` : `${target.idx}-${i}`;
        if (edges.has(key)) continue;
        const crosses = edgePairs.some(([ea, eb]) => segmentsCross(i, target.idx, ea, eb));
        if (!crosses) {
          addEdgeChecked(i, target.idx);
        }
      }
    }
  }

  const startSystem = systemsList[0];

  const systemsRecord: Record<string, StarSystem> = {};
  const availableContracts: Record<string, Contract[]> = {};
  const intelCache: PlayerState['intelCache'] = {};

  for (const sys of systemsList) {
    systemsRecord[sys.id] = sys;
    availableContracts[sys.id] = generateContractsForSystem(sys, systemsList, 1, rng);
    if (sys.discovered) {
      const prices: Record<string, number> = {};
      const stocks: Record<string, number> = {};
      for (const [cid, entry] of Object.entries(sys.market)) {
        prices[cid] = entry.price;
        stocks[cid] = entry.stock;
      }
      intelCache[sys.id] = {
        systemId: sys.id,
        day: 1,
        prices,
        stocks,
      };
    }
  }

  const shipDef =
    SHIP_CLASSES.find((s) => s.id === startingShipId) ?? SHIP_CLASSES[0];
  const startingCredits =
    typeof charterOptions?.startingCredits === 'number'
      ? Math.max(0, Math.round(charterOptions.startingCredits))
      : 0;
  const startingMortgage = charterOptions?.mortgage ?? null;

  const player: PlayerState = {
    captainName: captainName.trim() || 'Captain Vance',
    portraitPath: charterOptions?.portraitPath?.trim() || '/images/portraits/captain_1.png',
    credits: startingCredits,
    debt: 0,
    mortgage: startingMortgage,
    netProfit: 0,
    tradesCompleted: 0,
    systemsVisited: 1,
    visitedSystemIds: [startSystem.id],
    currentSystemId: startSystem.id,
    ship: {
      classId: shipDef.id,
      customName: shipName?.trim() || `MV ${shipDef.name.split(' ')[0]}`,
      hull: shipDef.maxHull,
      fuel: shipDef.maxFuel,
      upgrades: [],
      cargo: {},
    },
    licenses: [],
    activeContracts: [],
    intelCache,
    miningCooldownsBySystem: {},
    warehouses: {},
    careerStats: {
      piratesDefeated: 0,
      blockadesBroken: 0,
      itemsManufactured: 0,
      contractsCompleted: 0,
      peakCredits: startingCredits,
    },
    unlockedMilestones: {},
  };

  const charterNote =
    startingMortgage && startingMortgage.active
      ? ` Republic Mortgage: ${startingMortgage.principal.toLocaleString()} cr at ${(
          startingMortgage.dailyInterestRate * 100
        ).toFixed(1)}%/day.`
      : '';

  const galaxy: GalaxyState = {
    seed: seed || 'MERIDIAN-7',
    size,
    difficulty,
    day: 1,
    systems: systemsRecord,
    systemOrder: systemsList.map((s) => s.id),
    availableContracts,
    logs: [
      {
        id: 'log_init_1',
        day: 1,
        type: 'travel',
        message: `Commissioned Captain ${player.captainName} (Unlicensed Free Trader) aboard ${player.ship.customName} (${shipDef.name}) at ${
          startSystem.name
        } with ${startingCredits.toLocaleString()} cr.${charterNote}`,
      },
    ],
  };

  return { galaxy, player };
}
