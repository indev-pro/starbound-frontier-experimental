import { ComputedShipStats, getShipStats } from '../engine/economyEngine';
import {
  CareerStats,
  GalaxyState,
  MilestoneCategory,
  PlayerState,
} from '../types/game';

export const DEFAULT_CAREER_STATS: CareerStats = {
  piratesDefeated: 0,
  blockadesBroken: 0,
  itemsManufactured: 0,
  contractsCompleted: 0,
  peakCredits: 0,
};

export interface MilestoneProgress {
  current: number;
  target: number;
  unlocked: boolean;
}

export interface MilestoneDef {
  id: string;
  category: MilestoneCategory;
  title: string;
  captainTitle: string;
  description: string;
  evaluate: (
    player: PlayerState,
    galaxy: GalaxyState,
    shipStats: ComputedShipStats,
    career: CareerStats
  ) => MilestoneProgress;
}

export const STARTER_TITLE_ID = 'starter';
export const STARTER_TITLE_LABEL = 'Frontier Captain';
export const LEGEND_TITLE_ID = 'frontier_legend';
export const LEGEND_TITLE_LABEL = 'Frontier Legend';

export const MILESTONE_CATEGORIES: MilestoneCategory[] = [
  'Commerce',
  'Exploration & Fleet',
  'Industry & Guilds',
  'Security & Combat',
];

const UPGRADED_HULL_IDS = new Set(['pathfinder', 'valkyrie', 'goliath']);

export function getNormalizedCareerStats(player: PlayerState): CareerStats {
  const base = player.careerStats ?? DEFAULT_CAREER_STATS;
  const completedInContracts = player.activeContracts.filter(
    (c) => c.status === 'Completed'
  ).length;

  return {
    piratesDefeated: base.piratesDefeated ?? 0,
    blockadesBroken: base.blockadesBroken ?? 0,
    itemsManufactured: base.itemsManufactured ?? 0,
    contractsCompleted: Math.max(base.contractsCompleted ?? 0, completedInContracts),
    peakCredits: Math.max(base.peakCredits ?? 0, player.credits),
  };
}

export const MILESTONES: MilestoneDef[] = [
  {
    id: 'first_trade',
    category: 'Commerce',
    title: 'First Ledger Entry',
    captainTitle: 'Quartermaster',
    description: 'Complete your first commodity purchase or sale at an orbital market.',
    evaluate: (player) => ({
      current: Math.min(1, player.tradesCompleted),
      target: 1,
      unlocked: player.tradesCompleted >= 1,
    }),
  },
  {
    id: 'seasoned_merchant',
    category: 'Commerce',
    title: 'Seasoned Merchant',
    captainTitle: 'Guild Merchant',
    description: 'Execute 25 commodity trades across starport markets.',
    evaluate: (player) => ({
      current: Math.min(25, player.tradesCompleted),
      target: 25,
      unlocked: player.tradesCompleted >= 25,
    }),
  },
  {
    id: 'tycoon_reserve',
    category: 'Commerce',
    title: 'Tycoon Reserve',
    captainTitle: 'Sector Tycoon',
    description: 'Accumulate 50,000 credits in your ship treasury.',
    evaluate: (_player, _galaxy, _shipStats, career) => ({
      current: Math.min(50000, career.peakCredits),
      target: 50000,
      unlocked: career.peakCredits >= 50000,
    }),
  },
  {
    id: 'astronavigator',
    category: 'Exploration & Fleet',
    title: 'Astronavigator',
    captainTitle: 'Astronavigator',
    description: 'Chart and dock at 15 distinct star systems.',
    evaluate: (player, galaxy) => {
      const target = Math.min(15, galaxy.systemOrder.length);
      return {
        current: Math.min(target, player.systemsVisited),
        target,
        unlocked: player.systemsVisited >= target,
      };
    },
  },
  {
    id: 'grand_cartographer',
    category: 'Exploration & Fleet',
    title: 'Grand Cartographer',
    captainTitle: 'Grand Cartographer',
    description: 'Visit every star system across the entire generated sector.',
    evaluate: (player, galaxy) => {
      const target = Math.max(1, galaxy.systemOrder.length);
      return {
        current: Math.min(target, player.systemsVisited),
        target,
        unlocked: player.systemsVisited >= target,
      };
    },
  },
  {
    id: 'heavy_fleet',
    category: 'Exploration & Fleet',
    title: 'Fleet Expansion',
    captainTitle: 'Fleet Commander',
    description: 'Upgrade from a starter hull to a Pathfinder, Valkyrie, or Goliath class ship.',
    evaluate: (player) => {
      const upgraded = UPGRADED_HULL_IDS.has(player.ship.classId);
      return {
        current: upgraded ? 1 : 0,
        target: 1,
        unlocked: upgraded,
      };
    },
  },
  {
    id: 'fully_outfitted',
    category: 'Exploration & Fleet',
    title: 'Fully Outfitted',
    captainTitle: 'Master Outfitter',
    description: 'Fill every modular upgrade slot on your active vessel.',
    evaluate: (player, _galaxy, shipStats) => {
      const target = Math.max(1, shipStats.upgradeSlots);
      const count = player.ship.upgrades.length;
      return {
        current: Math.min(target, count),
        target,
        unlocked: count >= target,
      };
    },
  },
  {
    id: 'triple_charter',
    category: 'Industry & Guilds',
    title: 'Triple Charter',
    captainTitle: 'Triple-Charter Ace',
    description: 'Hold all three guild licenses: Commercial Freight, Passenger Transit, and Republic Bounty.',
    evaluate: (player) => {
      const count = (player.licenses ?? []).length;
      return {
        current: Math.min(3, count),
        target: 3,
        unlocked: count >= 3,
      };
    },
  },
  {
    id: 'master_fabricator',
    category: 'Industry & Guilds',
    title: 'Master Fabricator',
    captainTitle: 'Forge Master',
    description: 'Commission 10 manufacturing batches at station foundries.',
    evaluate: (_player, _galaxy, _shipStats, career) => ({
      current: Math.min(10, career.itemsManufactured),
      target: 10,
      unlocked: career.itemsManufactured >= 10,
    }),
  },
  {
    id: 'reliable_contractor',
    category: 'Industry & Guilds',
    title: 'Reliable Contractor',
    captainTitle: 'Master Contractor',
    description: 'Complete 5 Commercial Freight, Passenger Transit, or Republic Bounty contracts.',
    evaluate: (_player, _galaxy, _shipStats, career) => ({
      current: Math.min(5, career.contractsCompleted),
      target: 5,
      unlocked: career.contractsCompleted >= 5,
    }),
  },
  {
    id: 'corsair_hunter',
    category: 'Security & Combat',
    title: 'Corsair Hunter',
    captainTitle: 'Corsair Hunter',
    description: 'Defeat 3 pirate or blockade raider engagements in combat.',
    evaluate: (_player, _galaxy, _shipStats, career) => ({
      current: Math.min(3, career.piratesDefeated),
      target: 3,
      unlocked: career.piratesDefeated >= 3,
    }),
  },
  {
    id: 'blockade_breaker',
    category: 'Security & Combat',
    title: 'Blockade Breaker',
    captainTitle: 'Blockade Breaker',
    description: 'Defeat a Pirate Blockade in battle to reopen an orbital market.',
    evaluate: (_player, _galaxy, _shipStats, career) => ({
      current: Math.min(1, career.blockadesBroken),
      target: 1,
      unlocked: career.blockadesBroken >= 1,
    }),
  },
];

export const TOTAL_MILESTONES = MILESTONES.length;

export interface UnlockedTitleOption {
  id: string;
  label: string;
  source: string;
}

export function getUnlockedTitles(player: PlayerState): UnlockedTitleOption[] {
  const unlockedMap = player.unlockedMilestones ?? {};
  const list: UnlockedTitleOption[] = [
    {
      id: STARTER_TITLE_ID,
      label: STARTER_TITLE_LABEL,
      source: 'Default Commission',
    },
  ];

  let unlockedCount = 0;
  for (const def of MILESTONES) {
    if (unlockedMap[def.id] !== undefined) {
      unlockedCount++;
      list.push({
        id: def.id,
        label: def.captainTitle,
        source: def.title,
      });
    }
  }

  if (unlockedCount >= TOTAL_MILESTONES) {
    list.push({
      id: LEGEND_TITLE_ID,
      label: LEGEND_TITLE_LABEL,
      source: 'All 12 Career Milestones',
    });
  }

  return list;
}

export function getEquippedTitleInfo(player: PlayerState): { id: string; label: string } {
  const unlocked = getUnlockedTitles(player);
  if (player.activeTitleId) {
    const match = unlocked.find((t) => t.id === player.activeTitleId);
    if (match) {
      return { id: match.id, label: match.label };
    }
  }
  const latest = unlocked[unlocked.length - 1];
  return { id: latest.id, label: latest.label };
}

export interface EvaluatedMilestone {
  def: MilestoneDef;
  progress: MilestoneProgress;
  unlockedDay: number | null;
}

export function evaluateAllMilestones(
  player: PlayerState,
  galaxy: GalaxyState,
  shipStats?: ComputedShipStats
): EvaluatedMilestone[] {
  const stats = shipStats ?? getShipStats(player.ship, player.activeContracts);
  const career = getNormalizedCareerStats(player);
  const unlockedMap = player.unlockedMilestones ?? {};

  return MILESTONES.map((def) => {
    const progress = def.evaluate(player, galaxy, stats, career);
    const unlockedDay = unlockedMap[def.id] ?? null;
    return {
      def,
      progress: {
        ...progress,
        unlocked: progress.unlocked || unlockedDay !== null,
      },
      unlockedDay,
    };
  });
}

export function applyMilestoneEvaluation(
  player: PlayerState,
  galaxy: GalaxyState
): {
  player: PlayerState;
  galaxy: GalaxyState;
  newlyUnlocked: MilestoneDef[];
  changed: boolean;
} {
  const stats = getShipStats(player.ship, player.activeContracts);
  const normalizedCareer = getNormalizedCareerStats(player);
  const prevCareer = player.careerStats;
  const prevUnlocked = player.unlockedMilestones ?? {};

  let unlockedChanged = false;
  const nextUnlocked: Record<string, number> = { ...prevUnlocked };
  const newlyUnlocked: MilestoneDef[] = [];

  for (const def of MILESTONES) {
    if (nextUnlocked[def.id] !== undefined) continue;
    const result = def.evaluate(player, galaxy, stats, normalizedCareer);
    if (result.unlocked) {
      nextUnlocked[def.id] = galaxy.day;
      newlyUnlocked.push(def);
      unlockedChanged = true;
    }
  }

  const careerChanged =
    !prevCareer ||
    prevCareer.piratesDefeated !== normalizedCareer.piratesDefeated ||
    prevCareer.blockadesBroken !== normalizedCareer.blockadesBroken ||
    prevCareer.itemsManufactured !== normalizedCareer.itemsManufactured ||
    prevCareer.contractsCompleted !== normalizedCareer.contractsCompleted ||
    prevCareer.peakCredits !== normalizedCareer.peakCredits;

  if (!unlockedChanged && !careerChanged) {
    return { player, galaxy, newlyUnlocked: [], changed: false };
  }

  const nextPlayer: PlayerState = {
    ...player,
    careerStats: normalizedCareer,
    unlockedMilestones: nextUnlocked,
  };

  let nextGalaxy = galaxy;
  if (newlyUnlocked.length > 0) {
    const milestoneLogs = newlyUnlocked.map((m, idx) => ({
      id: `ms_${m.id}_${galaxy.day}_${Date.now()}_${idx}`,
      day: galaxy.day,
      type: 'event' as const,
      message: `Career Milestone Unlocked — ${m.title}: ${m.description}`,
    }));
    nextGalaxy = {
      ...galaxy,
      logs: [...milestoneLogs, ...galaxy.logs].slice(0, 80),
    };
  }

  return {
    player: nextPlayer,
    galaxy: nextGalaxy,
    newlyUnlocked,
    changed: true,
  };
}
