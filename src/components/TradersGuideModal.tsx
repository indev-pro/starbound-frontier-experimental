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
} from 'lucide-react';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

type GuideTab =
  | 'MARKETS'
  | 'JOBS_SHIPS'
  | 'NAVIGATION'
  | 'COMBAT_UNDERWORLD'
  | 'SAVES_MILESTONES';

interface TradersGuideModalProps {
  onClose: () => void;
}

const GUIDE_TABS: {
  id: GuideTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'MARKETS', label: 'Markets, Mining & Crafting', icon: Store },
  { id: 'JOBS_SHIPS', label: 'Ships, Jobs & Ports', icon: Briefcase },
  { id: 'NAVIGATION', label: 'Navigation & Sectors', icon: Compass },
  { id: 'COMBAT_UNDERWORLD', label: 'Combat & Underworld', icon: ShieldAlert },
  { id: 'SAVES_MILESTONES', label: 'Inventory, Saves & Titles', icon: Trophy },
];

export const TradersGuideModal: React.FC<TradersGuideModalProps> = ({ onClose }) => {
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
    <div className="fixed inset-0 z-[70] bg-[#0E0E10] flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#161618] border border-[#242428] rounded-[12px] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#161618] border-b border-[#242428] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h3
                className="text-lg font-bold text-zinc-100"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Starbound Frontier — Trader&apos;s Guide
              </h3>
              <p className="text-xs text-zinc-400">
                Commercial operations manual · Available anytime from Start Menu or Top Bar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-[#0E0E10] transition-colors"
            aria-label="Close Trader's Guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-6 py-3 bg-[#0E0E10] border-b border-[#242428] flex items-center gap-1.5 overflow-x-auto shrink-0">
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#161618] text-amber-400'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#161618]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 p-6 overflow-y-auto space-y-4 text-sm text-zinc-300 leading-relaxed">
          {activeTab === 'MARKETS' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  1. Live Supply, Demand &amp; Economy Types
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Each star system produces and consumes <span className="text-zinc-200">20 legal commodities</span>{' '}
                  (plus contraband) daily based on its Economy Type (
                  <span className="text-zinc-200">
                    Mining, Agricultural, Refinery, Industrial, High-Tech, Trade Hub, or Frontier
                  </span>
                  ) and Tech Level. Buying large lots drains local stock and pushes prices upward;
                  selling surplus pushes prices down until daily production cycles rebalance the
                  exchange.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-cyan-300 inline-flex items-center gap-1.5">
                  <Pickaxe className="w-3.5 h-3.5 shrink-0" />
                  <span>2. Orbital Cluster Mining &amp; Per-System Cooldowns</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Mining, Frontier, and many Refinery or Industrial systems host an outer{' '}
                  <span className="text-zinc-200 font-medium">Mining Cluster</span> accessible from
                  the System Landing console. Click{' '}
                  <span className="text-zinc-200 font-medium">Mining Cluster</span> and choose{' '}
                  <span className="text-zinc-200 font-medium">Extract Ore</span> to harvest zero-cost
                  raw feedstocks directly into free hold space—spanning{' '}
                  <span className="text-zinc-200">
                    Water Ice, Ferrous Ore, Rare Silicates, Deuterium Gas, Titanium Ore, Helium-3
                    Isotope, and Resonant Crystal
                  </span>
                  . Each system tracks a persistent{' '}
                  <span className="font-mono text-amber-300">4-day base cooldown</span> saved with
                  your voyage that counts down as Galactic Days pass during jumps. Equip a{' '}
                  <span className="text-zinc-200">Rotary Plasma Drill</span> or{' '}
                  <span className="text-zinc-200">Seismic Vein Scanner</span> at a Shipyard to
                  boost extraction tonnage, rare ore odds, and reduce cooldowns down to{' '}
                  <span className="font-mono text-cyan-300">2 days</span>.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  3. Instant Station Manufacturing Chains
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Mining, Refinery, Industrial, Agricultural, Trade Hub, and High-Tech stations
                  operate fabrication bays that instantly craft mined ores and raw feedstocks into
                  high-margin goods—<span className="text-zinc-200">
                    Alloy Plates (including Titanium-Grade triple batches), Synthetic Polymers,
                    Fuel Cells (and Helium-3 Mixes), Cryo-Coolant, Microprocessors (and Crystal
                    Lattice runs), Medical Kits, Mining Rigs, Cargo Drones, and Quantum Cores
                  </span>
                  . Carry the required inputs in your cargo hold and pay the local fabrication fee.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  4. Trade Relays, Market Telemetry &amp; Trade Ledger
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Market prices are only recorded for systems you have personally visited or scanned.
                  Install a <span className="text-zinc-200 font-medium">Trade Relay</span> (1-hop
                  scanner), <span className="text-zinc-200 font-medium">Seismic Vein Scanner</span>{' '}
                  (1-hop scan + mining boost), or{' '}
                  <span className="text-zinc-200 font-medium">Subspace Trade Relay</span> (3-hop
                  scanner) at any Shipyard to unlock the{' '}
                  <span className="text-zinc-200 font-medium">Trade Ledger</span> tab and compare
                  live arbitrage spreads across mapped systems. Select any mapped star on the Galaxy
                  Map to inspect its <span className="text-zinc-200 font-medium">Surplus Exports</span>{' '}
                  and <span className="text-zinc-200 font-medium">Local Shortages</span>.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-amber-300">
                  5. Galactic Events &amp; The Galactic Wire
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Sector-wide events—including <span className="text-emerald-400">Trade Booms</span>,{' '}
                  <span className="text-cyan-300">Ore Booms</span> (surging mining yields and rare
                  vein rates), <span className="text-amber-300">Supply Shortages</span>,{' '}
                  <span className="text-rose-400">Smuggler Crackdowns</span>, and{' '}
                  <span className="text-rose-400">Pirate Blockades</span>—trigger dynamically as
                  days pass and broadcast live on the{' '}
                  <span className="text-zinc-200 font-medium">Galactic Wire</span> ticker in the map
                  sidebar.
                </p>
              </div>
            </>
          )}

          {activeTab === 'JOBS_SHIPS' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  1. Starting Careers, Licenses &amp; Contract Charters
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Your starting career assigns both your opening license and matching vessel:{' '}
                  <span className="text-zinc-200 font-medium">Merchant</span> starts with the
                  Freight / Cargo License and <span className="text-zinc-200">Mule Cargo Ship</span>{' '}
                  (60t hold); <span className="text-zinc-200 font-medium">Taxi</span> starts with the
                  Passenger Taxi License and <span className="text-zinc-200">Heron Shuttle</span> (8
                  berths); <span className="text-zinc-200 font-medium">Courier</span> starts with the
                  Courier Dispatch License and <span className="text-zinc-200">Sparrow Courier</span>{' '}
                  (low fuel draw). You can hold up to{' '}
                  <span className="font-mono text-zinc-200">4</span> active charters at once and buy
                  the remaining licenses on Spaceport Contract boards—including high-reward{' '}
                  <span className="text-amber-400 font-medium">Diplomatic Courier</span> dispatches.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  2. Six Ship Classes &amp; Custom Naming
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Full drydock Shipyards (Trade Hub, Industrial, and High-Tech worlds) broker 6
                  ship classes: <span className="text-zinc-200">Sparrow Courier</span>,{' '}
                  <span className="text-zinc-200">Heron Shuttle</span>,{' '}
                  <span className="text-zinc-200">Mule Cargo Ship</span>,{' '}
                  <span className="text-zinc-200">Pathfinder Brig</span> (85t / 6 berths), armed{' '}
                  <span className="text-zinc-200">Valkyrie Clipper</span> (115t / 8 berths / 10
                  Firepower), and the <span className="text-zinc-200">Goliath Hauler</span> (240t
                  bulk hold). Trade-in credits{' '}
                  <span className="font-mono text-amber-400">65%</span> of your current hull&apos;s
                  base cost, and you can rename your ship whenever commissioning a new hull.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  3. Modular Equipment, Mining Gear &amp; Module Transfers
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Install cargo racks, passenger berths, auxiliary fuel tanks, calibrated jump
                  coils, titanium armor, <span className="text-cyan-300">Deflector Shield Arrays</span>{' '}
                  / <span className="text-cyan-300">Aegis Capacitor Banks</span>, point-defense
                  turrets, <span className="text-amber-300">Rotary Plasma Drills</span>,{' '}
                  <span className="text-amber-300">Seismic Vein Scanners</span>, trade relays, or
                  stealth modules into open slots. When upgrading hulls, transfer installed modules
                  over for <span className="font-mono text-amber-400 tabular-nums">250 cr</span> each
                  (up to the new hull&apos;s slot limit).
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  4. System Landing Console, Central Bank &amp; Starport Casino
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Docking opens the holographic <span className="text-zinc-200 font-medium">System Landing</span>{' '}
                  console with quick switching between the <span className="text-zinc-200">Planet</span>{' '}
                  (Market, Contracts, Bank, Casino), <span className="text-zinc-200">Station</span>{' '}
                  (Refuel, Repair, Shipyard), and—in belt-rich systems—the{' '}
                  <span className="text-cyan-300">Mining Cluster</span>.
                  In non-Lawless systems, the <span className="text-zinc-200 font-medium">Central Bank</span>{' '}
                  offers loans up to <span className="font-mono text-zinc-200">500,000 cr</span> plus
                  a <span className="text-emerald-400 font-medium">Savings Vault</span> earning{' '}
                  <span className="font-mono text-emerald-400">1.5%/day</span> Prime (zero debt) or{' '}
                  <span className="font-mono text-amber-300">0.8%/day</span> Standard. Every starport
                  also hosts a <span className="text-zinc-200 font-medium">Casino &amp; Lounge</span>{' '}
                  with Cosmic Dice, Blackjack, Orbital Slots, 5-Card Draw Poker, and Frontier Lotto.
                </p>
              </div>
            </>
          )}

          {activeTab === 'NAVIGATION' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  1. Hyperlane Routing, Search &amp; Fuel Planning
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Select any star on the Galaxy Map to plot the lowest-fuel multi-hop route from
                  your current berth, or click <span className="text-zinc-200 font-medium">Plot</span>{' '}
                  on any Active Charter in the sidebar. Use the map toolbar to search systems by
                  name, filter by Economy Type, or zoom/pan across the sector chart. Each jump
                  advances Galactic Days—updating market stock, active events, bank vault interest,
                  and per-system mining cluster cooldowns.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-amber-300">
                  2. System Security Zones &amp; Route Risk
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Every star system operates under one of three security classifications:{' '}
                  <span className="text-sky-300 font-medium">High Security</span> (heavier
                  sector customs inspections on illegal cargo, safe docking, Central Bank access),{' '}
                  <span className="text-amber-400 font-medium">Contested</span> (mixed patrol
                  presence, occasional corsair intercepts, Central Bank access), and{' '}
                  <span className="text-rose-400 font-medium">Lawless</span> (frequent pirate
                  raiders, off-grid Black Market dens, and no Central Bank oversight).
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  3. Open Sandbox Economy &amp; Priority Charters
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  All ports welcome your hull with no territory restrictions—focus freely on
                  arbitrage runs, orbital mining, station manufacturing, or high-paying{' '}
                  <span className="text-amber-300 font-medium">Priority Charters</span> unlocked
                  via your active Cargo, Taxi, and Courier job licenses.
                </p>
              </div>
            </>
          )}

          {activeTab === 'COMBAT_UNDERWORLD' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  1. Tactical Combat, Shields &amp; Subsystem Targeting
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Hostile mid-jump intercepts (Corsair Raiders, Patrol Interceptors, or elite{' '}
                  <span className="text-rose-300">Apex Bounty Hunters</span>) enter turn-based
                  combat. Shields absorb incoming fire before Hull takes damage. Each turn you can{' '}
                  <span className="text-zinc-200 font-medium">Fire Broadside</span> for raw damage,{' '}
                  <span className="text-zinc-200 font-medium">Target Subsystem</span> (degrading enemy{' '}
                  <span className="text-zinc-200">Weapons, Engines, or Shields</span> to Impaired or
                  Offline), <span className="text-zinc-200 font-medium">Boost Shields</span>{' '}
                  (recharging deflectors and bracing against 40% damage), or{' '}
                  <span className="text-zinc-200 font-medium">Disengage</span> using Engine Power.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-rose-300">
                  2. Breaking Pirate Blockades
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Systems ringed in crimson on the Galaxy Map are under an active{' '}
                  <span className="text-rose-300 font-medium">Pirate Blockade</span>, locking local
                  Markets and Fabrication. Dock at the port and click{' '}
                  <span className="text-zinc-100 font-medium">Engage Blockade Raiders</span> in the
                  Spaceport alert banner to battle the Heavy Corsair Corvette flagship—winning
                  breaks the blockade immediately, reopens trade, and pays a combat bounty.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  3. Customs Sweeps, Stealth Hardware &amp; Transponders
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  High Security lanes enforce customs scans for illegal{' '}
                  <span className="text-rose-300 font-medium">Restricted Stims</span>. Install a{' '}
                  <span className="text-zinc-200 font-medium">Subspace Scanner Jammer</span> (+10%
                  jump fuel when active, ~14% deep-scan risk) or{' '}
                  <span className="text-zinc-200 font-medium">Phase Cloaking Module</span> (+15% jump
                  fuel when active, ~6% catch risk) at a Shipyard, and toggle it on or off from the
                  Shipyard&apos;s Modular Upgrades list—or pick up a{' '}
                  <span className="text-zinc-200 font-medium">Forged Sector Transponder</span>{' '}
                  (masks contraband for 5 jumps).
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  4. Black Market &amp; Syndicate High-Interest Credit
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Underworld brokers surface in <span className="text-zinc-200">Lawless</span>{' '}
                  systems, systems under a <span className="text-zinc-200">Pirate Blockade</span> or{' '}
                  <span className="text-zinc-200">Smuggler Crackdown</span>, and rotating 4-day
                  off-grid frequencies—accessible exclusively from the{' '}
                  <span className="text-rose-300 font-medium">Black Market</span> tab inside the
                  Market screen. Syndicate loans add a +40% markup and compound at{' '}
                  <span className="font-mono text-rose-400">3.5%/day</span> until settled at a
                  Black Market broker.
                </p>
              </div>
            </>
          )}

          {activeTab === 'SAVES_MILESTONES' && (
            <>
              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-amber-300 inline-flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 shrink-0" />
                  <span>1. Captain&apos;s Dropdown &amp; Unified Inventory</span>
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Click your <span className="text-zinc-200 font-medium">Captain badge</span> or the{' '}
                  <span className="text-zinc-200 font-medium">Inventory</span> readout in the
                  telemetry bar anytime to open the topmost Captain&apos;s dropdown across three
                  tabs: <span className="text-zinc-200">Vessel &amp; Status</span>,{' '}
                  <span className="text-zinc-200">Inventory</span>, and{' '}
                  <span className="text-zinc-200">Career Milestones</span>. Inside{' '}
                  <span className="text-zinc-200 font-medium">Inventory</span>, filter or search
                  across <span className="text-zinc-200">Trade Cargo</span>,{' '}
                  <span className="text-cyan-300">Mined Ores</span>,{' '}
                  <span className="text-amber-300">Sealed Charter Freight</span>, and{' '}
                  <span className="text-zinc-200">Installed Ship Gear</span>—complete with local
                  market valuation, <span className="text-emerald-300">Refines into:</span> recipe
                  hints, <span className="font-mono text-zinc-200">-1t</span> / full{' '}
                  <span className="text-zinc-200">Jettison</span> controls, and direct links to the
                  Market, Manufacturing Bay, or Shipyard.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  2. Difficulty Modes &amp; Four-Slot Voyage Archive
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Choose <span className="text-zinc-200 font-medium">Frontier</span> (4,500 cr
                  start, gentler encounters), <span className="text-zinc-200 font-medium">Tycoon</span>{' '}
                  (3,000 cr start, balanced frontier), or{' '}
                  <span className="text-zinc-200 font-medium">Ironclad</span> (1,800 cr start,
                  heavier opposition) when launching a charter. All 4 independent save slots persist
                  locally—including per-system mining cooldowns—and auto-save after every jump,
                  trade, mining run, craft, upgrade, contract, and encounter. Use{' '}
                  <span className="text-zinc-200 font-medium">Slots</span> in the Top Bar to copy
                  your run or switch careers.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] space-y-1.5">
                <h4 className="font-semibold text-zinc-100">
                  3. Twelve Career Milestones &amp; Captain Titles
                </h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Track 12 Career Milestones across Commerce, Exploration &amp; Fleet, Industry
                  &amp; Guilds, and Security &amp; Combat—from your first trade and 50,000 cr
                  treasury to holding all three licenses, charting the full sector, and breaking a
                  Pirate Blockade. Each milestone unlocks an equippable{' '}
                  <span className="text-amber-400 font-medium">Captain Title</span> (plus{' '}
                  <span className="text-amber-400 font-medium">Frontier Legend</span> at 12/12) in
                  your Captain&apos;s dropdown under{' '}
                  <span className="text-zinc-200 font-medium">Career Milestones</span>.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#161618] border-t border-[#242428] flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#0E0E10] text-zinc-100 rounded-lg hover:bg-[#161618] transition-colors"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
