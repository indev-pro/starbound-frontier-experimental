import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Coins,
  Dices,
  EyeOff,
  Flame,
  Landmark,
  Navigation,
  Pickaxe,
  Radio,
  ScrollText,
  Store,
  Wrench,
} from 'lucide-react';
import { MANUFACTURING_RECIPES, SPECTRAL_COLORS } from '../data/commodities';
import {
  ComputedShipStats,
  doesSystemHaveMiningCluster,
  getSystemMiningCooldownStatus,
  getSystemMiningProfile,
  getUnderworldFrontInfo,
} from '../engine/economyEngine';
import { GalaxyState, PlayerState, StarSystem } from '../types/game';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

type SpotKey = 'planet' | 'station' | 'mining';

const systemArtModules = import.meta.glob(
  '../assets/images/system/*.{png,jpg,jpeg,webp}',
  { eager: true, import: 'default' }
) as Record<string, string>;

const planetModules = import.meta.glob(
  '../assets/images/system/planets/*.{png,jpg,jpeg,webp}',
  { eager: true, import: 'default' }
) as Record<string, string>;

function mapByBaseName(modules: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(modules).map(([path, url]) => {
      const fileName = path.split('/').pop()?.toLowerCase() ?? '';
      const baseName = fileName.replace(/\.(png|jpg|jpeg|webp)$/, '');
      return [baseName, url];
    })
  );
}

const systemArtByName = mapByBaseName(systemArtModules);
const planetImagesByName = mapByBaseName(planetModules);

interface SystemLandingModalProps {
  galaxy: GalaxyState;
  player: PlayerState;
  shipStats: ComputedShipStats;
  system: StarSystem;
  remainingPath: string[];
  onStopPlanner: () => void;
  onContinueJump: () => void;
  onDepart: () => void;
  onOpenMarket: () => void;
  onOpenContracts?: () => void;
  onOpenBank?: () => void;
  onOpenCasino?: (options?: { backRoom?: boolean }) => void;
  onRefuel?: () => void;
  onRepairHull?: () => void;
  onOpenShipyard?: () => void;
  onOpenBlackMarket?: () => void;
  onMineCluster?: (systemId: string) => void;
}

export const SystemLandingModal: React.FC<SystemLandingModalProps> = ({
  galaxy,
  player,
  shipStats,
  system,
  onDepart,
  onOpenMarket,
  onOpenContracts,
  onOpenBank,
  onOpenCasino,
  onRefuel,
  onRepairHull,
  onOpenShipyard,
  onOpenBlackMarket,
  onMineCluster,
}) => {
  const [spot, setSpot] = useState<SpotKey>('planet');
  const [imgBroken, setImgBroken] = useState<Record<string, boolean>>({});
  const [openAnim, setOpenAnim] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const hasMiningCluster = useMemo(() => doesSystemHaveMiningCluster(system), [system]);

  useEffect(() => {
    setSpot('planet');
    setStatusNotice(null);
    const id = requestAnimationFrame(() => setOpenAnim(true));
    return () => cancelAnimationFrame(id);
  }, [system.id]);

  useEffect(() => {
    if (!hasMiningCluster && spot === 'mining') {
      setSpot('planet');
    }
  }, [hasMiningCluster, spot]);

  useRightClickBack(
    true,
    () => {
      soundFX.playClick();
      onDepart();
    },
    40
  );

  const spectral = SPECTRAL_COLORS[system.spectralClass] ?? { core: '#d97706', glow: '#f59e0b' };
  const underworldFront = getUnderworldFrontInfo(
    system,
    galaxy.day,
    galaxy.seed,
    galaxy.systems
  );
  const localMfgNames = system.manufacturingOutputs
    .map((rid) => MANUFACTURING_RECIPES.find((r) => r.id === rid)?.outputName)
    .filter(Boolean) as string[];

  const planetSrc = useMemo(() => {
    if (system.imagePath) return system.imagePath;
    const eco = (system.economy ?? '').toLowerCase();
    if (eco.includes('mining') || eco.includes('frontier')) {
      return (
        planetImagesByName['planet_rocky'] ??
        planetImagesByName['planet_terrestrial'] ??
        planetImagesByName['default'] ??
        planetImagesByName['deault'] ??
        Object.values(planetImagesByName)[0]
      );
    }
    return (
      planetImagesByName['planet_terrestrial'] ??
      planetImagesByName['default'] ??
      planetImagesByName['deault'] ??
      Object.values(planetImagesByName)[0]
    );
  }, [system.economy, system.imagePath]);

  const frameSrc = systemArtByName['system_frame'];
  const stationSrc = systemArtByName['station_orbital'];
  const miningSrc = systemArtByName['mining_cluster'];

  const currentDay = galaxy.day ?? 1;
  const miningProfile = useMemo(
    () => getSystemMiningProfile(system, shipStats),
    [system, shipStats]
  );
  const miningCooldown = useMemo(
    () => getSystemMiningCooldownStatus(player, system.id, currentDay, shipStats),
    [player, system.id, currentDay, shipStats]
  );
  const isMiningReady = miningCooldown.isReady;
  const remainingMiningDays = miningCooldown.remainingDays;
  const freeCargoSpace = Math.max(0, shipStats.cargoCapacity - shipStats.cargoUsed);

  const spotDetails: Record<
    SpotKey,
    { title: string; sub: string; desc: string; rows: { label: string; value: string; toneClass?: string }[] }
  > = {
    planet: {
      title: `${system.name} Prime`,
      sub: `${system.portSpecs?.worldType ?? system.economy} · Class ${system.spectralClass}`,
      desc: system.description ?? `${system.economy} world under ${system.security} control.`,
      rows: [
        { label: 'Economy', value: `${system.economy} · Tier ${system.techLevel}` },
        { label: 'Population', value: `${system.population}M` },
        {
          label: 'Security',
          value: system.security,
          toneClass:
            system.security === 'Lawless'
              ? 'text-rose-400'
              : system.security === 'Contested'
              ? 'text-amber-400'
              : 'text-emerald-400',
        },
        {
          label: 'Shipyard',
          value: system.hasShipyard ? 'Drydock Available' : 'No Shipyard',
        },
        {
          label: 'Mining Belt',
          value: hasMiningCluster ? 'Active Cluster' : 'None',
          toneClass: hasMiningCluster ? 'text-cyan-300' : 'text-zinc-400',
        },
        {
          label: 'Fabrication',
          value: localMfgNames.length > 0 ? localMfgNames.join(' · ') : 'None',
        },
      ],
    },
    station: {
      title: system.portSpecs?.dockingBay ?? `${system.name} Orbital`,
      sub: system.portSpecs?.governance ?? `${system.economy} Port`,
      desc: system.portSpecs?.localAdvisory ?? 'Docking bays, fuel reserves, and drydock services.',
      rows: [
        { label: 'Shipyard', value: system.hasShipyard ? 'Drydock Available' : 'Fuel Pad Only' },
        {
          label: 'Fabrication',
          value: localMfgNames.length > 0 ? localMfgNames.join(' · ') : 'No fabrication bays',
        },
        {
          label: 'Event',
          value: system.activeEvent
            ? `${system.activeEvent.type} (${system.activeEvent.daysRemaining}d)`
            : 'None',
        },
      ],
    },
    mining: {
      title: `${system.name} Belt`,
      sub: `Mining Cluster · Class ${system.spectralClass}`,
      desc: miningProfile.veinNote,
      rows: [
        {
          label: 'Status',
          value: isMiningReady
            ? 'Ready'
            : `${remainingMiningDays}d Left (Day ${miningCooldown.nextReadyDay})`,
          toneClass: isMiningReady ? 'text-emerald-400' : 'text-amber-300',
        },
        {
          label: 'Ore Veins',
          value: miningProfile.veins.slice(0, 3).map((v) => v.name).join(' · '),
        },
        {
          label: 'Est. Yield',
          value: `${miningProfile.minYield}–${miningProfile.maxYield}t · ${miningCooldown.cooldownDays}d CD`,
        },
        {
          label: 'Hold Space',
          value: `${freeCargoSpace}t free`,
          toneClass: freeCargoSpace > 0 ? 'text-cyan-200' : 'text-rose-400',
        },
      ],
    },
  };

  const active = spotDetails[spot];
  const breakImg = (k: string) => setImgBroken((p) => ({ ...p, [k]: true }));

  const triggerAction = (label: string, cb?: () => void) => {
    soundFX.playClick();
    if (cb) {
      cb();
    } else {
      setStatusNotice(`${label} handler not wired yet.`);
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-3 z-50 flex justify-center px-3 sm:px-6 pointer-events-none">
      <div
        className={`pointer-events-auto relative w-full max-w-[1020px] transition-all duration-300 ease-out ${
          openAnim ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'
        }`}
      >
        <div className="relative w-full aspect-[16/8.2] min-h-[360px] mb-8">
          <div className="relative w-full h-full rounded-[40px] bg-[#000000]/82 backdrop-blur-[6px] overflow-hidden shadow-[0_0_28px_rgba(6,182,212,0.18),inset_0_0_24px_rgba(6,182,212,0.1)]">
            
            {/* Open holo layout with safe padding inside the frame */}
            <div className="relative z-10 h-full grid grid-cols-12 gap-3 px-8 py-7 overflow-hidden">
              {/* Left System Info & Node Actions */}
              <div className="col-span-5 rounded-[8px] bg-[#000000]/55 border border-cyan-500/20 p-3 flex flex-col justify-between gap-2 overflow-y-auto">
                <div className="space-y-1.5">
                  <div className="text-[10px] text-cyan-200/80 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`font-semibold ${
                        system.security === 'Lawless'
                          ? 'text-rose-400'
                          : system.security === 'Contested'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {system.security}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{system.economy}</span>
                    <span aria-hidden="true">·</span>
                    <span>Class {system.spectralClass}</span>
                  </div>

                  <div>
                    <div className="text-sm font-bold text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.35)] truncate">
                      {active.title}
                    </div>
                    <div className="text-[11px] text-cyan-300/75 truncate">{active.sub}</div>
                  </div>

                  <p className="text-[11px] text-zinc-200 leading-snug">{active.desc}</p>

                  {system.activeEvent && (
                    <div className="rounded bg-[#080C14]/85 border border-cyan-400/25 px-2 py-1.5 space-y-0.5">
                      <div
                        className={`flex items-center justify-between gap-2 text-[11px] font-semibold ${
                          system.activeEvent.type === 'Pirate Blockade'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          {system.activeEvent.type}
                        </span>
                        <span className="font-mono tabular-nums text-[10px] text-zinc-400">
                          {system.activeEvent.daysRemaining}d left
                        </span>
                      </div>
                      <p className="text-[10px] text-zinc-300 leading-snug">
                        {system.activeEvent.description}
                      </p>
                    </div>
                  )}

                  {underworldFront.active && (
                    <div className="rounded bg-[#080C14]/85 border border-rose-400/30 px-2 py-1.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono font-semibold text-rose-300 flex items-center gap-1 truncate">
                          <Radio className="w-3 h-3 text-rose-400 shrink-0" />
                          <span className="truncate">{underworldFront.frequencyLabel}</span>
                        </div>
                        <div className="text-[10px] text-zinc-400 leading-snug truncate">
                          {underworldFront.summary}
                        </div>
                      </div>
                      {onOpenBlackMarket && (
                        <button
                          type="button"
                          onClick={() => triggerAction('Black Market', onOpenBlackMarket)}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold rounded bg-rose-950/50 border border-rose-500/40 text-rose-200 hover:border-rose-400 transition-colors cursor-pointer"
                        >
                          <EyeOff className="w-3 h-3" />
                          <span>Off-Grid</span>
                        </button>
                      )}
                    </div>
                  )}

                  {spot === 'planet' && (
                    <div className="pt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => triggerAction('Market', onOpenMarket)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded bg-cyan-950/45 hover:bg-cyan-900/55 border border-cyan-500/35 hover:border-cyan-400 text-cyan-100 shadow-[0_0_10px_rgba(6,182,212,0.08)] transition-colors cursor-pointer"
                      >
                        <Store className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Market</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerAction('Contracts', onOpenContracts)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded bg-cyan-950/45 hover:bg-cyan-900/55 border border-cyan-500/35 hover:border-cyan-400 text-cyan-100 shadow-[0_0_10px_rgba(6,182,212,0.08)] transition-colors cursor-pointer"
                      >
                        <ScrollText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Contracts</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerAction('Bank', onOpenBank)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded bg-cyan-950/45 hover:bg-cyan-900/55 border border-cyan-500/35 hover:border-cyan-400 text-cyan-100 shadow-[0_0_10px_rgba(6,182,212,0.08)] transition-colors cursor-pointer"
                      >
                        <Landmark className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Bank</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerAction('Casino', () => onOpenCasino?.())}
                        className="flex items-center gap-1.5 px-2 py-1 rounded bg-cyan-950/45 hover:bg-cyan-900/55 border border-cyan-500/35 hover:border-cyan-400 text-cyan-100 shadow-[0_0_10px_rgba(6,182,212,0.08)] transition-colors cursor-pointer"
                      >
                        <Dices className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Casino</span>
                      </button>
                    </div>
                  )}

                  {spot === 'station' && (
                    <div className="pt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => triggerAction('Refuel', onRefuel)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded bg-cyan-950/45 hover:bg-cyan-900/55 border border-cyan-500/35 hover:border-cyan-400 text-cyan-100 shadow-[0_0_10px_rgba(6,182,212,0.08)] transition-colors cursor-pointer"
                      >
                        <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Refuel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerAction('Hull Repair', onRepairHull)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded bg-cyan-950/45 hover:bg-cyan-900/55 border border-cyan-500/35 hover:border-cyan-400 text-cyan-100 shadow-[0_0_10px_rgba(6,182,212,0.08)] transition-colors cursor-pointer"
                      >
                        <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Repair</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerAction('Shipyard', onOpenShipyard)}
                        className="col-span-2 flex items-center gap-1.5 px-2 py-1 rounded bg-cyan-950/45 hover:bg-cyan-900/55 border border-cyan-500/35 hover:border-cyan-400 text-cyan-100 shadow-[0_0_10px_rgba(6,182,212,0.08)] transition-colors cursor-pointer"
                      >
                        <Anchor className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">Shipyard & Outfitting</span>
                      </button>
                    </div>
                  )}

                  {hasMiningCluster && spot === 'mining' && (
                    <div className="pt-1.5">
                      <button
                        type="button"
                        disabled={!isMiningReady || freeCargoSpace <= 0}
                        onClick={() => {
                          soundFX.playClick();
                          if (!isMiningReady || freeCargoSpace <= 0) return;
                          if (onMineCluster) {
                            onMineCluster(system.id);
                          } else {
                            setStatusNotice(`Mined ${system.name} belt (cooldown: ${miningCooldown.cooldownDays}d).`);
                          }
                        }}
                        className={`w-full flex items-center justify-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
                          isMiningReady && freeCargoSpace > 0
                            ? 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400/70 text-cyan-200 shadow-[0_0_12px_rgba(6,182,212,0.15)] cursor-pointer'
                            : 'bg-[#0A0E14]/70 border-cyan-950/50 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        <Pickaxe className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {!isMiningReady
                            ? `Cooldown (${remainingMiningDays}d left)`
                            : freeCargoSpace <= 0
                            ? 'Cargo Hold Full'
                            : 'Extract Ore'}
                        </span>
                      </button>
                    </div>
                  )}

                  {statusNotice && (
                    <div className="pt-1 text-[11px] text-cyan-300 flex items-center gap-1">
                      <Coins className="w-3 h-3 shrink-0" />
                      <span>{statusNotice}</span>
                    </div>
                  )}
                </div>

                <div className="pt-1.5 border-t border-cyan-500/20 space-y-0.5 text-[10px] font-mono tabular-nums">
                  {active.rows.map((row) => (
                    <div key={row.label} className="flex justify-between gap-2">
                      <span className="text-cyan-300/65 font-sans shrink-0">{row.label}</span>
                      <span className={`truncate text-right ${row.toneClass ?? 'text-cyan-50'}`}>
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Center Planet + Station (open holo space) */}
              <div
                className={`${
                  hasMiningCluster ? 'col-span-4' : 'col-span-7'
                } relative flex items-center justify-center overflow-hidden`}
              >
                {!hasMiningCluster && (
                  <div className="pointer-events-none absolute top-2 right-2 z-10 px-2 py-0.5 rounded bg-[#080C14]/65 border border-cyan-500/20 text-[10px] font-mono text-cyan-300/60">
                    No Mining Belt
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute rounded-full border border-cyan-400/15 shadow-[0_0_24px_rgba(34,211,238,0.08)] ${
                    hasMiningCluster
                      ? 'w-52 h-52 sm:w-60 sm:h-60 -translate-x-2 -translate-y-4'
                      : 'w-60 h-60 sm:w-72 sm:h-72 -translate-x-4 -translate-y-3'
                  }`}
                />

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setSpot('planet');
                  }}
                  className={`relative z-10 flex flex-col items-center cursor-pointer group ${
                    hasMiningCluster
                      ? '-translate-x-2 -translate-y-5'
                      : '-translate-x-5 -translate-y-4'
                  }`}
                >
                  {!imgBroken.planet && planetSrc ? (
                    <img
                      src={planetSrc}
                      alt={system.name}
                      onError={() => breakImg('planet')}
                      className={`object-contain rounded-full drop-shadow-[0_0_18px_rgba(34,211,238,0.25)] group-hover:scale-105 transition-transform ${
                        hasMiningCluster
                          ? 'w-36 h-36 sm:w-44 sm:h-44'
                          : 'w-40 h-40 sm:w-48 sm:h-48'
                      }`}
                    />
                  ) : (
                    <div
                      className={`rounded-full border border-cyan-500/40 ${
                        hasMiningCluster
                          ? 'w-36 h-36 sm:w-44 sm:h-44'
                          : 'w-40 h-40 sm:w-48 sm:h-48'
                      }`}
                      style={{
                        background: `radial-gradient(circle at 30% 30%, ${spectral.core}, #0B0F17 75%)`,
                      }}
                    />
                  )}
                  <span
                    className={`mt-1.5 px-2.5 py-0.5 text-[11px] rounded border transition-colors ${
                      spot === 'planet'
                        ? 'bg-cyan-950/90 border-cyan-400 text-amber-300 shadow-[0_0_12px_rgba(6,182,212,0.28)]'
                        : 'bg-[#0E131D]/85 border-cyan-500/35 text-cyan-100 shadow-[0_0_8px_rgba(6,182,212,0.15)]'
                    }`}
                  >
                    {system.name}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setSpot('station');
                  }}
                  className={`absolute z-20 flex flex-col items-center cursor-pointer group ${
                    hasMiningCluster
                      ? 'bottom-2 right-1 sm:bottom-3 sm:right-2'
                      : 'bottom-3 right-4 sm:bottom-5 sm:right-8'
                  }`}
                >
                  {!imgBroken.station && stationSrc ? (
                    <img
                      src={stationSrc}
                      alt="Orbital Station"
                      onError={() => breakImg('station')}
                      className={`object-contain drop-shadow-[0_0_14px_rgba(34,211,238,0.3)] group-hover:scale-105 transition-transform ${
                        hasMiningCluster
                          ? 'w-24 h-16 sm:w-28 sm:h-20'
                          : 'w-28 h-20 sm:w-32 sm:h-24'
                      }`}
                    />
                  ) : (
                    <div className="w-20 h-12 rounded bg-[#0E131D] border border-cyan-400/60" />
                  )}
                  <span
                    className={`mt-0.5 px-2 py-0.5 text-[10px] rounded border transition-colors ${
                      spot === 'station'
                        ? 'bg-cyan-950/90 border-cyan-400 text-amber-300 shadow-[0_0_12px_rgba(6,182,212,0.28)]'
                        : 'bg-[#0E131D]/85 border-cyan-500/35 text-cyan-200'
                    }`}
                  >
                    Station
                  </span>
                </button>
              </div>

              {/* Right Mining Cluster (only in systems with an asteroid mining cluster) */}
              {hasMiningCluster && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setSpot('mining');
                  }}
                  className={`col-span-3 rounded-[8px] border p-2 flex flex-col items-center justify-between cursor-pointer transition-colors ${
                    spot === 'mining'
                      ? 'bg-cyan-950/30 border-cyan-400/60 shadow-[inset_0_0_16px_rgba(34,211,238,0.1)]'
                      : 'bg-[#090D14]/45 border-cyan-500/20 hover:border-cyan-400/45'
                  }`}
                >
                  <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
                    {!imgBroken.mining && miningSrc ? (
                      <img
                        src={miningSrc}
                        alt="Mining Cluster"
                        onError={() => breakImg('mining')}
                        className="max-h-28 w-full object-contain drop-shadow-[0_0_10px_rgba(34,211,238,0.18)]"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-[#0E131D] border border-cyan-500/35" />
                    )}
                  </div>
                  <div className="text-center">
                    <div className="text-xs font-semibold text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.3)]">
                      Mining Cluster
                    </div>
                    <div className="text-[10px] text-cyan-300/75">
                      {isMiningReady ? 'Ready to Mine' : `Cooldown (${remainingMiningDays}d)`}
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>

          {/* Frame overlay: adjust translate & scale here to resize/position only the frame */}
          {!imgBroken.frame && frameSrc && (
            <img
              src={frameSrc}
              alt=""
              aria-hidden="true"
              onError={() => breakImg('frame')}
              style={{
                transform: 'translate(0%, 2%) scale(1.04, 1.08)',
                transformOrigin: 'center center',
              }}
              className="pointer-events-none absolute inset-0 z-30 w-full h-full object-fill select-none drop-shadow-[0_0_12px_rgba(34,211,238,0.35)]"
            />
          )}
        </div>

        {/* Bottom Bar: Close */}
        <div className="relative z-40 px-3.5 py-2 rounded-[10px] bg-[#0B0F17]/90 backdrop-blur-[10px] border border-cyan-500/35 shadow-[0_0_16px_rgba(6,182,212,0.12)] flex items-center justify-end text-xs">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onDepart();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold shadow-[0_0_12px_rgba(251,191,36,0.35)] cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>
      </div>
    </div>
  );
};
