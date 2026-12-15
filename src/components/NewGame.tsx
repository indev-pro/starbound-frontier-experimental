import React, { useMemo, useState } from 'react';
import {
  RefreshCw,
  Rocket,
  Landmark,
  CheckCircle2,
  Lock,
  Store,
  ArrowLeft,
  ShieldCheck,
  Navigation,
  ClipboardCheck,
  Award,
} from 'lucide-react';
import { BACKGROUNDS, resolveBackgroundUrl } from '../data/backgroundAssets';
import { SHIP_CLASSES } from '../data/commodities';
import {
  CAPTAIN_PORTRAIT_OPTIONS,
  DEFAULT_CAPTAIN_PORTRAIT_SRC,
} from '../data/portraitAssets';
import {
  REPUBLIC_MORTGAGE_DAILY_INTEREST_RATE,
  computeMortgageDailyBreakdown,
} from '../engine/economyEngine';
import { Difficulty, GalaxySize } from '../types/game';
import { soundFX } from '../utils/sound';
import { CaptainPortrait } from './CaptainPortrait';
import { RepublicFlag } from './RepublicFlag';
import { GtrHazardCanvas } from './gtr/GtrHazardCanvas';
import { GtrNetworkError } from './gtr/GtrNetworkError';
import {
  FIXED_STARTER_LOAN_PRINCIPAL,
  GTR_BRACKETS,
  GtrExamResult,
} from './gtr/gtrLoanData';

const BUYABLE_STARTING_SHIP_IDS = [
  'sparrow',
  'hopper_shuttle',
  'mule',
  'pathfinder',
  'valkyrie',
];

type GtrStage = 'INTAKE' | 'SIMULATOR' | 'NETWORK_ERROR' | 'FINANCIALS';

export interface NewGameConfig {
  captainName: string;
  portraitPath: string;
  shipName: string;
  seed: string;
  size: GalaxySize;
  difficulty: Difficulty;
  startingShipId: string;
  mortgagePrincipal: number;
  dailyInterestRate: number;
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
  const [stage, setStage] = useState<GtrStage>('INTAKE');
  const [captainName, setCaptainName] = useState('Captain Vance');
  const [portraitPath, setPortraitPath] = useState(DEFAULT_CAPTAIN_PORTRAIT_SRC);
  const [shipName, setShipName] = useState('MV Starbound');
  const [seed, setSeed] = useState('MERIDIAN-7');
  const [size, setSize] = useState<GalaxySize>('Standard');
  const [difficulty, setDifficulty] = useState<Difficulty>('Tycoon');

  const [examResult, setExamResult] = useState<GtrExamResult | null>(null);
  const [selectedShipId, setSelectedShipId] = useState<string>('mule');

  const buyableShips = useMemo(
    () => SHIP_CLASSES.filter((s) => BUYABLE_STARTING_SHIP_IDS.includes(s.id)),
    []
  );

  const bracketInfo = useMemo(() => {
    const tier = examResult?.tier ?? 'TIER_1';
    return GTR_BRACKETS[tier];
  }, [examResult]);

  const totalCharterFunds = bracketInfo.principal;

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
    () =>
      computeMortgageDailyBreakdown(
        bracketInfo.principal,
        bracketInfo.dailyInterestRate ?? REPUBLIC_MORTGAGE_DAILY_INTEREST_RATE
      ),
    [bracketInfo]
  );

  const handleExamComplete = (result: GtrExamResult) => {
    setExamResult(result);
    const nextBracket = GTR_BRACKETS[result.tier];
    const fitShip =
      buyableShips.find((s) => s.id === selectedShipId && s.baseCost <= nextBracket.principal) ??
      buyableShips.find((s) => s.baseCost <= nextBracket.principal) ??
      buyableShips[0];
    setSelectedShipId(fitShip.id);

    if (result.tier === 'ERROR_BAILOUT') {
      setStage('NETWORK_ERROR');
    } else {
      setStage('FINANCIALS');
    }
  };

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    if (bracketInfo.principal <= 0 || activeShip.baseCost > totalCharterFunds) return;
    onStartGame({
      captainName: captainName.trim() || 'Captain Vance',
      portraitPath,
      shipName: shipName.trim() || 'MV Starbound',
      seed: seed.trim() || 'MERIDIAN-7',
      size,
      difficulty,
      startingShipId: activeShip.id,
      mortgagePrincipal: bracketInfo.principal,
      dailyInterestRate: bracketInfo.dailyInterestRate,
    });
  };

  const bgUrl =
    BACKGROUNDS.NewGame ??
    resolveBackgroundUrl('newgame_bg') ??
    resolveBackgroundUrl('new_game_bg') ??
    resolveBackgroundUrl('newgame');

  const stageHeaderSubtitle =
    stage === 'INTAKE'
      ? 'Galactic Transit Registry (GTR) · Gate 04 Intake Terminal'
      : stage === 'SIMULATOR'
      ? 'Form GTR-409B · Live Navigational Hazard Test (30s)'
      : stage === 'NETWORK_ERROR'
      ? 'Galactic Transit Registry · Telemetry Fault Recovery'
      : 'Republic Bank & Shipyard · Loan & First Vessel Charter';

  const stageHeaderTitle =
    stage === 'INTAKE'
      ? 'Pilot License Qualification Intake'
      : stage === 'SIMULATOR'
      ? 'Asteroid Field Aptitude Simulation'
      : stage === 'NETWORK_ERROR'
      ? 'Gate Terminal Diagnostic Lockout'
      : 'Republic Bank & Shipyard Charter';

  return (
    <div className="fixed inset-0 z-50 bg-[#050911] flex flex-col items-center justify-center p-3 sm:p-5 select-none overflow-hidden">
      {/* Room Backdrop */}
      {bgUrl && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <img
            src={bgUrl}
            alt="Galactic Transit Registry Datapad"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
      )}

      {/* Light Edge Vignette preserving room & desk lighting */}
      <div className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_center,rgba(3,10,20,0.22)_0%,rgba(2,6,14,0.68)_100%)] pointer-events-none" />

      {/* Glowing Cyan Holographic Data Pad Frame */}
      <form
        onSubmit={handleLaunch}
        className="relative z-10 w-full max-w-[900px] max-h-[calc(100vh-1.5rem)] rounded-[22px] p-[6px] bg-gradient-to-b from-[#091828]/95 via-[#040B15]/95 to-[#071625]/95 border-2 border-cyan-400/80 shadow-[0_0_48px_rgba(6,182,212,0.34),inset_0_0_18px_rgba(6,182,212,0.22)] flex flex-col overflow-hidden"
      >
        {/* Top Hardware Trim Notch */}
        <div className="shrink-0 flex items-center justify-between px-4 pb-1.5 pt-0.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-1 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)]" />
            <span className="w-6 h-1 rounded-full bg-cyan-400/50" />
          </div>
          <div className="w-24 h-1.5 rounded-full bg-cyan-400/75 shadow-[0_0_10px_rgba(34,211,238,0.65)]" />
          <div className="text-[9px] font-mono tracking-[0.18em] uppercase text-cyan-300/75">
            GTR-PAD-04
          </div>
        </div>

        {/* Inner Data Pad Holographic Glass Display */}
        <div className="flex-1 min-h-0 rounded-[16px] bg-[#030A14]/88 backdrop-blur-[6px] border border-cyan-400/35 shadow-[inset_0_0_28px_rgba(6,182,212,0.12)] flex flex-col overflow-hidden text-cyan-50">
          {/* Header */}
          <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-cyan-400/25 bg-[#051120]/85 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <RepublicFlag size="sm" />
              <div className="w-8 h-8 rounded-lg bg-cyan-950/75 border border-cyan-400/45 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(6,182,212,0.2)]">
                {stage === 'FINANCIALS' ? (
                  <Landmark className="w-4 h-4 text-amber-400" />
                ) : (
                  <ClipboardCheck className="w-4 h-4 text-cyan-300" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-[0.1em] text-cyan-300/80 truncate">
                  {stageHeaderSubtitle}
                </div>
                <h1
                  className="text-base sm:text-lg font-bold text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.3)] truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {stageHeaderTitle}
                </h1>
              </div>
            </div>

            {onCancel && stage !== 'SIMULATOR' && (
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

          {/* STAGE 1: GTR INTAKE TERMINAL */}
          {stage === 'INTAKE' && (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Registry Clerk Welcome Banner */}
                <div className="rounded-[12px] bg-[#051120]/85 border border-cyan-500/30 p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-300">
                      Mandatory Gate Clearance Briefing · Form GTR-409B
                    </span>
                    <span className="text-[10px] font-mono text-cyan-300/80">
                      30s Practical Exam
                    </span>
                  </div>
                  <p className="text-xs text-cyan-100/85 leading-relaxed">
                    Welcome to the <span className="text-amber-300 font-medium">Galactic Transit Registry</span>.
                    Every pilot receives the exact same fixed{' '}
                    <span className="font-mono text-amber-300 font-semibold">
                      {FIXED_STARTER_LOAN_PRINCIPAL.toLocaleString()} cr
                    </span>{' '}
                    Republic starter loan to buy their first vessel—but your 30-second{' '}
                    <span className="text-cyan-200 font-medium">Navigational Hazard Simulation</span>{' '}
                    score determines how much <span className="text-amber-300 font-medium">daily interest</span> the desk clerk puts on it.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                    <div className="rounded-lg bg-[#030A14]/90 border border-cyan-500/20 px-2.5 py-2">
                      <div className="font-mono font-semibold text-amber-300">Score 0–10 · 0.65%/d</div>
                      <div className="text-cyan-200/75 mt-0.5">
                        &ldquo;Great job (barely)&rdquo; — high interest
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#030A14]/90 border border-cyan-500/20 px-2.5 py-2">
                      <div className="font-mono font-semibold text-cyan-300">Score 10–20 · 0.40%/d</div>
                      <div className="text-cyan-200/75 mt-0.5">
                        Clean pass — standard Republic interest
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#030A14]/90 border border-cyan-500/20 px-2.5 py-2">
                      <div className="font-mono font-semibold text-emerald-300">Score 20–30+ · 0.20%/d</div>
                      <div className="text-cyan-200/75 mt-0.5">
                        Clerk is a fan — half-rate VIP discount
                      </div>
                    </div>
                  </div>
                </div>

                {/* Candidate Registration Fields */}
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

                {/* Captain Portrait Selection (/images/portraits) */}
                <div className="rounded-[12px] bg-[#051120]/70 border border-cyan-500/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider font-medium text-cyan-300/75">
                      Commander Portrait
                    </div>
                    <div className="text-[11px] text-cyan-100/70 mt-0.5">
                      Select officer dossier photo
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {CAPTAIN_PORTRAIT_OPTIONS.map((opt) => {
                      const active = portraitPath === opt.src;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundFX.playClick();
                            setPortraitPath(opt.src);
                          }}
                          title={`Portrait: ${opt.label}`}
                          className={`relative w-11 h-11 rounded-lg overflow-hidden border transition-all cursor-pointer ${
                            active
                              ? 'border-amber-400 ring-2 ring-amber-400/35'
                              : 'border-cyan-500/30 opacity-75 hover:opacity-100 hover:border-cyan-400/60'
                          }`}
                        >
                          <CaptainPortrait
                            src={opt.src}
                            captainName={opt.label}
                            className="w-full h-full"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Controls Reminder */}
                <div className="rounded-[12px] bg-[#051120]/65 border border-cyan-500/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-200/80">
                  <div className="flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>
                      Steer with <span className="text-white font-medium">WASD</span>,{' '}
                      <span className="text-white font-medium">Arrow Keys</span>, or{' '}
                      <span className="text-white font-medium">Mouse</span>. Dodge escalating asteroid waves and collect glowing beacons (+2 pts).
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-amber-300">
                    Starting Cash: 0 cr
                  </span>
                </div>
              </div>

              {/* Intake Footer */}
              <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-cyan-400/25 bg-[#051120]/85 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-cyan-300/75">
                  Clerk Note: Please try not to total the training drone on Gate 04.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setStage('SIMULATOR');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_16px_rgba(251,191,36,0.35)]"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Begin Pilot License Test</span>
                </button>
              </div>
            </>
          )}

          {/* STAGE 2: 30-SECOND NAVIGATIONAL HAZARD SIMULATOR */}
          {stage === 'SIMULATOR' && (
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
              <GtrHazardCanvas onComplete={handleExamComplete} />
            </div>
          )}

          {/* STAGE 3A: NETWORK ERROR TERMINAL FAULT */}
          {stage === 'NETWORK_ERROR' && (
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex items-center justify-center">
              <div className="w-full max-w-2xl">
                <GtrNetworkError
                  captainName={captainName.trim() || 'Captain Vance'}
                  survivalSeconds={examResult?.survivalSeconds ?? 0}
                  beaconsCollected={examResult?.beaconsCollected ?? 0}
                  onRebootComplete={() => setStage('FINANCIALS')}
                />
              </div>
            </div>
          )}

          {/* STAGE 3B / 4: REPUBLIC BANK LOAN & FIRST VESSEL PURCHASE */}
          {stage === 'FINANCIALS' && (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3.5">
                {/* Exam Qualification & Clerk Flavor Reaction Banner */}
                <div className="rounded-[12px] bg-[#051120]/85 border border-cyan-500/30 px-3.5 py-2.5 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {bracketInfo.tier === 'ERROR_BAILOUT' ? (
                        <ShieldCheck className="w-4 h-4 text-rose-400 shrink-0" />
                      ) : (
                        <Award className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <span className="font-semibold text-cyan-50">
                          {bracketInfo.title}
                        </span>
                        <span className="mx-1.5 text-cyan-500/60" aria-hidden="true">·</span>
                        <span className="font-mono text-[11px] text-amber-300">
                          {bracketInfo.code}
                        </span>
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-cyan-200/85">
                      Exam Score: <span className="text-amber-300 font-bold">{examResult?.score ?? 0} pts</span>{' '}
                      ({examResult?.survivalSeconds.toFixed(1) ?? '0.0'}s · {examResult?.beaconsCollected ?? 0} beacons)
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#030A14]/80 border border-cyan-500/20 px-3 py-2 text-[11px] text-cyan-100/85 italic">
                    <span className="not-italic font-semibold text-amber-300 mr-1.5">
                      {bracketInfo.clerkName}:
                    </span>
                    {bracketInfo.clerkQuote}
                  </div>
                </div>

                {/* Two-Column Fixed Loan Terms + First Ship Purchase */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  {/* Left Column: Single Fixed Starter Loan & Score-Set Interest Rate */}
                  <div className="lg:col-span-6 flex flex-col gap-3">
                    <div className="flex-1 rounded-[12px] bg-[#051120]/80 border border-cyan-500/30 p-3.5 space-y-3 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-cyan-100">
                            1. Fixed Republic Starter Loan
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-cyan-300/80">
                            0 cr Personal Funds
                          </span>
                        </div>

                        {/* Single Fixed Loan Readout Card */}
                        <div className="rounded-xl bg-[#030B16]/90 border border-amber-400/50 p-3.5 space-y-2.5 shadow-[0_0_14px_rgba(251,191,36,0.12)]">
                          <div className="flex items-baseline justify-between gap-2">
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-cyan-300/70">
                                Fixed Loan Principal
                              </div>
                              <div className="text-xl font-mono font-bold tabular-nums text-amber-300">
                                {bracketInfo.principal.toLocaleString()} cr
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-[10px] uppercase tracking-wider text-cyan-300/70">
                                Clerk Interest Rate
                              </div>
                              <div
                                className={`text-base font-mono font-bold tabular-nums ${
                                  bracketInfo.tier === 'TIER_3'
                                    ? 'text-emerald-300'
                                    : bracketInfo.tier === 'TIER_2'
                                    ? 'text-cyan-300'
                                    : 'text-rose-300'
                                }`}
                              >
                                {(bracketInfo.dailyInterestRate * 100).toFixed(2)}% / day
                              </div>
                            </div>
                          </div>

                          <p className="text-[11px] text-cyan-200/80 leading-snug">
                            {bracketInfo.summary}
                          </p>
                        </div>
                      </div>

                      {/* Daily Mortgage Tick Breakdown (strictly on Loan Principal, NOT ship price) */}
                      <div className="pt-2.5 border-t border-cyan-500/20 space-y-1.5">
                        <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                          <div>
                            <div className="font-sans text-[10px] text-cyan-300/65">
                              Interest (On Loan)
                            </div>
                            <div className="text-rose-300 font-semibold mt-0.5">
                              {breakdown.dailyInterest.toLocaleString()} cr/d
                            </div>
                          </div>
                          <div>
                            <div className="font-sans text-[10px] text-cyan-300/65">
                              Principal Slice
                            </div>
                            <div className="text-emerald-300 font-semibold mt-0.5">
                              {breakdown.scheduledPrincipal.toLocaleString()} cr/d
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
                        <p className="text-[10px] text-cyan-200/70 leading-snug">
                          Daily interest applies strictly to your <span className="text-cyan-50 font-medium">loan balance</span> (not ship value). Every extra credit repaid immediately lowers tomorrow&apos;s interest.
                        </p>
                      </div>
                    </div>

                    {/* Free-Trader Clearance Card */}
                    <div className="rounded-[12px] bg-[#051120]/80 border border-cyan-500/25 p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="flex items-start gap-2">
                        <Store className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-cyan-50">Markets Open</div>
                          <p className="text-cyan-200/75 leading-snug">
                            Trade commodities across all ports immediately.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-cyan-50">Contracts Locked</div>
                          <p className="text-cyan-200/75 leading-snug">
                            Unlock charters by purchasing a Job License later.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Purchase First Ship With Loan */}
                  <div className="lg:col-span-6 flex flex-col space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-cyan-100">
                        2. Buy First Vessel With Loan
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-cyan-300/80">
                        Loan Funds: {totalCharterFunds.toLocaleString()} cr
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
                                {affordable ? 'In Loan Budget' : 'Exceeds Loan'}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Financials Footer: Settlement Summary & Launch CTA */}
              <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-cyan-400/25 bg-[#051120]/85 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
                  <div>
                    <span className="font-sans text-cyan-300/75">Loan </span>
                    <span className="text-cyan-50 font-semibold">
                      {totalCharterFunds.toLocaleString()} cr
                    </span>
                  </div>
                  <div>
                    <span className="font-sans text-cyan-300/75">First Ship </span>
                    <span className="text-rose-300 font-semibold">
                      -{activeShip.baseCost.toLocaleString()} cr
                    </span>
                  </div>
                  <div>
                    <span className="font-sans text-cyan-300/75">Launch Cash </span>
                    <span className="text-amber-300 font-bold">
                      {launchWorkingCapital.toLocaleString()} cr
                    </span>
                  </div>
                  <div>
                    <span className="font-sans text-cyan-300/75">Loan Interest </span>
                    <span className="text-cyan-100 font-semibold">
                      {(bracketInfo.dailyInterestRate * 100).toFixed(2)}%/d
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={bracketInfo.principal <= 0 || activeShip.baseCost > totalCharterFunds}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-zinc-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_16px_rgba(251,191,36,0.35)]"
                >
                  <Rocket className="w-4 h-4" />
                  <span>Accept Charter &amp; Depart Gate</span>
                </button>
              </div>
            </>
          )}
        </div>
      </form>
    </div>
  );
}