import React, { useState } from 'react';
import {
  X,
  BookOpen,
  Store,
  Briefcase,
  Compass,
  ShieldAlert,
  Trophy,
  Pickaxe,
  Package,
  Landmark,
  Anchor,
  Flame,
  AlertTriangle,
  Archive,
  CreditCard,
  Radio,
  Crosshair,
  ShieldCheck,
} from 'lucide-react';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

type GuideTab =
  | 'MARKETS'
  | 'JOBS_SHIPS'
  | 'NAVIGATION'
  | 'COMBAT_UNDERWORLD'
  | 'SAVES_MILESTONES';

export interface OperationsManualModalProps {
  onClose: () => void;
}

export type TradersGuideModalProps = OperationsManualModalProps;

const GUIDE_TABS: {
  id: GuideTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'MARKETS', label: 'Commerce, Ledger & Industry', icon: Store },
  { id: 'JOBS_SHIPS', label: 'Fleet, Mortgage & Charters', icon: Briefcase },
  { id: 'NAVIGATION', label: 'Navigation & Starports', icon: Compass },
  { id: 'COMBAT_UNDERWORLD', label: 'Tactics, Customs & Off-Grid', icon: ShieldAlert },
  { id: 'SAVES_MILESTONES', label: 'Captain, Inventory & Archives', icon: Trophy },
];

export const OperationsManualModal: React.FC<OperationsManualModalProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('MARKETS');

  useRightClickBack(
    true,
    () => {
      soundFX.playClick();
      onClose();
    },
    80
  );

  return (
    <div className="fixed inset-0 z-[70] bg-[#03070E]/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-3xl bg-[#040810] border border-cyan-500/35 rounded-[14px] overflow-hidden flex flex-col max-h-[90vh] shadow-[0_0_40px_rgba(6,182,212,0.2)]">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#070E18] border-b border-cyan-500/25 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3
                  className="text-lg font-bold text-zinc-100"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Starbound Frontier — Operations Manual
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-cyan-950/70 border border-cyan-500/40 text-cyan-300">
                  v3.0
                </span>
              </div>
              <p className="text-xs text-cyan-200/70 mt-0.5">
                Flight, commerce, and fleet operations manual · Available anytime from Start Menu or Top Bar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-cyan-100 hover:bg-cyan-950/50 transition-colors cursor-pointer"
            aria-label="Close Operations Manual"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 sm:px-6 py-2.5 bg-[#03070E] border-b border-cyan-500/20 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {GUIDE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveTab(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#081322] text-amber-300 border border-cyan-400/50 shadow-sm'
                    : 'text-zinc-400 hover:text-cyan-100 hover:bg-[#070E18] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 p-5 sm:p-6 overflow-y-auto space-y-4 text-sm text-zinc-300 leading-relaxed">
          {activeTab === 'MARKETS' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>1. Live Supply, Demand &amp; Economy Archetypes</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Each star system produces and consumes <span className="text-zinc-200">20 legal commodities</span>{' '}
                  (plus contraband) daily based on its Economy Archetype (
                  <span className="text-zinc-200">
                    Mining, Agricultural, Refinery, Industrial, High-Tech, Trade Hub, or Frontier
                  </span>
                  ) and Tech Level. Markets calculate prices dynamically based on local inventory relative to equilibrium targets.
                  Buying large lots drains local stock and increases buy prices; dumping surplus inventory depresses sell prices until daily production cycles rebalance the exchange.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-2">
                <h4 className="font-semibold text-cyan-300 flex items-center gap-1.5">
                  <Landmark className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>2. Republic Space Ports vs. Frontier Space Outposts</span>
                </h4>
                <div className="space-y-2 text-xs text-zinc-400 leading-relaxed">
                  <div className="p-2.5 rounded-lg bg-[#050C17] border border-cyan-500/30 space-y-1">
                    <div className="font-semibold text-cyan-200 flex items-center justify-between">
                      <span>Republic Space Ports (Full Administration)</span>
                      <span className="font-mono text-[10px] text-cyan-300 px-1.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40">
                        Automated Ledger
                      </span>
                    </div>
                    <p>
                      Directly wired into the Galactic Republic tax grid. Docking fees (<span className="text-zinc-200 font-mono">50–150 cr</span>)
                      and sales taxes (<span className="text-amber-300 font-mono">8%–10%</span>) are automatically
                      settled via the Automated Port Ledger upon jump arrival and legal commodity sales. Republic ports offer{' '}
                      <span className="text-zinc-200 font-medium">High Liquidity &amp; Thin Margins</span> with deep inventories
                      (targets 95–200t+) and stable prices—providing reliable, low-risk cash flow to pay down your daily mortgage.
                      Republic systems host full drydock shipyards, Republic Central Bank branches, and high-value Priority Charters.
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#120F0A]/70 border border-amber-500/30 space-y-1">
                    <div className="font-semibold text-amber-200 flex items-center justify-between">
                      <span>Frontier Space Outposts (Minimal Administration)</span>
                      <span className="font-mono text-[10px] text-amber-300 px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/40">
                        Unmetered Outpost
                      </span>
                    </div>
                    <p>
                      Outer-sector mining rocks, orbital outposts, and freeports operating outside core Republic tax jurisdiction. Enjoy{' '}
                      <span className="text-emerald-300 font-medium">0% sales tax</span> and zero or nominal pad fees (<span className="text-zinc-200 font-mono">0–15 cr</span>).
                      Frontier Space ports feature <span className="text-zinc-200 font-medium">High Volatility &amp; Fat Margins</span> with shallow stock reserves (14–40t);
                      vital imports (food, parts, fuel) spike sharply during shortages, while local primary exports dump cheap for fat arbitrage spreads.
                      Outposts provide basic refueling/patch pads only (no drydock shipyards or Central Bank branches).
                    </p>
                  </div>
                </div>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-teal-300 flex items-center gap-1.5">
                  <Archive className="w-4 h-4 text-teal-400 shrink-0" />
                  <span>3. Starport Locker Storage (Local Warehousing)</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Lease a private Starport Locker at any orbital station to stockpile goods locally without tying up your ship&apos;s cargo hold.
                  Three lease tiers are available:{' '}
                  <span className="text-zinc-200 font-medium">Standard Locker</span> (50t @ 15 cr/day),{' '}
                  <span className="text-zinc-200 font-medium">Commercial Vault</span> (120t @ 35 cr/day), or{' '}
                  <span className="text-zinc-200 font-medium">Industrial Bay</span> (300t @ 75 cr/day).
                  Deposit surplus commodities when prices hit rock bottom, store mined ores for batch manufacturing, or withdraw stock when market shortages spike. Daily lease upkeep is deducted upon jumping.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-cyan-300 flex items-center gap-1.5">
                  <Pickaxe className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>4. Orbital Cluster Mining &amp; Per-System Cooldowns</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Mining, Frontier, and belt-rich systems host an outer{' '}
                  <span className="text-zinc-200 font-medium">Mining Cluster</span> accessible from
                  the System Landing console. Click{' '}
                  <span className="text-zinc-200 font-medium">Mining Cluster</span> and choose{' '}
                  <span className="text-zinc-200 font-medium">Extract Ore</span> to harvest zero-cost
                  raw feedstocks directly into free hold space—spanning{' '}
                  <span className="text-zinc-200">
                    Water Ice, Ferrous Ore, Rare Silicates, Deuterium Gas, Titanium Ore, Helium-3, and Resonant Crystal
                  </span>
                  . Each belt tracks a persistent <span className="font-mono text-amber-300">4-day base cooldown</span> that ticks down as Galactic Days pass.
                  Equip a <span className="text-zinc-200">Rotary Plasma Drill</span> or{' '}
                  <span className="text-zinc-200">Seismic Vein Scanner</span> to boost yields and compress cooldowns down to{' '}
                  <span className="font-mono text-cyan-300">2 days</span>.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>5. Instant Station Manufacturing Chains</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Station fabrication bays craft mined raw feedstocks into high-margin refined goods instantly—including{' '}
                  <span className="text-zinc-200">
                    Alloy Plates, Synthetic Polymers, Fuel Cells, Cryo-Coolant, Microprocessors, Medical Kits, Mining Rigs, Cargo Drones, and Quantum Cores
                  </span>
                  . Carry the required raw inputs in your cargo hold and pay the nominal station fabrication fee to multiply your profit margins.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>6. Trade Relays &amp; Galactic Trade Ledger</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Market prices are recorded for all visited and telemetric-scanned systems. Install a{' '}
                  <span className="text-zinc-200 font-medium">Trade Relay</span> (1-hop scanner) or{' '}
                  <span className="text-zinc-200 font-medium">Subspace Trade Relay</span> (3-hop scanner) at a Shipyard to unlock the{' '}
                  <span className="text-zinc-200 font-medium">Trade Ledger</span> tab in your Market console.
                  The Trade Ledger calculates complete multi-system net runs, automatically factoring in travel distance, fuel burn expenses, cargo volume limits, and destination sales taxes.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>7. Sector Events &amp; The Galactic Wire</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Sector-wide economic disruptions—including <span className="text-emerald-400">Trade Booms</span>,{' '}
                  <span className="text-cyan-300">Ore Booms</span> (tripled rare ore rates and extraction yields),{' '}
                  <span className="text-amber-300">Supply Shortages</span>,{' '}
                  <span className="text-rose-400">Smuggler Crackdowns</span>, and{' '}
                  <span className="text-rose-400">Pirate Blockades</span>—trigger dynamically and stream across the{' '}
                  <span className="text-zinc-200 font-medium">Galactic Wire</span> ticker on your navigation display.
                </p>
              </div>
            </>
          )}

          {activeTab === 'JOBS_SHIPS' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-2">
                <h4 className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>1. GTR Flight Exam, Fixed Starter Loans &amp; Daily Interest</span>
                </h4>
                <div className="space-y-1.5 text-xs text-zinc-400 leading-relaxed">
                  <p>
                    All independent captains start at the <span className="text-cyan-200 font-medium">Galactic Transit Registry (GTR)</span> with{' '}
                    <span className="font-mono text-amber-400">0 cr</span> personal capital and must run the 30-second{' '}
                    <span className="text-zinc-200 font-medium">Navigational Hazard Simulation</span>.
                    Every candidate receives the same fixed <span className="font-mono text-zinc-200">25,000 cr</span> Republic starter loan, while your flight score determines the{' '}
                    <span className="text-zinc-200 font-medium">daily interest rate</span> stamped by the Gate 04 clerk:{' '}
                    <span className="text-zinc-200 font-mono">0–10</span> (0.65%/day surcharge),{' '}
                    <span className="text-zinc-200 font-mono">10–20</span> (0.40%/day standard),{' '}
                    <span className="text-zinc-200 font-mono">20–30+</span> (0.20%/day VIP discount), or{' '}
                    <span className="text-zinc-200 font-mono">0.85%/day</span> after a crash reboot.
                    You use that fixed loan to buy your first vessel and carry remaining funds as working capital.
                  </p>
                  <p>
                    <span className="text-zinc-200 font-medium">Daily Interest Deduction:</span> Daily interest is calculated strictly on your{' '}
                    <span className="text-cyan-200 font-medium">loan principal</span> (not vessel cost) and auto-deducted each midnight when the Galactic Day advances (Day 1 → Day 2).
                    Extra principal payments at any Republic Space Bank branch immediately lower tomorrow&apos;s daily interest bite.
                  </p>
                </div>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>2. Basic Pilot&apos;s License &amp; GTD Flight School Exams</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  New captains start with a <span className="text-cyan-300 font-medium">Basic Pilot&apos;s License</span> granting full access to planetary markets, mining, manufacturing, shipyards, and banking.
                  Official guild contracts unlock by passing practical simulator exams at the <span className="text-cyan-300 font-medium">GTD Flight School</span> (<span className="font-mono text-amber-300">10,000 cr</span> initial enrollment; <span className="font-mono text-zinc-200">1,500 cr</span> re-tests):{' '}
                  <span className="text-zinc-200 font-medium">Commercial Freight</span> (Hazardous Hauling Corridor Run),{' '}
                  <span className="text-zinc-200 font-medium">Passenger Transit</span> (Rapid Orbital Shuttle Run), or{' '}
                  <span className="text-zinc-200 font-medium">Republic Bounty Hunter</span> (Cat &amp; Mouse Fugitive Intercept Sim).
                  Hold up to <span className="font-mono text-zinc-200">4</span> concurrent charters, including Priority Warrants and Pirate Blockade suppression bounties.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-cyan-300 flex items-center gap-1.5">
                  <Landmark className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>3. Republic Central Bank &amp; Compound Savings Vault</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  In the central sectors of <span className="text-cyan-300 font-medium">Republic Space</span>, the Central Bank offers mortgage refinancing,
                  credit expansion up to <span className="font-mono text-zinc-200">500,000 cr</span>, and a secure{' '}
                  <span className="text-emerald-400 font-medium">Savings Vault</span> paying compound daily returns:
                  <span className="font-mono text-emerald-400"> 1.5%/day</span> Prime Vault (unlocked when your loan debt is zero) or{' '}
                  <span className="font-mono text-amber-300">0.8%/day</span> Standard Vault.
                  Note: Outer Rim Frontier worlds lie too far from Republic territory for bank branches and rely on local barter.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Anchor className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>4. Six Ship Classes &amp; Drydock Shipyards</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Full drydock Shipyards at Republic Space worlds broker 6 vessel classes:{' '}
                  <span className="text-zinc-200 font-medium">Sparrow Courier</span> (30t hold, agile),{' '}
                  <span className="text-zinc-200 font-medium">Hopper Shuttle</span> (4 passenger berths),{' '}
                  <span className="text-zinc-200 font-medium">Mule Cargo Ship</span> (65t hold, reliable workhorse),{' '}
                  <span className="text-zinc-200 font-medium">Pathfinder Brig</span> (85t hold, 6 berths, long-range),{' '}
                  <span className="text-zinc-200 font-medium">Valkyrie Clipper</span> (115t hold, 8 berths, 10 Firepower gunship), and{' '}
                  <span className="text-zinc-200 font-medium">Goliath Hauler</span> (240t bulk freighter).
                  Commissioning a new hull returns <span className="font-mono text-amber-400">65%</span> trade-in value on your existing hull and lets you christen your ship with a custom name.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Anchor className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>5. Modular Hardware &amp; Transfer Protocols</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Install auxiliary cargo pods, passenger cabins, extended fuel tanks, jump coil boosters, titanium armor,{' '}
                  <span className="text-cyan-300">Deflector Shield Arrays</span>, <span className="text-cyan-300">Aegis Capacitors</span>,
                  point-defense laser turrets, <span className="text-amber-300">Rotary Plasma Drills</span>,{' '}
                  <span className="text-amber-300">Seismic Vein Scanners</span>, Trade Relays, or stealth cloaks.
                  When purchasing a new ship, all installed modules can be transferred over for a flat{' '}
                  <span className="font-mono text-amber-400 tabular-nums">250 cr</span> tech fee per module.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>6. Starport Lounge &amp; Casino</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Every starport lounge features five recreational games of skill and chance:{' '}
                  <span className="text-zinc-200 font-medium">Cosmic Dice</span>,{' '}
                  <span className="text-zinc-200 font-medium">Orbital Blackjack</span>,{' '}
                  <span className="text-zinc-200 font-medium">Quantum Slots</span>,{' '}
                  <span className="text-zinc-200 font-medium">5-Card Draw Poker</span>, and the galactic{' '}
                  <span className="text-zinc-200 font-medium">Frontier Lotto</span>.
                </p>
              </div>
            </>
          )}

          {activeTab === 'NAVIGATION' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>1. Hyperlane Plotting &amp; Instant Plot Course &amp; Jump</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Select any star on the Galaxy Map or click <span className="text-amber-300 font-medium">Plot Course &amp; Jump</span> inside active contract cards to plot and engage the lowest-fuel multi-hop hyperlane route from your current berth.
                  Fuel consumption scales with distance and your hull&apos;s Jump Efficiency rating.
                  Each jump tick advances Galactic Days—triggering daily economy drift, loan interest deductions, bank vault yields, and belt cooldowns.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>2. Sector Jurisdictions &amp; Space Classifications</span>
                </h4>
                <div className="space-y-1 text-xs text-zinc-400 leading-relaxed">
                  <p>
                    <span className="text-sky-300 font-medium">High Security (Republic Space):</span> The central heart of the galaxy, heavily patrolled with Republic customs sweeps on illegal cargo. Automated port ledgers, Central Bank branches, and full drydock shipyards.
                  </p>
                  <p>
                    <span className="text-amber-400 font-medium">Frontier Space (Outer Rim):</span> Far-flung outer rim outposts beyond Republic reach—the Republic doesn&apos;t maintain banks, drydocks, or tax ledgers out here, leaving 0% sales taxes and volatile spreads.
                  </p>
                  <p>
                    <span className="text-rose-400 font-medium">Lawless:</span> The farthest deep-rim territories with frequent corsair ambushes, active off-grid Black Markets, and zero Republic oversight, banking, or shipyards.
                  </p>
                </div>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>3. Starport Pad Services (Refuel &amp; Repair)</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  All starports—both Republic Space hubs and Frontier Space outposts—provide automated refueling pads and hull repair berths.
                  Fuel prices reflect local energy availability (Republic: <span className="font-mono text-zinc-200">3–5 cr/unit</span>; Frontier: <span className="font-mono text-zinc-200">4–7 cr/unit</span>).
                  Hull structural repairs cost a standard <span className="font-mono text-zinc-200">8 cr/point</span>.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-cyan-300 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>4. Sector Telemetry &amp; Map Scope Filters</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Use the map control panel to search systems by name, filter by Economy Archetype, or isolate ports by Territory Scope
                  (<span className="text-cyan-300 font-medium">Republic Space</span> vs.{' '}
                  <span className="text-amber-300 font-medium">Frontier Space</span>). Selected stars display real-time surplus exports, local shortages, and jurisdiction specs.
                </p>
              </div>
            </>
          )}

          {activeTab === 'COMBAT_UNDERWORLD' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Crosshair className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>1. Tactical Turn-Based Combat &amp; Shield Deflection</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Hostile mid-jump intercepts (Corsair Raiders, Syndicate Enforcers, or elite{' '}
                  <span className="text-rose-300">Apex Bounty Hunters</span>) enter tactical turn-based combat.
                  Shields absorb incoming laser and plasma fire completely before Hull takes structural damage.
                  Each combat turn you can choose to <span className="text-zinc-200 font-medium">Fire Broadside</span> for maximum direct damage,{' '}
                  <span className="text-zinc-200 font-medium">Target Subsystems</span>,{' '}
                  <span className="text-zinc-200 font-medium">Boost Shields</span> (recharges deflector energy and braces against 40% incoming damage), or{' '}
                  <span className="text-zinc-200 font-medium">Disengage</span> to hyper-jump away.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>2. Subsystem Targeting &amp; Damage States</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Precision targeting allows you to focus fire on specific enemy modules:
                  <br />• <span className="text-zinc-200 font-medium">Weapons:</span> Degrades enemy firepower, cutting their damage output.
                  <br />• <span className="text-zinc-200 font-medium">Engines:</span> Inhibits enemy evasion, locks down retreat, and improves your disengage odds.
                  <br />• <span className="text-zinc-200 font-medium">Shields:</span> Collapses deflector capacitors, preventing shield regeneration.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>3. Republic Bounty Warrants &amp; Pirate Blockades</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Certified <span className="text-cyan-300 font-medium">Republic Bounty Hunters</span> accept wanted fugitive warrants, pirate sweeps, and blockade suppression orders.
                  Named fugitives and pirate patrols trigger an <span className="text-rose-300 font-medium">Auto-Ambush</span> upon jump arrival at the target sector;
                  active <span className="text-rose-300 font-medium">Pirate Blockades</span> halt local markets until you dock and choose{' '}
                  <span className="text-zinc-100 font-medium">Engage Pirate Blockade</span> to defeat the Corsair Corvette flagship and claim your bounty payout in the Vessel or Contracts view.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>4. Customs Sweeps, Stealth Hardware &amp; Transponders</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  High Security lanes deploy customs patrol sweeps targeting contraband{' '}
                  <span className="text-rose-300 font-medium">Restricted Stims</span>.
                  Install a <span className="text-zinc-200 font-medium">Subspace Scanner Jammer</span> (+10% jump fuel, ~14% inspection risk) or{' '}
                  <span className="text-zinc-200 font-medium">Phase Cloaking Module</span> (+15% jump fuel, ~6% catch risk) at a Shipyard, or acquire a{' '}
                  <span className="text-zinc-200 font-medium">Forged Sector Transponder</span> (masks contraband for 5 consecutive jumps).
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-rose-400 flex items-center gap-1.5">
                  <Radio className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>5. The Black Market &amp; Syndicate Loans</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Underworld brokers emerge in Lawless systems, blockaded worlds, crackdowns, and rotating 4-day off-grid frequencies.
                  The <span className="text-rose-300 font-medium">Black Market</span> tab enables lucrative stim trafficking and emergency{' '}
                  <span className="text-zinc-200 font-medium">Syndicate Credit</span> (+40% upfront fee, compounding daily at{' '}
                  <span className="font-mono text-rose-400">3.5%/day</span> until repaid).
                </p>
              </div>
            </>
          )}

          {activeTab === 'SAVES_MILESTONES' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>1. Captain&apos;s Profile, Active Charters &amp; Hold Drawer</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Click your <span className="text-zinc-200 font-medium">Captain Portrait</span> in the top-left HUD anytime to open your command dropdown and view{' '}
                  <span className="text-zinc-200 font-medium">Vessel, Debt &amp; Active Charters</span> (with one-click{' '}
                  <span className="text-amber-300 font-medium">Plot Course &amp; Jump</span>),{' '}
                  <span className="text-zinc-200 font-medium">Hold Inventory</span>, and{' '}
                  <span className="text-zinc-200 font-medium">Career Milestones</span>.
                  Filter across <span className="text-zinc-200">Trade Cargo</span>,{' '}
                  <span className="text-cyan-300">Mined Ores</span>,{' '}
                  <span className="text-amber-300">Sealed Charter Freight</span>, and{' '}
                  <span className="text-zinc-200">Installed Gear</span> with local valuation and jettison controls.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>2. Twelve Career Milestones &amp; Captain Titles</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Track 12 Career Milestones spanning Commerce, Exploration, Industry, Guilds, and Combat.
                  Completing milestones unlocks prestigious equippable <span className="text-amber-400 font-medium">Captain Titles</span>{' '}
                  (e.g.{' '}
                  <span className="text-zinc-200 italic">Free Trader, Starfarer, Master Miner, Charter Master, Void Corsair, Frontier Legend</span>)
                  in your Captain&apos;s status panel.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/20 space-y-1.5">
                <h4 className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Archive className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>3. Save Slots, Difficulty Modes &amp; JSON Import/Export</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Choose between <span className="text-zinc-200 font-medium">Frontier</span> (relaxed encounters),{' '}
                  <span className="text-zinc-200 font-medium">Tycoon</span> (balanced sandbox economy), or{' '}
                  <span className="text-zinc-200 font-medium">Ironclad</span> (hostile galaxy) modes.
                  All 4 independent save slots persist locally in your browser—auto-saving after every jump and trade.
                  Use <span className="text-cyan-300 font-medium">Export .JSON</span> and{' '}
                  <span className="text-cyan-300 font-medium">Import Save</span> on the Load or Save Slots screen to back up or transfer campaigns across browsers.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3 bg-[#070E18] border-t border-cyan-500/25 flex items-center justify-between shrink-0">
          <span className="text-xs text-cyan-200/50 font-mono">
            Republic Charter Compliance · Standard Protocol
          </span>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#040810] hover:bg-cyan-950/50 text-cyan-100 border border-cyan-500/35 hover:border-cyan-400 rounded-lg transition-colors cursor-pointer"
          >
            Close Manual
          </button>
        </div>
      </div>
    </div>
  );
};

// Backwards compatibility alias
export const TradersGuideModal = OperationsManualModal;
