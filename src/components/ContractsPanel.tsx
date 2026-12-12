import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  CheckCircle2,
  MapPin,
  Clock,
  Lock,
  BadgeCheck,
  Users,
  Store,
} from 'lucide-react';
import {
  COMMODITY_MAP,
  formatLicenseName,
  JOB_LICENSES,
} from '../data/commodities';
import { ComputedShipStats, getPassengersUsed } from '../engine/economyEngine';
import {
  Contract,
  GalaxyState,
  JobLicense,
  PlayerState,
  StarSystem,
} from '../types/game';
import { formatGameDate } from '../utils/date';
import { soundFX } from '../utils/sound';

interface ContractsPanelProps {
  galaxy: GalaxyState;
  player: PlayerState;
  shipStats: ComputedShipStats;
  currentSystem: StarSystem;
  onAcceptContract: (contract: Contract) => void;
  onCompleteContract: (contractId: string) => void;
  onBuyLicense: (license: JobLicense) => void;
  onPlotSystem: (systemId: string) => void;
  onOpenMarket?: () => void;
}

function resolveRequiredLicense(ctr: Contract): JobLicense {
  if (ctr.licenseRequired) return ctr.licenseRequired;
  if (ctr.type === 'Taxi') return 'Taxi';
  if (ctr.type === 'Courier') return 'Courier';
  return 'Cargo';
}

type DispatchFilter = 'All' | 'Licensed' | 'auto' | 'manual' | JobLicense;

export const ContractsPanel: React.FC<ContractsPanelProps> = ({
  galaxy,
  player,
  shipStats,
  currentSystem,
  onAcceptContract,
  onCompleteContract,
  onBuyLicense,
  onPlotSystem,
  onOpenMarket,
}) => {
  const [dispatchFilter, setDispatchFilter] = useState<DispatchFilter>('All');

  const stationContracts = galaxy.availableContracts[currentSystem.id] ?? [];
  const activeContracts = player.activeContracts.filter(
    (c) => c.status === 'Active'
  );
  const ownedLicenses = player.licenses ?? [];
  const hasAnyLicense = ownedLicenses.length > 0;
  const passengersUsed = getPassengersUsed(player.activeContracts);
  const freeBerths = Math.max(0, shipStats.passengerCapacity - passengersUsed);
  const freeCargo = Math.max(0, shipStats.cargoCapacity - shipStats.cargoUsed);

  const filteredStationContracts = useMemo(() => {
    return stationContracts.filter((ctr) => {
      const req = resolveRequiredLicense(ctr);
      switch (dispatchFilter) {
        case 'All':
          return true;
        case 'Licensed':
          return ownedLicenses.includes(req);
        case 'auto':
          return req === 'Cargo' && (ctr.loadMode ?? 'manual') === 'auto';
        case 'manual':
          return req === 'Cargo' && (ctr.loadMode ?? 'manual') === 'manual';
        default:
          return req === dispatchFilter;
      }
    });
  }, [stationContracts, dispatchFilter, ownedLicenses]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent p-4 lg:p-6">
      <div className="max-w-[1320px] w-full mx-auto flex-1 min-h-0 flex flex-col gap-4">
        {/* Header */}
        <div className="shrink-0 border-b border-[#242428] pb-3.5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-xs text-zinc-400">
              {currentSystem.name} · {currentSystem.economy} ({currentSystem.security})
            </div>
            <h1
              className="text-2xl font-bold text-zinc-50 mt-0.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Contracts &amp; Job Licenses
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-zinc-400">
            <span>Charters: {activeContracts.length} / 4</span>
            <span aria-hidden="true">·</span>
            <span>
              Free Hold: {freeCargo}t ({shipStats.charterCargoUsed}t locked)
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Berths: {passengersUsed} / {shipStats.passengerCapacity}
            </span>
          </div>
        </div>

        {/* Job License Registry */}
        <section className="shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-zinc-200 inline-flex items-center gap-2">
              <span>Guild Job Licenses</span>
              {!hasAnyLicense && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400">
                  <Lock className="w-3 h-3" />
                  Contracts Locked Until Purchased
                </span>
              )}
            </h2>
            <div className="flex items-center gap-3">
              {!hasAnyLicense && onOpenMarket && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    onOpenMarket();
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-[#0E0E10] border border-[#242428] text-amber-300 hover:border-amber-400/60 transition-colors cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>Trade on Market</span>
                </button>
              )}
              <span className="text-xs text-zinc-500 hidden sm:inline">
                Contracts require matching active job licenses
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {JOB_LICENSES.map((lic) => {
              const hasLicense = ownedLicenses.includes(lic.id);
              const canAfford = player.credits >= lic.fee;

              return (
                <div
                  key={lic.id}
                  className={`py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border flex flex-col justify-between gap-2.5 ${
                    hasLicense
                      ? 'border-emerald-500'
                      : 'border-[#242428]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-100">
                        {lic.name}
                      </span>
                      {hasLicense ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                          <BadgeCheck className="w-3.5 h-3.5" />
                          Licensed
                        </span>
                      ) : (
                        <span className="text-xs font-mono text-amber-400 tabular-nums">
                          {lic.fee.toLocaleString()} cr
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      {lic.summary}
                    </p>
                  </div>

                  {!hasLicense && (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyLicense(lic.id)}
                      className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#161618] border border-[#242428] text-zinc-100 hover:bg-[#0E0E10] hover:border-[#242428] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      {canAfford
                        ? `Acquire ${lic.licenseLabel} License (${lic.fee.toLocaleString()} cr)`
                        : `Need ${lic.fee.toLocaleString()} cr`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-5">
          {/* Active Contracts */}
          <section className="lg:col-span-6 flex flex-col min-h-0 gap-3">
            <div className="flex-1 min-h-0 flex flex-col gap-2">
              <h2
                className="shrink-0 text-base font-semibold text-zinc-100 inline-flex items-center gap-2"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <ClipboardList className="w-4 h-4 text-amber-400" />
                <span>Active Charters</span>
              </h2>

              {activeContracts.length === 0 ? (
                <div className="bg-[#0E0E10] border border-[#242428] rounded-[12px] py-[14px] px-4 text-xs text-zinc-400 leading-relaxed">
                  {hasAnyLicense
                    ? 'No active contracts. Accept charters matching your licenses from the station board.'
                    : 'Contracts are currently locked. Station Markets remain open for trading—purchase any Guild Job License above to unlock contract charters.'}
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto bg-[#0E0E10] border border-[#242428] rounded-[12px] py-[14px] px-4 space-y-2.5">
                {activeContracts.map((ctr) => {
                  const destSys = galaxy.systems[ctr.destinationSystemId];
                  const isAtDest = currentSystem.id === ctr.destinationSystemId;
                  const daysLeft = ctr.deadlineDay - galaxy.day;
                  const isAutoLoad = ctr.loadMode === 'auto';
                  const ownedQty = ctr.commodityId
                    ? player.ship.cargo[ctr.commodityId]?.quantity ?? 0
                    : 0;
                  const hasCargo =
                    isAutoLoad || !ctr.commodityId || ownedQty >= (ctr.quantity ?? 0);
                  const canComplete = isAtDest && hasCargo;

                  return (
                    <div
                      key={ctr.id}
                      className="bg-[#161618] border border-[#242428] rounded-[12px] py-[14px] px-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-1.5">
                            <span>{resolveRequiredLicense(ctr)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{ctr.type}</span>
                            {ctr.commodityId && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    isAutoLoad
                                      ? 'text-cyan-400 font-medium'
                                      : 'text-amber-300 font-medium'
                                  }
                                >
                                  {isAutoLoad ? 'Auto-Load Charter' : 'Manual Source'}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>To {destSys?.name ?? 'Unknown'}</span>
                          </div>
                          <div className="text-sm font-semibold text-zinc-100 mt-0.5">
                            {ctr.title}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-sm font-semibold text-amber-400">
                            +{ctr.rewardCredits.toLocaleString()} cr
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums pt-2 border-t border-[#242428]">
                        <span
                          className={`inline-flex items-center gap-1 ${
                            daysLeft <= 2 ? 'text-rose-400' : 'text-zinc-400'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {daysLeft}d left · Due {formatGameDate(ctr.deadlineDay)}
                        </span>

                        {ctr.commodityId && isAutoLoad && (
                          <span className="text-cyan-400">
                            Locked Freight: {ctr.quantity}t {COMMODITY_MAP[ctr.commodityId]?.name}
                          </span>
                        )}

                        {ctr.commodityId && !isAutoLoad && (
                          <span
                            className={
                              hasCargo ? 'text-emerald-400' : 'text-zinc-400'
                            }
                          >
                            Source: {ownedQty}/{ctr.quantity}t{' '}
                            {COMMODITY_MAP[ctr.commodityId]?.name}
                          </span>
                        )}

                        {ctr.type === 'Taxi' && ctr.passengers && (
                          <span className="inline-flex items-center gap-1 text-sky-400">
                            <Users className="w-3.5 h-3.5" />
                            {ctr.passengers} Passengers aboard
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {isAtDest ? (
                          <button
                            type="button"
                            disabled={!canComplete}
                            onClick={() => onCompleteContract(ctr.id)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400 disabled:bg-[#0E0E10] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {hasCargo
                                ? isAutoLoad
                                  ? 'Unload & Collect Payout'
                                  : 'Deliver & Collect Payout'
                                : 'Missing Required Cargo'}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playClick();
                              onPlotSystem(ctr.destinationSystemId);
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0E0E10] border border-[#242428] text-zinc-100 hover:bg-[#161618] hover:border-[#242428] transition-colors"
                          >
                            <MapPin className="w-3.5 h-3.5 text-amber-400" />
                            <span>Plot Course to {destSys?.name}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                </div>
              )}
            </div>

            {/* Galactic Event & Ship Log */}
            <div className="shrink-0 space-y-1.5">
              <h3 className="text-sm font-semibold text-zinc-200">
                Captain&apos;s Log &amp; Galactic Wire
              </h3>
              <div className="bg-[#0E0E10] border border-[#242428] rounded-[12px] py-[14px] px-4 h-32 overflow-y-auto space-y-1.5">
                {galaxy.logs.slice(0, 18).map((log) => (
                  <div
                    key={log.id}
                    className="text-xs text-zinc-400 flex items-baseline gap-2.5 border-b border-[#242428] pb-1.5 last:border-b-0 last:pb-0"
                  >
                    <span className="font-mono text-[11px] text-zinc-500 tabular-nums shrink-0">
                      {formatGameDate(log.day)}
                    </span>
                    <span className="text-zinc-300 leading-relaxed">
                      {log.message}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Local Station Dispatch Board */}
          <section className="lg:col-span-6 flex flex-col min-h-0 gap-2.5">
            <div className="shrink-0 flex items-center justify-between gap-3">
              <h2
                className="text-base font-semibold text-zinc-100 truncate min-w-0"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Available at {currentSystem.name}
              </h2>

              <select
                value={dispatchFilter}
                onChange={(e) => {
                  soundFX.playClick();
                  setDispatchFilter(e.target.value as DispatchFilter);
                }}
                aria-label="Filter local station dispatches"
                className="shrink-0 bg-[#0E0E10] border border-[#242428] rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                <option value="All">All Dispatches</option>
                <option value="Licensed">Licensed Only</option>
                <option value="auto">Auto-Load Freight</option>
                <option value="manual">Manual Source</option>
                <option value="Cargo">Cargo License</option>
                <option value="Taxi">Taxi License</option>
                <option value="Courier">Courier License</option>
              </select>
            </div>

            {filteredStationContracts.length === 0 ? (
              <div className="bg-[#0E0E10] border border-[#242428] rounded-[12px] py-[14px] px-4 text-xs text-zinc-500">
                No local dispatches match this filter. Check back in a few days or
                switch filters.
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto bg-[#0E0E10] border border-[#242428] rounded-[12px] py-[14px] px-4 space-y-2.5">
                {filteredStationContracts.map((ctr) => {
                  const destSys = galaxy.systems[ctr.destinationSystemId];
                  const reqLicense = resolveRequiredLicense(ctr);
                  const hasLicense = ownedLicenses.includes(reqLicense);
                  const isAutoLoad = ctr.loadMode === 'auto';
                  const needsCargoSpace = isAutoLoad ? ctr.quantity ?? 0 : 0;
                  const hasCargoSpace = needsCargoSpace <= freeCargo;
                  const needsBerths = ctr.type === 'Taxi' ? ctr.passengers ?? 0 : 0;
                  const hasBerths = needsBerths <= freeBerths;
                  const canAccept =
                    hasLicense &&
                    hasBerths &&
                    hasCargoSpace &&
                    activeContracts.length < 4;

                  return (
                    <div
                      key={ctr.id}
                      className={`bg-[#161618] border rounded-[12px] py-[14px] px-4 space-y-3 ${
                        !hasLicense
                          ? 'border-[#242428]'
                          : ctr.isPriority
                          ? 'border-amber-500'
                          : 'border-[#242428]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-1.5">
                            <span
                              className={
                                hasLicense
                                  ? 'text-emerald-400 font-medium'
                                  : 'text-amber-400/90 font-medium'
                              }
                            >
                              {formatLicenseName(reqLicense)} License
                            </span>
                            {ctr.isPriority && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-300 font-semibold">
                                  Priority Charter
                                </span>
                              </>
                            )}
                            {ctr.commodityId && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    isAutoLoad
                                      ? 'text-cyan-400 font-semibold'
                                      : 'text-amber-300 font-semibold'
                                  }
                                >
                                  {isAutoLoad ? 'Auto-Load Freight' : 'Manual Source'}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>
                              Destination: {destSys?.name ?? 'Unknown'} (
                              {destSys?.economy})
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-zinc-100 mt-0.5">
                            {ctr.title}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-sm font-semibold text-amber-400">
                            {ctr.rewardCredits.toLocaleString()} cr
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            Due {formatGameDate(ctr.deadlineDay)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#242428]">
                        <span className="text-xs text-zinc-400">
                          {ctr.commodityId
                            ? isAutoLoad
                              ? `Client loads ${ctr.quantity}t ${COMMODITY_MAP[ctr.commodityId]?.name} into locked hold (${freeCargo}t free)`
                              : `Buy & deliver ${ctr.quantity}t ${
                                  COMMODITY_MAP[ctr.commodityId]?.name
                                } on open market`
                            : ctr.type === 'Taxi'
                            ? `Carry ${ctr.passengers} passengers (${freeBerths} berths free)`
                            : 'Data courier packet (0t cargo space)'}
                        </span>
                        <button
                          type="button"
                          disabled={!canAccept}
                          onClick={() => onAcceptContract(ctr)}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#0E0E10] disabled:text-zinc-400 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                        >
                          {!hasLicense && (
                            <Lock className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {!hasLicense
                              ? `Requires ${formatLicenseName(reqLicense)}`
                              : !hasCargoSpace
                              ? `Need ${needsCargoSpace}t Hold`
                              : !hasBerths
                              ? `Need ${needsBerths} Berths`
                              : activeContracts.length >= 4
                              ? 'Charter Limit Reached'
                              : isAutoLoad
                              ? 'Load & Accept'
                              : 'Accept Charter'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
