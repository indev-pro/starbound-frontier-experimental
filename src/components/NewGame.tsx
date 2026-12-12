import React, { useMemo, useState } from 'react';
import {
  RefreshCw,
  Rocket,
  Landmark,
  CheckCircle2,
  Lock,
  Store,
  ArrowLeft,
} from 'lucide-react';
import { BACKGROUNDS, resolveBackgroundUrl } from '../data/backgroundAssets';
import { SHIP_CLASSES } from '../data/commodities';
import {
  DEFAULT_CHARTER_MORTGAGE_PRINCIPAL,
  REPUBLIC_MORTGAGE_DAILY_INTEREST_RATE,
  computeMortgageDailyBreakdown,
} from '../engine/economyEngine';
import { Difficulty, GalaxySize } from '../types/game';
import { soundFX } from '../utils/sound';

const CHARTER_LOAN_PACKAGES = [
  { principal: 5000, label: '5,000 cr', sublabel: 'Starter Package' },
  { principal: 12000, label: '12,000 cr', sublabel: 'Merchant Package' },
  {
    principal: DEFAULT_CHARTER_MORTGAGE_PRINCIPAL,
    label: '25,000 cr',
    sublabel: 'Standard Package',
  },
  { principal: 40000, label: '40,000 cr', sublabel: 'Fleet Package' },
] as const;

const BUYABLE_STARTING_SHIP_IDS = [
  'sparrow',
  'heron_taxi',
  'mule',
  'pathfinder',
  'valkyrie',
];

export interface NewGameConfig {
  captainName: string;
  shipName: string;
  seed: string;
  size: GalaxySize;
  difficulty: Difficulty;
  startingShipId: string;
  mortgagePrincipal: number;
}

interface NewGameScreenProps {
  onStartGame: (config: NewGameConfig) => void;
  onCancel?: () => void;
}

function generateSeed(): string {
  const prefixes = ['MERIDIAN', 'CYGNUS', 'VALHALLA', 'MONOCEROS', 'ALTAIR', 'PERSEUS'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const num = Math.floor(1 + Math.random() * 9);
  return `${prefix}-${num}`;
}

export function NewGameScreen({ onStartGame, onCancel }: NewGameScreenProps) {
  const [captainName, setCaptainName] = useState('Captain Vance');
  const [shipName, setShipName] = useState('MV Starbound');
  const [seed, setSeed] = useState('MERIDIAN-7');
  const [size, setSize] = useState<GalaxySize>('Standard');
  const [difficulty, setDifficulty] = useState<Difficulty>('Tycoon');
  const [mortgagePrincipal, setMortgagePrincipal] = useState<number>(
    DEFAULT_CHARTER_MORTGAGE_PRINCIPAL
  );
  const [selectedShipId, setSelectedShipId] = useState<string>('mule');

  const buyableShips = useMemo(
    () => SHIP_CLASSES.filter((s) => BUYABLE_STARTING_SHIP_IDS.includes(s.id)),
    []
  );

  const totalCharterFunds = mortgagePrincipal;

  const activeShip = useMemo(() => {
    const chosen = buyableShips.find((s) => s.id === selectedShipId);
    if (chosen && chosen.baseCost <= totalCharterFunds) return chosen;
    return (
      buyableShips.find((s) => s.baseCost <= totalCharterFunds) ??
      buyableShips[0]
    );
  }, [buyableShips, selectedShipId, totalCharterFunds]);

  const launchWorkingCapital = Math.max(0, totalCharterFunds - activeShip.baseCost);

  const breakdown = useMemo(
    () => computeMortgageDailyBreakdown(mortgagePrincipal),
    [mortgagePrincipal]
  );

  const handleSelectMortgage = (principal: number) => {
    soundFX.playClick();
    setMortgagePrincipal(principal);
    const nextFunds = principal;
    const currentShip = buyableShips.find((s) => s.id === selectedShipId);
    if (currentShip && currentShip.baseCost > nextFunds) {
      const fallback = buyableShips.find((s) => s.baseCost <= nextFunds);
      if (fallback) {
        setSelectedShipId(fallback.id);
      }
    }
  };

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    if (mortgagePrincipal <= 0 || activeShip.baseCost > totalCharterFunds) return;
    onStartGame({
      captainName: captainName.trim() || 'Captain Vance',
      shipName: shipName.trim() || 'MV Starbound',
      seed: seed.trim() || 'MERIDIAN-7',
      size,
      difficulty,
      startingShipId: activeShip.id,
      mortgagePrincipal,
    });
  };

  const bgUrl =
    BACKGROUNDS.NewGame ??
    resolveBackgroundUrl('newgame_bg') ??
    resolveBackgroundUrl('new_game_bg') ??
    resolveBackgroundUrl('newgame');

  const ratePctLabel = `${(REPUBLIC_MORTGAGE_DAILY_INTEREST_RATE * 100).toFixed(1)}% / day`;

  return (
    <div className="fixed inset-0 z-50 bg-[#050911] flex flex-col items-center justify-center p-3 sm:p-5 select-none overflow-hidden">
      {/* Room Backdrop */}
      {bgUrl && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <img
            src={bgUrl}
            alt="Republic Bank and Shipyard Charter Datapad"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
      )}

      {/* Light Edge Vignette preserving room & desk lighting */}
      <div className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_center,rgba(3,10,20,0.18)_0%,rgba(2,6,14,0.62)_100%)] pointer-events-none" />

      {/* Glowing Cyan Holographic Data Pad Frame */}
      <form
        onSubmit={handleLaunch}
        className="relative z-10 w-full max-w-[880px] max-h-[calc(100vh-1.5rem)] rounded-[22px] p-[6px] bg-gradient-to-b from-[#091828]/95 via-[#040B15]/95 to-[#071625]/95 border-2 border-cyan-400/80 shadow-[0_0_48px_rgba(6,182,212,0.34),inset_0_0_18px_rgba(6,182,212,0.22)] flex flex-col overflow-hidden"
      >
        {/* Top Hardware Trim Notch */}
        <div className="shrink-0 flex items-center justify-between px-4 pb-1.5 pt-0.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-1 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)]" />
            <span className="w-6 h-1 rounded-full bg-cyan-400/50" />
          </div>
          <div className="w-24 h-1.5 rounded-full bg-cyan-400/75 shadow-[0_0_10px_rgba(34,211,238,0.65)]" />
          <div className="text-[9px] font-mono tracking-[0.18em] uppercase text-cyan-300/75">
            PAD-MK4
          </div>
        </div>

        {/* Inner Data Pad Holographic Glass Display */}
        <div className="flex-1 min-h-0 rounded-[16px] bg-[#030A14]/86 backdrop-blur-[6px] border border-cyan-400/35 shadow-[inset_0_0_28px_rgba(6,182,212,0.12)] flex flex-col overflow-hidden text-cyan-50">
          {/* Header */}
          <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-cyan-400/25 bg-[#051120]/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-cyan-950/75 border border-cyan-400/45 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(6,182,212,0.2)]">
                <Landmark className="w-4 h-4 text-amber-400" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-cyan-300/80 truncate">
                  Meridian Nexus Drydock · New Career Datapad
                </div>
                <h1
                  className="text-base sm:text-lg font-bold text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.3)] truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Republic Bank &amp; Shipyard Charter
                </h1>
              </div>
            </div>

            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#071526]/85 border border-cyan-500/35 text-cyan-200 hover:border-cyan-400 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
          </div>

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Captain, Vessel, Seed, Scale & Difficulty */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div>
                <label className="block text-[10px] uppercase tracking-wider font-medium text-cyan-300/75 mb-1">
                  Captain Name
                </label>
                <input
                  type="text"
                  value={captainName}
                  onChange={(e) => setCaptainName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#051120]/85 border border-cyan-500/30 text-xs text-cyan-50 focus:outline-none focus:border-cyan-300"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-wider font-medium text-cyan-300/75 mb-1">
                  Vessel Name
                </label>
                <input
                  type="text"
                  value={shipName}
                  onChange={(e) => setShipName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#051120]/85 border border-cyan-500/30 text-xs text-cyan-50 focus:outline-none focus:border-cyan-300"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-wider font-medium text-cyan-300/75 mb-1">
                  Sector Seed
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={seed}
                    onChange={(e) => setSeed(e.target.value.toUpperCase())}
                    className="w-full min-w-0 px-2.5 py-1.5 rounded-lg bg-[#051120]/85 border border-cyan-500/30 font-mono text-xs text-cyan-50 focus:outline-none focus:border-cyan-300"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setSeed(generateSeed());
                    }}
                    title="Randomize Sector Seed"
                    className="px-2 rounded-lg bg-[#051120]/85 border border-cyan-500/30 text-cyan-300 hover:text-amber-300 hover:border-cyan-400 transition-colors cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-wider font-medium text-cyan-300/75 mb-1">
                  Galaxy Scale
                </label>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#051120]/85 border border-cyan-500/25">
                  {(['Standard', 'Vast'] as GalaxySize[]).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setSize(sc);
                      }}
                      className={`py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                        size === sc
                          ? 'bg-cyan-500/25 text-amber-300 border border-cyan-400/55'
                          : 'text-cyan-200/70 hover:text-cyan-50 border border-transparent'
                      }`}
                    >
                      {sc === 'Standard' ? '26 Stars' : '40 Stars'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-wider font-medium text-cyan-300/75 mb-1">
                  Difficulty
                </label>
                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#051120]/85 border border-cyan-500/25">
                  {(['Frontier', 'Tycoon', 'Ironclad'] as Difficulty[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setDifficulty(level);
                      }}
                      className={`py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                        difficulty === level
                          ? 'bg-cyan-500/25 text-amber-300 border border-cyan-400/55'
                          : 'text-cyan-200/70 hover:text-cyan-50 border border-transparent'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Two-Column Charter Configuration */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Left Column: Initial Loan Package + Clearance */}
              <div className="lg:col-span-6 flex flex-col gap-3">
                <div className="flex-1 rounded-[12px] bg-[#051120]/80 border border-cyan-500/30 p-3.5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-cyan-100">
                        1. Choose Initial Loan Package
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-cyan-300/80">
                        Starting Funds: 0 cr ·{' '}
                        <span className="text-amber-300">{ratePctLabel}</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {CHARTER_LOAN_PACKAGES.map((opt) => {
                        const active = mortgagePrincipal === opt.principal;
                        return (
                          <button
                            key={opt.principal}
                            type="button"
                            onClick={() => handleSelectMortgage(opt.principal)}
                            className={`py-2 px-2 rounded-lg border text-left transition-colors cursor-pointer ${
                              active
                                ? 'bg-cyan-500/20 border-amber-400 text-white shadow-[0_0_12px_rgba(251,191,36,0.2)]'
                                : 'bg-[#030B16]/85 border-cyan-500/25 text-cyan-200/80 hover:border-cyan-400/60 hover:text-cyan-50'
                            }`}
                          >
                            <div
                              className={`text-xs font-mono font-bold tabular-nums ${
                                active ? 'text-amber-300' : 'text-cyan-100'
                              }`}
                            >
                              {opt.label}
                            </div>
                            <div className="text-[10px] text-cyan-300/70 mt-0.5 truncate">
                              {opt.sublabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Daily Mortgage Tick Schedule */}
                  <div className="pt-2.5 border-t border-cyan-500/20 space-y-2">
                    <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                      <div>
                        <div className="font-sans text-[10px] text-cyan-300/65">
                          Day 1→2 Interest
                        </div>
                        <div className="text-rose-300 font-semibold mt-0.5">
                          {breakdown.dailyInterest.toLocaleString()} cr
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-cyan-300/65">
                          Principal Slice
                        </div>
                        <div className="text-emerald-300 font-semibold mt-0.5">
                          {breakdown.scheduledPrincipal.toLocaleString()} cr
                        </div>
                      </div>
                      <div>
                        <div className="font-sans text-[10px] text-cyan-300/65">
                          Midnight Draft
                        </div>
                        <div className="text-amber-300 font-bold mt-0.5">
                          {breakdown.minDailyPayment.toLocaleString()} cr/d
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-cyan-200/75 leading-relaxed">
                      Deducted every midnight when the Day counter ticks forward (Day 1 → Day 2). Extra principal payments immediately lower tomorrow&apos;s interest bite.
                    </p>
                  </div>
                </div>

                {/* Free-Trader Clearance Card */}
                <div className="rounded-[12px] bg-[#051120]/80 border border-cyan-500/25 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                  <div className="flex items-start gap-2">
                    <Store className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-cyan-50">Markets Open</div>
                      <p className="text-cyan-200/75 mt-0.5 leading-snug">
                        Buy and sell commodities freely across starports immediately.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-cyan-50">Contracts Locked</div>
                      <p className="text-cyan-200/75 mt-0.5 leading-snug">
                        Charters unlock after buying a Job License at any Station.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Purchase Starting Vessel */}
              <div className="lg:col-span-6 flex flex-col space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-cyan-100">
                    2. Purchase Starting Vessel
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-cyan-300/80">
                    Charter Credit: {totalCharterFunds.toLocaleString()} cr
                  </span>
                </div>

                <div className="flex-1 rounded-[12px] bg-[#051120]/80 border border-cyan-500/30 divide-y divide-cyan-500/20 overflow-y-auto">
                  {buyableShips.map((ship) => {
                    const affordable = ship.baseCost <= totalCharterFunds;
                    const active = activeShip.id === ship.id;
                    return (
                      <button
                        key={ship.id}
                        type="button"
                        disabled={!affordable}
                        onClick={() => {
                          soundFX.playClick();
                          setSelectedShipId(ship.id);
                        }}
                        className={`w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors ${
                          !affordable
                            ? 'opacity-35 cursor-not-allowed'
                            : active
                            ? 'bg-cyan-500/20 cursor-pointer'
                            : 'hover:bg-cyan-500/10 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-lg bg-[#030A14] border shrink-0 overflow-hidden flex items-center justify-center ${
                              active ? 'border-amber-400' : 'border-cyan-500/30'
                            }`}
                          >
                            <img
                              src={ship.imagePath}
                              alt={ship.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-cyan-50 truncate">
                                {ship.name}
                              </span>
                              {active && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-cyan-300/75 mt-0.5 truncate">
                              {ship.cargoCapacity}t Cargo · {ship.passengerCapacity} Berths · Fuel {ship.maxFuel} · Hull {ship.maxHull}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div
                            className={`text-xs font-bold ${
                              active
                                ? 'text-amber-300'
                                : affordable
                                ? 'text-cyan-100'
                                : 'text-rose-400'
                            }`}
                          >
                            {ship.baseCost.toLocaleString()} cr
                          </div>
                          <div className="text-[10px] text-cyan-300/65">
                            {affordable ? 'In Budget' : 'Needs Loan'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Footer: Settlement Summary & Launch CTA */}
          <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-cyan-400/25 bg-[#051120]/85 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
              <div>
                <span className="font-sans text-cyan-300/75">Loan </span>
                <span className="text-cyan-50 font-semibold">
                  {totalCharterFunds.toLocaleString()} cr
                </span>
              </div>
              <div>
                <span className="font-sans text-cyan-300/75">Vessel </span>
                <span className="text-rose-300 font-semibold">
                  -{activeShip.baseCost.toLocaleString()} cr
                </span>
              </div>
              <div>
                <span className="font-sans text-cyan-300/75">Launch Capital </span>
                <span className="text-amber-300 font-bold">
                  {launchWorkingCapital.toLocaleString()} cr
                </span>
              </div>
              <div>
                <span className="font-sans text-cyan-300/75">Daily Mortgage </span>
                <span className="text-cyan-100 font-semibold">
                  {breakdown.minDailyPayment.toLocaleString()} cr/d
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={mortgagePrincipal <= 0 || activeShip.baseCost > totalCharterFunds}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-zinc-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_16px_rgba(251,191,36,0.35)]"
            >
              <Rocket className="w-4 h-4" />
              <span>Accept Charter &amp; Unlock Galaxy Map</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}