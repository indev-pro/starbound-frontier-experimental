import React from 'react';
import {
  Skull,
  EyeOff,
  Coins,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  Package,
  CreditCard,
} from 'lucide-react';
import { COMMODITY_MAP } from '../data/commodities';
import { ComputedShipStats, UnderworldFrontInfo } from '../engine/economyEngine';
import { formatSecurityLabel } from '../engine/galaxyGenerator';
import { Contract, PlayerState, StarSystem } from '../types/game';
import { soundFX } from '../utils/sound';

interface BlackMarketPanelProps {
  system: StarSystem;
  player: PlayerState;
  shipStats: ComputedShipStats;
  frontInfo?: UnderworldFrontInfo;
  embedded?: boolean;
  onBuyCommodity: (commodityId: string, quantity: number) => void;
  onSellCommodity: (commodityId: string, quantity: number) => void;
  onAcceptContract?: (contract: Contract) => void;
  onTakeSyndicateLoan: (amount: number, repayment: number) => void;
  onRepaySyndicateDebt: (amount: number) => void;
  onBuyTransponder: (cost: number) => void;
}

export const BlackMarketPanel: React.FC<BlackMarketPanelProps> = ({
  system,
  player,
  shipStats,
  frontInfo,
  embedded = false,
  onBuyCommodity,
  onSellCommodity,
  onTakeSyndicateLoan,
  onRepaySyndicateDebt,
  onBuyTransponder,
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  const stimsDef = COMMODITY_MAP['neural_stims'];
  const stimsEntry = system.market['neural_stims'];
  const stimsHeld = player.ship.cargo['neural_stims']?.quantity ?? 0;
  const cargoSpaceLeft = shipStats.cargoCapacity - shipStats.cargoUsed;

  const stimsBuyPrice = stimsEntry?.price ?? 620;
  const stimsSellPrice = Math.round(stimsBuyPrice * 1.35);

  const syndicateDebt = player.syndicateDebt ?? 0;
  const syndicateCreditLimit = 100000;
  const availableSyndicateCredit = Math.max(0, syndicateCreditLimit - syndicateDebt);
  const transponderJumps = player.transponderJumps ?? 0;

  const effectiveSynRateLabel = '3.5';

  const syndicateLoanOffers = [
    {
      id: 'syn_small',
      title: 'Dockside Shakedown Advance',
      amount: 5000,
      repay: 7000,
      desc: 'Fast no-questions cash for emergency repairs or fuel.',
    },
    {
      id: 'syn_mid',
      title: 'Cartel Contraband Line',
      amount: 15000,
      repay: 21000,
      desc: `Unregulated backing (+40% vigorish + ${effectiveSynRateLabel}%/day).`,
    },
    {
      id: 'syn_large',
      title: 'Deep-Rim Marker',
      amount: 40000,
      repay: 56000,
      desc: 'Heavy underworld debt for armed hulls and bulk smuggling.',
    },
  ];

  const transponderCost = 4500;

  return (
    <div
      className={
        embedded
          ? 'flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent'
          : 'flex-1 min-h-0 flex flex-col overflow-hidden bg-transparent p-4 lg:p-6'
      }
    >
      <div className="max-w-[1260px] w-full mx-auto flex-1 min-h-0 flex flex-col gap-4">
        {/* Header */}
        <div
          className={`shrink-0 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-cyan-500/25 ${
            embedded ? 'pb-3' : 'pb-4'
          }`}
        >
          <div>
            <div className="text-xs text-rose-400 flex flex-wrap items-center gap-2">
              <Skull className="w-3.5 h-3.5" />
              <span>{system.name} Underworld Den</span>
              <span aria-hidden="true">·</span>
              <span>{formatSecurityLabel(system.security)}</span>
              {frontInfo?.frequencyLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-amber-300">{frontInfo.frequencyLabel}</span>
                </>
              )}
            </div>
            {!embedded && (
              <h1
                className="text-2xl font-bold text-zinc-50 mt-1"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Black Market &amp; Underworld Credit
              </h1>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-zinc-400 font-sans">Treasury:</span>
              <span className="text-amber-400 font-semibold">
                {player.credits.toLocaleString()} cr
              </span>
            </div>
            <span className="text-zinc-700" aria-hidden="true">|</span>
            <div className="flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-rose-400" />
              <span className="text-zinc-400 font-sans">Syndicate Debt:</span>
              <span className={syndicateDebt > 0 ? 'text-rose-400 font-semibold' : 'text-zinc-300'}>
                {syndicateDebt.toLocaleString()} cr
              </span>
            </div>
            <span className="text-zinc-700" aria-hidden="true">|</span>
            <div className="flex items-center gap-1.5">
              <Package className="w-4 h-4 text-rose-400" />
              <span className="text-zinc-400 font-sans">Stims Held:</span>
              <span className="text-rose-400 font-semibold">{stimsHeld}t</span>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-5">
          {/* Left Column: Contraband Exchange + Syndicate High-Interest Loans */}
          <div className="lg:col-span-7 flex flex-col min-h-0 gap-4">
            {/* Contraband Exchange */}
            <div className="shrink-0 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 space-y-3 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <EyeOff className="w-4 h-4 text-rose-400" />
                  <span>Restricted Stims &amp; Illicit Goods</span>
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Trade restricted neuro-accelerants away from High-Security sensor nets. High risk, strong frontier margins.
                </p>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-14 h-14 rounded-[12px] border border-cyan-500/30 bg-[#040810] flex items-center justify-center shrink-0 overflow-hidden">
                    {stimsDef?.imagePath && !imgFailed ? (
                      <img
                        src={stimsDef.imagePath}
                        alt={stimsDef.name}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-rose-400" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-zinc-100">
                      Restricted Stims (Neural Stims)
                    </div>
                    <div className="text-xs text-zinc-400">
                      {stimsDef?.description}
                    </div>
                    <div className="text-xs font-mono text-zinc-500 tabular-nums">
                      Buy: <span className="text-amber-400">{stimsBuyPrice.toLocaleString()} cr</span> · Sell:{' '}
                      <span className="text-emerald-400">{stimsSellPrice.toLocaleString()} cr</span> · Free Hold:{' '}
                      <span className="text-zinc-300">{cargoSpaceLeft}t</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={player.credits < stimsBuyPrice || cargoSpaceLeft < 1}
                    onClick={() => {
                      soundFX.playTrade();
                      onBuyCommodity('neural_stims', 1);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5 text-amber-400" />
                    <span>Buy 1t</span>
                  </button>
                  <button
                    type="button"
                    disabled={stimsHeld < 1}
                    onClick={() => {
                      soundFX.playTrade();
                      onSellCommodity('neural_stims', 1);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ArrowDownRight className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Sell 1t</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Syndicate High-Interest Credit */}
            <div className="flex-1 min-h-0 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 flex flex-col gap-3 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-rose-400" />
                    <span>Syndicate High-Interest Credit</span>
                  </h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Unregulated underworld credit (+40% principal markup, compounding {effectiveSynRateLabel}%/day).
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-zinc-400">
                  Avail: {availableSyndicateCredit.toLocaleString()} cr
                </span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5">
                {syndicateLoanOffers.map((offer) => {
                  const canBorrow = syndicateDebt + offer.repay <= syndicateCreditLimit;
                  return (
                    <div
                      key={offer.id}
                      className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-zinc-100">
                          {offer.title}
                        </div>
                        <div className="text-[11px] text-zinc-400">{offer.desc}</div>
                        <div className="text-[11px] font-mono text-zinc-500 tabular-nums pt-0.5">
                          Cash:{' '}
                          <span className="text-amber-400">
                            +{offer.amount.toLocaleString()} cr
                          </span>{' '}
                          · Debt Added:{' '}
                          <span className="text-rose-400">
                            {offer.repay.toLocaleString()} cr
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canBorrow}
                        onClick={() => {
                          soundFX.playTrade();
                          onTakeSyndicateLoan(offer.amount, offer.repay);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#040810] border border-rose-500/35 text-rose-300 hover:bg-rose-950/35 hover:border-rose-400/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        <span>Take {offer.amount.toLocaleString()}</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {syndicateDebt > 0 && (
                <div className="pt-3 border-t border-cyan-500/20 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 font-medium">Settle Syndicate Marker</span>
                    <span className="font-mono tabular-nums text-rose-400 font-semibold">
                      Owed: {syndicateDebt.toLocaleString()} cr
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={player.credits < 2500 || syndicateDebt < 2500}
                      onClick={() => {
                        soundFX.playTrade();
                        onRepaySyndicateDebt(2500);
                      }}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#070E18] border border-cyan-500/25 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Pay 2,500
                    </button>
                    <button
                      type="button"
                      disabled={player.credits < 10000 || syndicateDebt < 10000}
                      onClick={() => {
                        soundFX.playTrade();
                        onRepaySyndicateDebt(10000);
                      }}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#070E18] border border-cyan-500/25 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Pay 10,000
                    </button>
                    <button
                      type="button"
                      disabled={player.credits <= 0}
                      onClick={() => {
                        soundFX.playTrade();
                        onRepaySyndicateDebt(syndicateDebt);
                      }}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors"
                    >
                      Settle All
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Syndicate Contacts & Smuggling Services */}
          <div className="lg:col-span-5 flex flex-col min-h-0">
            <div className="flex-1 min-h-0 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 flex flex-col gap-3 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
              <div className="shrink-0">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  <span>Syndicate Underworld Contacts</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Acquire falsified transponders to spoof customs telemetry through cartel brokers.
                </p>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
                <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-zinc-100">
                      Forged Sector Transponder
                    </div>
                    <span className="text-xs font-mono text-amber-400 tabular-nums">
                      {transponderCost.toLocaleString()} cr
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 leading-relaxed">
                    Masks restricted cargo from routine sector customs scans for 5 hyperlane jumps.
                    {transponderJumps > 0 && (
                      <span className="block text-emerald-400 font-mono mt-1">
                        Active: {transponderJumps} jump(s) remaining
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={player.credits < transponderCost}
                    onClick={() => {
                      soundFX.playSuccess();
                      onBuyTransponder(transponderCost);
                    }}
                    className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    Acquire Transponder (+5 Jumps)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
