import React, { useMemo, useState, useEffect } from 'react';
import {
  Coins,
  Shield,
  Package,
  Compass,
  Wrench,
  Trash2,
  Trophy,
  CheckCircle2,
  Pickaxe,
  Search,
  Factory,
  Store,
  Anchor,
  Cpu,
  Radio,
  EyeOff,
  Gauge,
  Boxes,
  ArrowRight,
  ClipboardList,
  Clock,
  Navigation,
  Users,
  Crosshair,
  ShieldAlert,
} from 'lucide-react';
import {
  COMMODITY_MAP,
  formatLicenseName,
  MANUFACTURING_RECIPES,
  SHIP_CLASSES,
  SHIP_UPGRADES,
} from '../data/commodities';
import {
  evaluateAllMilestones,
  getEquippedTitleInfo,
  getUnlockedTitles,
  LEGEND_TITLE_LABEL,
  MILESTONE_CATEGORIES,
  TOTAL_MILESTONES,
} from '../data/milestones';
import {
  ComputedShipStats,
  findShortestRoute,
  getPassengersUsed,
  getPlayerMortgageBreakdown,
} from '../engine/economyEngine';
import {
  Contract,
  GalaxyState,
  JobLicense,
  PlayerState,
  ShipUpgrade,
  StarSystem,
} from '../types/game';
import { formatGameDate } from '../utils/date';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

export type ProfileTab = 'VESSEL' | 'INVENTORY' | 'MILESTONES';
type InventoryScope = 'all' | 'cargo' | 'mined' | 'gear';

interface PlayerInfoModalProps {
  player: PlayerState;
  galaxy: GalaxyState;
  shipStats: ComputedShipStats;
  currentSystem: StarSystem;
  initialTab?: ProfileTab;
  onClose: () => void;
  onJettisonCargo: (commodityId: string, quantity?: number) => void;
  onSelectTitle: (titleId: string) => void;
  onCompleteContract?: (contractId: string) => void;
  onEngageBountyTarget?: (contractId: string) => void;
  onPlotAndJump?: (systemId: string) => void;
  onOpenContracts?: () => void;
  onOpenMarket?: () => void;
  onOpenManufacturing?: () => void;
  onOpenShipyard?: () => void;
}

function getUpgradeCategoryLabel(cat?: ShipUpgrade['category']): string {
  switch (cat) {
    case 'mining':
      return 'Mining Rig';
    case 'cargo':
      return 'Cargo Hold';
    case 'defense':
      return 'Defense';
    case 'stealth':
      return 'Stealth ECM';
    case 'navigation':
      return 'Navigation';
    case 'propulsion':
      return 'Propulsion';
    case 'cabin':
      return 'Passenger';
    default:
      return 'Ship Module';
  }
}

function UpgradeIcon({ category }: { category?: ShipUpgrade['category'] }) {
  switch (category) {
    case 'mining':
      return <Pickaxe className="w-4 h-4 text-amber-400" />;
    case 'defense':
      return <Shield className="w-4 h-4 text-cyan-300" />;
    case 'stealth':
      return <EyeOff className="w-4 h-4 text-rose-400" />;
    case 'navigation':
      return <Radio className="w-4 h-4 text-sky-400" />;
    case 'propulsion':
      return <Gauge className="w-4 h-4 text-emerald-400" />;
    case 'cargo':
      return <Boxes className="w-4 h-4 text-amber-300" />;
    default:
      return <Cpu className="w-4 h-4 text-zinc-300" />;
  }
}

function resolveContractLicense(ctr: Contract): JobLicense {
  if (ctr.licenseRequired) return ctr.licenseRequired;
  if (ctr.type === 'Taxi') return 'Transit';
  if (ctr.type === 'Bounty' || ctr.type === 'Pirate Sweep' || ctr.type === 'Blockade') {
    return 'Bounty Hunter';
  }
  return 'Freight Hauler';
}

export const PlayerInfoModal: React.FC<PlayerInfoModalProps> = ({
  player,
  galaxy,
  shipStats,
  currentSystem,
  initialTab = 'VESSEL',
  onClose,
  onJettisonCargo,
  onSelectTitle,
  onCompleteContract,
  onEngageBountyTarget,
  onPlotAndJump,
  onOpenContracts,
  onOpenMarket,
  onOpenManufacturing,
  onOpenShipyard,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [invScope, setInvScope] = useState<InventoryScope>('all');
  const [invSearch, setInvSearch] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useRightClickBack(
    true,
    () => {
      soundFX.playClick();
      onClose();
    },
    95
  );

  const [isOpenAnim, setIsOpenAnim] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setIsOpenAnim(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const cargoManifest = useMemo(() => {
    return Object.values(player.ship.cargo)
      .filter((item) => item.quantity > 0)
      .map((item) => {
        const def = COMMODITY_MAP[item.commodityId];
        const localPrice = currentSystem.market[item.commodityId]?.price ?? def?.basePrice ?? 0;
        const marketValue = localPrice * item.quantity;
        const totalCost = Math.round(item.avgCost * item.quantity);
        const unrealized = marketValue - totalCost;
        const matchingRecipes = MANUFACTURING_RECIPES.filter((r) =>
          r.inputs.some((inp) => inp.commodityId === item.commodityId)
        );
        const localRecipes = matchingRecipes.filter((r) =>
          currentSystem.manufacturingOutputs.includes(r.id)
        );
        return {
          ...item,
          name: def?.name ?? item.commodityId,
          category: def?.category ?? 'Raw Materials',
          isMineable: Boolean(def?.isMineable),
          imagePath: def?.imagePath,
          miningOrigin: def?.miningOrigin,
          localPrice,
          marketValue,
          unrealized,
          matchingRecipes,
          localRecipes,
        };
      })
      .sort((a, b) => b.marketValue - a.marketValue);
  }, [player.ship.cargo, currentSystem.market, currentSystem.manufacturingOutputs]);

  const evaluatedMilestones = useMemo(
    () => evaluateAllMilestones(player, galaxy, shipStats),
    [player, galaxy, shipStats]
  );
  const unlockedCount = evaluatedMilestones.filter((m) => m.progress.unlocked).length;
  const equippedTitle = getEquippedTitleInfo(player);
  const unlockedTitles = useMemo(() => getUnlockedTitles(player), [player]);

  const totalCargoValue = cargoManifest.reduce((s, c) => s + c.marketValue, 0);
  const currentShipDef =
    SHIP_CLASSES.find((s) => s.id === player.ship.classId) ?? SHIP_CLASSES[0];
  const shipTradeInValue = Math.round(currentShipDef.baseCost * 0.65);

  const passengersUsed = getPassengersUsed(player.activeContracts);
  const ownedLicenses = player.licenses ?? [];
  const activeContracts = useMemo(
    () => player.activeContracts.filter((c) => c.status === 'Active'),
    [player.activeContracts]
  );
  const autoLoadCharters = useMemo(
    () =>
      activeContracts.filter(
        (c) => c.loadMode === 'auto' && (c.quantity ?? 0) > 0
      ),
    [activeContracts]
  );
  const centralDebt = player.debt ?? 0;
  const mortgageBreakdown = getPlayerMortgageBreakdown(player);
  const syndicateDebt = player.syndicateDebt ?? 0;
  const transponderJumps = player.transponderJumps ?? 0;

  const installedGear = useMemo(() => {
    return player.ship.upgrades.map((uid, idx) => {
      const def = SHIP_UPGRADES.find((u) => u.id === uid);
      return {
        uid,
        slotIndex: idx + 1,
        def,
        name: def?.name ?? uid,
        category: def?.category,
        description: def?.description ?? 'Installed vessel subsystem.',
      };
    });
  }, [player.ship.upgrades]);

  const normalizedSearch = invSearch.trim().toLowerCase();
  const filteredCargoItems = useMemo(() => {
    if (invScope === 'gear') return [];
    return cargoManifest.filter((item) => {
      if (invScope === 'cargo' && item.isMineable) return false;
      if (invScope === 'mined' && !item.isMineable) return false;
      if (!normalizedSearch) return true;
      return (
        item.name.toLowerCase().includes(normalizedSearch) ||
        item.category.toLowerCase().includes(normalizedSearch) ||
        item.matchingRecipes.some((r) =>
          r.outputName.toLowerCase().includes(normalizedSearch)
        )
      );
    });
  }, [cargoManifest, invScope, normalizedSearch]);

  const filteredCharters = useMemo(() => {
    if (invScope !== 'all' && invScope !== 'cargo') return [];
    return autoLoadCharters.filter((ctr) => {
      if (!normalizedSearch) return true;
      const commName =
        (ctr.commodityId && COMMODITY_MAP[ctr.commodityId]?.name) || 'Client Freight';
      const destName =
        galaxy.systems[ctr.destinationSystemId]?.name ?? ctr.destinationSystemId;
      return (
        commName.toLowerCase().includes(normalizedSearch) ||
        destName.toLowerCase().includes(normalizedSearch)
      );
    });
  }, [autoLoadCharters, invScope, normalizedSearch, galaxy.systems]);

  const filteredGearItems = useMemo(() => {
    if (invScope !== 'all' && invScope !== 'gear') return [];
    return installedGear.filter((gear) => {
      if (!normalizedSearch) return true;
      return (
        gear.name.toLowerCase().includes(normalizedSearch) ||
        gear.description.toLowerCase().includes(normalizedSearch) ||
        getUpgradeCategoryLabel(gear.category).toLowerCase().includes(normalizedSearch)
      );
    });
  }, [installedGear, invScope, normalizedSearch]);

  return (
    <div className="fixed top-[270px] left-3 z-[90] pointer-events-none">
      <div
        className={`pointer-events-auto w-[min(46rem,calc(100vw-1.5rem))] bg-[#040810]/95 backdrop-blur-md border border-cyan-500/35 rounded-[12px] overflow-hidden flex flex-col max-h-[calc(100vh-17.75rem)] shadow-[0_24px_64px_rgba(0,0,0,0.85),0_0_32px_rgba(6,182,212,0.16)] origin-top transition-all duration-200 ease-out ${
          isOpenAnim ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
        }`}
      >
        {/* Header: Ship Name + Tabs Across */}
        <div className="px-4 sm:px-5 py-3 bg-[#070E18] border-b border-cyan-500/25 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <h2
            className="text-lg font-bold text-amber-400 truncate"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {player.ship.customName}
          </h2>

          <div className="flex items-center gap-1 p-1 bg-[#040810] border border-cyan-500/25 rounded-[10px] max-w-full overflow-x-auto shrink-0">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setActiveTab('VESSEL');
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-[7px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'VESSEL'
                  ? 'bg-[#081322] text-cyan-100 border border-cyan-400/45'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              Vessel
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setActiveTab('INVENTORY');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-[7px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'INVENTORY'
                  ? 'bg-[#081322] text-amber-400 border border-cyan-400/45'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Inventory</span>
              <span className="font-mono tabular-nums text-zinc-400">
                ({shipStats.cargoUsed}t)
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setActiveTab('MILESTONES');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-[7px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'MILESTONES'
                  ? 'bg-[#081322] text-amber-400 border border-cyan-400/45'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Milestones</span>
              <span className="font-mono tabular-nums text-zinc-400">
                ({unlockedCount}/{TOTAL_MILESTONES})
              </span>
            </button>
          </div>
        </div>

        {/* Locked Tab Body with Internal Scroll Boxes */}
        {activeTab === 'VESSEL' ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-y-auto p-4 gap-3">

            {(mortgageBreakdown.active || centralDebt > 0 || syndicateDebt > 0 || transponderJumps > 0) && (
              <div className="shrink-0 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {mortgageBreakdown.active && (
                  <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex items-center justify-between font-mono tabular-nums">
                    <span className="font-sans text-zinc-400">
                      Mortgage ({mortgageBreakdown.minDailyPayment.toLocaleString()} cr/d)
                    </span>
                    <span className="text-rose-400 font-semibold">
                      {mortgageBreakdown.principal.toLocaleString()} cr
                    </span>
                  </div>
                )}
                {centralDebt > 0 && (
                  <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex items-center justify-between font-mono tabular-nums">
                    <span className="font-sans text-zinc-400">Central Bank Debt</span>
                    <span className="text-amber-300 font-semibold">
                      {centralDebt.toLocaleString()} cr
                    </span>
                  </div>
                )}
                {syndicateDebt > 0 && (
                  <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex items-center justify-between font-mono tabular-nums">
                    <span className="font-sans text-zinc-400">Syndicate Tab (3.5%/d)</span>
                    <span className="text-rose-400 font-semibold">
                      {syndicateDebt.toLocaleString()} cr
                    </span>
                  </div>
                )}
                {transponderJumps > 0 && (
                  <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex items-center justify-between font-mono tabular-nums">
                    <span className="font-sans text-zinc-400">Forged Transponder</span>
                    <span className="text-cyan-300 font-semibold">
                      {transponderJumps} jump{transponderJumps === 1 ? '' : 's'}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Vessel Specs & Exploration Metrics */}
            <div className="shrink-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-24 h-24 rounded-[12px] bg-[#040810] border border-cyan-500/25 shrink-0 overflow-hidden flex items-center justify-center">
                  {shipStats.imagePath && (
                    <img
                      src={shipStats.imagePath}
                      alt={shipStats.shipClassName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>

                <div className="flex-1 w-full space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-zinc-400">{shipStats.role}</div>
                      <div className="text-base font-semibold text-zinc-100">
                        {shipStats.shipClassName}
                      </div>
                    </div>
                    <span className="text-xs font-mono text-zinc-400 tabular-nums">
                      Trade-In: {shipTradeInValue.toLocaleString()} cr
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-2 text-xs font-mono tabular-nums pt-2 border-t border-cyan-500/20">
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
                    <div>
                      <div className="text-zinc-500 font-sans">Fuel / 100ly</div>
                      <div className="text-zinc-100 font-semibold">
                        {shipStats.jumpEfficiency} u
                      </div>
                    </div>
                    <div>
                      <div className="text-zinc-500 font-sans">Scanner</div>
                      <div className="text-zinc-100 font-semibold">
                        {shipStats.scannerRange === 0
                          ? 'None'
                          : `${shipStats.scannerRange} hop${
                              shipStats.scannerRange > 1 ? 's' : ''
                            }`}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Installed Upgrades & Exploration */}
              <div className="lg:col-span-5 py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-200 inline-flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-amber-400" />
                    Installed Modules
                  </span>
                  <span className="font-mono text-zinc-400 tabular-nums">
                    {player.ship.upgrades.length} / {shipStats.upgradeSlots} slots
                  </span>
                </div>

                {player.ship.upgrades.length === 0 ? (
                  <div className="text-xs text-zinc-500">
                    No modular upgrades installed yet. Visit a Shipyard to equip cargo
                    racks, auxiliary fuel cells, or scanners.
                  </div>
                ) : (
                  <div className="max-h-20 overflow-y-auto pr-1 space-y-1">
                    {player.ship.upgrades.map((uid) => {
                      const upg = SHIP_UPGRADES.find((u) => u.id === uid);
                      return (
                        <div key={uid} className="text-xs text-zinc-300">
                          {upg?.name ?? uid}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-2 border-t border-cyan-500/20 flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="font-sans text-zinc-400">Passenger Berths</span>
                  <span className="text-zinc-100 font-semibold">
                    {passengersUsed} / {shipStats.passengerCapacity}
                  </span>
                </div>

                <div className="pt-2 border-t border-cyan-500/20 flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="font-sans text-zinc-400 inline-flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-cyan-300" />
                    Systems Visited
                  </span>
                  <span className="text-zinc-100 font-semibold">
                    {player.systemsVisited} / {galaxy.systemOrder.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Hold & Rig Quick Summary (Full management on Inventory tab) */}
            <div className="shrink-0 py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-5 text-xs font-mono tabular-nums">
                <div>
                  <div className="font-sans text-zinc-400">Hold Capacity</div>
                  <div className="text-sm font-semibold text-zinc-100 mt-0.5">
                    {shipStats.cargoUsed} / {shipStats.cargoCapacity}t
                  </div>
                </div>
                <div>
                  <div className="font-sans text-zinc-400">Mined Ores</div>
                  <div className="text-sm font-semibold text-amber-300 mt-0.5">
                    {shipStats.minedResourceUsed}t
                  </div>
                </div>
                <div>
                  <div className="font-sans text-zinc-400">Trade Cargo</div>
                  <div className="text-sm font-semibold text-zinc-100 mt-0.5">
                    {shipStats.tradeCargoUsed}t
                  </div>
                </div>
                <div>
                  <div className="font-sans text-zinc-400">Hold Value</div>
                  <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                    {totalCargoValue.toLocaleString()} cr
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveTab('INVENTORY');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#040810] border border-amber-400/50 text-amber-300 hover:bg-amber-400/15 transition-colors cursor-pointer"
              >
                <Package className="w-3.5 h-3.5" />
                <span>Open Unified Inventory</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Active Charters & Contract Info (on First Tab) */}
            <div className="shrink-0 rounded-[12px] bg-[#070E18] border border-cyan-500/25 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2.5 font-mono tabular-nums">
                  <span className="font-sans font-semibold text-zinc-200 inline-flex items-center gap-1.5">
                    <ClipboardList className="w-3.5 h-3.5 text-amber-400" />
                    <span>Active Charters</span>
                  </span>
                  <span className="text-amber-400 font-semibold">
                    {activeContracts.length} / 4
                  </span>
                  <span className="text-zinc-700" aria-hidden="true">·</span>
                  <span className="text-zinc-400 font-sans">
                    Completed:{' '}
                    <span className="font-mono text-emerald-400 font-semibold">
                      {player.careerStats?.contractsCompleted ?? 0}
                    </span>
                  </span>
                  <span className="text-zinc-700" aria-hidden="true">·</span>
                  <span className="text-zinc-400 font-sans">
                    Licenses:{' '}
                    <span className={ownedLicenses.length > 0 ? 'text-zinc-100 font-medium' : 'text-amber-300'}>
                      {ownedLicenses.length > 0
                        ? ownedLicenses.map(formatLicenseName).join(', ')
                        : 'None'}
                    </span>
                  </span>
                </div>

                {onOpenContracts && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      onClose();
                      onOpenContracts();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg bg-[#040810] border border-cyan-500/30 text-zinc-200 hover:border-amber-400/50 hover:text-amber-300 transition-colors cursor-pointer"
                  >
                    <ClipboardList className="w-3 h-3 text-amber-400" />
                    <span>Contracts Board</span>
                  </button>
                )}
              </div>

              {activeContracts.length === 0 ? (
                <div className="py-4 px-3 rounded-[10px] bg-[#040810] border border-cyan-500/20 text-xs text-zinc-400 leading-relaxed">
                  {ownedLicenses.length > 0
                    ? 'No active contracts right now. Visit any Station Contracts Board to accept Freight, Passenger Transit, or Republic Bounty charters.'
                    : 'No active contracts yet. Certify at the GTD Flight School to unlock Freight, Transit, and Bounty Hunter contracts.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {activeContracts.map((ctr) => {
                    const destSys = galaxy.systems[ctr.destinationSystemId];
                    const originSys = galaxy.systems[ctr.originSystemId];
                    const isAtDest = currentSystem.id === ctr.destinationSystemId;
                    const daysLeft = ctr.deadlineDay - galaxy.day;
                    const isAutoLoad = ctr.loadMode === 'auto';
                    const isBounty = Boolean(ctr.bountyKind);
                    const isNeutralized = Boolean(ctr.targetNeutralized);
                    const ownedQty = ctr.commodityId
                      ? player.ship.cargo[ctr.commodityId]?.quantity ?? 0
                      : 0;
                    const hasCargo =
                      isAutoLoad || !ctr.commodityId || ownedQty >= (ctr.quantity ?? 0);
                    const canComplete = isBounty ? isNeutralized : isAtDest && hasCargo;
                    const route = !isAtDest
                      ? findShortestRoute(
                          galaxy.systems,
                          currentSystem.id,
                          ctr.destinationSystemId,
                          shipStats.effectiveJumpEfficiency
                        )
                      : null;

                    return (
                      <div
                        key={`dropdown_ctr_${ctr.id}`}
                        className="bg-[#040810] border border-cyan-500/25 rounded-[12px] py-3 px-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] text-zinc-400 flex flex-wrap items-center gap-1.5">
                              <span>{resolveContractLicense(ctr)}</span>
                              <span aria-hidden="true">·</span>
                              <span className={isBounty ? 'text-rose-400 font-medium' : ''}>
                                {ctr.type}
                              </span>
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
                                    {isAutoLoad ? 'Auto-Load' : 'Manual Source'}
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>
                                {originSys ? `${originSys.name} → ` : 'To '}
                                <span className="text-zinc-200 font-medium">
                                  {destSys?.name ?? 'Unknown'}
                                </span>
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-zinc-100 mt-0.5 truncate">
                              {ctr.title}
                            </div>
                          </div>

                          <div className="text-right font-mono tabular-nums shrink-0">
                            <div className="text-sm font-semibold text-amber-400">
                              +{ctr.rewardCredits.toLocaleString()} cr
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums pt-2 border-t border-cyan-500/20">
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
                            <span className={hasCargo ? 'text-emerald-400' : 'text-zinc-400'}>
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

                          {isBounty && (
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isNeutralized ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              <Crosshair className="w-3.5 h-3.5" />
                              {isNeutralized
                                ? 'Neutralized'
                                : ctr.bountyKind === 'blockade'
                                ? 'Blockade Active'
                                : 'Warrant Active'}
                            </span>
                          )}
                        </div>

                        {(isBounty && (isNeutralized || (isAtDest && onEngageBountyTarget))) ||
                        (!isBounty && isAtDest && onCompleteContract) ||
                        (!isAtDest && onPlotAndJump) ? (
                          <div className="flex items-center gap-2 pt-0.5">
                            {isBounty ? (
                              isNeutralized && onCompleteContract ? (
                                <button
                                  type="button"
                                  onClick={() => onCompleteContract(ctr.id)}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Claim Republic Bounty (+{ctr.rewardCredits.toLocaleString()} cr)</span>
                                </button>
                              ) : isAtDest && onEngageBountyTarget ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundFX.playClick();
                                    onEngageBountyTarget(ctr.id);
                                  }}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500/20 border border-rose-400/70 text-rose-200 hover:bg-rose-500/30 transition-colors cursor-pointer"
                                >
                                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                                  <span>
                                    {ctr.bountyKind === 'blockade'
                                      ? 'Engage Pirate Blockade'
                                      : `Intercept ${ctr.targetName ?? 'Target'}`}
                                  </span>
                                </button>
                              ) : onPlotAndJump ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundFX.playClick();
                                    onPlotAndJump(ctr.destinationSystemId);
                                  }}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#070E18] border border-amber-400/45 text-amber-300 hover:bg-amber-400/15 hover:border-amber-400 transition-colors cursor-pointer"
                                >
                                  <Navigation className="w-3.5 h-3.5 text-amber-400" />
                                  <span>
                                    Plot Course &amp; Jump to {destSys?.name ?? 'Target Sector'}
                                    {route?.reachable
                                      ? ` (${route.totalFuel}u · ${route.totalDays}d)`
                                      : ''}
                                  </span>
                                </button>
                              ) : null
                            ) : isAtDest && onCompleteContract ? (
                              <button
                                type="button"
                                disabled={!canComplete}
                                onClick={() => onCompleteContract(ctr.id)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 text-zinc-950 hover:bg-emerald-400 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {hasCargo
                                    ? isAutoLoad
                                      ? 'Unload & Collect Payout'
                                      : 'Deliver & Collect Payout'
                                    : 'Missing Required Cargo'}
                                </span>
                              </button>
                            ) : onPlotAndJump ? (
                              <button
                                type="button"
                                onClick={() => {
                                  soundFX.playClick();
                                  onPlotAndJump(ctr.destinationSystemId);
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#070E18] border border-amber-400/45 text-amber-300 hover:bg-amber-400/15 hover:border-amber-400 transition-colors cursor-pointer"
                              >
                                <Navigation className="w-3.5 h-3.5 text-amber-400" />
                                <span>
                                  Plot Course &amp; Jump to {destSys?.name ?? 'Destination'}
                                  {route?.reachable
                                    ? ` (${route.totalFuel}u · ${route.totalDays}d)`
                                    : ''}
                                </span>
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'INVENTORY' ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 gap-3">
            {/* Inventory Telemetry Strip */}
            <div className="shrink-0 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25">
                <div className="text-xs text-zinc-400 inline-flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-amber-400" />
                  <span>Cargo Hold Capacity</span>
                </div>
                <div className="text-xl font-mono font-bold text-zinc-100 tabular-nums mt-1">
                  {shipStats.cargoUsed} / {shipStats.cargoCapacity}t
                </div>
                <div className="text-[11px] font-mono text-zinc-500 tabular-nums mt-0.5">
                  Trade {shipStats.tradeCargoUsed}t · Mined {shipStats.minedResourceUsed}t · Charter{' '}
                  {shipStats.charterCargoUsed}t
                </div>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25">
                <div className="text-xs text-zinc-400 inline-flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Local Hold Valuation</span>
                </div>
                <div className="text-xl font-mono font-bold text-amber-400 tabular-nums mt-1">
                  {totalCargoValue.toLocaleString()} cr
                </div>
                <div className="text-[11px] font-mono text-zinc-500 tabular-nums mt-0.5">
                  {cargoManifest.length} distinct stack{cargoManifest.length === 1 ? '' : 's'} at{' '}
                  {currentSystem.name}
                </div>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25">
                <div className="text-xs text-zinc-400 inline-flex items-center gap-1.5">
                  <Pickaxe className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Gear &amp; Mining Rig</span>
                </div>
                <div className="text-xl font-mono font-bold text-zinc-100 tabular-nums mt-1">
                  {player.ship.upgrades.length} / {shipStats.upgradeSlots} slots
                </div>
                <div className="text-[11px] font-mono text-zinc-400 tabular-nums mt-0.5">
                  {shipStats.miningYieldBonus > 0 || shipStats.miningCooldownReduction > 0
                    ? `+${shipStats.miningYieldBonus}t Yield · ${shipStats.effectiveMiningCooldownDays}d Cooldown`
                    : `Standard Rig · ${shipStats.effectiveMiningCooldownDays}d Cooldown`}
                </div>
              </div>
            </div>

            {/* Scoped Filter & Search Bar */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 bg-[#070E18] border border-cyan-500/25 rounded-[12px] py-2.5 px-3.5">
              <div className="flex items-center gap-1 flex-wrap">
                {(
                  [
                    { id: 'all', label: 'All Items' },
                    { id: 'cargo', label: 'Cargo & Trade' },
                    { id: 'mined', label: 'Mined Ores' },
                    { id: 'gear', label: 'Ship Gear' },
                  ] as const
                ).map((scope) => (
                  <button
                    key={scope.id}
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setInvScope(scope.id);
                    }}
                    className={`px-3 py-1 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap cursor-pointer ${
                      invScope === scope.id
                        ? 'bg-[#081322] text-amber-400 border border-cyan-400/45'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    {scope.label}
                  </button>
                ))}
              </div>

              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-cyan-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={invSearch}
                  onChange={(e) => setInvSearch(e.target.value)}
                  placeholder="Filter cargo, mined ores, or gear..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#040810] border border-cyan-500/25 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {/* Unified Scrollable Inventory Table & Gear List */}
            <div className="flex-1 min-h-0 rounded-[12px] bg-[#070E18] border border-cyan-500/25 overflow-y-auto divide-y divide-cyan-500/20">
              {filteredCharters.map((ctr) => {
                const commName =
                  (ctr.commodityId && COMMODITY_MAP[ctr.commodityId]?.name) ||
                  'Client Freight';
                const destName =
                  galaxy.systems[ctr.destinationSystemId]?.name ??
                  ctr.destinationSystemId;
                return (
                  <div
                    key={`inv_charter_${ctr.id}`}
                    className="py-[14px] px-4 bg-amber-400/5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#040810] border border-amber-400/40 flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4 text-amber-400" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-amber-200 truncate">
                          {commName} · Sealed Charter Freight
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          Auto-Load Contract → Deliver to {destName} (Due Day {ctr.deadlineDay})
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-5 font-mono tabular-nums shrink-0">
                      <span className="text-amber-300 font-semibold">{ctr.quantity}t</span>
                      <span className="text-emerald-400">
                        {ctr.rewardCredits.toLocaleString()} cr payout
                      </span>
                      <span className="text-[11px] text-zinc-500 font-sans">Locked Hold</span>
                    </div>
                  </div>
                );
              })}

              {filteredCargoItems.map((item) => {
                const showImg = Boolean(item.imagePath) && !failedImages[item.commodityId];
                const isPureMined = item.avgCost <= 0.01;
                return (
                  <div
                    key={`inv_item_${item.commodityId}`}
                    className="py-[14px] px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-[#081322]/60 transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 overflow-hidden bg-[#040810] ${
                          item.isMineable
                            ? 'border-cyan-500/40 text-cyan-300'
                            : 'border-cyan-500/25 text-zinc-300'
                        }`}
                      >
                        {showImg ? (
                          <img
                            src={item.imagePath}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [item.commodityId]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : item.isMineable ? (
                          <Pickaxe className="w-4 h-4" />
                        ) : (
                          <Package className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-zinc-100 text-sm">
                            {item.name}
                          </span>
                          <span
                            className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                              item.isMineable
                                ? 'bg-cyan-500/10 border-cyan-500/35 text-cyan-300'
                                : 'bg-[#040810] border-cyan-500/25 text-zinc-400'
                            }`}
                          >
                            {item.isMineable ? 'Mined Resource' : item.category}
                          </span>
                        </div>

                        {item.matchingRecipes.length > 0 && (
                          <div className="text-[11px] text-zinc-400 truncate">
                            <span className="text-zinc-500">Refines into:</span>{' '}
                            <span
                              className={
                                item.localRecipes.length > 0 ? 'text-emerald-300' : 'text-zinc-300'
                              }
                            >
                              {Array.from(
                                new Set(item.matchingRecipes.map((r) => r.outputName))
                              ).join(' · ')}
                            </span>
                            {item.localRecipes.length > 0 && (
                              <span className="text-emerald-400 ml-1">(Bay Online Here)</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4 shrink-0 font-mono tabular-nums">
                      <div className="text-right">
                        <div className="text-zinc-100 font-semibold">{item.quantity}t</div>
                        <div className="text-[11px] text-zinc-500">
                          {isPureMined
                            ? 'Extracted (0 cr)'
                            : `Avg ${Math.round(item.avgCost).toLocaleString()} cr`}
                        </div>
                      </div>

                      <div className="text-right min-w-[84px]">
                        <div className="text-zinc-100 font-semibold">
                          {item.marketValue.toLocaleString()} cr
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            item.unrealized >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {item.unrealized >= 0 ? '+' : ''}
                          {item.unrealized.toLocaleString()} cr
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {item.quantity > 1 && (
                          <button
                            type="button"
                            onClick={() => onJettisonCargo(item.commodityId, 1)}
                            title="Jettison 1t to free hold space"
                            className="px-2 py-1 text-[11px] rounded bg-[#040810] border border-cyan-500/25 text-zinc-300 hover:text-rose-300 hover:border-rose-500/40 transition-colors cursor-pointer"
                          >
                            -1t
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onJettisonCargo(item.commodityId)}
                          title="Jettison entire stack"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-[#040810] border border-cyan-500/25 text-zinc-400 hover:text-rose-400 hover:border-rose-500/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Jettison</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredGearItems.map((gear) => {
                const isStealth = Boolean(gear.def?.stealthMode);
                const stealthEngaged =
                  isStealth && shipStats.stealthActive && shipStats.stealthMode === gear.def?.stealthMode;
                return (
                  <div
                    key={`inv_gear_${gear.uid}_${gear.slotIndex}`}
                    className="py-[14px] px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#040810] border border-cyan-500/25 flex items-center justify-center shrink-0">
                        <UpgradeIcon category={gear.category} />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-zinc-100 text-sm">
                            {gear.name}
                          </span>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#040810] border border-cyan-500/25 text-amber-300">
                            {getUpgradeCategoryLabel(gear.category)} · Slot {gear.slotIndex}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-snug">
                          {gear.description}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 font-mono tabular-nums text-[11px] text-right">
                      <span
                        className={`px-2 py-0.5 rounded border ${
                          isStealth
                            ? stealthEngaged
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-[#040810] border-cyan-500/25 text-zinc-400'
                            : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                        }`}
                      >
                        {isStealth
                          ? stealthEngaged
                            ? 'Active'
                            : 'Standby'
                          : 'Equipped'}
                      </span>
                    </div>
                  </div>
                );
              })}

              {(invScope === 'gear' || (invScope === 'all' && !normalizedSearch)) &&
                player.ship.upgrades.length < shipStats.upgradeSlots && (
                  <div className="py-3 px-4 flex items-center justify-between gap-3 text-xs text-zinc-500">
                    <span>
                      {shipStats.upgradeSlots - player.ship.upgrades.length} Open Module Slot
                      {shipStats.upgradeSlots - player.ship.upgrades.length === 1 ? '' : 's'} —
                      Equip mining drills, scanners, cargo racks, or defenses at any Shipyard.
                    </span>
                    {onOpenShipyard && currentSystem.hasShipyard && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          onClose();
                          onOpenShipyard();
                        }}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#040810] border border-cyan-500/30 text-amber-300 hover:border-amber-400/60 transition-colors cursor-pointer"
                      >
                        <Anchor className="w-3 h-3" />
                        <span>Shipyard</span>
                      </button>
                    )}
                  </div>
                )}

              {filteredCharters.length === 0 &&
                filteredCargoItems.length === 0 &&
                filteredGearItems.length === 0 && (
                  <div className="py-10 px-4 text-center text-xs text-zinc-500">
                    {normalizedSearch
                      ? 'No cargo, mined ores, or ship gear match your search filter.'
                      : invScope === 'mined'
                      ? 'No mined ores in hold yet. Land at a Mining, Frontier, or belt-rich system and extract from its Mining Cluster.'
                      : invScope === 'gear'
                      ? 'No ship gear or mining modules installed yet. Visit a Shipyard to outfit your hull.'
                      : 'Cargo hold is currently empty. Visit a Station Market or mine an orbital cluster.'}
                  </div>
                )}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden p-4 gap-3">
            {/* Milestone Overview & Captain Title Selector */}
            <div className="shrink-0 py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-zinc-400">
                    Voyage Honors &amp; Active Captain Title
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 mt-0.5">
                    <span className="text-xl font-mono font-bold text-amber-400 tabular-nums">
                      {unlockedCount} / {TOTAL_MILESTONES} Milestones
                    </span>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span className="text-xs font-semibold text-amber-300 bg-amber-400/15 border border-amber-400/40 rounded px-2 py-0.5">
                      Equipped: {equippedTitle.label}
                    </span>
                  </div>
                </div>

                <div className="w-full sm:w-64 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-zinc-400">
                    <span>Career Progress</span>
                    <span>
                      {Math.round((unlockedCount / Math.max(1, TOTAL_MILESTONES)) * 100)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#040810] border border-cyan-500/25 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-[width] duration-300"
                      style={{
                        width: `${Math.round(
                          (unlockedCount / Math.max(1, TOTAL_MILESTONES)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Unlocked Titles Switcher */}
              <div className="pt-3 border-t border-cyan-500/20 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">
                    Unlocked Captain Titles ({unlockedTitles.length - 1}/{TOTAL_MILESTONES + 1} earned)
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    Click any earned title to equip on your Captain badge
                  </span>
                </div>
                <div className="max-h-24 overflow-y-auto pr-1 flex flex-wrap gap-1.5">
                  {unlockedTitles.map((t) => {
                    const isEquipped = equippedTitle.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          onSelectTitle(t.id);
                        }}
                        title={t.source}
                        className={`px-2.5 py-1 text-xs rounded-lg border transition-colors cursor-pointer ${
                          isEquipped
                            ? 'bg-amber-400 text-zinc-950 border-amber-300 font-semibold'
                            : 'bg-[#040810] border-cyan-500/25 text-zinc-300 hover:border-amber-400/50 hover:text-zinc-100'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                  {unlockedCount < TOTAL_MILESTONES && (
                      <span
                      title="Unlock all 12 Career Milestones to earn Frontier Legend"
                      className="px-2.5 py-1 text-xs rounded-lg border border-cyan-500/20 bg-[#040810] text-zinc-500"
                    >
                      {LEGEND_TITLE_LABEL} (12/12)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Grouped Milestones Scroll Box */}
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-5">
            {MILESTONE_CATEGORIES.map((category) => {
              const items = evaluatedMilestones.filter(
                (m) => m.def.category === category
              );
              return (
                <div key={category} className="space-y-2.5">
                  <h3 className="text-sm font-semibold text-zinc-100">{category}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {items.map(({ def, progress, unlockedDay }) => {
                      const pct = Math.min(
                        100,
                        Math.round(
                          (progress.current / Math.max(1, progress.target)) * 100
                        )
                      );
                      const isTitleEquipped = equippedTitle.id === def.id;

                      return (
                        <div
                          key={def.id}
                          className={`py-[14px] px-4 rounded-[12px] bg-[#070E18] border flex flex-col justify-between gap-2.5 ${
                            progress.unlocked
                              ? 'border-amber-400'
                              : 'border-cyan-500/25'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-sm font-semibold text-zinc-100 leading-snug">
                                {def.title}
                              </div>
                              {progress.unlocked ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                              ) : (
                                <Trophy className="w-4 h-4 text-zinc-600 shrink-0 mt-0.5" />
                              )}
                            </div>

                            <p className="text-xs text-zinc-400 leading-relaxed">
                              {def.description}
                            </p>
                          </div>

                          <div className="space-y-2 pt-1">
                            {/* Connected Captain Title Badge & Equip Action */}
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-cyan-500/20">
                              <span className="text-[11px] text-zinc-400 truncate">
                                Title:{' '}
                                <span
                                  className={
                                    progress.unlocked
                                      ? 'text-amber-300 font-semibold'
                                      : 'text-zinc-300 font-medium'
                                  }
                                >
                                  {def.captainTitle}
                                </span>
                              </span>

                              {progress.unlocked && (
                                <button
                                  type="button"
                                  disabled={isTitleEquipped}
                                  onClick={() => {
                                    soundFX.playClick();
                                    onSelectTitle(def.id);
                                  }}
                                  className={`px-2 py-0.5 text-[11px] font-medium rounded border transition-colors shrink-0 cursor-pointer ${
                                    isTitleEquipped
                                      ? 'bg-amber-400/20 border-amber-400/60 text-amber-300 cursor-default'
                                      : 'bg-[#040810] border-cyan-500/25 text-zinc-200 hover:border-amber-400/60 hover:text-amber-200'
                                  }`}
                                >
                                  {isTitleEquipped ? 'Equipped' : 'Equip'}
                                </button>
                              )}
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                                <span
                                  className={
                                    progress.unlocked ? 'text-emerald-400' : 'text-zinc-400'
                                  }
                                >
                                  {progress.unlocked
                                    ? `Unlocked · Day ${unlockedDay ?? galaxy.day}`
                                    : 'In Progress'}
                                </span>
                                <span className="text-zinc-200">
                                  {progress.current.toLocaleString()} /{' '}
                                  {progress.target.toLocaleString()}
                                </span>
                              </div>

                              <div className="h-1.5 w-full rounded-full bg-[#040810] overflow-hidden">
                                <div
                                  className={`h-full transition-[width,background-color] duration-300 ${
                                    progress.unlocked ? 'bg-emerald-400' : 'bg-amber-400/80'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>

                              {progress.unlocked && unlockedDay !== null && (
                                <div className="text-[11px] font-mono text-zinc-500">
                                  {formatGameDate(unlockedDay)}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#070E18] border-t border-cyan-500/25 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'INVENTORY' && onOpenMarket && (
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onClose();
                  onOpenMarket();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/30 text-zinc-200 hover:border-emerald-400/50 hover:text-emerald-300 hover:bg-[#081322] transition-colors cursor-pointer"
              >
                <Store className="w-3.5 h-3.5 text-emerald-400" />
                <span>Market</span>
              </button>
            )}
            {activeTab === 'INVENTORY' && onOpenManufacturing && (
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onClose();
                  onOpenManufacturing();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/30 text-zinc-200 hover:border-amber-400/50 hover:text-amber-300 hover:bg-[#081322] transition-colors cursor-pointer"
              >
                <Factory className="w-3.5 h-3.5 text-amber-400" />
                <span>Manufacturing Bay</span>
              </button>
            )}
            {activeTab === 'VESSEL' && onOpenContracts && (
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onClose();
                  onOpenContracts();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/30 text-zinc-200 hover:border-amber-400/50 hover:text-amber-300 hover:bg-[#081322] transition-colors cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5 text-amber-400" />
                <span>Contracts Board</span>
              </button>
            )}
            {activeTab === 'INVENTORY' && onOpenShipyard && currentSystem.hasShipyard && (
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onClose();
                  onOpenShipyard();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/30 text-zinc-200 hover:border-cyan-400/50 hover:text-cyan-300 hover:bg-[#081322] transition-colors cursor-pointer"
              >
                <Anchor className="w-3.5 h-3.5 text-cyan-400" />
                <span>Shipyard</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-100 hover:bg-[#081322] hover:border-cyan-400/55 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
