import React from 'react';
import {
  Coins,
  Fuel,
  Shield,
  Package,
  Calendar,
  User,
  ChevronRight,
  Users,
} from 'lucide-react';
import { formatLicenseName } from '../data/commodities';
import { getEquippedTitleInfo } from '../data/milestones';
import { ComputedShipStats, getPassengersUsed } from '../engine/economyEngine';
import { PlayerState, StarSystem } from '../types/game';
import { formatGameDateWithDay } from '../utils/date';
import { soundFX } from '../utils/sound';

interface PlayerStatusBarProps {
  player: PlayerState;
  shipStats: ComputedShipStats;
  currentSystem: StarSystem;
  day: number;
  onOpenPlayerInfo: () => void;
  onOpenInventory?: () => void;
}

export const PlayerStatusBar: React.FC<PlayerStatusBarProps> = ({
  player,
  shipStats,
  currentSystem,
  day,
  onOpenPlayerInfo,
  onOpenInventory,
}) => {
  const fuelPct = Math.max(
    0,
    Math.min(100, Math.round((player.ship.fuel / Math.max(1, shipStats.maxFuel)) * 100))
  );
  const hullPct = Math.max(
    0,
    Math.min(100, Math.round((player.ship.hull / Math.max(1, shipStats.maxHull)) * 100))
  );
  const cargoPct = Math.max(
    0,
    Math.min(
      100,
      Math.round((shipStats.cargoUsed / Math.max(1, shipStats.cargoCapacity)) * 100)
    )
  );

  const passengersUsed = getPassengersUsed(player.activeContracts);
  const licenses = player.licenses ?? [];
  const equippedTitle = getEquippedTitleInfo(player).label;
  const isLowFuel = fuelPct <= 25;
  const isLowHull = hullPct <= 40;

  return (
    <div
      role="region"
      aria-label="Player Telemetry"
      className="w-full bg-[#161618] border-b border-[#242428] px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 shrink-0 relative z-[55]"
    >
      {/* Left: Captain Identity, Game Date & Docked System */}
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onOpenPlayerInfo();
          }}
          title="Open Captain & Vessel Dropdown (Vessel · Inventory · Milestones)"
          className="inline-flex items-center gap-2 px-3 py-1 rounded-[12px] bg-[#0E0E10] border border-[#242428] hover:border-amber-400/60 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <User className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-[11px] font-medium text-amber-300 bg-[#161618] border border-[#242428] rounded px-1.5 py-0.5 leading-none">
            {equippedTitle}
          </span>
          <span className="font-semibold text-zinc-100">{player.captainName}</span>
          <span className="text-zinc-600" aria-hidden="true">·</span>
          <span className="text-zinc-400">{player.ship.customName}</span>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
        </button>

        {/* Always-Visible Game Date */}
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-zinc-200 whitespace-nowrap">
          <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{formatGameDateWithDay(day)}</span>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs text-zinc-400 whitespace-nowrap">
          <span className="text-zinc-700" aria-hidden="true">·</span>
          <span className="truncate max-w-[160px]">
            Docked: <span className="text-zinc-200 font-medium">{currentSystem.name}</span>
          </span>
          <span className="text-zinc-700" aria-hidden="true">·</span>
          <span className="text-zinc-400">
            Licenses:{' '}
            <span className={licenses.length > 0 ? 'text-zinc-200' : 'text-amber-300/80'}>
              {licenses.length > 0 ? licenses.map(formatLicenseName).join(', ') : 'None (Unlicensed)'}
            </span>
          </span>
        </div>
      </div>

      {/* Right: Key Player Variables (Credits, Fuel/Gas, Hull, Cargo/Inventory, Berths) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-mono tabular-nums">
        {/* Total Money */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-sans text-zinc-400">Credits</span>
          <span className="text-amber-400 font-semibold">
            {player.credits.toLocaleString()} cr
          </span>
        </div>

        {/* Fuel / Gas */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Fuel
            className={`w-3.5 h-3.5 shrink-0 ${
              isLowFuel ? 'text-rose-400' : 'text-sky-400'
            }`}
          />
          <span className="font-sans text-zinc-400">Fuel</span>
          <div className="w-12 h-1.5 bg-[#0E0E10] rounded-full overflow-hidden hidden sm:block">
            <div
              className={`h-full transition-[width,background-color] duration-200 ${
                isLowFuel ? 'bg-rose-500' : 'bg-sky-400'
              }`}
              style={{ width: `${fuelPct}%` }}
            />
          </div>
          <span className={isLowFuel ? 'text-rose-400 font-semibold' : 'text-zinc-100'}>
            {player.ship.fuel}/{shipStats.maxFuel}
          </span>
          {isLowFuel && (
            <span className="font-sans text-[11px] text-rose-400 font-medium">
              Low
            </span>
          )}
        </div>

        {/* Hull */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Shield
            className={`w-3.5 h-3.5 shrink-0 ${
              isLowHull ? 'text-rose-400' : 'text-emerald-400'
            }`}
          />
          <span className="font-sans text-zinc-400">Hull</span>
          <div className="w-12 h-1.5 bg-[#0E0E10] rounded-full overflow-hidden hidden sm:block">
            <div
              className={`h-full transition-[width,background-color] duration-200 ${
                isLowHull ? 'bg-rose-500' : 'bg-emerald-400'
              }`}
              style={{ width: `${hullPct}%` }}
            />
          </div>
          <span className={isLowHull ? 'text-rose-400 font-semibold' : 'text-zinc-100'}>
            {player.ship.hull}/{shipStats.maxHull}
          </span>
        </div>

        {/* Cargo / Inventory Shortcut */}
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            (onOpenInventory ?? onOpenPlayerInfo)();
          }}
          title="Open Inventory Tab in Captain's Dropdown"
          className="flex items-center gap-1.5 px-2 py-0.5 rounded-[8px] bg-[#0E0E10] border border-[#242428] hover:border-amber-400/60 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-sans text-zinc-300">Inventory</span>
          <div className="w-10 h-1.5 bg-[#161618] rounded-full overflow-hidden hidden md:block">
            <div
              className="h-full bg-amber-400 transition-[width] duration-200"
              style={{ width: `${cargoPct}%` }}
            />
          </div>
          <span className="text-zinc-100">
            {shipStats.cargoUsed}/{shipStats.cargoCapacity}t
            {shipStats.charterCargoUsed > 0 && (
              <span className="text-amber-300 ml-1" title="Includes locked Auto-Load Charter freight">
                ({shipStats.charterCargoUsed}t ch)
              </span>
            )}
          </span>
        </button>

        {/* Passenger Berths */}
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Users className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span className="font-sans text-zinc-400">Taxi</span>
          <span className="text-zinc-100">
            {passengersUsed}/{shipStats.passengerCapacity}
          </span>
        </div>
      </div>
    </div>
  );
};
