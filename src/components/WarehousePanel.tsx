import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowDownToLine,
  ArrowUpFromLine,
  Layers,
  Navigation,
  Package,
  Search,
  X,
} from 'lucide-react';
import { COMMODITY_MAP } from '../data/commodities';
import {
  ComputedShipStats,
  getGalaxyWarehouseManifest,
  getWarehouseUsedTons,
  WAREHOUSE_TIERS,
} from '../engine/economyEngine';
import { formatSecurityLabel } from '../engine/galaxyGenerator';
import {
  GalaxyState,
  PlayerState,
  StarSystem,
} from '../types/game';
import { soundFX } from '../utils/sound';

interface WarehousePanelProps {
  galaxy: GalaxyState;
  system: StarSystem;
  player: PlayerState;
  shipStats: ComputedShipStats;
  onRentWarehouse: (tierNumber: number) => void;
  onDepositWarehouse: (commodityId: string, quantity: number) => void;
  onWithdrawWarehouse: (commodityId: string, quantity: number) => void;
  onPlotSystem: (systemId: string) => void;
}

export const WarehousePanel: React.FC<WarehousePanelProps> = ({
  galaxy,
  system,
  player,
  shipStats,
  onRentWarehouse,
  onDepositWarehouse,
  onWithdrawWarehouse,
  onPlotSystem,
}) => {
  const [showManifestModal, setShowManifestModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [depositFilter, setDepositFilter] = useState('');
  const [withdrawFilter, setWithdrawFilter] = useState('');
  const [transferQuantities, setTransferQuantities] = useState<Record<string, number>>({});

  const warehouse = player.warehouses?.[system.id];
  const usedTons = useMemo(() => getWarehouseUsedTons(warehouse), [warehouse]);
  const capacityTons = warehouse?.capacityTons ?? 0;
  const freeWarehouseSpace = Math.max(0, capacityTons - usedTons);
  const freeCargoSpace = Math.max(0, shipStats.cargoCapacity - shipStats.cargoUsed);

  // Total valuation of locally stored goods
  const localValuation = useMemo(() => {
    if (!warehouse?.items) return 0;
    return Object.entries(warehouse.items).reduce((sum, [cid, item]) => {
      const price = system.market[cid]?.price ?? COMMODITY_MAP[cid]?.basePrice ?? 100;
      return sum + item.quantity * price;
    }, 0);
  }, [warehouse, system]);

  const galaxyManifest = useMemo(
    () => getGalaxyWarehouseManifest(player, galaxy),
    [player, galaxy]
  );

  const totalGalaxyValuation = useMemo(
    () => galaxyManifest.reduce((sum, entry) => sum + entry.totalValuation, 0),
    [galaxyManifest]
  );

  const totalGalaxyUpkeep = useMemo(
    () => galaxyManifest.reduce((sum, entry) => sum + entry.dailyUpkeep, 0),
    [galaxyManifest]
  );

  // Ship hold items eligible for deposit
  const holdItems = useMemo(() => {
    const q = depositFilter.trim().toLowerCase();
    const items = Object.values(player.ship.cargo).filter((item) => item.quantity > 0);
    return items.filter((item) => {
      const def = COMMODITY_MAP[item.commodityId];
      if (!def) return false;
      if (q && !def.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [player.ship.cargo, depositFilter]);

  // Warehouse stored items eligible for withdrawal
  const storedItems = useMemo(() => {
    if (!warehouse?.items) return [];
    const q = withdrawFilter.trim().toLowerCase();
    const items = Object.values(warehouse.items).filter((item) => item.quantity > 0);
    return items.filter((item) => {
      const def = COMMODITY_MAP[item.commodityId];
      if (!def) return false;
      if (q && !def.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [warehouse, withdrawFilter]);

  const getQty = (id: string, max: number) => {
    const val = transferQuantities[id];
    if (val === undefined) return Math.min(max, 5);
    return Math.min(max, Math.max(1, val));
  };

  const setQty = (id: string, val: number, max: number) => {
    const clamped = Math.min(max, Math.max(1, val));
    setTransferQuantities((prev) => ({ ...prev, [id]: clamped }));
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-hidden">
      {/* Top Banner: Status & Manifest Button */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-5 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-[12px] bg-[#070E18] border border-cyan-500/25 text-amber-400">
            <Archive className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-zinc-400">
              {system.name} Orbital Logistics · Port Authority
            </div>
            <h2
              className="text-xl font-bold text-zinc-100"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {warehouse
                ? `Starport Locker Bay (${usedTons} / ${capacityTons}t)`
                : 'Starport Locker Leasing'}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {galaxyManifest.length > 0 && (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowManifestModal(true);
              }}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#070E18] border border-cyan-500/30 text-cyan-100 hover:text-amber-300 hover:border-cyan-400/60 transition-colors flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>Galaxy Stockpile Manifest ({galaxyManifest.length})</span>
            </button>
          )}

          {warehouse && capacityTons < 500 && (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setShowUpgradeModal(true);
              }}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-400/15 border border-amber-400/50 text-amber-300 hover:bg-amber-400/25 transition-colors"
            >
              Expand Locker Bay
            </button>
          )}
        </div>
      </div>

      {/* Main Area: Rented Storage View OR Lease Proposal */}
      {!warehouse ? (
        <div className="flex-1 min-h-0 overflow-y-auto bg-[#040810] border border-cyan-500/30 rounded-[12px] p-5 lg:p-7 flex flex-col justify-center shadow-[0_0_24px_rgba(6,182,212,0.08)]">
          <div className="max-w-3xl mx-auto w-full space-y-6">
            <div className="text-center space-y-2">
              <span className="text-xs font-mono uppercase tracking-wider text-amber-400">
                Logistics Infrastructure
              </span>
              <h3
                className="text-2xl font-bold text-zinc-100"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Secure Starport Storage Lockers
              </h3>
              <p className="text-sm text-zinc-400 max-w-xl mx-auto leading-relaxed">
                Lease dedicated, climate-controlled surface and orbital vault space at {system.name}.
                Stockpile mined minerals, stage manufacturing inputs, and hold speculative goods
                safe from hyperlane risks and customs sweeps.
              </p>
            </div>

            {/* Tier Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {WAREHOUSE_TIERS.map((tier) => {
                const canAfford = player.credits >= tier.leaseCost;
                return (
                  <div
                    key={tier.tier}
                    className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] p-4 flex flex-col justify-between hover:border-cyan-400/55 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Tier {tier.tier}</span>
                        <span className="font-mono tabular-nums text-zinc-300 font-semibold">
                          {tier.capacityTons}t
                        </span>
                      </div>
                      <div className="text-base font-bold text-zinc-100">{tier.label}</div>
                      <div className="text-xs text-zinc-400 space-y-1 pt-2 border-t border-cyan-500/20">
                        <div className="flex justify-between font-mono tabular-nums">
                          <span>Initial Lease:</span>
                          <span className="text-amber-300 font-semibold">
                            {tier.leaseCost.toLocaleString()} cr
                          </span>
                        </div>
                        <div className="flex justify-between font-mono tabular-nums">
                          <span>Daily Upkeep:</span>
                          <span className="text-zinc-300">{tier.dailyUpkeep} cr/d</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onRentWarehouse(tier.tier)}
                      className="mt-4 w-full py-2 px-3 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                      {canAfford ? 'Lease Locker Bay' : 'Insufficient Credits'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="text-center text-xs text-zinc-500 font-mono tabular-nums">
              Credits Available: {player.credits.toLocaleString()} cr · Upkeep billed daily during
              system transit
            </div>
          </div>
        </div>
      ) : (
        /* Rented Storage: Dual Logistics Desk */
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Column 1: Ship Hold -> Deposit */}
          <div className="bg-[#040810] border border-cyan-500/30 rounded-[12px] overflow-hidden flex flex-col min-h-0 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
            {/* Header */}
            <div className="px-4 py-3 bg-[#070E18] border-b border-cyan-500/20 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold text-zinc-200">Ship Cargo Hold</span>
                <span className="text-xs font-mono tabular-nums text-zinc-400">
                  ({shipStats.cargoUsed} / {shipStats.cargoCapacity}t)
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                {freeCargoSpace}t open hold
              </span>
            </div>

            {/* Filter */}
            <div className="p-3 border-b border-cyan-500/20 bg-[#070E18]/60">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={depositFilter}
                  onChange={(e) => setDepositFilter(e.target.value)}
                  placeholder="Filter ship cargo..."
                  className="w-full pl-8 pr-3 py-1 text-xs bg-[#040810] border border-cyan-500/25 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {/* List */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {holdItems.map((item) => {
                const def = COMMODITY_MAP[item.commodityId];
                if (!def) return null;
                const maxTransfer = Math.min(item.quantity, freeWarehouseSpace);
                const currentQty = getQty(item.commodityId, maxTransfer);

                return (
                  <div
                    key={`hold_${item.commodityId}`}
                    className="p-3 rounded-lg bg-[#070E18] border border-cyan-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">{def.name}</div>
                      <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                        <span>{def.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-amber-300 font-medium">
                          {item.quantity}t in hold
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-zinc-500">
                          Cost {Math.round(item.avgCost)} cr
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {/* Amount controls */}
                      <div className="flex items-center gap-1 bg-[#040810] border border-cyan-500/25 rounded-md p-0.5 text-xs font-mono tabular-nums">
                        <button
                          type="button"
                          disabled={currentQty <= 1}
                          onClick={() => setQty(item.commodityId, currentQty - 5, maxTransfer)}
                          className="px-1.5 py-0.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-30"
                        >
                          -5
                        </button>
                        <span className="px-2 font-semibold text-zinc-100 w-8 text-center">
                          {currentQty}
                        </span>
                        <button
                          type="button"
                          disabled={currentQty >= maxTransfer}
                          onClick={() => setQty(item.commodityId, currentQty + 5, maxTransfer)}
                          className="px-1.5 py-0.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-30"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => setQty(item.commodityId, maxTransfer, maxTransfer)}
                          className="px-1.5 py-0.5 text-[10px] text-amber-400 hover:text-amber-300 font-sans font-medium"
                        >
                          Max
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={freeWarehouseSpace <= 0 || maxTransfer <= 0}
                        onClick={() => onDepositWarehouse(item.commodityId, currentQty)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-400/15 border border-amber-400/50 text-amber-300 hover:bg-amber-400/25 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      >
                        <ArrowDownToLine className="w-3.5 h-3.5" />
                        <span>Deposit</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {holdItems.length === 0 && (
                <div className="py-8 text-center text-xs text-zinc-500">
                  No commodities in ship hold to deposit.
                </div>
              )}
            </div>
          </div>

          {/* Column 2: Starport Locker -> Withdraw */}
          <div className="bg-[#040810] border border-cyan-500/30 rounded-[12px] overflow-hidden flex flex-col min-h-0 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
            {/* Header */}
            <div className="px-4 py-3 bg-[#070E18] border-b border-cyan-500/20 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Archive className="w-4 h-4 text-teal-400" />
                <span className="text-xs font-bold text-zinc-200">
                  Starport Warehouse Bay
                </span>
                <span className="text-xs font-mono tabular-nums text-zinc-400">
                  ({usedTons} / {capacityTons}t)
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-zinc-400 flex items-center gap-2">
                <span>{freeWarehouseSpace}t bay space</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 font-semibold">
                  Valuation: {localValuation.toLocaleString()} cr
                </span>
              </div>
            </div>

            {/* Filter */}
            <div className="p-3 border-b border-cyan-500/20 bg-[#070E18]/60">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={withdrawFilter}
                  onChange={(e) => setWithdrawFilter(e.target.value)}
                  placeholder="Filter stored commodities..."
                  className="w-full pl-8 pr-3 py-1 text-xs bg-[#040810] border border-cyan-500/25 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {/* List */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
              {storedItems.map((item) => {
                const def = COMMODITY_MAP[item.commodityId];
                if (!def) return null;
                const localPrice =
                  system.market[item.commodityId]?.price ?? def.basePrice;
                const maxTransfer = Math.min(item.quantity, freeCargoSpace);
                const currentQty = getQty(item.commodityId, maxTransfer);

                return (
                  <div
                    key={`stored_${item.commodityId}`}
                    className="p-3 rounded-lg bg-[#070E18] border border-cyan-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">{def.name}</div>
                      <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                        <span>{def.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-teal-300 font-medium">
                          {item.quantity}t stored
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-zinc-400">
                          Local {localPrice.toLocaleString()} cr
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {/* Amount controls */}
                      <div className="flex items-center gap-1 bg-[#040810] border border-cyan-500/25 rounded-md p-0.5 text-xs font-mono tabular-nums">
                        <button
                          type="button"
                          disabled={currentQty <= 1}
                          onClick={() => setQty(item.commodityId, currentQty - 5, maxTransfer)}
                          className="px-1.5 py-0.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-30"
                        >
                          -5
                        </button>
                        <span className="px-2 font-semibold text-zinc-100 w-8 text-center">
                          {currentQty}
                        </span>
                        <button
                          type="button"
                          disabled={currentQty >= maxTransfer}
                          onClick={() => setQty(item.commodityId, currentQty + 5, maxTransfer)}
                          className="px-1.5 py-0.5 text-zinc-400 hover:text-zinc-100 disabled:opacity-30"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() => setQty(item.commodityId, maxTransfer, maxTransfer)}
                          className="px-1.5 py-0.5 text-[10px] text-teal-400 hover:text-teal-300 font-sans font-medium"
                        >
                          Max
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={freeCargoSpace <= 0 || maxTransfer <= 0}
                        onClick={() => onWithdrawWarehouse(item.commodityId, currentQty)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-teal-400/15 border border-teal-400/50 text-teal-300 hover:bg-teal-400/25 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      >
                        <ArrowUpFromLine className="w-3.5 h-3.5" />
                        <span>Withdraw</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {storedItems.length === 0 && (
                <div className="py-8 text-center text-xs text-zinc-500">
                  No commodities stored in this starport locker.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upgrade Locker Modal */}
      {showUpgradeModal && warehouse && (
        <div className="fixed inset-0 z-50 bg-[#03070E]/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-xl w-full bg-[#040810] border border-cyan-500/35 rounded-[16px] p-6 space-y-5 shadow-[0_0_32px_rgba(6,182,212,0.18)]">
            <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                  Starport Expansion
                </span>
                <h3
                  className="text-lg font-bold text-zinc-100"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Expand Locker Capacity at {system.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="p-1 rounded text-zinc-400 hover:text-cyan-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Upgrade your current {capacityTons}t locker to a larger tier. Previous lease value
              is partially credited toward your expansion.
            </p>

            <div className="space-y-2.5">
              {WAREHOUSE_TIERS.filter((t) => t.capacityTons > capacityTons).map((tier) => {
                const upgradeCredit = Math.floor(capacityTons * 12);
                const netCost = Math.max(0, tier.leaseCost - upgradeCredit);
                const canAfford = player.credits >= netCost;

                return (
                  <div
                    key={`upg_${tier.tier}`}
                    className="p-3.5 rounded-lg bg-[#070E18] border border-cyan-500/25 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-zinc-100">{tier.label}</div>
                      <div className="text-xs text-zinc-400 font-mono tabular-nums mt-0.5">
                        +{tier.capacityTons - capacityTons}t capacity · Upkeep {tier.dailyUpkeep}{' '}
                        cr/d
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono tabular-nums text-xs">
                        <div className="font-bold text-amber-300">
                          {netCost.toLocaleString()} cr
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          -{upgradeCredit} cr credit
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          onRentWarehouse(tier.tier);
                          setShowUpgradeModal(false);
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:opacity-30 transition-colors"
                      >
                        Upgrade
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Galaxy-Wide Stockpile Manifest Modal */}
      {showManifestModal && (
        <div className="fixed inset-0 z-50 bg-[#03070E]/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-4xl w-full max-h-[85vh] bg-[#040810] border border-cyan-500/35 rounded-[16px] flex flex-col shadow-[0_0_32px_rgba(6,182,212,0.18)] overflow-hidden">
            {/* Header */}
            <div className="p-5 bg-[#070E18] border-b border-cyan-500/20 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
                  Interstellar Logistics
                </span>
                <h3
                  className="text-xl font-bold text-zinc-100 mt-0.5"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Galaxy-Wide Stockpile Manifest
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowManifestModal(false)}
                className="p-1 rounded text-zinc-400 hover:text-cyan-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Overall Totals Ribbon */}
            <div className="px-5 py-3 bg-[#040810] border-b border-cyan-500/20 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums text-center">
              <div>
                <div className="text-zinc-400 text-[11px]">Leased Ports</div>
                <div className="text-zinc-100 font-bold text-sm mt-0.5">
                  {galaxyManifest.length} starports
                </div>
              </div>
              <div>
                <div className="text-zinc-400 text-[11px]">Stored Volume</div>
                <div className="text-zinc-100 font-bold text-sm mt-0.5">
                  {galaxyManifest.reduce((s, e) => s + e.usedTons, 0)}t
                </div>
              </div>
              <div>
                <div className="text-zinc-400 text-[11px]">Daily Upkeep</div>
                <div className="text-amber-400 font-bold text-sm mt-0.5">
                  {totalGalaxyUpkeep.toLocaleString()} cr/d
                </div>
              </div>
              <div>
                <div className="text-zinc-400 text-[11px]">Total Asset Value</div>
                <div className="text-emerald-400 font-bold text-sm mt-0.5">
                  {totalGalaxyValuation.toLocaleString()} cr
                </div>
              </div>
            </div>

            {/* List of Starports */}
            <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
              {galaxyManifest.map((entry) => {
                const isCurrent = entry.systemId === system.id;
                return (
                  <div
                    key={entry.systemId}
                    className="p-4 rounded-xl bg-[#070E18] border border-cyan-500/25 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-cyan-500/20 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-zinc-100 text-sm">
                          {entry.systemName}
                        </span>
                        {isCurrent ? (
                          <span className="text-[11px] px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 font-medium">
                            Current Port
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-500 font-mono">
                            {entry.economy} · {formatSecurityLabel(entry.security)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
                        <span className="text-zinc-300">
                          {entry.usedTons} / {entry.capacityTons}t used
                        </span>
                        <span aria-hidden="true" className="text-zinc-600">·</span>
                        <span className="text-emerald-400 font-semibold">
                          Valuation: {entry.totalValuation.toLocaleString()} cr
                        </span>

                        {!isCurrent && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playClick();
                              setShowManifestModal(false);
                              onPlotSystem(entry.systemId);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-[#040810] border border-cyan-500/30 text-amber-300 hover:border-cyan-400/60"
                          >
                            <Navigation className="w-3 h-3" />
                            <span>Plot Course</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Stored goods inside this port */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {entry.items.map((it) => (
                        <div
                          key={`${entry.systemId}_${it.commodityId}`}
                          className="p-2.5 rounded-lg bg-[#040810] border border-cyan-500/20 text-xs flex items-center justify-between font-mono tabular-nums"
                        >
                          <div>
                            <div className="font-semibold text-zinc-100">{it.name}</div>
                            <div className="text-[10px] text-zinc-500">
                              Cost {it.avgCost} cr · Local {it.currentLocalPrice} cr
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-amber-300">{it.quantity}t</div>
                            <div className="text-[10px] text-emerald-400">
                              {it.valuation.toLocaleString()} cr
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
