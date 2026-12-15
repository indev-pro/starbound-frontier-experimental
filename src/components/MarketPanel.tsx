import React, { useMemo, useState } from 'react';
import {
  Search,
  Factory,
  BarChart3,
  Lock,
  ShieldAlert,
  Snowflake,
  Mountain,
  Gem,
  FlaskConical,
  Wheat,
  Fish,
  Shirt,
  Sparkles,
  Layers,
  Hexagon,
  BatteryCharging,
  Thermometer,
  Hammer,
  Bot,
  Cpu,
  HeartPulse,
  Atom,
  Package,
  X,
  Radio,
  EyeOff,
  Navigation,
  Skull,
  Archive,
  TrendingUp,
  ArrowDownToLine,
} from 'lucide-react';
import {
  COMMODITIES,
  COMMODITY_MAP,
  MANUFACTURING_RECIPES,
} from '../data/commodities';
import { BACKGROUNDS } from '../data/backgroundAssets';
import {
  ComputedShipStats,
  getActiveRotatingBrokerIds,
  getPortLedgerSpecs,
  getUnderworldFrontInfo,
  getWarehouseUsedTons,
} from '../engine/economyEngine';
import { formatSecurityLabel } from '../engine/galaxyGenerator';
import {
  CommodityClass,
  CommodityDef,
  GalaxyState,
  ManufacturingRecipe,
  PlayerState,
  StarSystem,
} from '../types/game';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';
import { TradeLedgerPanel } from './TradeLedgerPanel';
import { BlackMarketPanel } from './BlackMarketPanel';
import { WarehousePanel } from './WarehousePanel';

interface MarketPanelProps {
  galaxy: GalaxyState;
  system: StarSystem;
  player: PlayerState;
  shipStats: ComputedShipStats;
  onBuyCommodity: (commodityId: string, quantity: number) => void;
  onSellCommodity: (commodityId: string, quantity: number) => void;
  onManufacture: (recipe: ManufacturingRecipe, batches: number) => void;
  onTakeSyndicateLoan: (amount: number, repayment: number) => void;
  onRepaySyndicateDebt: (amount: number) => void;
  onBuyTransponder: (cost: number) => void;
  onRentWarehouse?: (tierNumber: number) => void;
  onDepositWarehouse?: (commodityId: string, quantity: number) => void;
  onWithdrawWarehouse?: (commodityId: string, quantity: number) => void;
  onPlotSystem: (systemId: string) => void;
  onOpenShipyard: () => void;
  onClose: () => void;
  initialSubTab?: 'exchange' | 'warehouse' | 'ledger' | 'manufacturing' | 'offgrid';
}

const CLASS_FILTERS: ('All' | CommodityClass)[] = [
  'All',
  'Raw Materials',
  'Refined Goods',
  'Industrial',
  'Consumer & Agri',
  'High-Tech & Luxury',
];

interface CommodityVisual {
  icon: React.FC<{ className?: string }>;
  tileClass: string;
  barClass: string;
}

function getCommodityVisual(comm: CommodityDef): CommodityVisual {
  switch (comm.id) {
    case 'water_ice':
      return {
        icon: Snowflake,
        tileClass: 'bg-sky-500/15 border-sky-400/35 text-sky-300',
        barClass: 'bg-sky-400',
      };
    case 'raw_ore':
      return {
        icon: Hammer,
        tileClass: 'bg-amber-500/15 border-amber-400/35 text-amber-300',
        barClass: 'bg-amber-400',
      };
    case 'silicates':
      return {
        icon: Mountain,
        tileClass: 'bg-zinc-500/15 border-zinc-400/35 text-zinc-300',
        barClass: 'bg-zinc-400',
      };
    case 'deuterium':
      return {
        icon: FlaskConical,
        tileClass: 'bg-teal-500/15 border-teal-400/40 text-teal-300',
        barClass: 'bg-teal-400',
      };
    case 'titanium_ore':
      return {
        icon: Layers,
        tileClass: 'bg-cyan-500/15 border-cyan-400/35 text-cyan-300',
        barClass: 'bg-cyan-400',
      };
    case 'helium3':
      return {
        icon: Sparkles,
        tileClass: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
        barClass: 'bg-amber-400',
      };
    case 'resonant_crystal':
      return {
        icon: Gem,
        tileClass: 'bg-violet-500/15 border-violet-400/40 text-violet-300',
        barClass: 'bg-violet-400',
      };
    case 'grain_rations':
      return {
        icon: Wheat,
        tileClass: 'bg-yellow-500/15 border-yellow-400/35 text-yellow-300',
        barClass: 'bg-yellow-400',
      };
    case 'synth_protein':
      return {
        icon: Fish,
        tileClass: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
        barClass: 'bg-emerald-400',
      };
    case 'textiles':
      return {
        icon: Shirt,
        tileClass: 'bg-rose-500/15 border-rose-400/35 text-rose-300',
        barClass: 'bg-rose-400',
      };
    case 'spices_lux':
      return {
        icon: Sparkles,
        tileClass: 'bg-amber-500/15 border-amber-400/35 text-amber-300',
        barClass: 'bg-amber-400',
      };
    case 'alloy_plates':
      return {
        icon: Layers,
        tileClass: 'bg-slate-400/15 border-slate-400/35 text-slate-200',
        barClass: 'bg-slate-400',
      };
    case 'polymers':
      return {
        icon: Hexagon,
        tileClass: 'bg-violet-500/15 border-violet-400/35 text-violet-300',
        barClass: 'bg-violet-400',
      };
    case 'fuel_cells':
      return {
        icon: BatteryCharging,
        tileClass: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
        barClass: 'bg-emerald-400',
      };
    case 'cryo_coolant':
      return {
        icon: Thermometer,
        tileClass: 'bg-cyan-500/15 border-cyan-400/35 text-cyan-300',
        barClass: 'bg-cyan-400',
      };
    case 'machinery':
      return {
        icon: Gem,
        tileClass: 'bg-orange-500/15 border-orange-400/35 text-orange-300',
        barClass: 'bg-orange-400',
      };
    case 'robotics':
      return {
        icon: Bot,
        tileClass: 'bg-sky-500/15 border-sky-400/35 text-sky-300',
        barClass: 'bg-sky-400',
      };
    case 'microchips':
      return {
        icon: Cpu,
        tileClass: 'bg-indigo-500/15 border-indigo-400/35 text-indigo-300',
        barClass: 'bg-indigo-400',
      };
    case 'medkits':
      return {
        icon: HeartPulse,
        tileClass: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
        barClass: 'bg-emerald-400',
      };
    case 'quantum_cores':
      return {
        icon: Atom,
        tileClass: 'bg-teal-500/15 border-teal-400/40 text-teal-300',
        barClass: 'bg-teal-400',
      };
    default:
      return {
        icon: Package,
        tileClass: 'bg-[#070E18] border-cyan-500/25 text-zinc-300',
        barClass: 'bg-zinc-400',
      };
  }
}

const CommodityThumbnail: React.FC<{
  commodity: CommodityDef;
  imageKey?: string;
  imagePathOverride?: string;
  sizeClass: string;
  iconSizeClass: string;
  failedIds: Record<string, boolean>;
  onImageError: (id: string) => void;
}> = ({
  commodity,
  imageKey,
  imagePathOverride,
  sizeClass,
  iconSizeClass,
  failedIds,
  onImageError,
}) => {
  const vis = getCommodityVisual(commodity);
  const Icon = vis.icon;
  const key = imageKey ?? commodity.id;
  const src = imagePathOverride ?? commodity.imagePath;
  const showImage = Boolean(src) && !failedIds[key];

  return (
    <div
      className={`${sizeClass} border flex items-center justify-center shrink-0 overflow-hidden bg-[#070E18] ${vis.tileClass}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={commodity.name}
          referrerPolicy="no-referrer"
          onError={() => onImageError(key)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Icon className={iconSizeClass} />
      )}
    </div>
  );
};

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x},${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

const ConsolePriceChart: React.FC<{
  values: number[];
  basePrice: number;
  commodityId: string;
}> = ({ values, basePrice, commodityId }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (values.length < 2) {
    return (
      <div className="h-36 flex items-center justify-center text-xs text-zinc-500">
        Collecting price history...
      </div>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const w = 360;
  const h = 132;
  const padX = 4;
  const padY = 12;

  const coords = values.map((v, idx) => {
    const x = padX + (idx / (values.length - 1)) * (w - padX * 2);
    const y = h - padY - ((v - min) / range) * (h - padY * 2);
    return { x, y, val: v };
  });

  const linePath = buildSmoothPath(coords);
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)},${h} L ${coords[0].x.toFixed(1)},${h} Z`;
  const gradId = `console_area_${commodityId}`;

  const activePoint = hoverIdx !== null ? coords[hoverIdx] : null;
  const daysAgo = hoverIdx !== null ? values.length - 1 - hoverIdx : 0;
  const avgY = h - padY - ((Math.min(max, Math.max(min, basePrice)) - min) / range) * (h - padY * 2);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-500">
        <span className="text-zinc-400 font-sans font-medium">12-Day Price Trend</span>
        <span>High: {max.toLocaleString()} cr</span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-32 overflow-visible cursor-crosshair block"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* High & Low Horizontal Guides */}
          <line
            x1={padX}
            y1={padY}
            x2={w - padX}
            y2={padY}
            stroke="rgba(63, 63, 70, 0.45)"
            strokeWidth="1"
          />
          <line
            x1={padX}
            y1={avgY}
            x2={w - padX}
            y2={avgY}
            stroke="rgba(113, 113, 122, 0.28)"
            strokeDasharray="3 4"
            strokeWidth="1"
          />
          <line
            x1={padX}
            y1={h - padY}
            x2={w - padX}
            y2={h - padY}
            stroke="rgba(63, 63, 70, 0.55)"
            strokeWidth="1"
          />

          {/* Gradient Area + Smooth Curve */}
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path
            d={linePath}
            fill="none"
            stroke="#2DD4BF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Endpoint Dot */}
          <circle
            cx={coords[coords.length - 1].x}
            cy={coords[coords.length - 1].y}
            r="3"
            fill="#5EEAD4"
          />

          {/* Interactive Hover Marker */}
          {activePoint && (
            <>
              <line
                x1={activePoint.x}
                y1={padY}
                x2={activePoint.x}
                y2={h - padY}
                stroke="rgba(244, 244, 245, 0.32)"
                strokeWidth="1"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="4.5"
                fill="#040810"
                stroke="#5EEAD4"
                strokeWidth="2"
              />
            </>
          )}

          {/* Hit Zones */}
          {coords.map((p, idx) => (
            <rect
              key={idx}
              x={p.x - w / values.length / 2}
              y={0}
              width={w / values.length}
              height={h}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
            />
          ))}
        </svg>

        {activePoint && (
          <div className="absolute top-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-[#070E18] border border-cyan-500/30 text-[11px] font-mono tabular-nums text-zinc-100 whitespace-nowrap pointer-events-none">
            {daysAgo === 0 ? 'Now' : `${daysAgo}d ago`}: {activePoint.val.toLocaleString()} cr
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-500">
        <span>Low: {min.toLocaleString()} cr</span>
        <span>Base Avg: {basePrice.toLocaleString()} cr</span>
      </div>
    </div>
  );
};

type MarketFilterOption = 'All' | 'In Hold' | CommodityClass;

export const MarketPanel: React.FC<MarketPanelProps> = ({
  galaxy,
  system,
  player,
  shipStats,
  onBuyCommodity,
  onSellCommodity,
  onManufacture,
  onTakeSyndicateLoan,
  onRepaySyndicateDebt,
  onBuyTransponder,
  onRentWarehouse,
  onDepositWarehouse,
  onWithdrawWarehouse,
  onPlotSystem,
  onOpenShipyard,
  onClose,
  initialSubTab = 'exchange',
}) => {
  const [subTab, setSubTab] = useState<
    'exchange' | 'warehouse' | 'ledger' | 'manufacturing' | 'offgrid'
  >(initialSubTab);
  React.useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useRightClickBack(
    true,
    () => {
      soundFX.playClick();
      onClose();
    },
    40
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [marketFilter, setMarketFilter] = useState<MarketFilterOption>('All');
  const [mfgClassFilter, setMfgClassFilter] = useState<'All' | CommodityClass>('All');
  const [mfgScope, setMfgScope] = useState<'station' | 'all'>('station');

  const [selectedCommodityId, setSelectedCommodityId] = useState<string>(
    () => COMMODITIES.find((c) => c.legal)?.id ?? 'water_ice'
  );
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [hoverTradePreview, setHoverTradePreview] = useState<{
    side: 'buy' | 'sell';
    qty: number;
  } | null>(null);

  const handleImageError = (id: string) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  const freeCargo = Math.max(0, shipStats.cargoCapacity - shipStats.cargoUsed);
  const isBlockaded = system.activeEvent?.type === 'Pirate Blockade';

  const stimsHeld = player.ship.cargo['neural_stims']?.quantity ?? 0;
  const transponderJumps = player.transponderJumps ?? 0;
  const syndicateDebt = player.syndicateDebt ?? 0;
  const underworldFront = useMemo(
    () => getUnderworldFrontInfo(system, galaxy.day, galaxy.seed, galaxy.systems),
    [system, galaxy.day, galaxy.seed, galaxy.systems]
  );

  const activeOffGridPorts = useMemo(() => {
    const rot = getActiveRotatingBrokerIds(galaxy.systems, galaxy.day, galaxy.seed);
    return galaxy.systemOrder
      .map((id) => galaxy.systems[id])
      .filter((s): s is StarSystem => Boolean(s))
      .filter((s) => {
        if (s.id === system.id) return false;
        const uw = getUnderworldFrontInfo(s, galaxy.day, galaxy.seed, galaxy.systems);
        return uw.active && (s.discovered || rot.ids.includes(s.id));
      })
      .map((s) => ({
        sys: s,
        front: getUnderworldFrontInfo(s, galaxy.day, galaxy.seed, galaxy.systems),
        dist: Math.round(Math.hypot(s.x - system.x, s.y - system.y)),
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 6);
  }, [galaxy, system]);

  const filteredCommodities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMMODITIES.filter((c) => {
      if (!c.legal) return false;
      const matchesName = !q || c.name.toLowerCase().includes(q);
      if (!matchesName) return false;
      if (marketFilter === 'In Hold') {
        return (player.ship.cargo[c.id]?.quantity ?? 0) > 0;
      }
      if (marketFilter !== 'All' && c.category !== marketFilter) {
        return false;
      }
      return true;
    });
  }, [searchQuery, marketFilter, player.ship.cargo]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MANUFACTURING_RECIPES.filter((r) => {
      const outDef = COMMODITY_MAP[r.outputId];
      const matchesName = !q || r.outputName.toLowerCase().includes(q);
      const matchesClass =
        mfgClassFilter === 'All' || (outDef && outDef.category === mfgClassFilter);
      const availableHere = system.manufacturingOutputs.includes(r.id);
      return matchesName && matchesClass && (mfgScope === 'all' || availableHere);
    }).sort((a, b) => a.outputName.localeCompare(b.outputName));
  }, [searchQuery, mfgClassFilter, mfgScope, system.manufacturingOutputs]);

  // Active commodity for Pinned Live Commodity Console
  const activeComm =
    COMMODITY_MAP[selectedCommodityId] && COMMODITY_MAP[selectedCommodityId].legal
      ? COMMODITY_MAP[selectedCommodityId]
      : filteredCommodities[0] ?? COMMODITIES.find((c) => c.legal)!;
  const activeEntry = system.market[activeComm.id] ?? {
    price: activeComm.basePrice,
    stock: 0,
    demand: 0,
    supply: 0,
    priceHistory: [activeComm.basePrice, activeComm.basePrice],
  };
  const activeBuyPrice = activeEntry.price;
  const activeSellPrice = activeEntry.price;
  const activeHold = player.ship.cargo[activeComm.id];
  const activeHoldQty = activeHold?.quantity ?? 0;
  const activeMaxBuy = Math.min(
    activeEntry.stock,
    freeCargo,
    Math.floor(player.credits / Math.max(1, activeBuyPrice))
  );

  const portSpecs = useMemo(() => getPortLedgerSpecs(system), [system]);

  // Hover preview totals in footer of Console
  const previewGross = hoverTradePreview
    ? hoverTradePreview.qty *
      (hoverTradePreview.side === 'buy' ? activeBuyPrice : activeSellPrice)
    : 0;
  const previewTax =
    hoverTradePreview && hoverTradePreview.side === 'sell' && (activeComm?.legal ?? true)
      ? Math.round(previewGross * portSpecs.salesTaxRate)
      : 0;
  const previewNet = hoverTradePreview
    ? hoverTradePreview.side === 'buy'
      ? previewGross
      : Math.max(0, previewGross - previewTax)
    : 0;
  const cargoAfterTrade = hoverTradePreview
    ? hoverTradePreview.side === 'buy'
      ? shipStats.cargoUsed + hoverTradePreview.qty
      : Math.max(0, shipStats.cargoUsed - hoverTradePreview.qty)
    : shipStats.cargoUsed;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${system.name} Exchange`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundFX.playClick();
          onClose();
        }
      }}
      className="absolute inset-0 z-40 bg-[#03070E] flex items-center justify-center p-4 sm:p-6 lg:p-8"
    >
      {(subTab === 'offgrid' && underworldFront.active && BACKGROUNDS.blackMarket
        ? BACKGROUNDS.blackMarket
        : BACKGROUNDS.market) && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#03070E]">
          <img
            src={
              subTab === 'offgrid' && underworldFront.active && BACKGROUNDS.blackMarket
                ? BACKGROUNDS.blackMarket
                : BACKGROUNDS.market
            }
            alt={`${system.name} commodity exchange`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
      )}
      <div className="relative z-10 w-full max-w-[1240px] h-full max-h-[820px] bg-[#040810]/95 backdrop-blur-md border border-cyan-500/35 rounded-[12px] overflow-hidden flex flex-col shadow-[0_0_32px_rgba(6,182,212,0.18)] p-4 lg:p-6 gap-4">
        {/* Pirate Blockade Shutdown Banner */}
        {isBlockaded && system.activeEvent && (
          <div className="shrink-0 bg-[#070E18] border border-rose-500/35 rounded-[12px] py-[14px] px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-rose-300">
                  Market Shutdown — Pirate Blockade Active
                </div>
                <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                  All commodity trading and station fabrication bays at {system.name} are
                  suspended while corsair gunships hold the orbital lanes.
                </p>
              </div>
            </div>
            <div className="text-xs font-mono tabular-nums text-rose-300 shrink-0">
              {system.activeEvent.daysRemaining}d remaining
            </div>
          </div>
        )}

        {/* Header & Market Sub-Navigation */}
        <div className="shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-2">
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold ${
                  portSpecs.isCore
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                }`}
              >
                {portSpecs.shortLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{system.economy} Economy</span>
              <span aria-hidden="true">·</span>
              <span>Tech Level {system.techLevel}</span>
              <span aria-hidden="true">·</span>
              <span>{formatSecurityLabel(system.security)}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-mono text-[11px] ${
                  portSpecs.isCore ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {portSpecs.taxLabel}
              </span>
            </div>
            <h1
              className="text-2xl font-bold text-zinc-50 mt-0.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {system.name} Exchange
            </h1>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto max-w-full">
            <div className="flex items-center gap-1 p-1 bg-[#070E18] border border-cyan-500/25 rounded-[12px] overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setSubTab('exchange');
                }}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap shrink-0 ${
                  subTab === 'exchange'
                    ? 'bg-[#081322] text-cyan-100 border border-cyan-400/45'
                    : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                }`}
              >
                Commodity Exchange
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setSubTab('warehouse');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap shrink-0 ${
                  subTab === 'warehouse'
                    ? 'bg-[#081322] text-amber-300 border border-cyan-400/45'
                    : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                }`}
              >
                <Archive className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  Warehouse
                  {player.warehouses?.[system.id]
                    ? ` (${getWarehouseUsedTons(player.warehouses[system.id])}/${
                        player.warehouses[system.id].capacityTons
                      }t)`
                    : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setSubTab('ledger');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap shrink-0 ${
                  subTab === 'ledger'
                    ? 'bg-[#081322] text-cyan-100 border border-cyan-400/45'
                    : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Trade Ledger</span>
                {!shipStats.hasTradeLedger && <Lock className="w-3 h-3 text-zinc-500" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setSubTab('manufacturing');
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap shrink-0 ${
                  subTab === 'manufacturing'
                    ? 'bg-[#081322] text-cyan-100 border border-cyan-400/45'
                    : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                }`}
              >
                <Factory className="w-3.5 h-3.5" />
                <span>Manufacturing Bay ({system.manufacturingOutputs.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setSubTab('offgrid');
                }}
                title={
                  underworldFront.active
                    ? 'Black Market & Underworld Credit'
                    : 'Black Market (Dormant Here — View Active Frequencies)'
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap shrink-0 ${
                  subTab === 'offgrid'
                    ? 'bg-[#081322] border border-rose-500 text-rose-200'
                    : underworldFront.active
                    ? 'text-rose-300 hover:text-rose-200 hover:bg-cyan-950/40 border border-transparent'
                    : 'text-zinc-400 hover:text-cyan-100 hover:bg-cyan-950/40 border border-transparent'
                }`}
              >
                <Skull
                  className={`w-3.5 h-3.5 ${
                    underworldFront.active ? 'text-rose-400' : 'text-zinc-500'
                  }`}
                />
                <span>Black Market</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onClose();
              }}
              className="p-2 rounded-lg bg-[#070E18] border border-cyan-500/30 text-zinc-400 hover:text-cyan-100 hover:border-cyan-400/55 transition-colors shrink-0"
              aria-label="Return to Galaxy Map"
              title="Return to Galaxy Map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Tab: Subtle Encrypted Off-Grid Feed */}
        {subTab === 'offgrid' &&
          (underworldFront.active ? (
            <BlackMarketPanel
              embedded
              system={system}
              player={player}
              shipStats={shipStats}
              frontInfo={underworldFront}
              onBuyCommodity={onBuyCommodity}
              onSellCommodity={onSellCommodity}
              onTakeSyndicateLoan={onTakeSyndicateLoan}
              onRepaySyndicateDebt={onRepaySyndicateDebt}
              onBuyTransponder={onBuyTransponder}
            />
          ) : (
            <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-y-auto pr-1">
              <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
                    <EyeOff className="w-4 h-4 text-rose-400" />
                    <span>Encrypted Carrier Dormant at {system.name}</span>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500">
                    {formatSecurityLabel(system.security)} Port
                  </span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {underworldFront.summary} Legitimate commodity tables here remain strictly
                  regulated. Plot a jump to an active off-grid broker below to fence contraband,
                  buy forged transponders, or settle Syndicate tabs.
                </p>
                {(stimsHeld > 0 || transponderJumps > 0 || syndicateDebt > 0) && (
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono tabular-nums">
                    {stimsHeld > 0 && (
                      <span className="px-2.5 py-1 rounded bg-[#040810] border border-cyan-500/25 text-rose-300">
                        Hot Cargo: {stimsHeld}t Stims
                      </span>
                    )}
                    {transponderJumps > 0 && (
                      <span className="px-2.5 py-1 rounded bg-[#040810] border border-cyan-500/25 text-emerald-300">
                        Forged ID: {transponderJumps} jumps left
                      </span>
                    )}
                    {syndicateDebt > 0 && (
                      <span className="px-2.5 py-1 rounded bg-[#040810] border border-cyan-500/25 text-rose-300">
                        Syndicate Tab: {syndicateDebt.toLocaleString()} cr
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 space-y-3">
                <div className="text-xs font-semibold text-zinc-200 flex items-center gap-2">
                  <Radio className="w-4 h-4 text-amber-400" />
                  <span>Active Rotating &amp; Off-Grid Frequencies</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {activeOffGridPorts.map(({ sys: target, front, dist }) => (
                    <div
                      key={target.id}
                      className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-semibold text-zinc-100 truncate">
                          {target.name}{' '}
                          <span className="text-zinc-500 font-normal">
                            ({formatSecurityLabel(target.security)} · {dist} ly)
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-rose-300 truncate">
                          {front.frequencyLabel}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          onPlotSystem(target.id);
                        }}
                        className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#040810] border border-cyan-500/30 text-amber-300 hover:border-cyan-400/60 transition-colors"
                      >
                        <Navigation className="w-3 h-3" />
                        <span>Plot</span>
                      </button>
                    </div>
                  ))}
                  {activeOffGridPorts.length === 0 && (
                    <div className="col-span-full text-xs text-zinc-500 py-4">
                      No active off-grid frequencies within scanner logs yet. Explore Frontier Space
                      or Lawless corridors to pick up broker broadcasts.
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

        {/* Sub-Tab: Warehouse Lockers */}
        {subTab === 'warehouse' && (
          <WarehousePanel
            galaxy={galaxy}
            system={system}
            player={player}
            shipStats={shipStats}
            onRentWarehouse={(tier) => onRentWarehouse?.(tier)}
            onDepositWarehouse={(cid, qty) => onDepositWarehouse?.(cid, qty)}
            onWithdrawWarehouse={(cid, qty) => onWithdrawWarehouse?.(cid, qty)}
            onPlotSystem={onPlotSystem}
          />
        )}

        {/* Sub-Tab: Trade Ledger */}
        {subTab === 'ledger' && (
          <TradeLedgerPanel
            embedded
            galaxy={galaxy}
            player={player}
            hasTradeLedger={shipStats.hasTradeLedger}
            shipStats={shipStats}
            onPlotSystem={onPlotSystem}
            onOpenShipyard={onOpenShipyard}
          />
        )}

        {/* Sub-Tab: Manufacturing Bay */}
        {subTab === 'manufacturing' && (
          <div className="flex-1 min-h-0 flex flex-col gap-3.5">
            <div className="shrink-0 flex flex-wrap items-center gap-2 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter outputs by product name..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#070E18] border border-cyan-500/25 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-[#070E18] border border-cyan-500/25 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setMfgScope('station');
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                    mfgScope === 'station'
                      ? 'bg-[#081322] border border-cyan-400/45 text-cyan-100'
                      : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                  }`}
                >
                  Available Here
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setMfgScope('all');
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                    mfgScope === 'all'
                      ? 'bg-[#081322] border border-cyan-400/45 text-cyan-100'
                      : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                  }`}
                >
                  All Outputs
                </button>
              </div>

              <select
                value={mfgClassFilter}
                onChange={(e) => {
                  soundFX.playClick();
                  setMfgClassFilter(e.target.value as 'All' | CommodityClass);
                }}
                aria-label="Filter outputs by commodity class"
                className="shrink-0 bg-[#070E18] border border-cyan-500/25 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
              >
                {CLASS_FILTERS.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls === 'All' ? 'All Classes' : cls}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredRecipes.map((recipe) => {
                const isLocalSupported = system.manufacturingOutputs.includes(recipe.id);
                const outEntry = system.market[recipe.outputId];
                const outDef = COMMODITY_MAP[recipe.outputId];
                const localWarehouse = player.warehouses?.[system.id];

                const maxByInputs = Math.min(
                  ...recipe.inputs.map((inp) => {
                    const holdQty = player.ship.cargo[inp.commodityId]?.quantity ?? 0;
                    const whQty = localWarehouse?.items[inp.commodityId]?.quantity ?? 0;
                    return Math.floor((holdQty + whQty) / inp.quantity);
                  })
                );

                // Compute max batches that fit in cargo hold (accounting for hold inputs freed vs warehouse inputs drawn)
                let maxBySpace = 999;
                if (maxByInputs > 0) {
                  maxBySpace = 0;
                  for (let b = 1; b <= maxByInputs; b++) {
                    let holdFreed = 0;
                    for (const inp of recipe.inputs) {
                      const holdQty = player.ship.cargo[inp.commodityId]?.quantity ?? 0;
                      holdFreed += Math.min(holdQty, inp.quantity * b);
                    }
                    const spaceNeeded = recipe.outputQuantity * b - holdFreed;
                    if (spaceNeeded <= freeCargo) {
                      maxBySpace = b;
                    } else {
                      break;
                    }
                  }
                }

                const unitFee = recipe.processingFee;
                const maxByCredits = Math.floor(player.credits / Math.max(1, unitFee));
                const maxBatches = isLocalSupported
                  ? Math.max(0, Math.min(maxByInputs, maxByCredits, maxBySpace))
                  : 0;

                const baseSellSource = outEntry?.price ?? outDef?.basePrice ?? recipe.processingFee;
                const batchRevenue = baseSellSource * recipe.outputQuantity;

                return (
                  <div
                    key={recipe.id}
                    className="bg-[#040810] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {outDef && (
                            <CommodityThumbnail
                              commodity={outDef}
                              imageKey={recipe.id}
                              imagePathOverride={recipe.imagePath ?? outDef.imagePath}
                              sizeClass="w-10 h-10 rounded-lg"
                              iconSizeClass="w-5 h-5"
                              failedIds={failedImages}
                              onImageError={handleImageError}
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs text-zinc-500">
                              {outDef?.category} · Yield {recipe.outputQuantity}t / batch
                            </div>
                            <h3
                              className="text-lg font-semibold text-zinc-100 mt-0.5 truncate"
                              style={{ fontFamily: 'var(--font-display)' }}
                            >
                              {recipe.outputName}
                            </h3>
                          </div>
                        </div>

                        <div className="text-right font-mono tabular-nums">
                          <div className="text-sm font-semibold text-amber-400">
                            {batchRevenue.toLocaleString()} cr
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            Local sell / batch
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-zinc-400 leading-relaxed">
                        {recipe.description}
                      </p>

                      <div className="pt-2 border-t border-cyan-500/20 space-y-1.5">
                        <div className="text-[11px] text-zinc-500">
                          Required Inputs (Hold{localWarehouse ? ' + Locker' : ''}) &amp; Fee
                        </div>
                        {recipe.inputs.map((inp) => {
                          const cDef = COMMODITY_MAP[inp.commodityId];
                          const holdOwned = player.ship.cargo[inp.commodityId]?.quantity ?? 0;
                          const whOwned = localWarehouse?.items[inp.commodityId]?.quantity ?? 0;
                          const totalOwned = holdOwned + whOwned;
                          const enough = totalOwned >= inp.quantity;
                          return (
                            <div
                              key={inp.commodityId}
                              className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {cDef && (
                                  <CommodityThumbnail
                                    commodity={cDef}
                                    imageKey={`input_${recipe.id}_${inp.commodityId}`}
                                    sizeClass="w-5 h-5 rounded"
                                    iconSizeClass="w-3 h-3"
                                    failedIds={failedImages}
                                    onImageError={handleImageError}
                                  />
                                )}
                                <span className="font-sans text-zinc-300 truncate">
                                  {cDef?.name ?? inp.commodityId}
                                </span>
                                {cDef?.isMineable && (
                                  <span className="font-sans text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 shrink-0">
                                    Mined
                                  </span>
                                )}
                              </div>
                              <span
                                className={`shrink-0 ${
                                  enough ? 'text-emerald-400' : 'text-zinc-400'
                                }`}
                              >
                                {totalOwned}t
                                {whOwned > 0 && (
                                  <span className="text-[10px] text-teal-400 ml-1">
                                    ({whOwned}w)
                                  </span>
                                )}{' '}
                                / {inp.quantity}t
                              </span>
                            </div>
                          );
                        })}
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                          <span className="font-sans text-zinc-400">Fabrication Fee</span>
                          <span className="text-zinc-200">
                            {unitFee.toLocaleString()} cr
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-cyan-500/20 flex items-center justify-between gap-3">
                      {isLocalSupported ? (
                        <>
                          <span
                            className={`text-xs font-medium ${
                              isBlockaded ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {isBlockaded ? 'Suspended (Blockade)' : 'Bay Online'}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBlockaded || maxBatches < 1}
                              onClick={() => onManufacture(recipe, 1)}
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors"
                            >
                              Produce 1 Batch
                            </button>
                            {!isBlockaded && maxBatches > 1 && (
                              <button
                                type="button"
                                onClick={() => onManufacture(recipe, maxBatches)}
                                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#070E18] border border-cyan-500/30 hover:border-cyan-400/55 text-cyan-100 hover:bg-cyan-950/50 transition-colors font-mono tabular-nums"
                              >
                                Max ({maxBatches})
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-zinc-500">
                          Requires {recipe.requiredEconomies.join(' / ')} · Tech{' '}
                          {recipe.minTechLevel}+
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {filteredRecipes.length === 0 && (
                <div className="col-span-full bg-[#040810] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 text-center text-sm text-zinc-500">
                  No manufacturing outputs available at this station matching your filter.
                  Switch to &ldquo;All Outputs&rdquo; to inspect galactic recipes.
                </div>
              )}
              </div>
            </div>
          </div>
        )}

        {/* Sub-Tab: Commodity Exchange (2-Column Workspace) */}
        {subTab === 'exchange' && (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-5">
            {/* Left Column: Filters + Scrollable Commodity List */}
            <div className="lg:col-span-7 xl:col-span-8 flex flex-col min-h-0 gap-3">
              {/* Search & Single Filter Dropdown (Right Side of Search) */}
              <div className="shrink-0 flex items-center gap-2 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter commodities by name..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#070E18] border border-cyan-500/25 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <select
                  value={marketFilter}
                  onChange={(e) => {
                    soundFX.playClick();
                    setMarketFilter(e.target.value as MarketFilterOption);
                  }}
                  aria-label="Filter commodities by category or cargo hold"
                  className="shrink-0 bg-[#070E18] border border-cyan-500/25 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
                >
                  <option value="All">All Classes</option>
                  <option value="In Hold">In Cargo Hold</option>
                  {CLASS_FILTERS.filter((cls) => cls !== 'All').map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              {/* Scrollable Commodity Rows Box */}
              <div className="flex-1 min-h-0 overflow-y-auto bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 space-y-1.5">
                {filteredCommodities.map((comm) => {
                  const entry = system.market[comm.id] ?? {
                    price: comm.basePrice,
                    stock: 0,
                    demand: 0,
                    supply: 0,
                    priceHistory: [comm.basePrice, comm.basePrice],
                  };
                  const buyPrice = entry.price;
                  const sellPrice = entry.price;
                  const hold = player.ship.cargo[comm.id];
                  const holdQty = hold?.quantity ?? 0;
                  const deltaFromBase = Math.round(
                    ((buyPrice - comm.basePrice) / comm.basePrice) * 100
                  );
                  const isSelected = activeComm.id === comm.id;
                  const vis = getCommodityVisual(comm);

                  const badgeStyle =
                    deltaFromBase <= -12
                      ? 'bg-emerald-500/20 border-emerald-400/35 text-emerald-300'
                      : deltaFromBase >= 12
                      ? 'bg-amber-500/20 border-amber-400/35 text-amber-300'
                      : 'bg-[#070E18] border-cyan-500/25 text-zinc-300';

                  return (
                    <button
                      key={comm.id}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setSelectedCommodityId(comm.id);
                      }}
                      className={`w-full text-left rounded-[12px] border py-[14px] px-4 flex items-center justify-between gap-3 transition-colors relative overflow-hidden ${
                        isSelected
                          ? 'bg-[#081322] border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.16)]'
                          : 'bg-[#040810] border-cyan-500/20 hover:bg-[#081322]/75 hover:border-cyan-400/45'
                      }`}
                    >
                      {/* Subtle left category accent strip */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 inset-y-0 w-1 ${vis.barClass} ${
                          isSelected ? 'opacity-100' : 'opacity-65'
                        }`}
                      />

                      <div className="flex items-center gap-3 min-w-0 pl-1">
                        <CommodityThumbnail
                          commodity={comm}
                          sizeClass="w-9 h-9 rounded-lg"
                          iconSizeClass="w-4 h-4"
                          failedIds={failedImages}
                          onImageError={handleImageError}
                        />

                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-zinc-100 truncate">
                            {comm.name}
                          </div>
                          <div className="text-[11px] text-zinc-400 flex items-center gap-1.5">
                            <span>{comm.category}</span>
                            {holdQty > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-teal-300 font-mono tabular-nums font-medium">
                                  {holdQty}t in hold
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 sm:gap-6 shrink-0 font-mono tabular-nums">
                        <span className="text-xs sm:text-sm text-zinc-300 w-12 text-right">
                          {entry.stock}t
                        </span>

                        <div className="w-20 text-right">
                          <div className="text-sm sm:text-base font-bold text-zinc-100 leading-tight">
                            {buyPrice.toLocaleString()} cr
                          </div>
                          {sellPrice !== buyPrice && (
                            <div className="text-[10px] text-zinc-500 leading-tight">
                              Sell {sellPrice.toLocaleString()}
                            </div>
                          )}
                        </div>

                        <span
                          className={`text-xs font-semibold px-2.5 py-0.5 rounded-md border w-14 text-center ${badgeStyle}`}
                        >
                          {deltaFromBase > 0 ? `+${deltaFromBase}%` : `${deltaFromBase}%`}
                        </span>
                      </div>
                    </button>
                  );
                })}

                {filteredCommodities.length === 0 && (
                  <div className="bg-[#040810] border border-cyan-500/25 rounded-[12px] py-[14px] px-4 text-center text-sm text-zinc-500">
                    No commodities match your current filter.
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Live Commodity Console */}
            <aside className="lg:col-span-5 xl:col-span-4 min-h-0 flex flex-col">
              <div className="bg-[#040810] border border-cyan-500/30 rounded-[12px] overflow-hidden shadow-[0_0_24px_rgba(6,182,212,0.12)] max-h-full overflow-y-auto">
                {/* Console Header */}
                <div className="px-4 py-[14px] bg-[#070E18] border-b border-cyan-500/20 flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-200">
                    Live Commodity Console
                  </span>
                </div>

                <div className="py-[14px] px-4 space-y-5">
                {/* Commodity Identity */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3.5">
                    <CommodityThumbnail
                      commodity={activeComm}
                      sizeClass="w-14 h-14 rounded-[12px]"
                      iconSizeClass="w-7 h-7"
                      failedIds={failedImages}
                      onImageError={handleImageError}
                    />
                    <div className="min-w-0">
                      <h2
                        className="text-2xl font-bold text-zinc-50 truncate"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {activeComm.name}
                      </h2>
                      <div className="mt-1">
                        <span className="inline-block px-2 py-0.5 text-[11px] font-medium rounded bg-[#070E18] border border-cyan-500/25 text-zinc-300">
                          {activeComm.category}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {activeComm.description}
                  </p>
                </div>

                {/* Smooth Bezier Area Chart */}
                <ConsolePriceChart
                  values={activeEntry.priceHistory}
                  basePrice={activeComm.basePrice}
                  commodityId={activeComm.id}
                />

                {/* Supply Chain & Regional Flow Readout */}
                <div className="bg-[#070E18] border border-cyan-500/25 rounded-[12px] p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-300 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-teal-400" />
                      <span>Supply & Regional Flow</span>
                    </span>
                    {activeEntry.supplyChain?.shortageSeverity && (
                      <span
                        className={`text-[11px] font-mono font-medium ${
                          activeEntry.supplyChain.shortageSeverity === 'Critical Shortage'
                            ? 'text-rose-400'
                            : activeEntry.supplyChain.shortageSeverity === 'Tight'
                            ? 'text-amber-400'
                            : activeEntry.supplyChain.shortageSeverity === 'Surplus'
                            ? 'text-emerald-400'
                            : 'text-zinc-400'
                        }`}
                      >
                        {activeEntry.supplyChain.shortageSeverity}
                      </span>
                    )}
                  </div>

                  {/* Stock vs Target Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-zinc-400">
                      <span>Station Reserve vs Target</span>
                      <span>
                        {activeEntry.stock}t / {activeEntry.targetStock}t (
                        {Math.round(
                          (activeEntry.stock / Math.max(1, activeEntry.targetStock)) * 100
                        )}
                        %)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#040810] rounded-full overflow-hidden border border-cyan-500/25">
                      <div
                        className={`h-full transition-all duration-300 ${
                          activeEntry.stock / Math.max(1, activeEntry.targetStock) < 0.45
                            ? 'bg-rose-400'
                            : activeEntry.stock / Math.max(1, activeEntry.targetStock) > 1.3
                            ? 'bg-emerald-400'
                            : 'bg-teal-400'
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              4,
                              Math.round(
                                (activeEntry.stock / Math.max(1, activeEntry.targetStock * 2)) * 100
                              )
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                    <div className="bg-[#040810] border border-cyan-500/20 rounded-lg p-2">
                      <div className="text-[10px] text-zinc-400">Daily Production</div>
                      <div className="text-sm font-bold text-zinc-100 mt-0.5">
                        +{activeEntry.dailyProduction}t / day
                      </div>
                    </div>
                    <div className="bg-[#040810] border border-cyan-500/20 rounded-lg p-2">
                      <div className="text-[10px] text-zinc-400">Daily Consumption</div>
                      <div className="text-sm font-bold text-zinc-100 mt-0.5">
                        -{activeEntry.dailyConsumption}t / day
                      </div>
                    </div>
                  </div>

                  {activeEntry.supplyChain && (
                    <div className="text-[11px] text-zinc-400 flex items-center justify-between border-t border-cyan-500/20 pt-2">
                      <span>Regional Trade Pressure:</span>
                      <span className="font-mono tabular-nums text-zinc-200">
                        {activeEntry.supplyChain.flowDirection === 'exporting' ? (
                          <span className="text-amber-300">
                            Exporting +{activeEntry.supplyChain.regionalDemandDelta}t/d
                            {activeEntry.supplyChain.dominantPartnerName
                              ? ` to ${activeEntry.supplyChain.dominantPartnerName}`
                              : ''}
                          </span>
                        ) : activeEntry.supplyChain.flowDirection === 'importing' ? (
                          <span className="text-sky-300">
                            Importing {activeEntry.supplyChain.regionalDemandDelta}t/d
                            {activeEntry.supplyChain.dominantPartnerName
                              ? ` from ${activeEntry.supplyChain.dominantPartnerName}`
                              : ''}
                          </span>
                        ) : (
                          <span className="text-zinc-500">Stable Hyperlane Flow</span>
                        )}
                      </span>
                    </div>
                  )}
                </div>

                {/* 4-Column Stat Readout */}
                <div className="grid grid-cols-4 border border-cyan-500/25 rounded-[12px] divide-x divide-cyan-500/20 bg-[#070E18] text-center">
                  <div className="py-2.5 px-1.5">
                    <div className="text-[11px] text-zinc-400">Buy / Sell</div>
                    <div className="text-sm font-bold font-mono tabular-nums text-zinc-100 mt-0.5">
                      {activeBuyPrice.toLocaleString()}
                      {activeSellPrice !== activeBuyPrice && (
                        <span className="text-[11px] font-medium text-emerald-400">
                          /{activeSellPrice.toLocaleString()}
                        </span>
                      )}{' '}
                      cr
                    </div>
                  </div>
                  <div className="py-2.5 px-1.5">
                    <div className="text-[11px] text-zinc-400">Galactic Avg.</div>
                    <div className="text-sm font-bold font-mono tabular-nums text-zinc-100 mt-0.5">
                      {activeComm.basePrice.toLocaleString()} cr
                    </div>
                  </div>
                  <div className="py-2.5 px-1.5">
                    <div className="text-[11px] text-zinc-400">Station Stock</div>
                    <div className="text-sm font-bold font-mono tabular-nums text-zinc-100 mt-0.5">
                      {activeEntry.stock}t
                    </div>
                  </div>
                  <div className="py-2.5 px-1.5">
                    <div className="text-[11px] text-zinc-400">In Cargo Hold</div>
                    <div className="text-sm font-bold font-mono tabular-nums text-zinc-100 mt-0.5">
                      {activeHoldQty}t
                    </div>
                  </div>
                </div>

                {/* Instant Buy & Sell Action Row */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    {[1, 5, 25].map((amt) => (
                      <button
                        key={`console_buy_${amt}`}
                        type="button"
                        disabled={isBlockaded || activeMaxBuy < amt}
                        onMouseEnter={() =>
                          setHoverTradePreview({ side: 'buy', qty: amt })
                        }
                        onMouseLeave={() => setHoverTradePreview(null)}
                        onClick={() => onBuyCommodity(activeComm.id, amt)}
                        className="px-2.5 py-2 text-xs font-mono font-semibold rounded-lg bg-[#070E18] border border-cyan-500/25 text-zinc-100 hover:border-amber-400/70 hover:bg-cyan-950/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                      >
                        +{amt}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={isBlockaded || activeMaxBuy < 2}
                      onMouseEnter={() =>
                        setHoverTradePreview({
                          side: 'buy',
                          qty: Math.max(1, Math.floor(activeMaxBuy / 2)),
                        })
                      }
                      onMouseLeave={() => setHoverTradePreview(null)}
                      onClick={() =>
                        onBuyCommodity(
                          activeComm.id,
                          Math.max(1, Math.floor(activeMaxBuy / 2))
                        )
                      }
                      className="px-2.5 py-2 text-xs font-semibold rounded-lg bg-[#070E18] border border-cyan-500/25 text-amber-300 hover:border-amber-400/70 hover:bg-cyan-950/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      Half
                    </button>
                    <button
                      type="button"
                      disabled={isBlockaded || activeMaxBuy <= 0}
                      onMouseEnter={() =>
                        setHoverTradePreview({ side: 'buy', qty: activeMaxBuy })
                      }
                      onMouseLeave={() => setHoverTradePreview(null)}
                      onClick={() => onBuyCommodity(activeComm.id, activeMaxBuy)}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-amber-400/15 border border-amber-400/60 text-amber-200 hover:bg-amber-400/25 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      Max
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {[1, 5].map((amt) => (
                      <button
                        key={`console_sell_${amt}`}
                        type="button"
                        disabled={isBlockaded || activeHoldQty < amt}
                        onMouseEnter={() =>
                          setHoverTradePreview({ side: 'sell', qty: amt })
                        }
                        onMouseLeave={() => setHoverTradePreview(null)}
                        onClick={() => onSellCommodity(activeComm.id, amt)}
                        className="px-2.5 py-2 text-xs font-mono font-semibold rounded-lg bg-[#070E18] border border-cyan-500/25 text-zinc-100 hover:border-emerald-400/70 hover:bg-cyan-950/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                      >
                        -{amt}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={isBlockaded || activeHoldQty < 2}
                      onMouseEnter={() =>
                        setHoverTradePreview({
                          side: 'sell',
                          qty: Math.max(1, Math.floor(activeHoldQty / 2)),
                        })
                      }
                      onMouseLeave={() => setHoverTradePreview(null)}
                      onClick={() =>
                        onSellCommodity(
                          activeComm.id,
                          Math.max(1, Math.floor(activeHoldQty / 2))
                        )
                      }
                      className="px-2.5 py-2 text-xs font-semibold rounded-lg bg-[#070E18] border border-cyan-500/25 text-emerald-300 hover:border-emerald-400/70 hover:bg-cyan-950/50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      Half
                    </button>
                    <button
                      type="button"
                      disabled={isBlockaded || activeHoldQty <= 0}
                      onMouseEnter={() =>
                        setHoverTradePreview({ side: 'sell', qty: activeHoldQty })
                      }
                      onMouseLeave={() => setHoverTradePreview(null)}
                      onClick={() => onSellCommodity(activeComm.id, activeHoldQty)}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      Sell All
                    </button>
                  </div>
                </div>

                {/* Starport Locker Quick Action if Leased */}
                {player.warehouses?.[system.id] && (
                  <div className="pt-2 border-t border-cyan-500/20 flex items-center justify-between text-xs">
                    <span className="text-zinc-400 font-mono tabular-nums">
                      Locker Stored:{' '}
                      <span className="text-teal-300 font-semibold">
                        {player.warehouses[system.id].items[activeComm.id]?.quantity ?? 0}t
                      </span>
                    </span>

                    {activeHoldQty > 0 && onDepositWarehouse && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          onDepositWarehouse(activeComm.id, activeHoldQty);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded bg-[#070E18] border border-cyan-500/30 text-amber-300 hover:border-cyan-400/60 transition-colors"
                      >
                        <ArrowDownToLine className="w-3 h-3" />
                        <span>Deposit {activeHoldQty}t to Locker</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Console Footer Readout */}
              <div className="px-5 py-3 bg-[#070E18] border-t border-cyan-500/20 flex items-center justify-between gap-3 text-xs font-mono tabular-nums">
                <div>
                  {hoverTradePreview ? (
                    hoverTradePreview.side === 'buy' ? (
                      <span className="text-zinc-400 font-sans">
                        Total Cost:{' '}
                        <span className="font-mono font-semibold text-zinc-100">
                          {previewGross.toLocaleString()} cr
                        </span>
                      </span>
                    ) : (
                      <span className="text-zinc-400 font-sans flex flex-wrap items-center gap-2">
                        <span>
                          Gross:{' '}
                          <span className="font-mono text-zinc-300">
                            +{previewGross.toLocaleString()} cr
                          </span>
                        </span>
                        {previewTax > 0 ? (
                          <span className="text-amber-400 font-mono text-[11px]">
                            (-{previewTax.toLocaleString()} cr {Math.round(portSpecs.salesTaxRate * 100)}% tax)
                          </span>
                        ) : (
                          <span className="text-emerald-400 font-mono text-[11px]">
                            (0% tax)
                          </span>
                        )}
                        <span>
                          Net Proceeds:{' '}
                          <span className="font-mono font-semibold text-emerald-400">
                            +{previewNet.toLocaleString()} cr
                          </span>
                        </span>
                      </span>
                    )
                  ) : (
                    <span className="text-zinc-400 font-sans flex items-center gap-2">
                      <span>
                        Max Buy:{' '}
                        <span className="font-mono font-semibold text-zinc-100">
                          {activeMaxBuy}t
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="text-[11px] text-zinc-400">
                        {portSpecs.liquidityLabel}
                      </span>
                    </span>
                  )}
                </div>

                <div className="text-zinc-400 font-sans">
                  {hoverTradePreview ? 'Cargo Hold after trade: ' : 'Cargo Hold: '}
                  <span className="font-mono font-semibold text-zinc-100">
                    {cargoAfterTrade}/{shipStats.cargoCapacity}t
                  </span>
                  {shipStats.charterCargoUsed > 0 && (
                    <span className="font-mono text-[11px] text-amber-300 ml-1">
                      ({shipStats.charterCargoUsed}t charter)
                    </span>
                  )}
                </div>
              </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
