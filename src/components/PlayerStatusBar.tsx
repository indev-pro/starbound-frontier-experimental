import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Coins,
  Fuel,
  MapPin,
  Package,
  Shield,
  Users,
} from 'lucide-react';
import { formatLicenseName } from '../data/commodities';
import { getEquippedTitleInfo } from '../data/milestones';
import { ComputedShipStats, getPassengersUsed } from '../engine/economyEngine';
import { PlayerState, StarSystem } from '../types/game';
import { formatGameDate } from '../utils/date';
import { soundFX } from '../utils/sound';
import { CaptainPortrait } from './CaptainPortrait';

interface PlayerStatusBarProps {
  player: PlayerState;
  shipStats: ComputedShipStats;
  currentSystem: StarSystem;
  day: number;
  ticker?: React.ReactNode;
  onOpenPlayerInfo: () => void;
}

interface TelemetryGaugeProps {
  pct: number;
  color: string;
  label: string;
  alert?: boolean;
  children: React.ReactNode;
}

const GAUGE_CENTER = 18;
const GAUGE_RADIUS = 13.5;
const GAUGE_CIRC = 2 * Math.PI * GAUGE_RADIUS;
const GAUGE_ARC = GAUGE_CIRC * (240 / 360);

const TelemetryGauge: React.FC<TelemetryGaugeProps> = ({
  pct,
  color,
  label,
  alert = false,
  children,
}) => {
  const [sweptIn, setSweptIn] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setSweptIn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const targetPct = Math.max(0, Math.min(100, pct));
  const animatedPct = sweptIn ? targetPct : 0;
  const dashOffset = GAUGE_ARC * (1 - animatedPct / 100);
  const needleDeg = -120 + (animatedPct / 100) * 240;

  return (
    <div className="inline-flex items-center gap-1.5 select-none">
      <div className="relative w-9 h-9 shrink-0 flex items-center justify-center">
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          aria-hidden="true"
          className="block overflow-visible"
        >
          {[150, 210, 270, 330, 390].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = GAUGE_CENTER + 15.6 * Math.cos(rad);
            const y1 = GAUGE_CENTER + 15.6 * Math.sin(rad);
            const x2 = GAUGE_CENTER + 17.2 * Math.cos(rad);
            const y2 = GAUGE_CENTER + 17.2 * Math.sin(rad);
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#164E63"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            );
          })}

          <circle
            cx={GAUGE_CENTER}
            cy={GAUGE_CENTER}
            r={GAUGE_RADIUS}
            fill="#050A12"
            stroke="#132538"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${GAUGE_ARC} ${GAUGE_CIRC}`}
            transform={`rotate(150 ${GAUGE_CENTER} ${GAUGE_CENTER})`}
          />

          <circle
            cx={GAUGE_CENTER}
            cy={GAUGE_CENTER}
            r={GAUGE_RADIUS}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${GAUGE_ARC} ${GAUGE_CIRC}`}
            strokeDashoffset={dashOffset}
            transform={`rotate(150 ${GAUGE_CENTER} ${GAUGE_CENTER})`}
            style={{
              filter: `drop-shadow(0 0 3px ${color})`,
              transition:
                'stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1), stroke 250ms ease',
            }}
            className={alert ? 'telemetry-gauge-alert' : 'telemetry-gauge-arc'}
          />

          <g
            style={{
              transform: `rotate(${needleDeg}deg)`,
              transformOrigin: `${GAUGE_CENTER}px ${GAUGE_CENTER}px`,
              transition: 'transform 680ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <line
              x1={GAUGE_CENTER}
              y1={GAUGE_CENTER - 9}
              x2={GAUGE_CENTER}
              y2={GAUGE_CENTER - 15.2}
              stroke="#ECFEFF"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <circle cx={GAUGE_CENTER} cy={GAUGE_CENTER - 13.5} r="1.6" fill={color} />
          </g>
        </svg>

        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {children}
        </div>
      </div>

      <span
        className={`font-sans text-[11px] font-medium tracking-wide ${
          alert ? 'text-rose-300' : 'text-cyan-100/80'
        }`}
      >
        {label}
      </span>
    </div>
  );
};

export const PlayerStatusBar: React.FC<PlayerStatusBarProps> = ({
  player,
  shipStats,
  currentSystem,
  day,
  ticker,
  onOpenPlayerInfo,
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
  const taxiPct =
    shipStats.passengerCapacity > 0
      ? Math.max(
          0,
          Math.min(100, Math.round((passengersUsed / shipStats.passengerCapacity) * 100))
        )
      : 0;

  const licenses = player.licenses ?? [];
  const equippedTitle = getEquippedTitleInfo(player).label;
  const isLowFuel = fuelPct <= 25;
  const isLowHull = hullPct <= 40;
  const isFullCargo = cargoPct >= 90;

  return (
    <>
      {/* Top-Left Single Unified Cyan Captain Portrait & Identity Box */}
      <div
        role="region"
        aria-label="Captain Identity"
        className="fixed top-3 left-3 z-[55] w-[156px] pointer-events-auto"
      >
        <div className="rounded-[14px] bg-[#040810]/92 backdrop-blur-[10px] border border-cyan-500/35 shadow-[0_0_24px_rgba(6,182,212,0.18),inset_0_0_14px_rgba(6,182,212,0.06)] p-2 flex flex-col gap-1.5">
          {/* Clickable Portrait Image -> Opens Vessel/Inventory/Milestones Dropdown */}
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onOpenPlayerInfo();
            }}
            title="Open Vessel, Inventory & Milestones Dropdown"
            aria-label="Toggle Captain Dropdown"
            className="relative w-full aspect-square rounded-[9px] overflow-hidden border border-cyan-500/35 hover:border-cyan-300/85 bg-[#070E18] group transition-colors cursor-pointer"
          >
            <CaptainPortrait
              src={player.portraitPath}
              captainName={player.captainName}
              className="w-full h-full"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040810]/70 via-transparent to-cyan-500/10" />
            <span className="pointer-events-none absolute top-1 left-1 w-2.5 h-2.5 border-t border-l border-cyan-400/75" />
            <span className="pointer-events-none absolute top-1 right-1 w-2.5 h-2.5 border-t border-r border-cyan-400/75" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-2.5 h-2.5 border-b border-l border-cyan-400/75" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-2.5 h-2.5 border-b border-r border-cyan-400/75" />
          </button>

          {/* Integrated Date & Port Telemetry Under Picture */}
          <div className="px-0.5 space-y-0.5">
            <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-cyan-100">
                <Calendar className="w-3 h-3 text-cyan-400 shrink-0" />
                <span>{formatGameDate(day)}</span>
              </span>
              <span className="text-[10px] text-cyan-300/85">Day {day}</span>
            </div>

            <div
              className="flex items-center justify-between gap-1 text-[10px] text-zinc-400"
              title={`Docked: ${currentSystem.name} · Licenses: ${
                licenses.length > 0 ? licenses.map(formatLicenseName).join(', ') : 'None'
              }`}
            >
              <span className="inline-flex items-center gap-1 min-w-0 truncate">
                <MapPin className="w-2.5 h-2.5 text-cyan-400/85 shrink-0" />
                <span className="text-cyan-200/90 font-medium truncate">
                  {currentSystem.name}
                </span>
              </span>
              {licenses.length > 0 && (
                <span className="shrink-0 font-mono text-[9px] text-cyan-300/80">
                  {licenses.length}L
                </span>
              )}
            </div>
          </div>

          <div className="border-t border-cyan-500/20" />

          {/* Static Engraved Captain Nameplate & Title */}
          <div className="px-2 py-1.5 rounded-[8px] bg-[#070E18]/80 border border-cyan-500/25 select-none">
            <div className="text-xs font-semibold text-zinc-100 truncate">
              {player.captainName}
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-amber-400 truncate">
              <Award className="w-2.5 h-2.5 text-cyan-400 shrink-0" />
              <span className="truncate">{equippedTitle}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Top-Center Transparent Wrapper: Ticker Anchored to Top Edge + Compact Cyan Telemetry Strip */}
      <div
        role="region"
        aria-label="Player Telemetry"
        className="fixed top-[266px] min-[920px]:top-0 left-1/2 -translate-x-1/2 z-[55] w-[min(560px,calc(100vw-24px))] pointer-events-none flex flex-col items-center gap-1.5"
      >
        {ticker && <div className="relative z-20 w-full flex justify-center">{ticker}</div>}

        {/* Compact Cyan Telemetry Strip: Credits + Pure Animated Gauges */}
        <div className="relative z-10 pointer-events-auto inline-flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 px-3 py-1.5 rounded-[12px] bg-[#040810]/88 backdrop-blur-[10px] border border-cyan-500/30 shadow-[0_0_20px_rgba(6,182,212,0.14)] text-xs">
          <div
            className="flex items-center gap-1.5 whitespace-nowrap font-mono tabular-nums pr-0.5"
            title="Available Credits"
          >
            <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-amber-400 font-semibold">
              {player.credits.toLocaleString()} cr
            </span>
          </div>

          <span className="hidden sm:inline h-5 w-px bg-cyan-500/20" aria-hidden="true" />

          <div
            className="whitespace-nowrap"
            title={`Reactor Fuel: ${player.ship.fuel}/${shipStats.maxFuel} (${fuelPct}%)`}
            aria-label={`Fuel ${fuelPct}%`}
          >
            <TelemetryGauge
              pct={fuelPct}
              color={isLowFuel ? '#F43F5E' : '#22D3EE'}
              label="Fuel"
              alert={isLowFuel}
            >
              <Fuel
                className={`w-3 h-3 ${isLowFuel ? 'text-rose-400' : 'text-cyan-300'}`}
              />
            </TelemetryGauge>
          </div>

          <div
            className="whitespace-nowrap"
            title={`Hull Integrity: ${player.ship.hull}/${shipStats.maxHull} (${hullPct}%)`}
            aria-label={`Hull ${hullPct}%`}
          >
            <TelemetryGauge
              pct={hullPct}
              color={isLowHull ? '#F43F5E' : '#34D399'}
              label="Hull"
              alert={isLowHull}
            >
              <Shield
                className={`w-3 h-3 ${isLowHull ? 'text-rose-400' : 'text-emerald-400'}`}
              />
            </TelemetryGauge>
          </div>

          <div
            className="whitespace-nowrap"
            title={`Cargo Hold: ${shipStats.cargoUsed}/${shipStats.cargoCapacity}t (${cargoPct}%)${
              shipStats.charterCargoUsed > 0
                ? ` · ${shipStats.charterCargoUsed}t charter`
                : ''
            }`}
            aria-label={`Inventory ${cargoPct}%`}
          >
            <TelemetryGauge
              pct={cargoPct}
              color={isFullCargo ? '#F43F5E' : '#FBBF24'}
              label="Inv"
              alert={isFullCargo}
            >
              <Package
                className={`w-3 h-3 ${
                  isFullCargo ? 'text-rose-400' : 'text-amber-400'
                }`}
              />
            </TelemetryGauge>
          </div>

          <div
            className="whitespace-nowrap"
            title={`Passenger Berths: ${passengersUsed}/${shipStats.passengerCapacity}`}
            aria-label={`Passenger Berths ${taxiPct}%`}
          >
            <TelemetryGauge
              pct={taxiPct}
              color={taxiPct >= 100 ? '#FBBF24' : '#38BDF8'}
              label="Taxi"
            >
              <Users className="w-3 h-3 text-cyan-300" />
            </TelemetryGauge>
          </div>
        </div>
      </div>
    </>
  );
};
