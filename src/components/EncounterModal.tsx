import React, { useState } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  Radio,
  Package,
  Swords,
  ShieldCheck,
  Skull,
  CheckCircle2,
  Coins,
  Shield,
  Fuel,
  ArrowRight,
  Crosshair,
  Zap,
  Navigation,
} from 'lucide-react';
import {
  CombatActionType,
  CombatState,
  CombatSubsystem,
  CombatVesselState,
  EncounterOption,
  EncounterResultSummary,
  SubsystemCondition,
  TravelEncounter,
} from '../types/game';
import { BACKGROUNDS } from '../data/backgroundAssets';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

interface EncounterModalProps {
  encounter: TravelEncounter;
  playerCredits: number;
  playerFuel: number;
  combatState?: CombatState | null;
  result?: EncounterResultSummary;
  hasRemainingHops?: boolean;
  onChooseOption: (option: EncounterOption) => void;
  onCombatAction?: (
    action: CombatActionType,
    targetSubsystem?: CombatSubsystem
  ) => void;
  onContinue: () => void;
}

const SUBSYSTEM_LIST: { id: CombatSubsystem; label: string }[] = [
  { id: 'weapons', label: 'Weapons' },
  { id: 'engines', label: 'Engines' },
  { id: 'shields', label: 'Shields' },
];

function getSubsystemColor(cond: SubsystemCondition): string {
  if (cond === 'Offline') return 'text-rose-400 border-rose-500/40 bg-rose-500/10';
  if (cond === 'Impaired') return 'text-amber-400 border-amber-500/40 bg-amber-500/10';
  return 'text-emerald-400 border-cyan-500/25 bg-[#040810]';
}

function getEffectiveEngineDisplay(vessel: CombatVesselState): number {
  if (vessel.subsystems.engines === 'Offline') {
    return Math.max(1, Math.floor(vessel.enginePower * 0.35));
  }
  if (vessel.subsystems.engines === 'Impaired') {
    return Math.max(2, Math.floor(vessel.enginePower * 0.7));
  }
  return vessel.enginePower;
}

export const EncounterModal: React.FC<EncounterModalProps> = ({
  encounter,
  playerCredits,
  playerFuel,
  combatState,
  result,
  hasRemainingHops = false,
  onChooseOption,
  onCombatAction,
  onContinue,
}) => {
  const [selectedSubsystem, setSelectedSubsystem] =
    useState<CombatSubsystem>('weapons');

  useRightClickBack(
    true,
    () => {
      if (result) {
        soundFX.playClick();
        onContinue();
      }
    },
    70
  );

  if (result) {
    const hullDamage = Math.max(0, result.hullBefore - result.hullAfter);
    const hullPct =
      result.maxHull > 0
        ? Math.max(0, Math.min(100, Math.round((result.hullAfter / result.maxHull) * 100)))
        : 0;
    const prevHullPct =
      result.maxHull > 0
        ? Math.max(0, Math.min(100, Math.round((result.hullBefore / result.maxHull) * 100)))
        : 0;
    const isDestroyed = result.hullAfter <= 0;

    const resultIcon = isDestroyed ? (
      <Skull className="w-5 h-5 text-rose-400" />
    ) : result.isCombat ? (
      result.victory ? (
        <ShieldCheck className="w-5 h-5 text-emerald-400" />
      ) : (
        <Swords className="w-5 h-5 text-rose-400" />
      )
    ) : result.tone === 'warn' ? (
      <ShieldAlert className="w-5 h-5 text-amber-400" />
    ) : (
      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
    );

    const titleColor = isDestroyed
      ? 'text-rose-400'
      : result.tone === 'good'
      ? 'text-emerald-400'
      : result.tone === 'warn'
      ? 'text-rose-400'
      : 'text-amber-400';

    const hullBarColor =
      isDestroyed || hullPct <= 25
        ? 'bg-rose-500'
        : hullPct <= 55
        ? 'bg-amber-400'
        : 'bg-emerald-400';

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={result.isCombat ? 'Battle Results' : 'Encounter Results'}
        className="fixed inset-0 z-[60] bg-[#03070E] flex items-center justify-center p-4"
      >
        {BACKGROUNDS.encounter && (
          <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#03070E]">
            <img
              src={BACKGROUNDS.encounter}
              alt={result.systemName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          </div>
        )}
        <div className="relative z-10 w-full max-w-lg bg-[#040810]/95 backdrop-blur-md border border-cyan-500/35 rounded-[12px] p-6 space-y-5 shadow-[0_0_32px_rgba(6,182,212,0.18)]">
          {/* Header */}
          <div className="flex items-start gap-3 border-b border-cyan-500/20 pb-4">
            <div className="p-2.5 rounded-[12px] bg-[#070E18] border border-cyan-500/25 shrink-0">
              {resultIcon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-zinc-400 flex items-center gap-1.5">
                <span>
                  {result.isCombat ? 'Battle Results' : 'Encounter Report'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{result.systemName}</span>
              </div>
              <h2
                className={`text-xl font-bold mt-0.5 ${titleColor}`}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {result.outcomeLabel}
              </h2>
            </div>
          </div>

          {/* Narrative Summary */}
          <div className="space-y-1">
            <div className="text-sm font-semibold text-zinc-100">
              {result.headline}
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {result.summary}
            </p>
          </div>

          {/* Ship Hull Integrity Meter */}
          <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-zinc-200 inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-cyan-300" />
                <span>
                  {result.shipName}{' '}
                  <span className="text-zinc-500 font-normal">
                    ({result.shipClassName})
                  </span>
                </span>
              </span>
              <span className="font-mono tabular-nums">
                <span className={hullDamage > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                  {hullDamage > 0 ? `-${hullDamage} Hull` : '0 Damage'}
                </span>
                <span className="text-zinc-500"> · </span>
                <span className="text-zinc-100">
                  {result.hullAfter}/{result.maxHull} ({hullPct}%)
                </span>
              </span>
            </div>

            <div className="relative h-2.5 w-full rounded-full bg-[#040810] overflow-hidden border border-cyan-500/25">
              {hullDamage > 0 && (
                <div
                  className="absolute inset-y-0 left-0 bg-rose-500/35"
                  style={{ width: `${prevHullPct}%` }}
                />
              )}
              <div
                className={`relative h-full transition-[width,background-color] duration-300 ${hullBarColor}`}
                style={{ width: `${hullPct}%` }}
              />
            </div>
          </div>

          {/* Tactical Outcome Deltas */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4">
              <div className="text-[11px] text-zinc-400 inline-flex items-center gap-1">
                <Coins className="w-3 h-3 text-amber-400" />
                <span>Credits</span>
              </div>
              <div
                className={`text-sm font-mono font-semibold tabular-nums mt-0.5 ${
                  result.creditsDelta > 0
                    ? 'text-emerald-400'
                    : result.creditsDelta < 0
                    ? 'text-rose-400'
                    : 'text-zinc-300'
                }`}
              >
                {result.creditsDelta > 0
                  ? `+${result.creditsDelta.toLocaleString()} cr`
                  : result.creditsDelta < 0
                  ? `${result.creditsDelta.toLocaleString()} cr`
                  : '0 cr'}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-zinc-500 mt-0.5">
                Balance: {result.creditsAfter.toLocaleString()} cr
              </div>
            </div>

            <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4">
              <div className="text-[11px] text-zinc-400 inline-flex items-center gap-1">
                <Shield className="w-3 h-3 text-cyan-400" />
                <span>Hull Integrity</span>
              </div>
              <div
                className={`text-sm font-mono font-semibold tabular-nums mt-0.5 ${
                  hullDamage > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {hullDamage > 0 ? `-${hullDamage} Hull` : 'Intact'}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-zinc-500 mt-0.5">
                Before: {result.hullBefore} → After: {result.hullAfter}
              </div>
            </div>

            {result.fuelDelta !== 0 && (
              <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4">
                <div className="text-[11px] text-zinc-400 inline-flex items-center gap-1">
                  <Fuel className="w-3 h-3 text-cyan-400" />
                  <span>Fuel Reserves</span>
                </div>
                <div
                  className={`text-sm font-mono font-semibold tabular-nums mt-0.5 ${
                    result.fuelDelta > 0 ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {result.fuelDelta > 0
                    ? `+${result.fuelDelta} u`
                    : `${result.fuelDelta} u`}
                </div>
              </div>
            )}
          </div>

          {/* Special Tactical or Cargo Notes */}
          {(result.specialNote || result.cargoNote) && (
            <div className="space-y-2">
              {result.specialNote && (
                <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-emerald-500/60 text-xs text-emerald-300 leading-relaxed">
                  {result.specialNote}
                </div>
              )}
              {result.cargoNote && (
                <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-amber-500/60 text-xs text-amber-300 leading-relaxed">
                  {result.cargoNote}
                </div>
              )}
            </div>
          )}

          {/* Continue Action */}
          <button
            type="button"
            onClick={onContinue}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors ${
              isDestroyed
                ? 'bg-rose-500 text-zinc-950 hover:bg-rose-400'
                : 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
            }`}
          >
            <span>
              {isDestroyed
                ? 'Acknowledge Vessel Loss'
                : hasRemainingHops
                ? 'Resume Hyperlane Transit'
                : `Continue to ${result.systemName}`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (combatState && onCombatAction) {
    const { player: pVessel, enemy: eVessel } = combatState;
    const pHullPct = Math.max(
      0,
      Math.min(100, Math.round((pVessel.hull / Math.max(1, pVessel.maxHull)) * 100))
    );
    const pShieldPct = Math.max(
      0,
      Math.min(
        100,
        Math.round((pVessel.shields / Math.max(1, pVessel.maxShields)) * 100)
      )
    );
    const eHullPct = Math.max(
      0,
      Math.min(100, Math.round((eVessel.hull / Math.max(1, eVessel.maxHull)) * 100))
    );
    const eShieldPct = Math.max(
      0,
      Math.min(
        100,
        Math.round((eVessel.shields / Math.max(1, eVessel.maxShields)) * 100)
      )
    );

    const pEngEff = getEffectiveEngineDisplay(pVessel);
    const eEngEff = getEffectiveEngineDisplay(eVessel);
    const enemyEngineBonus =
      eVessel.subsystems.engines === 'Offline'
        ? 0.25
        : eVessel.subsystems.engines === 'Impaired'
        ? 0.12
        : 0;
    const blockadePenalty = combatState.isBlockade ? -0.08 : 0;
    const disengagePct = Math.round(
      Math.max(
        0.2,
        Math.min(0.92, 0.42 + (pEngEff - eEngEff) * 0.06 + enemyEngineBonus + blockadePenalty)
      ) * 100
    );

    const engagementLabel =
      combatState.enemyKind === 'blockade'
        ? 'Pirate Blockade Battle'
        : combatState.enemyKind === 'bounty'
        ? 'Galactic Republic Bounty Intercept'
        : encounter.elitePursuer
        ? combatState.enemyKind === 'patrol'
          ? 'Apex Authority Hunter-Seeker'
          : 'Apex Bounty Hunter Intercept'
        : combatState.enemyKind === 'patrol'
        ? 'Hostile Patrol Intercept'
        : 'Corsair Interdiction';

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tactical Ship Combat"
        className="fixed inset-0 z-[60] bg-[#03070E] flex items-center justify-center p-4"
      >
        {BACKGROUNDS.encounter && (
          <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#03070E]">
            <img
              src={BACKGROUNDS.encounter}
              alt={encounter.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          </div>
        )}
        <div className="relative z-10 w-full max-w-3xl bg-[#040810]/95 backdrop-blur-md border border-cyan-500/35 rounded-[12px] p-5 sm:p-6 space-y-4 shadow-[0_0_32px_rgba(6,182,212,0.18)] max-h-[92vh] overflow-y-auto">
          {/* Combat Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/20 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-[12px] bg-[#070E18] border border-cyan-500/25 shrink-0">
                <Swords className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <div className="text-xs font-medium text-rose-400">
                  {engagementLabel} · {encounter.title}
                </div>
                <h2
                  className="text-lg sm:text-xl font-bold text-zinc-50 mt-0.5"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {pVessel.name} vs {eVessel.name}
                </h2>
              </div>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-[#070E18] border border-cyan-500/30 text-xs font-mono tabular-nums text-amber-400 font-semibold">
              Turn {combatState.turn}
            </div>
          </div>

          {/* 2-Column Vessel Telemetry */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Player Vessel */}
            <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-sky-400">
                    Your Vessel
                  </div>
                  <div className="text-sm font-semibold text-zinc-100">
                    {pVessel.name}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {pVessel.shipClass}
                  </div>
                </div>
                <div className="text-right text-[11px] font-mono tabular-nums text-zinc-400">
                  <div>Fire {pVessel.firepower}</div>
                  <div>Eng {pVessel.enginePower}</div>
                </div>
              </div>

              {/* Player Shields & Hull */}
              <div className="space-y-2 text-xs font-mono tabular-nums">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-sans text-zinc-400">
                      Shields{' '}
                      {pVessel.shieldBraced && (
                        <span className="text-cyan-300">(Braced)</span>
                      )}
                    </span>
                    <span className="text-cyan-300">
                      {pVessel.shields}/{pVessel.maxShields}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#040810] border border-cyan-500/25 overflow-hidden">
                    <div
                      className="h-full bg-cyan-400 transition-[width] duration-300"
                      style={{ width: `${pShieldPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-sans text-zinc-400">Hull Integrity</span>
                    <span
                      className={
                        pHullPct <= 30 ? 'text-rose-400' : 'text-emerald-400'
                      }
                    >
                      {pVessel.hull}/{pVessel.maxHull}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#040810] border border-cyan-500/25 overflow-hidden">
                    <div
                      className={`h-full transition-[width,background-color] duration-300 ${
                        pHullPct <= 25
                          ? 'bg-rose-500'
                          : pHullPct <= 55
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                      }`}
                      style={{ width: `${pHullPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Player Subsystems */}
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {SUBSYSTEM_LIST.map((sub) => {
                  const cond = pVessel.subsystems[sub.id];
                  return (
                    <div
                      key={sub.id}
                      className={`px-2 py-1.5 rounded-md border text-center ${getSubsystemColor(
                        cond
                      )}`}
                    >
                      <div className="text-[10px] text-zinc-400">{sub.label}</div>
                      <div className="text-[11px] font-semibold">{cond}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Enemy Vessel */}
            <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-rose-400">
                    Hostile Contact
                  </div>
                  <div className="text-sm font-semibold text-zinc-100">
                    {eVessel.name}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    {eVessel.shipClass}
                  </div>
                </div>
                <div className="text-right text-[11px] font-mono tabular-nums text-zinc-400">
                  <div>Fire {eVessel.firepower}</div>
                  <div>Eng {eVessel.enginePower}</div>
                </div>
              </div>

              {/* Enemy Shields & Hull */}
              <div className="space-y-2 text-xs font-mono tabular-nums">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-sans text-zinc-400">Shields</span>
                    <span className="text-cyan-300">
                      {eVessel.shields}/{eVessel.maxShields}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#040810] border border-cyan-500/25 overflow-hidden">
                    <div
                      className="h-full bg-cyan-400 transition-[width] duration-300"
                      style={{ width: `${eShieldPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-sans text-zinc-400">Hull Integrity</span>
                    <span
                      className={
                        eHullPct <= 30 ? 'text-amber-300' : 'text-rose-400'
                      }
                    >
                      {eVessel.hull}/{eVessel.maxHull}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#040810] border border-cyan-500/25 overflow-hidden">
                    <div
                      className="h-full bg-rose-500 transition-[width] duration-300"
                      style={{ width: `${eHullPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Enemy Subsystems (Clickable Target Selection) */}
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {SUBSYSTEM_LIST.map((sub) => {
                  const cond = eVessel.subsystems[sub.id];
                  const isTarget = selectedSubsystem === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubsystem(sub.id)}
                      title={`Select ${sub.label} as subsystem target`}
                      className={`px-2 py-1.5 rounded-md border text-center transition-colors cursor-pointer ${getSubsystemColor(
                        cond
                      )} ${
                        isTarget
                          ? 'ring-1 ring-amber-400 border-amber-400/80'
                          : 'hover:border-cyan-400/50'
                      }`}
                    >
                      <div className="text-[10px] text-zinc-400 flex items-center justify-center gap-1">
                        {isTarget && (
                          <Crosshair className="w-2.5 h-2.5 text-amber-400" />
                        )}
                        <span>{sub.label}</span>
                      </div>
                      <div className="text-[11px] font-semibold">{cond}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Target Subsystem Selector + 4 Tactical Turn Actions */}
          <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-300 inline-flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                <span>Target Enemy Subsystem:</span>
              </span>
              <div className="flex items-center gap-1.5">
                {SUBSYSTEM_LIST.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedSubsystem(sub.id)}
                    className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                      selectedSubsystem === sub.id
                        ? 'bg-amber-400 text-zinc-950 border-amber-400 font-semibold'
                        : 'bg-[#040810] border-cyan-500/25 text-zinc-300 hover:border-cyan-400/50'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => onCombatAction('fire')}
                className="py-[14px] px-4 rounded-[12px] bg-[#040810] border border-rose-500 hover:bg-[#081322] text-left transition-colors space-y-1 cursor-pointer"
              >
                <div className="text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5 text-rose-400" />
                  <span>Fire Weapons</span>
                </div>
                <div className="text-[11px] text-zinc-400">
                  Full broadside salvo against shields &amp; hull.
                </div>
              </button>

              <button
                type="button"
                onClick={() => onCombatAction('target_system', selectedSubsystem)}
                className="py-[14px] px-4 rounded-[12px] bg-[#040810] border border-amber-400 hover:bg-[#081322] text-left transition-colors space-y-1 cursor-pointer"
              >
                <div className="text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    Target{' '}
                    {selectedSubsystem === 'weapons'
                      ? 'Weapons'
                      : selectedSubsystem === 'engines'
                      ? 'Engines'
                      : 'Shields'}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400">
                  Precision strike to impair target system.
                </div>
              </button>

              <button
                type="button"
                onClick={() => onCombatAction('boost_shields')}
                className="py-[14px] px-4 rounded-[12px] bg-[#040810] border border-cyan-500 hover:bg-[#081322] text-left transition-colors space-y-1 cursor-pointer"
              >
                <div className="text-xs font-semibold text-cyan-200 inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Boost Shields</span>
                </div>
                <div className="text-[11px] text-zinc-400">
                  Recharge deflectors &amp; brace (-40% dmg).
                </div>
              </button>

              <button
                type="button"
                onClick={() => onCombatAction('disengage')}
                className="py-[14px] px-4 rounded-[12px] bg-[#040810] border border-cyan-500/30 hover:border-cyan-400/60 hover:bg-[#081322] text-left transition-colors space-y-1 cursor-pointer"
              >
                <div className="text-xs font-semibold text-zinc-100 inline-flex items-center justify-between w-full">
                  <span className="inline-flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Attempt Disengage</span>
                  </span>
                  <span className="font-mono text-[11px] text-amber-400">
                    {disengagePct}%
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400">
                  Spool jump drive to break lock &amp; flee.
                </div>
              </button>
            </div>
          </div>

          {/* Turn Combat Log */}
          <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 space-y-1.5">
            <div className="text-[11px] font-medium text-zinc-400">
              Tactical Combat Log
            </div>
            <div className="max-h-32 overflow-y-auto space-y-1 pr-1 text-xs">
              {combatState.log.map((entry) => (
                <div
                  key={entry.id}
                  className={`leading-relaxed ${
                    entry.tone === 'good'
                      ? 'text-emerald-300'
                      : entry.tone === 'warn'
                      ? 'text-rose-300'
                      : 'text-zinc-300'
                  }`}
                >
                  <span className="font-mono text-[11px] text-zinc-500 mr-1.5">
                    [T{entry.turn}]
                  </span>
                  {entry.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const icon =
    encounter.kind === 'bounty' ? (
      <Crosshair className="w-5 h-5 text-amber-400" />
    ) : encounter.kind === 'pirate' ? (
      <AlertTriangle className="w-5 h-5 text-rose-400" />
    ) : encounter.kind === 'customs' ? (
      <ShieldAlert className="w-5 h-5 text-amber-400" />
    ) : encounter.kind === 'salvage' ? (
      <Package className="w-5 h-5 text-emerald-400" />
    ) : (
      <Radio className="w-5 h-5 text-sky-400" />
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={encounter.title}
      className="fixed inset-0 z-[60] bg-[#03070E] flex items-center justify-center p-4"
    >
      {BACKGROUNDS.encounter && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#03070E]">
          <img
            src={BACKGROUNDS.encounter}
            alt={encounter.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
      )}
      <div className="relative z-10 w-full max-w-lg bg-[#040810]/95 backdrop-blur-md border border-cyan-500/35 rounded-[12px] p-6 space-y-5 shadow-[0_0_32px_rgba(6,182,212,0.18)]">
        <div className="flex items-start gap-3 border-b border-cyan-500/20 pb-4">
          <div className="p-2.5 rounded-[12px] bg-[#070E18] border border-cyan-500/25 shrink-0">
            {icon}
          </div>
          <div>
            <div
              className={`text-xs font-medium ${
                encounter.kind === 'bounty'
                  ? 'text-amber-400'
                  : encounter.isBlockade || encounter.stealthBreached || encounter.elitePursuer
                  ? 'text-rose-400'
                  : 'text-zinc-400'
              }`}
            >
              {encounter.kind === 'bounty'
                ? 'Galactic Republic Warrant · Auto-Ambush'
                : encounter.isBlockade
                ? 'Orbital Blockade Interception'
                : encounter.elitePursuer && encounter.stealthBreached
                ? 'Apex Pursuer · Stealth Compromised'
                : encounter.elitePursuer
                ? 'Apex Threat Interception'
                : encounter.stealthBreached
                ? 'Authority Deep-Scan · Stealth Compromised'
                : 'Hyperlane Encounter'}
            </div>
            <h2
              className="text-xl font-bold text-zinc-50 mt-0.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {encounter.title}
            </h2>
          </div>
        </div>

        <p className="text-sm text-zinc-300 leading-relaxed">
          {encounter.description}
        </p>

        <div className="space-y-2.5">
          {encounter.options.map((opt) => {
            const cantAfford =
              (opt.costCredits && playerCredits < opt.costCredits) ||
              (opt.outcomeType === 'aid' && playerFuel < 10);
            const tone = opt.highlightTone;
            const optionClass =
              tone === 'emerald'
                ? 'bg-[#070E18] border-emerald-400 hover:border-emerald-300 hover:bg-[#081322]'
                : tone === 'cyan'
                ? 'bg-[#070E18] border-cyan-400 hover:border-cyan-300 hover:bg-[#081322]'
                : tone === 'amber'
                ? 'bg-[#070E18] border-amber-400 hover:border-amber-300 hover:bg-[#081322]'
                : 'bg-[#070E18] border-cyan-500/25 hover:border-amber-400 hover:bg-[#081322]';

            return (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(cantAfford)}
                onClick={() => onChooseOption(opt)}
                className={`w-full text-left py-[14px] px-4 rounded-[12px] border disabled:opacity-40 disabled:cursor-not-allowed transition-colors space-y-1 ${optionClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {tone && (
                      <Radio
                        className={`w-4 h-4 shrink-0 ${
                          tone === 'emerald'
                            ? 'text-emerald-400'
                            : tone === 'cyan'
                            ? 'text-cyan-400'
                            : 'text-amber-400'
                        }`}
                      />
                    )}
                    <span
                      className={`text-sm font-semibold ${
                        tone === 'emerald'
                          ? 'text-emerald-200'
                          : tone === 'cyan'
                          ? 'text-cyan-200'
                          : tone === 'amber'
                          ? 'text-amber-200'
                          : 'text-zinc-100'
                      }`}
                    >
                      {opt.label}
                    </span>
                    {opt.badgeText && (
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                          tone === 'emerald'
                            ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                            : tone === 'cyan'
                            ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                            : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                        }`}
                      >
                        {opt.badgeText}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-xs font-mono shrink-0 ${
                      tone === 'emerald' ? 'text-emerald-300 font-semibold' : 'text-zinc-400'
                    }`}
                  >
                    {opt.riskText}
                  </span>
                </div>
                <div className="text-xs text-zinc-400">{opt.description}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
