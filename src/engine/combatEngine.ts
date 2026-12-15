import {
  CombatActionType,
  CombatLogLine,
  CombatState,
  CombatSubsystem,
  CombatVesselState,
  Difficulty,
  EncounterResultSummary,
  PlayerState,
  StarSystem,
  SubsystemCondition,
  TravelEncounter,
} from '../types/game';
import { getShipStats } from './economyEngine';

function computeCondition(hits: number): SubsystemCondition {
  if (hits >= 3) return 'Offline';
  if (hits >= 1) return 'Impaired';
  return 'Nominal';
}

function getWeaponMultiplier(cond: SubsystemCondition): number {
  if (cond === 'Offline') return 0.45;
  if (cond === 'Impaired') return 0.72;
  return 1;
}

function getShieldRegenMultiplier(cond: SubsystemCondition): number {
  if (cond === 'Offline') return 0;
  if (cond === 'Impaired') return 0.5;
  return 1;
}

function getEngineEffective(base: number, cond: SubsystemCondition): number {
  if (cond === 'Offline') return Math.max(1, Math.floor(base * 0.35));
  if (cond === 'Impaired') return Math.max(2, Math.floor(base * 0.7));
  return base;
}

function applyDamageToVessel(
  vessel: CombatVesselState,
  rawDamage: number
): { next: CombatVesselState; shieldDmg: number; hullDmg: number } {
  const effectiveDamage = vessel.shieldBraced
    ? Math.max(1, Math.round(rawDamage * 0.6))
    : rawDamage;
  const shieldDmg = Math.min(vessel.shields, effectiveDamage);
  const overflow = effectiveDamage - shieldDmg;
  const hullDmg = Math.min(vessel.hull, overflow);

  return {
    next: {
      ...vessel,
      shields: Math.max(0, vessel.shields - shieldDmg),
      hull: Math.max(0, vessel.hull - hullDmg),
    },
    shieldDmg,
    hullDmg,
  };
}

export function createCombatSession(
  encounter: TravelEncounter,
  system: StarSystem,
  player: PlayerState,
  difficulty: Difficulty
): CombatState {
  const stats = getShipStats(player.ship, player.activeContracts);
  const isBlockade =
    Boolean(encounter.isBlockade) ||
    (encounter.kind !== 'bounty' && system.activeEvent?.type === 'Pirate Blockade');
  const isPatrol = encounter.kind === 'customs';
  const isBounty = encounter.kind === 'bounty';

  const diffScale =
    difficulty === 'Ironclad' ? 1.15 : difficulty === 'Frontier' ? 0.85 : 1.0;

  let enemyName = 'Corsair Raider';
  let enemyClass = 'Outlaw Gunship';
  let enemyHull = 95;
  let enemyShields = 45;
  let enemyFirepower = 4;
  let enemyEngine = 6;
  let bounty = 460 + stats.firepower * 45;

  const isElite = Boolean(encounter.elitePursuer);

  if (isBounty && encounter.bountyScale) {
    enemyName = encounter.bountyTargetName ?? 'Wanted Fugitive';
    enemyClass = encounter.bountyVesselClass ?? 'Outlaw Gunship';
    enemyHull = Math.round(encounter.bountyScale.hull * diffScale);
    enemyShields = Math.round(encounter.bountyScale.shields * diffScale);
    enemyFirepower = Math.max(3, Math.round(encounter.bountyScale.firepower * diffScale));
    enemyEngine = encounter.bountyScale.enginePower;
    bounty = encounter.bountyScale.salvageCredits;
  } else if (isBlockade) {
    enemyName = `${system.name} Blockade Flagship`;
    enemyClass = 'Heavy Corsair Corvette';
    enemyHull = Math.round(135 * diffScale);
    enemyShields = Math.round(80 * diffScale);
    enemyFirepower = Math.round(6 * diffScale);
    enemyEngine = 5;
    bounty = 740 + stats.firepower * 55;
  } else if (isPatrol) {
    if (isElite) {
      enemyName = 'Sector Hunter-Seeker';
      enemyClass = 'Spec-Ops Interceptor';
      enemyHull = Math.round(145 * diffScale);
      enemyShields = Math.round(92 * diffScale);
      enemyFirepower = Math.round(7 * diffScale);
      enemyEngine = 8;
      bounty = 960 + stats.firepower * 60;
    } else {
      enemyName = 'Sector Interceptor';
      enemyClass = 'Patrol Cutter';
      enemyHull = Math.round(115 * diffScale);
      enemyShields = Math.round(70 * diffScale);
      enemyFirepower = Math.round(5 * diffScale);
      enemyEngine = 7;
      bounty = 520 + stats.firepower * 40;
    }
  } else if (isElite) {
    enemyName = 'Apex Bounty Hunter';
    enemyClass = 'Heavy Enforcer Corvette';
    enemyHull = Math.round(152 * diffScale);
    enemyShields = Math.round(96 * diffScale);
    enemyFirepower = Math.round(7 * diffScale);
    enemyEngine = 8;
    bounty = 1080 + stats.firepower * 65;
  } else {
    enemyName = 'Corsair Raider';
    enemyHull = Math.round(
      (system.security === 'Lawless' ? 98 : 84) * diffScale
    );
    enemyShields = Math.round(
      (system.security === 'Lawless' ? 50 : 38) * diffScale
    );
    enemyFirepower = Math.max(
      3,
      Math.round((system.security === 'Lawless' ? 5 : 4) * diffScale)
    );
    enemyEngine = 6;
    bounty = 440 + stats.firepower * 45;
  }

  return {
    encounterId: encounter.id,
    systemId: system.id,
    isBlockade,
    enemyKind: isBounty
      ? 'bounty'
      : isBlockade
      ? 'blockade'
      : isPatrol
      ? 'patrol'
      : 'pirate',
    bountyContractId: encounter.bountyContractId,
    bountyKind: encounter.bountyKind,
    bountyTargetName: encounter.bountyTargetName,
    turn: 1,
    hullBefore: player.ship.hull,
    bountyCredits: bounty,
    status: 'ongoing',
    player: {
      name: player.ship.customName,
      shipClass: stats.shipClassName,
      hull: player.ship.hull,
      maxHull: stats.maxHull,
      shields: stats.maxShields,
      maxShields: stats.maxShields,
      firepower: stats.firepower,
      enginePower: stats.enginePower,
      shieldBraced: false,
      subsystems: { weapons: 'Nominal', engines: 'Nominal', shields: 'Nominal' },
      subsystemHits: { weapons: 0, engines: 0, shields: 0 },
    },
    enemy: {
      name: enemyName,
      shipClass: enemyClass,
      hull: enemyHull,
      maxHull: enemyHull,
      shields: enemyShields,
      maxShields: enemyShields,
      firepower: enemyFirepower,
      enginePower: enemyEngine,
      shieldBraced: false,
      subsystems: { weapons: 'Nominal', engines: 'Nominal', shields: 'Nominal' },
      subsystemHits: { weapons: 0, engines: 0, shields: 0 },
    },
    log: [
      {
        id: `c_init_${Date.now()}`,
        turn: 1,
        actor: 'system',
        text: isBounty
          ? `Republic Warrant Engaged! ${enemyName} (${enemyClass}) moves to intercept near ${system.name}.`
          : `Battle stations! ${enemyName} (${enemyClass}) locks weapons near ${system.name}.`,
        tone: 'warn',
      },
    ],
  };
}

export function executeCombatTurn(
  state: CombatState,
  action: CombatActionType,
  targetSubsystem: CombatSubsystem = 'weapons'
): CombatState {
  if (state.status !== 'ongoing') return state;

  const turn = state.turn;
  let player: CombatVesselState = {
    ...state.player,
    shieldBraced: false,
    subsystems: { ...state.player.subsystems },
    subsystemHits: { ...state.player.subsystemHits },
  };
  let enemy: CombatVesselState = {
    ...state.enemy,
    shieldBraced: false,
    subsystems: { ...state.enemy.subsystems },
    subsystemHits: { ...state.enemy.subsystemHits },
  };
  const newLogs: CombatLogLine[] = [];

  // 1. Player Turn Resolution
  if (action === 'fire') {
    const mult = getWeaponMultiplier(player.subsystems.weapons);
    const variance = 0.9 + Math.random() * 0.22;
    const dmg = Math.max(6, Math.round((11 + player.firepower * 3.3) * mult * variance));
    const hit = applyDamageToVessel(enemy, dmg);
    enemy = hit.next;
    newLogs.push({
      id: `p_fire_${turn}_${Date.now()}`,
      turn,
      actor: 'player',
      text: `${player.name} fires broadside: ${hit.shieldDmg} shield, ${hit.hullDmg} hull damage.`,
      tone: 'good',
    });
  } else if (action === 'target_system') {
    const mult = getWeaponMultiplier(player.subsystems.weapons);
    const variance = 0.9 + Math.random() * 0.2;
    const rawDmg = Math.max(5, Math.round((8 + player.firepower * 2.4) * mult * variance));
    const hit = applyDamageToVessel(enemy, rawDmg);
    enemy = hit.next;

    // Targeted strike damages subsystem directly even through partial shields (unless fully braced)
    const sysStep = hit.hullDmg > 0 || enemy.shields <= enemy.maxShields * 0.35 ? 2 : 1;
    const prevCond = enemy.subsystems[targetSubsystem];
    enemy.subsystemHits[targetSubsystem] = Math.min(3, enemy.subsystemHits[targetSubsystem] + sysStep);
    const nextCond = computeCondition(enemy.subsystemHits[targetSubsystem]);
    enemy.subsystems[targetSubsystem] = nextCond;

    // Disrupt enemy shields immediately if Shields subsystem knocked offline
    if (targetSubsystem === 'shields' && nextCond === 'Offline' && enemy.shields > 0) {
      enemy.shields = Math.floor(enemy.shields * 0.5);
    }

    const label =
      targetSubsystem === 'weapons'
        ? 'Weapons'
        : targetSubsystem === 'engines'
        ? 'Engines'
        : 'Shields';
    const statusNote =
      prevCond !== nextCond ? ` -> ${label} ${nextCond}!` : ` (${label} strained)`;

    newLogs.push({
      id: `p_sys_${turn}_${Date.now()}`,
      turn,
      actor: 'player',
      text: `Targeted enemy ${label}: ${hit.shieldDmg} shield, ${hit.hullDmg} hull${statusNote}`,
      tone: 'good',
    });
  } else if (action === 'boost_shields') {
    const regenMult = getShieldRegenMultiplier(player.subsystems.shields);
    const boostAmt =
      regenMult === 0 ? 4 : Math.round((player.maxShields * 0.36 + 10) * regenMult);
    const before = player.shields;
    player.shields = Math.min(player.maxShields, player.shields + boostAmt);
    player.shieldBraced = true;
    const gained = player.shields - before;
    newLogs.push({
      id: `p_shd_${turn}_${Date.now()}`,
      turn,
      actor: 'player',
      text: `Diverted power to deflectors (+${gained} Shields, 40% incoming damage brace active).`,
      tone: 'info',
    });
  } else if (action === 'disengage') {
    const pEng = getEngineEffective(player.enginePower, player.subsystems.engines);
    const eEng = getEngineEffective(enemy.enginePower, enemy.subsystems.engines);
    const enemyEngineBonus =
      enemy.subsystems.engines === 'Offline'
        ? 0.25
        : enemy.subsystems.engines === 'Impaired'
        ? 0.12
        : 0;
    const blockadePenalty = state.isBlockade ? -0.08 : 0;
    const escapeChance = Math.max(
      0.2,
      Math.min(0.92, 0.42 + (pEng - eEng) * 0.06 + enemyEngineBonus + blockadePenalty)
    );

    if (Math.random() <= escapeChance) {
      newLogs.push({
        id: `p_esc_${turn}_${Date.now()}`,
        turn,
        actor: 'player',
        text: `Jump thrusters spool cleanly — ${player.name} broke lock and disengaged!`,
        tone: 'good',
      });
      return {
        ...state,
        player,
        enemy,
        status: 'disengaged',
        log: [...newLogs, ...state.log].slice(0, 30),
      };
    } else {
      newLogs.push({
        id: `p_escfail_${turn}_${Date.now()}`,
        turn,
        actor: 'player',
        text: `Disengage attempt failed (${Math.round(escapeChance * 100)}% lock clearance) — enemy keeps pursuit!`,
        tone: 'warn',
      });
    }
  }

  // 2. Check Victory
  if (enemy.hull <= 0) {
    newLogs.unshift({
      id: `sys_win_${turn}_${Date.now()}`,
      turn,
      actor: 'system',
      text: `${enemy.name} hull breached! Hostile vessel neutralized.`,
      tone: 'good',
    });
    return {
      ...state,
      player,
      enemy,
      status: 'victory',
      log: [...newLogs, ...state.log].slice(0, 30),
    };
  }

  // 3. Enemy AI Turn Resolution
  const enemyLowShields =
    enemy.shields < enemy.maxShields * 0.28 &&
    enemy.subsystems.shields !== 'Offline' &&
    Math.random() < 0.22;

  if (enemyLowShields) {
    const regenMult = getShieldRegenMultiplier(enemy.subsystems.shields);
    const gain = Math.round((enemy.maxShields * 0.25 + 6) * regenMult);
    const prev = enemy.shields;
    enemy.shields = Math.min(enemy.maxShields, enemy.shields + gain);
    enemy.shieldBraced = true;
    newLogs.unshift({
      id: `e_shd_${turn}_${Date.now()}`,
      turn,
      actor: 'enemy',
      text: `${enemy.name} rebalances deflectors (+${enemy.shields - prev} Shields).`,
      tone: 'info',
    });
  } else {
    const enemyMult = getWeaponMultiplier(enemy.subsystems.weapons);
    const variance = 0.85 + Math.random() * 0.28;
    const rawEnemyDmg = Math.max(
      5,
      Math.round((9 + enemy.firepower * 2.9) * enemyMult * variance)
    );

    const targetsSubsystem = Math.random() < 0.26;
    const hit = applyDamageToVessel(player, rawEnemyDmg);
    player = hit.next;

    let subMsg = '';
    if (targetsSubsystem && hit.hullDmg >= 6) {
      const subs: CombatSubsystem[] = ['weapons', 'engines', 'shields'];
      const picked = subs[Math.floor(Math.random() * subs.length)];
      const prevC = player.subsystems[picked];
      player.subsystemHits[picked] = Math.min(3, player.subsystemHits[picked] + 1);
      const nextC = computeCondition(player.subsystemHits[picked]);
      player.subsystems[picked] = nextC;
      if (prevC !== nextC) {
        const subName =
          picked === 'weapons' ? 'Weapons' : picked === 'engines' ? 'Engines' : 'Shields';
        subMsg = ` ${subName} ${nextC}!`;
      }
    }

    newLogs.unshift({
      id: `e_fire_${turn}_${Date.now()}`,
      turn,
      actor: 'enemy',
      text: `${enemy.name} returns fire: ${hit.shieldDmg} shield, ${hit.hullDmg} hull damage.${subMsg}`,
      tone: hit.hullDmg > 0 ? 'warn' : 'info',
    });
  }

  // Passive nominal shield trickle for player
  if (player.hull > 0 && player.subsystems.shields === 'Nominal' && player.shields < player.maxShields) {
    const trickle = Math.max(2, Math.round(player.maxShields * 0.06));
    player.shields = Math.min(player.maxShields, player.shields + trickle);
  }

  // 4. Check Defeat
  if (player.hull <= 0) {
    newLogs.unshift({
      id: `sys_loss_${turn}_${Date.now()}`,
      turn,
      actor: 'system',
      text: `${player.name} suffered critical hull breach!`,
      tone: 'warn',
    });
    return {
      ...state,
      player,
      enemy,
      status: 'defeat',
      log: [...newLogs, ...state.log].slice(0, 30),
    };
  }

  return {
    ...state,
    turn: turn + 1,
    player,
    enemy,
    log: [...newLogs, ...state.log].slice(0, 30),
  };
}

export function buildCombatOutcomeSummary(
  combat: CombatState,
  system: StarSystem,
  creditsBefore: number,
  creditsAfter: number,
  specialNote?: string
): EncounterResultSummary {
  const hullAfter = combat.player.hull;
  const isVictory = combat.status === 'victory';
  const isDisengaged = combat.status === 'disengaged';

  return {
    isCombat: true,
    victory: isVictory || isDisengaged,
    outcomeLabel: isVictory
      ? combat.isBlockade
        ? 'Victory — Blockade Broken'
        : combat.enemyKind === 'bounty'
        ? 'Victory — Warrant Target Neutralized'
        : combat.enemyKind === 'patrol'
        ? 'Victory — Patrol Repelled'
        : 'Victory — Raider Neutralized'
      : isDisengaged
      ? 'Disengaged From Combat'
      : 'Vessel Destroyed',
    headline: isVictory
      ? `${combat.enemy.name} Defeated (${combat.turn} turns)`
      : isDisengaged
      ? `Broke Contact After ${combat.turn} Turn${combat.turn > 1 ? 's' : ''}`
      : `${combat.player.name} Lost in Tactical Combat`,
    summary: isVictory
      ? `${combat.player.name} overwhelmed ${combat.enemy.name}'s defenses near ${system.name} and claimed ${combat.bountyCredits.toLocaleString()} cr in salvage & bounties.`
      : isDisengaged
      ? `Diverted thruster output to escape weapons range near ${system.name} without further hull trauma.`
      : `Enemy salvoes penetrated your shield array and breached the primary hull over ${combat.turn} turns.`,
    systemName: system.name,
    shipName: combat.player.name,
    shipClassName: combat.player.shipClass,
    hullBefore: combat.hullBefore,
    hullAfter,
    maxHull: combat.player.maxHull,
    creditsDelta: creditsAfter - creditsBefore,
    creditsAfter,
    fuelDelta: 0,
    specialNote,
    tone: isVictory ? 'good' : isDisengaged ? 'info' : 'warn',
  };
}
