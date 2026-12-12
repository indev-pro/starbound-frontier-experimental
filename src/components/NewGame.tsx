import React, { useState } from 'react';
import { RefreshCw, Rocket, Shield, Briefcase, Users, Package } from 'lucide-react';
import { BACKGROUNDS, resolveBackgroundUrl } from '../data/backgroundAssets';

type GalaxyScale = 'standard' | 'vast';
type Difficulty = 'frontier' | 'tycoon' | 'ironclad';
type JobKey = 'merchant' | 'taxi' | 'courier';

interface JobConfig {
  key: JobKey;
  title: string;
  license: string;
  shipName: string;
  shipSummary: string;
  startingCredits: number;
}

const STARTING_JOBS: Record<JobKey, JobConfig> = {
  merchant: {
    key: 'merchant',
    title: 'Merchant',
    license: 'Freight / Cargo',
    shipName: 'Mule Cargo Ship',
    shipSummary: '60t Cargo Hold • Balanced Fuel Tanks • Standard Hull',
    startingCredits: 3000,
  },
  taxi: {
    key: 'taxi',
    title: 'Taxi',
    license: 'Passenger Taxi',
    shipName: 'Heron Shuttle',
    shipSummary: '4 Passenger Cabins • 20t Light Cargo • High Efficiency Drive',
    startingCredits: 3200,
  },
  courier: {
    key: 'courier',
    title: 'Courier',
    license: 'Courier Dispatch',
    shipName: 'Sparrow Courier',
    shipSummary: 'High-Speed Thrusters • 25t Secure Hold • Low Sensor Profile',
    startingCredits: 2800,
  },
};

export interface NewGameConfig {
  captainName: string;
  shipName: string;
  seed: string;
  galaxyScale: GalaxyScale;
  difficulty: Difficulty;
  job: JobConfig;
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
  const [galaxyScale, setGalaxyScale] = useState<GalaxyScale>('standard');
  const [difficulty, setDifficulty] = useState<Difficulty>('tycoon');
  const [selectedJob, setSelectedJob] = useState<JobKey | null>('merchant');

  const activeJob = selectedJob ? STARTING_JOBS[selectedJob] : null;

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob) return;
    onStartGame({
      captainName: captainName.trim() || 'Captain Vance',
      shipName: shipName.trim() || 'MV Starbound',
      seed: seed.trim() || 'MERIDIAN-7',
      galaxyScale,
      difficulty,
      job: activeJob,
    });
  };

  const bgUrl =
    BACKGROUNDS.NewGame ??
    resolveBackgroundUrl('newgame_bg') ??
    resolveBackgroundUrl('new_game_bg') ??
    resolveBackgroundUrl('newgame');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E0E10] p-4 select-none overflow-hidden">
      {bgUrl && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#0E0E10]">
          <img
            src={bgUrl}
            alt="New Career Terminal Background"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
      )}

      {/* Subtle dark vignette so holo frame stands out */}
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-black/45 via-black/35 to-black/65 pointer-events-none" />

      {/* Center Holo-Console Frame */}
      <form
        onSubmit={handleLaunch}
        className="relative z-10 w-full max-w-2xl rounded-2xl bg-[#071318]/92 border-2 border-cyan-400/80 shadow-[0_0_45px_rgba(34,211,238,0.28)] backdrop-blur-md p-6 text-zinc-100 space-y-5"
      >
        {/* Top Holo Accent Bar */}
        <div className="flex items-center justify-between border-b border-cyan-500/25 pb-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className="text-xs font-bold tracking-widest uppercase text-cyan-300">
              Starbound Frontier • New Career Terminal
            </span>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs text-cyan-300/75 hover:text-cyan-200 transition-colors"
            >
              Back
            </button>
          )}
        </div>

        {/* Captain & Ship Name */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-cyan-300 mb-1.5">
              Captain Name
            </label>
            <input
              type="text"
              value={captainName}
              onChange={(e) => setCaptainName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#050d11] border border-cyan-500/35 text-sm text-zinc-100 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-cyan-300 mb-1.5">
              Ship Name
            </label>
            <input
              type="text"
              value={shipName}
              onChange={(e) => setShipName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#050d11] border border-cyan-500/35 text-sm text-zinc-100 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* Sector Seed & Galaxy Scale */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-cyan-300 mb-1.5">
              Sector Seed
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={seed}
                onChange={(e) => setSeed(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-lg bg-[#050d11] border border-cyan-500/35 font-mono text-sm text-zinc-100 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={() => setSeed(generateSeed())}
                title="Randomize Sector Seed"
                className="px-3 rounded-lg bg-[#050d11] border border-cyan-500/35 text-cyan-300 hover:border-cyan-400 hover:text-cyan-200 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-cyan-300 mb-1.5">
              Galaxy Scale
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#050d11] border border-cyan-500/35">
              <button
                type="button"
                onClick={() => setGalaxyScale('standard')}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  galaxyScale === 'standard'
                    ? 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Standard (26)
              </button>
              <button
                type="button"
                onClick={() => setGalaxyScale('vast')}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  galaxyScale === 'vast'
                    ? 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Vast (40)
              </button>
            </div>
          </div>
        </div>

        {/* Charter Difficulty */}
        <div>
          <label className="block text-xs font-semibold text-cyan-300 mb-1.5">
            Charter Difficulty
          </label>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#050d11] border border-cyan-500/35">
            {(['frontier', 'tycoon', 'ironclad'] as Difficulty[]).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setDifficulty(level)}
                className={`py-1.5 text-xs font-semibold capitalize rounded-md transition-colors ${
                  difficulty === level
                    ? 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Starting Job & License */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-cyan-300">
              Starting Job &amp; License (Required)
            </label>
            <span className="text-xs font-mono text-cyan-300">
              Start Capital: {activeJob ? `${activeJob.startingCredits.toLocaleString()} cr` : '—'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {Object.values(STARTING_JOBS).map((job) => {
              const active = selectedJob === job.key;
              const Icon =
                job.key === 'merchant' ? Package : job.key === 'taxi' ? Users : Briefcase;

              return (
                <button
                  key={job.key}
                  type="button"
                  onClick={() => setSelectedJob(job.key)}
                  className={`text-left p-3 rounded-xl border transition-all ${
                    active
                      ? 'bg-cyan-400/15 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.18)]'
                      : 'bg-[#050d11]/90 border-cyan-500/25 hover:border-cyan-400/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-bold text-zinc-100">{job.title}</span>
                    <Icon className="w-3.5 h-3.5 text-cyan-300" />
                  </div>
                  <div className="text-[11px] font-medium text-amber-400">{job.license}</div>
                  <div className="text-[11px] text-cyan-300/80 mt-0.5">{job.shipName}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Assigned Starting Vessel */}
        <div>
          <label className="block text-xs font-semibold text-cyan-300 mb-1.5">
            Assigned Starting Vessel
          </label>
          <div className="px-3.5 py-2.5 rounded-lg bg-[#050d11] border border-cyan-500/30 text-xs">
            {activeJob ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-zinc-100 inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-cyan-400" />
                  {activeJob.shipName}
                </span>
                <span className="text-zinc-400">{activeJob.shipSummary}</span>
              </div>
            ) : (
              <span className="text-zinc-500">
                Select a starting job above to assign your matching ship and license.
              </span>
            )}
          </div>
        </div>

        {/* Launch Action */}
        <div className="pt-1 flex justify-end">
          <button
            type="submit"
            disabled={!activeJob}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-zinc-950 font-bold text-sm shadow-[0_0_24px_rgba(34,211,238,0.35)] transition-all cursor-pointer"
          >
            <Rocket className="w-4 h-4" />
            <span>Launch Career</span>
          </button>
        </div>
      </form>
    </div>
  );
}