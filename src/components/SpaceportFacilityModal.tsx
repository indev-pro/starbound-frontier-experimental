import React, { useState } from 'react';
import { Navigation } from 'lucide-react';
import { BACKGROUNDS, type BackgroundSlot } from '../data/backgroundAssets';
import {
  ComputedShipStats,
  isBankAvailableAtSystem,
} from '../engine/economyEngine';
import { formatSecurityLabel } from '../engine/galaxyGenerator';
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
import { FlightSchoolPanel } from './FlightSchoolPanel';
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
  onPlotAndJump?: (systemId: string) => void;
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
  onStartFlightExam?: (license: JobLicense, fee: number) => void;
  onGrantCertifiedLicense?: (license: JobLicense) => void;
  initialFlightCourse?: JobLicense | null;
  onOpenFlightSchool?: (course?: JobLicense) => void;
  onOpenContractsTab?: () => void;
  onEngageBountyTarget?: (contractId: string) => void;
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
  onPlotAndJump,
  onOpenMarket,
  onRefuel,
  onRepair,
  onBuyUpgrade,
  onBuyShip,
  onToggleStealth,
  onAcceptContract,
  onCompleteContract,
  onBuyLicense,
  onStartFlightExam,
  onGrantCertifiedLicense,
  initialFlightCourse,
  onOpenFlightSchool,
  onOpenContractsTab,
  onEngageBountyTarget,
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
      : activeSubTab === 'CONTRACTS' || activeSubTab === 'FLIGHT_SCHOOL'
      ? 'contracts'
      : 'casino';

  const activeBgUrl = !failedBgSlots[activeBgSlot] ? BACKGROUNDS[activeBgSlot] : undefined;


  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${system.name} Spaceport`}
      className="absolute inset-0 z-40 bg-[#03070E] flex items-center justify-center p-4 sm:p-6 lg:p-8"
    >
      {activeBgUrl && (
        <div className="absolute inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#03070E]">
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

      <div className="relative z-10 w-full max-w-[1240px] h-full max-h-[820px] bg-[#040810]/95 backdrop-blur-md border border-cyan-500/35 rounded-[12px] overflow-hidden flex flex-col shadow-[0_0_36px_rgba(6,182,212,0.18)]">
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
            onOpenFlightSchool={onOpenFlightSchool}
            onEngageBountyTarget={onEngageBountyTarget}
            onPlotAndJump={onPlotAndJump ?? onPlotSystem}
            onOpenMarket={onOpenMarket}
          />
        )}

        {activeSubTab === 'FLIGHT_SCHOOL' && (
          <FlightSchoolPanel
            player={player}
            currentSystem={system}
            initialCourse={initialFlightCourse}
            onCertifyLicense={onBuyLicense}
            onStartFlightExam={onStartFlightExam}
            onGrantCertifiedLicense={onGrantCertifiedLicense}
            onOpenContracts={onOpenContractsTab}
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

        <div className="px-4 lg:px-6 py-3 bg-[#070E18] border-t border-cyan-500/25 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 text-xs text-zinc-400">
            <span className="text-cyan-100 font-semibold">{system.name} Spaceport</span>
            <span aria-hidden="true">·</span>
            <span>{formatSecurityLabel(system.security)}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                onBackToSystem();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 transition-colors cursor-pointer"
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
