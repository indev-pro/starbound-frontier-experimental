import React, { useMemo, useState } from 'react';
import { Fuel, Shield, Wrench, Check } from 'lucide-react';
import {
  MODULE_TRANSFER_FEE,
  SHIP_CLASSES,
  SHIP_UPGRADES,
} from '../data/commodities';
import {
  ComputedShipStats,
  getFuelUnitCost,
  REPAIR_COST_PER_POINT,
} from '../engine/economyEngine';
import { formatSecurityLabel } from '../engine/galaxyGenerator';
import { PlayerState, StarSystem } from '../types/game';
import { soundFX } from '../utils/sound';

interface ShipyardPanelProps {
  system: StarSystem;
  player: PlayerState;
  shipStats: ComputedShipStats;
  onRefuel: (amount: number, cost: number) => void;
  onRepair: (amount: number, cost: number) => void;
  onBuyUpgrade: (upgradeId: string) => void;
  onBuyShip: (shipClassId: string, transferUpgradeIds: string[], customName?: string) => void;
  onToggleStealth?: () => void;
}

export const ShipyardPanel: React.FC<ShipyardPanelProps> = ({
  system,
  player,
  shipStats,
  onRefuel,
  onRepair,
  onBuyUpgrade,
  onBuyShip,
  onToggleStealth,
}) => {
  const fuelNeeded = Math.max(0, shipStats.maxFuel - player.ship.fuel);
  const fuelPricePerUnit = getFuelUnitCost(system);
  const affordableFuel = Math.min(
    fuelNeeded,
    Math.floor(player.credits / fuelPricePerUnit)
  );

  const hullDamage = Math.max(0, shipStats.maxHull - player.ship.hull);
  const repairCostPerPoint = REPAIR_COST_PER_POINT;
  const affordableRepair = Math.min(
    hullDamage,
    Math.floor(player.credits / repairCostPerPoint)
  );

  const currentShipDef =
    SHIP_CLASSES.find((s) => s.id === player.ship.classId) ?? SHIP_CLASSES[0];
  const tradeInValue = Math.round(currentShipDef.baseCost * 0.65);

  const [rawTransferIds, setRawTransferIds] = useState<string[]>([]);
  const [shipNames, setShipNames] = useState<Record<string, string>>({});
  const selectedTransferIds = useMemo(
    () => rawTransferIds.filter((id) => player.ship.upgrades.includes(id)),
    [rawTransferIds, player.ship.upgrades]
  );

  const toggleTransferModule = (upgradeId: string) => {
    soundFX.playClick();
    setRawTransferIds((prev) =>
      prev.includes(upgradeId)
        ? prev.filter((id) => id !== upgradeId)
        : [...prev, upgradeId]
    );
  };

  const transferFee = selectedTransferIds.length * MODULE_TRANSFER_FEE;

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#03070E] p-4 lg:p-6">
      <div className="max-w-[1320px] w-full mx-auto flex-1 min-h-0 flex flex-col gap-4">
        {/* Header */}
        <div className="shrink-0 border-b border-cyan-500/25 pb-3.5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-1.5">
              <span>{system.name}</span>
              <span aria-hidden="true">·</span>
              <span>{system.hasShipyard ? 'Full Drydock Facilities' : 'Basic Docking Pad'}</span>
              <span aria-hidden="true">·</span>
              <span>{formatSecurityLabel(system.security)}</span>
            </div>
            <h1
              className="text-2xl font-bold text-zinc-50 mt-0.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Shipyard &amp; Outfitting
            </h1>
          </div>
          <div className="text-xs font-mono tabular-nums text-zinc-400">
            Upgrade Slots Used: {player.ship.upgrades.length} / {shipStats.upgradeSlots}
          </div>
        </div>

        {/* Active Vessel Status & Maintenance Row */}
        <div className="shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Current Ship Summary */}
          <div className="lg:col-span-6 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 flex items-center gap-4 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
            <div className="w-20 h-20 rounded-[12px] bg-[#070E18] border border-cyan-500/25 shrink-0 overflow-hidden flex items-center justify-center">
              {shipStats.imagePath && (
                <img
                  src={shipStats.imagePath}
                  alt={shipStats.shipClassName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div>
                <div className="text-xs text-zinc-400">{shipStats.role}</div>
                <h2
                  className="text-base font-semibold text-zinc-100 truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {player.ship.customName} ({shipStats.shipClassName})
                </h2>
              </div>
              <div className="grid grid-cols-4 gap-3 text-xs font-mono tabular-nums pt-1">
                <div>
                  <div className="text-zinc-500 font-sans">Cargo</div>
                  <div className="text-zinc-100 font-semibold">
                    {shipStats.cargoUsed}/{shipStats.cargoCapacity}t
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500 font-sans">Shields</div>
                  <div className="text-cyan-300 font-semibold">
                    {shipStats.maxShields}
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500 font-sans">Engine</div>
                  <div className="text-zinc-100 font-semibold">
                    {shipStats.enginePower}
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500 font-sans">Firepower</div>
                  <div className="text-zinc-100 font-semibold">
                    {shipStats.firepower}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Fuel & Hull Maintenance */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 flex flex-col justify-between gap-3 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
              <div>
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                    <Fuel className="w-4 h-4 text-amber-400" />
                    Reactor Fuel
                  </span>
                  <span className="font-mono tabular-nums">
                    {fuelPricePerUnit} cr / unit
                  </span>
                </div>
                <div className="text-lg font-mono font-semibold text-zinc-100 tabular-nums mt-1.5">
                  {player.ship.fuel} / {shipStats.maxFuel}
                </div>
              </div>
              <button
                type="button"
                disabled={fuelNeeded === 0 || affordableFuel === 0}
                onClick={() => {
                  soundFX.playTrade();
                  onRefuel(
                    affordableFuel,
                    affordableFuel * fuelPricePerUnit
                  );
                }}
                className="w-full px-4 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed transition-colors"
              >
                {fuelNeeded === 0
                  ? 'Tank Full'
                  : `Refuel +${affordableFuel} (${(
                      affordableFuel * fuelPricePerUnit
                    ).toLocaleString()} cr)`}
              </button>
            </div>

            <div className="bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 flex flex-col justify-between gap-3 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
              <div>
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                    <Shield className="w-4 h-4 text-emerald-400" />
                    Hull Integrity
                  </span>
                  <span className="font-mono tabular-nums">
                    {repairCostPerPoint} cr / pt
                  </span>
                </div>
                <div className="text-lg font-mono font-semibold text-zinc-100 tabular-nums mt-1.5">
                  {player.ship.hull} / {shipStats.maxHull}
                </div>
              </div>
              <button
                type="button"
                disabled={hullDamage === 0 || affordableRepair === 0}
                onClick={() => {
                  soundFX.playTrade();
                  onRepair(
                    affordableRepair,
                    affordableRepair * repairCostPerPoint
                  );
                }}
                className="w-full px-4 py-2 text-xs font-semibold rounded-lg bg-[#070E18] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {hullDamage === 0
                  ? 'Hull Intact'
                  : `Repair +${affordableRepair} (${(
                      affordableRepair * repairCostPerPoint
                    ).toLocaleString()} cr)`}
              </button>
            </div>
          </div>
        </div>

        {/* Drydock Notice if not a full shipyard */}
        {!system.hasShipyard ? (
          <div className="bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 text-sm text-zinc-400 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
            {system.name} lies on the Outer Rim far beyond Republic territory—the Republic does not operate drydock shipyards or bank branches out here, leaving only a basic orbital fueling and hull-patch pad. Return to Republic Space in the central sectors to buy ships or install modular upgrades.
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-5">
            {/* Modular Ship Upgrades Scroll Box */}
            <section className="lg:col-span-5 flex flex-col min-h-0 gap-2.5">
              <div className="shrink-0 flex items-center justify-between">
                <h2
                  className="text-base font-semibold text-zinc-100 inline-flex items-center gap-2"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  <Wrench className="w-4 h-4 text-amber-400" />
                  <span>Modular Upgrades</span>
                </h2>
                <span className="text-xs text-zinc-400 font-mono tabular-nums">
                  {shipStats.upgradeSlots - player.ship.upgrades.length} slot(s) open
                </span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 space-y-2.5 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
                {SHIP_UPGRADES.map((upg) => {
                  const installed = player.ship.upgrades.includes(upg.id);
                  const slotsFull =
                    player.ship.upgrades.length >= shipStats.upgradeSlots;
                  const effectiveCost = upg.cost;
                  const canAfford = player.credits >= effectiveCost;

                  return (
                    <div
                      key={upg.id}
                      className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-zinc-100">
                            {upg.name}
                          </h3>
                          <span className="text-xs font-mono text-amber-400 tabular-nums">
                            {effectiveCost.toLocaleString()} cr
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                          {upg.description}
                        </p>
                      </div>

                      {installed ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                            <Check className="w-3.5 h-3.5" />
                            <span>Installed</span>
                          </div>
                          {upg.stealthMode && onToggleStealth && (
                            <button
                              type="button"
                              onClick={onToggleStealth}
                              className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors ${
                                shipStats.stealthActive && shipStats.stealthMode === upg.stealthMode
                                  ? 'bg-[#040810] border-emerald-400 text-emerald-300'
                                  : 'bg-[#040810] border-cyan-500/25 text-zinc-300 hover:border-cyan-400/55'
                              }`}
                            >
                              {shipStats.stealthActive && shipStats.stealthMode === upg.stealthMode
                                ? 'Active (Toggle)'
                                : shipStats.stealthMode === upg.stealthMode
                                ? 'Standby (Toggle)'
                                : 'Superseded by Cloak'}
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={slotsFull || !canAfford}
                          onClick={() => onBuyUpgrade(upg.id)}
                          className="w-full px-3 py-2 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          {slotsFull
                            ? 'No Open Slots'
                            : !canAfford
                            ? 'Insufficient Credits'
                            : 'Install Module'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Vessel Brokerage Scroll Box */}
            <section className="lg:col-span-7 flex flex-col min-h-0 gap-2.5">
              <div className="shrink-0 flex items-center justify-between">
                <h2
                  className="text-base font-semibold text-zinc-100"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Vessel Brokerage
                </h2>
                <span className="text-xs text-zinc-400 font-mono tabular-nums">
                  Current Hull Trade-In: {tradeInValue.toLocaleString()} cr
                </span>
              </div>

              {player.ship.upgrades.length > 0 && (
                <div className="shrink-0 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 space-y-2 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">
                        Optional Module Transfer ({MODULE_TRANSFER_FEE.toLocaleString()} cr / module)
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Select installed modules from {player.ship.customName} to move onto your new hull.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          setRawTransferIds([...player.ship.upgrades]);
                        }}
                        className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-[#070E18] border border-cyan-500/25 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 transition-colors"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          setRawTransferIds([]);
                        }}
                        className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-[#070E18] border border-cyan-500/25 text-zinc-400 hover:text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 transition-colors"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {player.ship.upgrades.map((uid) => {
                      const upg = SHIP_UPGRADES.find((u) => u.id === uid);
                      const checked = selectedTransferIds.includes(uid);
                      return (
                        <button
                          key={uid}
                          type="button"
                          onClick={() => toggleTransferModule(uid)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                            checked
                              ? 'bg-[#081322] border-amber-400 text-zinc-100'
                              : 'bg-[#070E18] border-cyan-500/25 text-zinc-400 hover:border-cyan-400/50 hover:text-zinc-200'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                              checked
                                ? 'bg-amber-400 border-amber-400 text-zinc-950'
                                : 'border-cyan-500/40'
                            }`}
                          >
                            {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                          <span>{upg?.name ?? uid}</span>
                          <span className="font-mono text-[11px] text-amber-400 tabular-nums">
                            +{MODULE_TRANSFER_FEE} cr
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 space-y-3 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
                {SHIP_CLASSES.map((cls) => {
                  const isCurrent = cls.id === player.ship.classId;
                  const netCost = Math.max(0, cls.baseCost - tradeInValue);
                  const totalCost = netCost + transferFee;
                  const canFitCargo = shipStats.cargoUsed <= cls.cargoCapacity;
                  const canFitModules = selectedTransferIds.length <= cls.upgradeSlots;
                  const canAfford = player.credits >= totalCost;

                  return (
                    <div
                      key={cls.id}
                      className={`bg-[#070E18] border rounded-[12px] py-[14px] px-4 flex flex-col justify-between gap-4 ${
                        isCurrent ? 'border-amber-400/75' : 'border-cyan-500/25'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-20 h-20 rounded-[12px] bg-[#040810] border border-cyan-500/25 shrink-0 overflow-hidden flex items-center justify-center">
                          {cls.imagePath && (
                            <img
                              src={cls.imagePath}
                              alt={cls.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-base font-semibold text-zinc-100">
                              {cls.name}
                            </h3>
                            <span className="text-xs font-mono text-amber-400 tabular-nums">
                              {cls.baseCost.toLocaleString()} cr
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400">{cls.role}</div>
                          <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                            {cls.description}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 text-xs font-mono tabular-nums border-t border-cyan-500/20 pt-3">
                        <div>
                          <div className="text-zinc-500 font-sans">Cargo</div>
                          <div className="text-zinc-100">{cls.cargoCapacity}t</div>
                        </div>
                        <div>
                          <div className="text-zinc-500 font-sans">Berths</div>
                          <div className="text-zinc-100">{cls.passengerCapacity}</div>
                        </div>
                        <div>
                          <div className="text-zinc-500 font-sans">Fuel</div>
                          <div className="text-zinc-100">{cls.maxFuel}</div>
                        </div>
                        <div>
                          <div className="text-zinc-500 font-sans">Hull</div>
                          <div className="text-zinc-100">{cls.maxHull}</div>
                        </div>
                        <div>
                          <div className="text-zinc-500 font-sans">Shields</div>
                          <div className="text-cyan-300">{cls.maxShields}</div>
                        </div>
                        <div>
                          <div className="text-zinc-500 font-sans">Fire</div>
                          <div className="text-zinc-100">{cls.firepower}</div>
                        </div>
                        <div>
                          <div className="text-zinc-500 font-sans">Slots</div>
                          <div className="text-zinc-100">{cls.upgradeSlots}</div>
                        </div>
                      </div>

                      {isCurrent ? (
                        <div className="text-xs font-medium text-amber-400">
                          Current Active Vessel
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {player.ship.upgrades.length > 0 && (
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-400">
                              <span>
                                Hull net: {netCost.toLocaleString()} cr
                              </span>
                              <span
                                className={
                                  !canFitModules
                                    ? 'text-rose-400'
                                    : selectedTransferIds.length > 0
                                    ? 'text-amber-400'
                                    : 'text-zinc-500'
                                }
                              >
                                {selectedTransferIds.length > 0
                                  ? `Transfer (${selectedTransferIds.length}/${cls.upgradeSlots} slots): +${transferFee.toLocaleString()} cr`
                                  : 'No modules selected'}
                              </span>
                            </div>
                          )}
                          <div>
                            <label
                              htmlFor={`ship-name-${cls.id}`}
                              className="block text-[11px] font-medium text-zinc-400 mb-1"
                            >
                              Name New Vessel
                            </label>
                            <input
                              id={`ship-name-${cls.id}`}
                              type="text"
                              maxLength={24}
                              value={shipNames[cls.id] ?? ''}
                              onChange={(e) =>
                                setShipNames((prev) => ({
                                  ...prev,
                                  [cls.id]: e.target.value,
                                }))
                              }
                              placeholder={`MV ${cls.name.split(' ')[0]}`}
                              className="w-full px-3 py-1.5 text-xs bg-[#040810] border border-cyan-500/25 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={!canAfford || !canFitCargo || !canFitModules}
                            onClick={() => {
                              onBuyShip(cls.id, selectedTransferIds, shipNames[cls.id]);
                              setRawTransferIds([]);
                              setShipNames((prev) => {
                                const next = { ...prev };
                                delete next[cls.id];
                                return next;
                              });
                            }}
                            className="w-full px-4 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#040810] disabled:text-zinc-500 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed transition-colors"
                          >
                            {!canFitCargo
                              ? `Cargo Hold Too Full (${shipStats.cargoUsed}t > ${cls.cargoCapacity}t)`
                              : !canFitModules
                              ? `Exceeds Module Slots (${selectedTransferIds.length} > ${cls.upgradeSlots})`
                              : !canAfford
                              ? `Need ${totalCost.toLocaleString()} cr Total`
                              : selectedTransferIds.length > 0
                              ? `Commission Vessel (${totalCost.toLocaleString()} cr w/ transfer)`
                              : `Commission Vessel (${netCost.toLocaleString()} cr net)`}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
