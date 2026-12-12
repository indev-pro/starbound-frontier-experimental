import React, { useState } from 'react';
import { Navigation } from 'lucide-react';
import { BACKGROUNDS, type BackgroundSlot } from '../data/backgroundAssets';
import {
  ComputedShipStats,
  isBankAvailableAtSystem,
} from '../engine/economyEngine';
import {
  Contract,
  GalaxyState,
  JobLicense,
  LandingTab,
  PlayerState,
  StarSystem,
} from '../types/game';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';
import { ShipyardPanel } from './ShipyardPanel';
import { ContractsPanel } from './ContractsPanel';
import { CasinoPanel } from './CasinoPanel';
import { BankPanel } from './BankPanel';

interface SpaceportFacilityModalProps {
  galaxy: GalaxyState;
  player: PlayerState;
  shipStats: ComputedShipStats;
  system: StarSystem;
  activeSubTab: Exclude<LandingTab, 'OVERVIEW'>;
  onBackToSystem: () => void;
  onDepart: () => void;
  onPlotSystem: (systemId: string) => void;
  onOpenMarket?: () => void;
  // Shipyard
  onRefuel: (amount: number, cost: number) => void;
  onRepair: (amount: number, cost: number) => void;
  onBuyUpgrade: (upgradeId: string) => void;
  onBuyShip: (shipClassId: string, transferUpgradeIds: string[], customName?: string) => void;
  onToggleStealth?: () => void;
  // Contracts
  onAcceptContract: (contract: Contract) => void;
  onCompleteContract: (contractId: string) => void;
  onBuyLicense: (license: JobLicense) => void;
  // Casino
  onCasinoDelta: (deltaCredits: number, summary: string) => void;
  // Bank
  onTakeLoan: (amount: number, repayment: number) => void;
  onRepayDebt: (amount: number) => void;
  onPayMortgagePrincipal: (amount: number) => void;
  onBankDeposit: (amount: number) => void;
  onBankWithdraw: (amount: number) => void;
}

export const SpaceportFacilityModal: React.FC<SpaceportFacilityModalProps> = ({
  galaxy,
  player,
  shipStats,
  system,
  activeSubTab,
  onBackToSystem,
  onDepart,
  onPlotSystem,
  onOpenMarket,
  onRefuel,
  onRepair,
  onBuyUpgrade,
  onBuyShip,
  onToggleStealth,
  onAcceptContract,
  onCompleteContract,
  onBuyLicense,
  onCasinoDelta,
  onTakeLoan,
  onRepayDebt,
  onPayMortgagePrincipal,
  onBankDeposit,
  onBankWithdraw,
}) => {
  const [failedBgSlots, setFailedBgSlots] = useState<Record<string, boolean>>({});
  const bankAvailable = isBankAvailableAtSystem(system);

  useRightClickBack(
    true,
    () => {
      soundFX.playClick();
      onBackToSystem();
    },
    50
  );

  const activeBgSlot: BackgroundSlot =
    activeSubTab === 'SHIPYARD'
      ? 'shipyard'
      : activeSubTab === 'BANK'
      ? 'bank'
      : activeSubTab === 'CONTRACTS'
      ? 'contracts'
      : 'casino';

  const activeBgUrl = !failedBgSlots[activeBgSlot] ? BACKGROUNDS[activeBgSlot] : undefined;


  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${system.name} Spaceport`}
      className="absolute inset-0 z-40 bg-[#0E0E10] flex items-center justify-center p-4 sm:p-6 lg:p-8"
    >
      {activeBgUrl && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#0E0E10]">
          <img
            src={activeBgUrl}
            alt={`${system.name} ${activeBgSlot} background`}
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedBgSlots((prev) => ({ ...prev, [activeBgSlot]: true }))
            }
            className="w-full h-full object-cover object-center"
          />
        </div>
      )}

      <div className="relative z-10 w-full max-w-[1240px] h-full max-h-[820px] bg-[#161618] border border-[#242428] rounded-[12px] overflow-hidden flex flex-col shadow-2xl">
        {activeSubTab === 'SHIPYARD' && (
          <ShipyardPanel
            system={system}
            player={player}
            shipStats={shipStats}
            onRefuel={onRefuel}
            onRepair={onRepair}
            onBuyUpgrade={onBuyUpgrade}
            onBuyShip={onBuyShip}
            onToggleStealth={onToggleStealth}
          />
        )}

        {activeSubTab === 'CONTRACTS' && (
          <ContractsPanel
            galaxy={galaxy}
            player={player}
            shipStats={shipStats}
            currentSystem={system}
            onAcceptContract={onAcceptContract}
            onCompleteContract={onCompleteContract}
            onBuyLicense={onBuyLicense}
            onPlotSystem={onPlotSystem}
            onOpenMarket={onOpenMarket}
          />
        )}

        {activeSubTab === 'CASINO' && (
          <CasinoPanel
            system={system}
            player={player}
            onCasinoDelta={onCasinoDelta}
          />
        )}

        {activeSubTab === 'BANK' && bankAvailable && (
          <BankPanel
            system={system}
            player={player}
            onTakeLoan={onTakeLoan}
            onRepayDebt={onRepayDebt}
            onPayMortgagePrincipal={onPayMortgagePrincipal}
            onBankDeposit={onBankDeposit}
            onBankWithdraw={onBankWithdraw}
          />
        )}

        <div className="px-4 lg:px-6 py-3 bg-[#161618] border-t border-[#242428] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 text-xs text-zinc-400">
            <span className="text-zinc-200 font-semibold">{system.name} Spaceport</span>
            <span aria-hidden="true">·</span>
            <span>{system.security}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onBackToSystem();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#0E0E10] border border-[#242428] text-zinc-200 hover:bg-[#161618] transition-colors"
            >
              <span>← Back to Spaceport</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onDepart();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Depart</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
