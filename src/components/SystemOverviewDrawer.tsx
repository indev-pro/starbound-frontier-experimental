import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Anchor,
  Navigation,
  Pickaxe,
  Radio,
  Shield,
  Store,
  X,
} from 'lucide-react';
import { COMMODITY_MAP, MANUFACTURING_RECIPES, SPECTRAL_COLORS } from '../data/commodities';
import {
  ComputedShipStats,
  RoutePlan,
  doesSystemHaveMiningCluster,
  findShortestRoute,
  getPortLedgerSpecs,
  getUnderworldFrontInfo,
} from '../engine/economyEngine';
import { formatSecurityLabel } from '../engine/galaxyGenerator';
import { GalaxyState, PlayerState, StarSystem } from '../types/game';
import { formatGameDateWithDay } from '../utils/date';
import { useRightClickBack } from '../utils/rightClickBack';
import { soundFX } from '../utils/sound';
import { RepublicFlag } from './RepublicFlag';

interface SystemOverviewDrawerProps {
  galaxy: GalaxyState;
  player: PlayerState;
  shipStats: ComputedShipStats;
  system: StarSystem;
  isInTransit: boolean;
  onJumpToSystem: (route: RoutePlan) => void;
  onOpenStation: () => void;
  onOpenMarket: () => void;
  onClose: () => void;
}

export const SystemOverviewDrawer: React.FC<SystemOverviewDrawerProps> = ({
  galaxy,
  player,
  shipStats,
  system,
  isInTransit,
  onJumpToSystem,
  onOpenStation,
  onOpenMarket,
  onClose,
}) => {
  useRightClickBack(
    true,
    () => {
      soundFX.playClick();
      onClose();
    },
    40
  );

  const isDockedHere = system.id === player.currentSystemId;
  const spectral = SPECTRAL_COLORS[system.spectralClass] ?? { core: '#d97706', glow: '#f59e0b' };
  const hasMining = doesSystemHaveMiningCluster(system);
  const underworldFront = getUnderworldFrontInfo(system, galaxy.day, galaxy.seed, galaxy.systems);

  const ledgerSpecs = useMemo(() => getPortLedgerSpecs(system), [system]);
  const jurisdiction = system.portSpecs?.governance ?? ledgerSpecs.adminLabel;
  const taxRateLabel = ledgerSpecs.taxLabel;
  const dockingFeeLabel = isDockedHere ? 'Waived (Docked)' : ledgerSpecs.dockingLabel;

  const plannedRoute = useMemo(
    () =>
      findShortestRoute(
        galaxy.systems,
        player.currentSystemId,
        system.id,
        shipStats.effectiveJumpEfficiency
      ),
    [galaxy.systems, player.currentSystemId, system.id, shipStats.effectiveJumpEfficiency]
  );

  const canAffordFuel = player.ship.fuel >= plannedRoute.totalFuel;
  const selectedIntel = player.intelCache[system.id];

  const intelDeals = useMemo(() => {
    if (!selectedIntel) return null;
    const list = Object.entries(selectedIntel.prices)
      .map(([cid, price]) => {
        const def = COMMODITY_MAP[cid];
        if (!def) return null;
        const deltaPct = Math.round(((price - def.basePrice) / def.basePrice) * 100);
        return { cid, name: def.name, price, deltaPct, stock: selectedIntel.stocks[cid] ?? 0 };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    const bargains = [...list].sort((a, b) => a.deltaPct - b.deltaPct).slice(0, 3);
    const shortages = [...list].sort((a, b) => b.deltaPct - a.deltaPct).slice(0, 3);
    return { bargains, shortages, day: selectedIntel.day };
  }, [selectedIntel]);

  const localMfgNames = system.manufacturingOutputs
    .map((rid) => MANUFACTURING_RECIPES.find((r) => r.id === rid)?.outputName)
    .filter(Boolean) as string[];

  const securityTone =
    system.security === 'Lawless'
      ? 'text-rose-400'
      : system.security === 'Contested'
      ? 'text-amber-400'
      : 'text-emerald-400';

  return (
    <div
      role="dialog"
      aria-label={`${system.name} System Overview`}
      className="w-full max-w-[980px] max-h-[min(520px,calc(100vh-196px))] rounded-[18px] bg-[#03070E]/92 backdrop-blur-[10px] border border-cyan-500/40 shadow-[0_0_30px_rgba(6,182,212,0.2),inset_0_0_24px_rgba(6,182,212,0.08)] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-cyan-500/20 bg-[#060C16]/85 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-8 h-8 rounded-full border border-cyan-400/40 shrink-0"
            style={{
              background: `radial-gradient(circle at 30% 30%, ${spectral.core}, #050911 78%)`,
              boxShadow: `0 0 12px ${spectral.glow}45`,
            }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                className="text-base sm:text-lg font-bold text-amber-400 truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {system.name}
              </h2>
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[9px] font-semibold shrink-0 inline-flex items-center gap-1.5 ${
                  ledgerSpecs.isCore
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                }`}
              >
                {ledgerSpecs.isCore && <RepublicFlag size="xs" />}
                <span>{ledgerSpecs.shortLabel}</span>
              </span>
              {isDockedHere && (
                <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/45 text-[10px] font-mono font-semibold text-cyan-200 shrink-0">
                  Docked Here
                </span>
              )}
            </div>
            <div className="text-[11px] text-cyan-200/75 truncate">
              {system.portSpecs?.worldType ?? system.economy} · Class {system.spectralClass} · Tech Tier{' '}
              {system.techLevel}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onClose();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#08111D] border border-cyan-500/35 hover:border-cyan-400 text-xs font-medium text-cyan-100 cursor-pointer transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>Close</span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Left: Jurisdiction, Tax, Docking Fee, Security & System Profile */}
        <div className="md:col-span-7 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-[10px] bg-[#060E18]/90 border border-cyan-500/20 px-3 py-2">
              <div className="text-[10px] text-cyan-300/65">Jurisdiction</div>
              <div className="text-xs font-semibold text-zinc-100 mt-0.5 truncate">
                {jurisdiction}
              </div>
            </div>

            <div className="rounded-[10px] bg-[#060E18]/90 border border-cyan-500/20 px-3 py-2">
              <div className="text-[10px] text-cyan-300/65 flex items-center gap-1">
                <Shield className="w-3 h-3 text-cyan-400" />
                <span>Security</span>
              </div>
              <div className={`text-xs font-semibold mt-0.5 ${securityTone}`}>
                {formatSecurityLabel(system.security)}
              </div>
            </div>

            <div className="rounded-[10px] bg-[#060E18]/90 border border-cyan-500/20 px-3 py-2">
              <div className="text-[10px] text-cyan-300/65">Sales Tax</div>
              <div
                className={`text-xs font-mono font-semibold tabular-nums mt-0.5 ${
                  ledgerSpecs.isCore ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {taxRateLabel}
              </div>
            </div>

            <div className="rounded-[10px] bg-[#060E18]/90 border border-cyan-500/20 px-3 py-2">
              <div className="text-[10px] text-cyan-300/65">Docking Fee</div>
              <div className="text-xs font-mono font-semibold text-cyan-100 tabular-nums mt-0.5">
                {dockingFeeLabel}
              </div>
            </div>

            <div className="col-span-2 rounded-[10px] bg-[#060E18]/90 border border-cyan-500/20 px-3 py-2 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-cyan-300/65">Market Profile</div>
                <div className="text-xs text-zinc-200 mt-0.5 font-medium">
                  {ledgerSpecs.liquidityLabel}
                </div>
              </div>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                  ledgerSpecs.isCore
                    ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/40'
                    : 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                }`}
              >
                {ledgerSpecs.isCore ? 'Automated Ledger' : 'Unmetered Outpost'}
              </span>
            </div>
          </div>

          <p className="text-xs text-zinc-300 leading-relaxed bg-[#060E18]/70 border border-cyan-500/15 rounded-[10px] px-3 py-2.5">
            {system.description ??
              `${system.economy} world under ${formatSecurityLabel(system.security)} oversight.`}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
            <div className="rounded bg-[#060E18]/80 border border-cyan-500/15 px-2.5 py-1.5">
              <span className="text-cyan-300/60 font-sans block text-[10px]">Population</span>
              <span className="text-zinc-100">{system.population}M</span>
            </div>
            <div className="rounded bg-[#060E18]/80 border border-cyan-500/15 px-2.5 py-1.5">
              <span className="text-cyan-300/60 font-sans block text-[10px]">Shipyard</span>
              <span className="text-zinc-100">
                {system.hasShipyard ? 'Drydock Ready' : 'Fuel Pad Only'}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded bg-[#060E18]/80 border border-cyan-500/15 px-2.5 py-1.5">
              <span className="text-cyan-300/60 font-sans block text-[10px]">Mining Belt</span>
              <span className={hasMining ? 'text-cyan-300 inline-flex items-center gap-1' : 'text-zinc-400'}>
                {hasMining && <Pickaxe className="w-3 h-3" />}
                {hasMining ? 'Active Cluster' : 'None'}
              </span>
            </div>
          </div>

          {localMfgNames.length > 0 && (
            <div className="text-[11px] text-zinc-300 bg-[#060E18]/70 border border-cyan-500/15 rounded-[10px] px-3 py-2">
              <span className="text-cyan-300/70">Fabrication Bays: </span>
              {localMfgNames.join(' · ')}
            </div>
          )}

          {system.activeEvent && (
            <div className="rounded-[10px] bg-[#08101C] border border-amber-400/35 px-3 py-2 space-y-0.5">
              <div
                className={`flex items-center justify-between text-xs font-semibold ${
                  system.activeEvent.type === 'Pirate Blockade' ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{system.activeEvent.type}</span>
                </span>
                <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
                  {system.activeEvent.daysRemaining}d left
                </span>
              </div>
              <p className="text-[11px] text-zinc-300 leading-snug">
                {system.activeEvent.description}
              </p>
            </div>
          )}

          {underworldFront.active && (
            <div className="rounded-[10px] bg-[#0C0710] border border-rose-500/30 px-3 py-2 flex items-center gap-2 text-[11px]">
              <Radio className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="font-mono text-rose-300 shrink-0">
                {underworldFront.frequencyLabel}
              </span>
              <span className="text-zinc-400 truncate">{underworldFront.summary}</span>
            </div>
          )}
        </div>

        {/* Right: Route & Jump Action + Market Telemetry */}
        <div className="md:col-span-5 flex flex-col gap-3">
          {/* Jump / Docked Action Box */}
          <div className="rounded-[12px] bg-[#060E18]/90 border border-cyan-500/30 p-3.5 space-y-3">
            {isDockedHere ? (
              <>
                <div className="text-xs text-cyan-200 font-medium">
                  Vessel moored at {system.portSpecs?.dockingBay ?? `${system.name} Orbital`}.
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onOpenStation();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 cursor-pointer transition-colors"
                  >
                    <Anchor className="w-3.5 h-3.5" />
                    <span>Station Hub</span>
                  </button>
                  <button
                    type="button"
                    disabled={system.activeEvent?.type === 'Pirate Blockade'}
                    onClick={() => {
                      soundFX.playClick();
                      onOpenMarket();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-cyan-950/60 border border-cyan-500/35 hover:border-cyan-400 text-cyan-100 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  >
                    <Store className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {system.activeEvent?.type === 'Pirate Blockade' ? 'Closed' : 'Market'}
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                  <div>
                    <div className="text-cyan-300/65 font-sans">Hops</div>
                    <div className="text-zinc-100 font-semibold mt-0.5">
                      {Math.max(0, plannedRoute.path.length - 1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-cyan-300/65 font-sans">
                      Fuel{shipStats.stealthActive ? ' (+Stealth)' : ''}
                    </div>
                    <div
                      className={`font-semibold mt-0.5 ${
                        canAffordFuel ? 'text-zinc-100' : 'text-rose-400'
                      }`}
                    >
                      {plannedRoute.totalFuel} u
                    </div>
                  </div>
                  <div>
                    <div className="text-cyan-300/65 font-sans">Transit</div>
                    <div className="text-zinc-100 font-semibold mt-0.5">
                      {plannedRoute.totalDays}d
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!plannedRoute.reachable || !canAffordFuel || isInTransit}
                  onClick={() => {
                    soundFX.playClick();
                    onJumpToSystem(plannedRoute);
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    plannedRoute.reachable && canAffordFuel && !isInTransit
                      ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300 cursor-pointer shadow-[0_0_14px_rgba(251,191,36,0.28)]'
                      : 'bg-[#08101A] border border-cyan-950 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>
                    {isInTransit
                      ? 'In Transit...'
                      : !plannedRoute.reachable
                      ? 'Route Unavailable'
                      : !canAffordFuel
                      ? 'Insufficient Fuel'
                      : `Jump to ${system.name}`}
                  </span>
                </button>
              </>
            )}
          </div>

          {/* Market Telemetry */}
          <div className="flex-1 min-h-[120px] rounded-[12px] bg-[#060E18]/85 border border-cyan-500/20 p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-cyan-100">Market Telemetry</span>
              <span className="font-mono text-[10px] text-cyan-300/65 tabular-nums">
                {intelDeals
                  ? intelDeals.day === galaxy.day
                    ? 'Live Data'
                    : `Recorded ${formatGameDateWithDay(intelDeals.day)}`
                  : 'Unmapped'}
              </span>
            </div>

            {intelDeals ? (
              <div className="space-y-2 text-[11px] font-mono tabular-nums">
                <div>
                  <div className="text-[10px] font-sans text-zinc-400 mb-1">
                    Surplus Exports
                  </div>
                  <div className="space-y-1">
                    {intelDeals.bargains.map((item) => (
                      <div key={item.cid} className="flex items-center justify-between gap-2">
                        <span className="font-sans text-zinc-200 truncate">{item.name}</span>
                        <span className="text-emerald-400 shrink-0">
                          {item.price} cr ({item.deltaPct > 0 ? `+${item.deltaPct}` : item.deltaPct}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="pt-1.5 border-t border-cyan-500/15">
                  <div className="text-[10px] font-sans text-zinc-400 mb-1">
                    Local Shortages
                  </div>
                  <div className="space-y-1">
                    {intelDeals.shortages.map((item) => (
                      <div key={item.cid} className="flex items-center justify-between gap-2">
                        <span className="font-sans text-zinc-200 truncate">{item.name}</span>
                        <span className="text-amber-400 shrink-0">
                          {item.price} cr ({item.deltaPct > 0 ? `+${item.deltaPct}` : item.deltaPct}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Unmapped system. Jump to this starport or equip a Trade Relay to scan market spreads.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
