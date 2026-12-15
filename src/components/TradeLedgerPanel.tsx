import React, { useMemo, useState } from 'react';
import {
  Search,
  Navigation,
  Lock,
  Wrench,
  Fuel,
  ShieldCheck,
  ShieldAlert,
  Skull,
} from 'lucide-react';
import { COMMODITIES, COMMODITY_MAP } from '../data/commodities';
import {
  calculateTradeRoutes,
  ComputedShipStats,
  getShipStats,
} from '../engine/economyEngine';
import {
  CommodityClass,
  GalaxyState,
  PlayerState,
  SecurityLevel,
} from '../types/game';
import { formatGameDateWithDay } from '../utils/date';
import { soundFX } from '../utils/sound';

interface TradeLedgerPanelProps {
  galaxy: GalaxyState;
  player: PlayerState;
  hasTradeLedger: boolean;
  shipStats?: ComputedShipStats;
  onPlotSystem: (systemId: string) => void;
  onOpenShipyard: () => void;
  embedded?: boolean;
}

type LedgerMode = 'arbitrage' | 'routes';
type RouteSortOption = 'netProfit' | 'profitPerDay' | 'profitPerTon' | 'distance';

const CLASS_FILTERS: ('All' | CommodityClass)[] = [
  'All',
  'Raw Materials',
  'Refined Goods',
  'Industrial',
  'Consumer & Agri',
  'High-Tech & Luxury',
];

export const TradeLedgerPanel: React.FC<TradeLedgerPanelProps> = ({
  galaxy,
  player,
  hasTradeLedger,
  shipStats: passedShipStats,
  onPlotSystem,
  onOpenShipyard,
  embedded = false,
}) => {
  const [activeMode, setActiveMode] = useState<LedgerMode>('routes');
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<'All' | CommodityClass>('All');
  const [securityFilter, setSecurityFilter] = useState<SecurityLevel | 'All'>('All');
  const [maxJumpsFilter, setMaxJumpsFilter] = useState<number>(0); // 0 = Any
  const [customCargoVolume, setCustomCargoVolume] = useState<string>('');
  const [routeSort, setRouteSort] = useState<RouteSortOption>('netProfit');

  const currentSys = galaxy.systems[player.currentSystemId];
  const currentMarket = currentSys?.market ?? {};
  const activeShipStats = useMemo(
    () => passedShipStats ?? getShipStats(player.ship, player.activeContracts),
    [passedShipStats, player.ship, player.activeContracts]
  );

  // Compute best direct arbitrage opportunities
  const arbitrageRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows: {
      commodityId: string;
      commodityName: string;
      category: CommodityClass;
      buyPrice: number;
      localStock: number;
      bestSellSystemId: string;
      bestSellSystemName: string;
      bestSellPrice: number;
      sellIntelDay: number;
      profitPerTon: number;
    }[] = [];

    for (const comm of COMMODITIES) {
      if (!comm.legal) continue;
      if (q && !comm.name.toLowerCase().includes(q)) continue;
      if (classFilter !== 'All' && comm.category !== classFilter) continue;

      const local = currentMarket[comm.id];
      if (!local) continue;

      const localBuyPrice = local.price;
      const localSellPrice = local.price;

      let bestSysId = player.currentSystemId;
      let bestPrice = localSellPrice;
      let bestDay = galaxy.day;

      for (const [sysId, snap] of Object.entries(player.intelCache)) {
        if (sysId === player.currentSystemId) continue;
        const p = snap.prices[comm.id];
        if (p === undefined) continue;
        if (p > bestPrice) {
          bestPrice = p;
          bestSysId = sysId;
          bestDay = snap.day;
        }
      }

      const profit = bestPrice - localBuyPrice;
      if (bestSysId !== player.currentSystemId && profit > 0) {
        rows.push({
          commodityId: comm.id,
          commodityName: comm.name,
          category: comm.category,
          buyPrice: localBuyPrice,
          localStock: local.stock,
          bestSellSystemId: bestSysId,
          bestSellSystemName: galaxy.systems[bestSysId]?.name ?? 'Unknown',
          bestSellPrice: bestPrice,
          sellIntelDay: bestDay,
          profitPerTon: profit,
        });
      }
    }

    return rows.sort((a, b) => b.profitPerTon - a.profitPerTon);
  }, [searchQuery, classFilter, currentMarket, player.intelCache, player.currentSystemId, galaxy]);

  // Compute comprehensive routes with fuel expense and net revenue
  const calculatedRoutes = useMemo(() => {
    const parsedCap = Number(customCargoVolume);
    const customCapacityTons =
      Number.isFinite(parsedCap) && parsedCap > 0 ? Math.floor(parsedCap) : undefined;

    const rawRoutes = calculateTradeRoutes(galaxy, player, activeShipStats, player.currentSystemId, {
      securityFilter,
      maxJumps: maxJumpsFilter > 0 ? maxJumpsFilter : undefined,
      commodityFilter: classFilter === 'All' ? undefined : classFilter,
      customCapacityTons,
    });

    const q = searchQuery.trim().toLowerCase();
    const filtered = rawRoutes.filter((r) => {
      if (q && !r.commodityName.toLowerCase().includes(q) && !r.sellSystemName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (routeSort === 'netProfit') return b.netProfit - a.netProfit;
      if (routeSort === 'profitPerDay') return b.profitPerDay - a.profitPerDay;
      if (routeSort === 'profitPerTon') return b.profitPerTon - a.profitPerTon;
      if (routeSort === 'distance') return a.distance - b.distance;
      return 0;
    });
  }, [
    galaxy,
    player,
    activeShipStats,
    securityFilter,
    maxJumpsFilter,
    customCargoVolume,
    classFilter,
    searchQuery,
    routeSort,
  ]);

  const scannedCount = Object.keys(player.intelCache).length;

  if (!hasTradeLedger) {
    return (
      <div
        className={
          embedded
            ? 'py-10 flex items-center justify-center'
            : 'flex-1 overflow-y-auto bg-transparent p-4 lg:p-6 flex items-center justify-center'
        }
      >
        <div className="max-w-lg w-full bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 space-y-4 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[12px] bg-[#070E18] border border-cyan-500/25 text-amber-400">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-zinc-400">Module Required</div>
              <h1
                className="text-xl font-bold text-zinc-50"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Galactic Trade Ledger Offline
              </h1>
            </div>
          </div>

          <p className="text-sm text-zinc-400 leading-relaxed">
            Install a <span className="text-zinc-200 font-medium">Trade Relay</span> at a
            Shipyard to unlock live cross-system arbitrage tracking, net profit route calculation,
            and fuel cost estimation across your indexed systems. Upgrade to a{' '}
            <span className="text-zinc-200 font-medium">Subspace Trade Relay</span> for
            extended multi-hop remote market scanning.
          </p>

          <div className="pt-2 flex items-center justify-between gap-3 border-t border-cyan-500/20">
            <span className="text-xs font-mono text-zinc-500 tabular-nums">
              {scannedCount} / {galaxy.systemOrder.length} systems charted
            </span>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onOpenShipyard();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Visit Shipyard</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? 'flex-1 min-h-0 flex flex-col overflow-hidden'
          : 'flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent p-4 lg:p-6'
      }
    >
      <div
        className={
          embedded
            ? 'flex-1 min-h-0 flex flex-col gap-4'
            : 'max-w-[1360px] w-full mx-auto flex-1 min-h-0 flex flex-col gap-5'
        }
      >
        {/* Header & Mode Switch */}
        <div className="shrink-0 border-b border-cyan-500/25 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-xs text-zinc-400">
              Origin: {galaxy.systems[player.currentSystemId]?.name} · {scannedCount} /{' '}
              {galaxy.systemOrder.length} Systems Indexed
            </div>
            <h1
              className="text-2xl font-bold text-zinc-50 mt-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Mercantile Ledger & Route Optimizer
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#040810] border border-cyan-500/30 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveMode('routes');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeMode === 'routes'
                    ? 'bg-[#081322] text-amber-300 border border-cyan-400/45'
                    : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                }`}
              >
                Route Profit Calculator
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveMode('arbitrage');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeMode === 'arbitrage'
                    ? 'bg-[#081322] text-amber-300 border border-cyan-400/45'
                    : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                }`}
              >
                Arbitrage Spreads
              </button>
            </div>
          </div>
        </div>

        {/* Filter & Control Bar */}
        <div className="shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[12px] px-4 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search goods or systems..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#070E18] border border-cyan-500/25 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
              {CLASS_FILTERS.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setClassFilter(cls);
                  }}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    classFilter === cls
                      ? 'bg-[#081322] border border-cyan-400/45 text-cyan-100'
                      : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>

          {activeMode === 'routes' && (
            <div className="flex flex-wrap items-center gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-cyan-500/20">
              {/* Custom Cargo Simulation Input */}
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <span className="shrink-0">Tons:</span>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={customCargoVolume}
                  onChange={(e) => setCustomCargoVolume(e.target.value)}
                  placeholder={`${
                    Math.max(0, activeShipStats.cargoCapacity - activeShipStats.cargoUsed) ||
                    activeShipStats.cargoCapacity
                  }t`}
                  aria-label="Simulate cargo tonnage"
                  className="w-16 bg-[#070E18] border border-cyan-500/25 text-zinc-100 placeholder:text-zinc-500 text-xs font-mono tabular-nums rounded px-2 py-1 focus:outline-none focus:border-cyan-400"
                />
              </div>

              {/* Max Jumps Filter */}
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <span className="shrink-0">Range:</span>
                <select
                  value={maxJumpsFilter}
                  onChange={(e) => {
                    soundFX.playClick();
                    setMaxJumpsFilter(Number(e.target.value));
                  }}
                  className="bg-[#070E18] border border-cyan-500/25 text-zinc-200 text-xs rounded px-2 py-1 focus:outline-none focus:border-cyan-400"
                >
                  <option value={0}>Any Jumps</option>
                  <option value={1}>1 Jump</option>
                  <option value={2}>Up to 2 Jumps</option>
                  <option value={3}>Up to 3 Jumps</option>
                </select>
              </div>

              {/* Security Filter */}
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <span className="shrink-0">Security:</span>
                <select
                  value={securityFilter}
                  onChange={(e) => {
                    soundFX.playClick();
                    setSecurityFilter(e.target.value as SecurityLevel | 'All');
                  }}
                  className="bg-[#070E18] border border-cyan-500/25 text-zinc-200 text-xs rounded px-2 py-1 focus:outline-none focus:border-cyan-400"
                >
                  <option value="All">All Starports</option>
                  <option value="High Security">High Security Only</option>
                  <option value="Contested">Frontier Space</option>
                  <option value="Lawless">Lawless Ports</option>
                </select>
              </div>

              {/* Sort selector */}
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <span className="shrink-0">Sort By:</span>
                <select
                  value={routeSort}
                  onChange={(e) => {
                    soundFX.playClick();
                    setRouteSort(e.target.value as RouteSortOption);
                  }}
                  className="bg-[#070E18] border border-cyan-500/25 text-zinc-200 text-xs rounded px-2 py-1 focus:outline-none focus:border-cyan-400"
                >
                  <option value="netProfit">Highest Net Profit</option>
                  <option value="profitPerDay">Profit / Travel Day</option>
                  <option value="profitPerTon">Profit / Ton</option>
                  <option value="distance">Shortest Distance</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Content View: Route Profit Calculator */}
        {activeMode === 'routes' && (
          <div className="flex-1 min-h-0 bg-[#040810] border border-cyan-500/30 rounded-[12px] overflow-hidden flex flex-col shadow-[0_0_24px_rgba(6,182,212,0.08)]">
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#070E18] z-10 shadow-[0_1px_0_0_rgba(6,182,212,0.22)]">
                  <tr className="text-[11px] font-medium text-zinc-400">
                    <th className="py-3 px-4">Trade Run & Commodity</th>
                    <th className="py-3 px-3">Destination</th>
                    <th className="py-3 px-3 text-right">Route & Fuel</th>
                    <th className="py-3 px-3 text-right">Capacity / Buy</th>
                    <th className="py-3 px-3 text-right">Gross Margin</th>
                    <th className="py-3 px-3 text-right">Net Profit</th>
                    <th className="py-3 px-4 text-right">Course</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-500/20 text-xs">
                  {calculatedRoutes.map((route, idx) => (
                    <tr
                      key={`${route.commodityId}_${route.sellSystemId}_${idx}`}
                      className="hover:bg-[#081322] transition-colors"
                    >
                      {/* Commodity */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-zinc-100 flex items-center gap-1.5">
                          <span>{route.commodityName}</span>
                        </div>
                        <div className="text-[11px] text-zinc-500 flex items-center gap-1.5 mt-0.5">
                          <span>{route.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Buy {route.buyPrice.toLocaleString()} cr
                          </span>
                        </div>
                      </td>

                      {/* Destination & Security */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-zinc-100 font-medium">
                            {route.sellSystemName}
                          </span>
                          <span
                            className={`px-1 py-0.2 rounded text-[9px] font-mono font-semibold ${
                              route.destinationAdmin === 'Core Republic'
                                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                            }`}
                          >
                            {route.destinationAdmin === 'Core Republic'
                              ? 'Republic Space'
                              : 'Frontier Space'}
                          </span>
                        </div>
                        <div className="text-[11px] flex items-center gap-1.5 mt-0.5">
                          {route.destinationSecurity === 'High Security' ? (
                            <span className="text-sky-400 flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" />
                              <span>High Security</span>
                            </span>
                          ) : route.destinationSecurity === 'Contested' ? (
                            <span className="text-amber-400 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" />
                              <span>Frontier Space</span>
                            </span>
                          ) : (
                            <span className="text-rose-400 flex items-center gap-1">
                              <Skull className="w-3 h-3" />
                              <span>Lawless</span>
                            </span>
                          )}
                          <span aria-hidden="true" className="text-zinc-600">·</span>
                          <span className="font-mono tabular-nums text-zinc-400">
                            Sell {route.sellPrice.toLocaleString()} cr
                          </span>
                        </div>
                      </td>

                      {/* Route distance & fuel costs */}
                      <td className="py-3.5 px-3 text-right">
                        <div className="font-mono tabular-nums text-zinc-200">
                          {route.distance} ly · {route.travelDays}d
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-amber-400/90 flex items-center justify-end gap-1 mt-0.5">
                          <Fuel className="w-3 h-3 shrink-0" />
                          <span>-{route.fuelCostCredits.toLocaleString()} cr fuel</span>
                        </div>
                      </td>

                      {/* Capacity volume */}
                      <td className="py-3.5 px-3 text-right">
                        <div className="font-mono tabular-nums text-zinc-200">
                          {route.capacityUsed}t volume
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-zinc-500 mt-0.5">
                          Cost: {route.totalPurchaseCost.toLocaleString()} cr
                        </div>
                      </td>

                      {/* Gross Margin & Taxes */}
                      <td className="py-3.5 px-3 text-right">
                        <div className="font-mono tabular-nums text-zinc-300">
                          +{route.totalGrossProfit.toLocaleString()} cr
                        </div>
                        <div className="text-[11px] font-mono tabular-nums mt-0.5">
                          {(route.salesTaxCredits ?? 0) > 0 ? (
                            <span className="text-amber-400/90">
                              -{(route.salesTaxCredits ?? 0).toLocaleString()} cr tax (
                              {Math.round((route.salesTaxRate ?? 0) * 100)}%)
                            </span>
                          ) : (
                            <span className="text-emerald-400/80">0% tax-free</span>
                          )}
                        </div>
                      </td>

                      {/* Net Profit & Profit per Day */}
                      <td className="py-3.5 px-3 text-right">
                        <div className="font-mono tabular-nums font-bold text-emerald-400 text-sm">
                          +{route.netProfit.toLocaleString()} cr
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-emerald-500/80 mt-0.5">
                          +{route.profitPerDay.toLocaleString()} cr/day
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playClick();
                            onPlotSystem(route.sellSystemId);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-400/10 border border-amber-400/30 text-amber-300 hover:bg-amber-400/20 hover:border-amber-400 transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>Plot Course</span>
                        </button>
                      </td>
                    </tr>
                  ))}

                  {calculatedRoutes.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-sm text-zinc-500">
                        No profitable net trade runs detected under active filters. Visit more
                        star systems to chart higher-yield trade corridors.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Content View: Classical Arbitrage Spreads */}
        {activeMode === 'arbitrage' && (
          <div className="flex-1 min-h-0 bg-[#040810] border border-cyan-500/30 rounded-[12px] overflow-hidden flex flex-col shadow-[0_0_24px_rgba(6,182,212,0.08)]">
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#070E18] z-10 shadow-[0_1px_0_0_rgba(6,182,212,0.22)]">
                  <tr className="text-[11px] font-medium text-zinc-400">
                    <th className="py-3 px-4">Commodity</th>
                    <th className="py-3 px-3 text-right">Local Buy</th>
                    <th className="py-3 px-3 text-right">Stock</th>
                    <th className="py-3 px-4">Best Known Buyer</th>
                    <th className="py-3 px-3 text-right">Sell Price</th>
                    <th className="py-3 px-3 text-right">Est. Profit / t</th>
                    <th className="py-3 px-4 text-right">Route</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-500/20 text-xs">
                  {arbitrageRows.map((row) => (
                    <tr
                      key={row.commodityId}
                      className="hover:bg-[#081322] transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-zinc-100">
                          {row.commodityName}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {COMMODITY_MAP[row.commodityId]?.category}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-200">
                        {row.buyPrice.toLocaleString()} cr
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-400">
                        {row.localStock}t
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-zinc-100 font-medium">
                          {row.bestSellSystemName}
                        </div>
                        <div className="text-[11px] text-zinc-500 font-mono tabular-nums">
                          Intel {formatGameDateWithDay(row.sellIntelDay)}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-200">
                        {row.bestSellPrice.toLocaleString()} cr
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-emerald-400">
                        +{row.profitPerTon.toLocaleString()} cr
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playClick();
                            onPlotSystem(row.bestSellSystemId);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#070E18] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 transition-colors"
                        >
                          <Navigation className="w-3.5 h-3.5 text-amber-400" />
                          <span>Plot Course</span>
                        </button>
                      </td>
                    </tr>
                  ))}

                  {arbitrageRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-zinc-500">
                        No profitable export spreads found from current intel. Visit more
                        star systems to expand your ledger.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
