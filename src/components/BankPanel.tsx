import React, { useMemo, useState } from 'react';
import {
  Landmark,
  Coins,
  CreditCard,
  ShieldCheck,
  ArrowUpRight,
  ArrowDownRight,
  Vault,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import {
  computeMortgageDailyBreakdown,
  getPlayerMortgageBreakdown,
  getTotalCentralBankObligation,
} from '../engine/economyEngine';
import { formatSecurityLabel } from '../engine/galaxyGenerator';
import { PlayerState, StarSystem } from '../types/game';
import { soundFX } from '../utils/sound';
import { RepublicFlag } from './RepublicFlag';

interface BankPanelProps {
  system: StarSystem;
  player: PlayerState;
  onTakeLoan: (amount: number, repayment: number) => void;
  onRepayDebt: (amount: number) => void;
  onPayMortgagePrincipal: (amount: number) => void;
  onBankDeposit: (amount: number) => void;
  onBankWithdraw: (amount: number) => void;
}

function projectCompound(principal: number, dailyRate: number, days: number): number {
  if (principal <= 0) return 0;
  let bal = principal;
  for (let i = 0; i < days; i++) {
    bal += Math.max(1, Math.round(bal * dailyRate));
  }
  return bal - principal;
}

export const BankPanel: React.FC<BankPanelProps> = ({
  system,
  player,
  onTakeLoan,
  onRepayDebt,
  onPayMortgagePrincipal,
  onBankDeposit,
  onBankWithdraw,
}) => {
  const debt = player.debt ?? 0;
  const mortgage = player.mortgage;
  const mortgageBreakdown = getPlayerMortgageBreakdown(player);
  const totalBankObligation = getTotalCentralBankObligation(player);
  const syndicateDebt = player.syndicateDebt ?? 0;
  const bankBalance = player.bankBalance ?? 0;
  const interestEarned = player.bankInterestEarned ?? 0;
  const creditLimit = 500000;
  const availableCredit = Math.max(0, creditLimit - debt);

  const isPrime = totalBankObligation === 0;
  const dailyRate = isPrime ? 0.015 : 0.008;
  const dailyRateLabel = isPrime
    ? '1.5% / day (Prime)'
    : '0.8% / day (Standard)';

  const [vaultMode, setVaultMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [amountInput, setAmountInput] = useState<string>('1000');
  const [mortgagePayInput, setMortgagePayInput] = useState<string>('1000');

  const maxVaultAmount = vaultMode === 'deposit' ? player.credits : bankBalance;
  const parsedAmount = Math.max(0, Math.floor(Number(amountInput) || 0));
  const clampedAmount = Math.min(parsedAmount, maxVaultAmount);

  const maxMortgagePay = Math.min(player.credits, mortgageBreakdown.principal);
  const parsedMortgagePay = Math.max(0, Math.floor(Number(mortgagePayInput) || 0));
  const clampedMortgagePay = Math.min(parsedMortgagePay, maxMortgagePay);
  const projectedMortgageAfterPay = useMemo(() => {
    const nextPrincipal = Math.max(0, mortgageBreakdown.principal - clampedMortgagePay);
    return computeMortgageDailyBreakdown(
      nextPrincipal,
      mortgage?.dailyInterestRate,
      mortgage?.minPrincipalRate,
      mortgage?.minPrincipalFloor
    );
  }, [mortgageBreakdown.principal, clampedMortgagePay, mortgage]);

  const projectedBalance = useMemo(() => {
    if (vaultMode === 'deposit') return bankBalance + clampedAmount;
    return Math.max(0, bankBalance - clampedAmount);
  }, [vaultMode, bankBalance, clampedAmount]);

  const yield1d = projectCompound(projectedBalance, dailyRate, 1);
  const yield7d = projectCompound(projectedBalance, dailyRate, 7);
  const yield30d = projectCompound(projectedBalance, dailyRate, 30);

  const loanOffers = [
    {
      id: 'small',
      title: 'Emergency Loan',
      amount: 10000,
      repay: 12000,
      desc: 'Quick liquidity injection for fuel and basic supplies.',
    },
    {
      id: 'medium',
      title: 'Cargo Expansion Line',
      amount: 50000,
      repay: 60000,
      desc: 'Moderate funding for bulk trade and ship upgrades.',
    },
    {
      id: 'large',
      title: 'Colonial Venture Capital',
      amount: 200000,
      repay: 240000,
      desc: 'Heavy capital backing for capital freighters and elite licenses.',
    },
  ];

  const handleVaultSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (clampedAmount <= 0) return;
    soundFX.playTrade();
    if (vaultMode === 'deposit') {
      onBankDeposit(clampedAmount);
    } else {
      onBankWithdraw(clampedAmount);
    }
  };

  const applyPreset = (amt: number) => {
    soundFX.playClick();
    setAmountInput(String(Math.max(0, Math.min(maxVaultAmount, Math.floor(amt)))));
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#03070E] p-4 lg:p-6">
      <div className="max-w-[1280px] w-full mx-auto flex-1 min-h-0 flex flex-col gap-4">
        {/* Header */}
        <div className="shrink-0 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-cyan-500/25 pb-3.5">
          <div className="flex items-center gap-3.5">
            <RepublicFlag size="md" />
            <div>
              <div className="text-xs text-zinc-400 flex items-center gap-2">
                <span>{system.name} Financial District</span>
                <span aria-hidden="true">·</span>
                <span>{formatSecurityLabel(system.security)}</span>
                <span aria-hidden="true">·</span>
                <span>Republic Central Bank Branch</span>
              </div>
              <h1
                className="text-2xl font-bold text-zinc-50 mt-1"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Savings &amp; Loans
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-zinc-400">
            {syndicateDebt > 0 && (
              <span
                title="Active unregulated underworld credit accruing 3.5%/day vigorish — settle via Off-Grid / Black Market brokers."
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[12px] bg-[#070E18] border border-cyan-500/25 text-rose-300"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                <span>Syndicate Tab: {syndicateDebt.toLocaleString()} cr</span>
              </span>
            )}
            <span>
              Standing:{' '}
              <span className={isPrime ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                {isPrime ? 'Prime Account' : 'Leveraged Account'}
              </span>
            </span>
          </div>
        </div>

        {/* 4-Column Account KPI Strip */}
        <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 bg-[#040810] border border-cyan-500/30 rounded-[12px] divide-y lg:divide-y-0 lg:divide-x divide-cyan-500/20 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
          <div className="py-[14px] px-4">
            <div className="text-xs text-zinc-400 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>Wallet Credits</span>
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-400 mt-1">
              {player.credits.toLocaleString()} cr
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">Liquid trading capital</div>
          </div>

          <div className="py-[14px] px-4">
            <div className="text-xs text-zinc-400 flex items-center gap-1.5">
              <Vault className="w-3.5 h-3.5 text-emerald-400" />
              <span>Vault Deposits</span>
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-1">
              {bankBalance.toLocaleString()} cr
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5 font-mono tabular-nums">
              Earned: +{interestEarned.toLocaleString()} cr total
            </div>
          </div>

          <div className="py-[14px] px-4">
            <div className="text-xs text-zinc-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
              <span>Daily Interest Rate</span>
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-zinc-100 mt-1">
              {dailyRateLabel}
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              Compounds each travel day
            </div>
          </div>

          <div className="py-[14px] px-4">
            <div className="text-xs text-zinc-400 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-rose-400" />
              <span>Bank Obligations</span>
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                totalBankObligation > 0 ? 'text-rose-400' : 'text-zinc-200'
              }`}
            >
              {totalBankObligation.toLocaleString()} cr
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5 font-mono tabular-nums">
              {mortgageBreakdown.active
                ? `Mortgage ${mortgageBreakdown.principal.toLocaleString()} · Loans ${debt.toLocaleString()}`
                : `Credit left: ${availableCredit.toLocaleString()} cr`}
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-5">
          {/* Left: Savings Vault (Deposits, Interest, Withdrawals) */}
          <div className="lg:col-span-6 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 space-y-4 overflow-y-auto shadow-[0_0_24px_rgba(6,182,212,0.08)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Vault className="w-4 h-4 text-emerald-400" />
                  <span>Galactic Savings Vault</span>
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Deposit credits to earn daily compounding interest, or withdraw anytime.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-[#070E18] border border-cyan-500/25 rounded-[12px] shrink-0 self-start">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setVaultMode('deposit');
                    setAmountInput(
                      String(Math.min(player.credits, Math.max(1000, Math.floor(player.credits * 0.25))))
                    );
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap ${
                    vaultMode === 'deposit'
                      ? 'bg-[#081322] text-emerald-300 border border-cyan-400/45'
                      : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                  }`}
                >
                  Deposit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setVaultMode('withdraw');
                    setAmountInput(String(bankBalance));
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors whitespace-nowrap ${
                    vaultMode === 'withdraw'
                      ? 'bg-[#081322] text-amber-300 border border-cyan-400/45'
                      : 'text-zinc-400 hover:text-cyan-100 border border-transparent'
                  }`}
                >
                  Withdraw
                </button>
              </div>
            </div>

            <form onSubmit={handleVaultSubmit} className="space-y-3 pt-2 border-t border-cyan-500/20">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="vault-amount" className="text-zinc-300 font-medium">
                  {vaultMode === 'deposit' ? 'Deposit Amount' : 'Withdrawal Amount'}
                </label>
                <span className="font-mono tabular-nums text-zinc-400">
                  Max: {maxVaultAmount.toLocaleString()} cr
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="vault-amount"
                  type="number"
                  min={0}
                  max={maxVaultAmount}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm font-mono tabular-nums bg-[#070E18] border border-cyan-500/25 rounded-lg text-zinc-100 focus:outline-none focus:border-cyan-400"
                  placeholder="0"
                />
                <button
                  type="submit"
                  disabled={clampedAmount <= 0}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed ${
                    vaultMode === 'deposit'
                      ? 'bg-emerald-400 text-zinc-950 hover:bg-emerald-300'
                      : 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                  }`}
                >
                  {vaultMode === 'deposit' ? (
                    <ArrowDownRight className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {vaultMode === 'deposit' ? 'Deposit' : 'Withdraw'}{' '}
                    {clampedAmount > 0 ? `${clampedAmount.toLocaleString()} cr` : ''}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {[
                  { label: '1,000', val: 1000 },
                  { label: '5,000', val: 5000 },
                  { label: '25,000', val: 25000 },
                  { label: '50%', val: Math.floor(maxVaultAmount * 0.5) },
                  { label: vaultMode === 'deposit' ? 'Max' : 'All', val: maxVaultAmount },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={maxVaultAmount <= 0}
                    onClick={() => applyPreset(preset.val)}
                    className="py-1.5 text-[11px] font-mono tabular-nums rounded-md bg-[#070E18] border border-cyan-500/25 text-zinc-300 hover:border-cyan-400/55 hover:bg-cyan-950/40 hover:text-cyan-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </form>

            {/* Interest Forecast */}
            <div className="pt-3 border-t border-cyan-500/20 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300 font-medium">
                  Compound Interest Forecast
                </span>
                <span className="font-mono tabular-nums text-zinc-400">
                  On {projectedBalance.toLocaleString()} cr
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs font-mono tabular-nums">
                <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25">
                  <div className="text-[11px] text-zinc-500 font-sans">1 Day Jump</div>
                  <div className="text-emerald-400 font-semibold mt-0.5">
                    +{yield1d.toLocaleString()} cr
                  </div>
                </div>
                <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25">
                  <div className="text-[11px] text-zinc-500 font-sans">7 Days</div>
                  <div className="text-emerald-400 font-semibold mt-0.5">
                    +{yield7d.toLocaleString()} cr
                  </div>
                </div>
                <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25">
                  <div className="text-[11px] text-zinc-500 font-sans">30 Days</div>
                  <div className="text-emerald-400 font-semibold mt-0.5">
                    +{yield30d.toLocaleString()} cr
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-zinc-500 leading-relaxed">
                {isPrime
                  ? 'Prime debt-free rate active (1.5% daily compounding yield).'
                  : 'Standard rate active (0.8% daily) while Central Bank debt is outstanding.'}
              </p>
            </div>
          </div>

          {/* Right: Ship Mortgage, Credit Lines & Debt Repayment */}
          <div className="lg:col-span-6 flex flex-col min-h-0 gap-4 overflow-y-auto pr-1">
            {/* Republic Charter Mortgage Card */}
            {mortgageBreakdown.active && (
              <div className="shrink-0 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 space-y-3 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                      <Landmark className="w-4 h-4 text-amber-400" />
                      <span>Ship Charter Mortgage</span>
                    </h2>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      0.4% daily interest auto-deducted every Day tick. Extra principal payments immediately cut tomorrow&apos;s interest bite.
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xs text-zinc-400">Remaining Principal</div>
                    <div className="text-base font-bold text-rose-400">
                      {mortgageBreakdown.principal.toLocaleString()} cr
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2.5 px-3 rounded-[10px] bg-[#070E18] border border-cyan-500/25 text-xs font-mono tabular-nums">
                  <div>
                    <div className="font-sans text-[11px] text-zinc-500">Tomorrow Interest</div>
                    <div className="text-rose-400 font-semibold mt-0.5">
                      {mortgageBreakdown.dailyInterest.toLocaleString()} cr
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] text-zinc-500">Principal Slice</div>
                    <div className="text-emerald-400 font-semibold mt-0.5">
                      {mortgageBreakdown.scheduledPrincipal.toLocaleString()} cr
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] text-zinc-500">Midnight Draft</div>
                    <div className="text-amber-400 font-bold mt-0.5">
                      {mortgageBreakdown.minDailyPayment.toLocaleString()} cr/d
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (clampedMortgagePay <= 0) return;
                    soundFX.playTrade();
                    onPayMortgagePrincipal(clampedMortgagePay);
                  }}
                  className="space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="mortgage-principal-pay" className="text-zinc-300 font-medium">
                      Pay Extra Principal
                    </label>
                    <span className="font-mono tabular-nums text-zinc-400">
                      Max: {maxMortgagePay.toLocaleString()} cr
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id="mortgage-principal-pay"
                      type="number"
                      min={0}
                      max={maxMortgagePay}
                      value={mortgagePayInput}
                      onChange={(e) => setMortgagePayInput(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm font-mono tabular-nums bg-[#070E18] border border-cyan-500/25 rounded-lg text-zinc-100 focus:outline-none focus:border-cyan-400"
                      placeholder="0"
                    />
                    <button
                      type="submit"
                      disabled={clampedMortgagePay <= 0}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-500 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowDownRight className="w-3.5 h-3.5" />
                      <span>
                        Pay {clampedMortgagePay > 0 ? `${clampedMortgagePay.toLocaleString()} cr` : 'Principal'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {[
                      { label: '500', val: 500 },
                      { label: '1,000', val: 1000 },
                      { label: '5,000', val: 5000 },
                      { label: '50%', val: Math.floor(maxMortgagePay * 0.5) },
                      { label: 'Pay Off', val: maxMortgagePay },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={maxMortgagePay <= 0}
                        onClick={() => {
                          soundFX.playClick();
                          setMortgagePayInput(
                            String(Math.max(0, Math.min(maxMortgagePay, Math.floor(preset.val))))
                          );
                        }}
                        className="py-1.5 text-[11px] font-mono tabular-nums rounded-md bg-[#070E18] border border-cyan-500/25 text-zinc-300 hover:bg-cyan-950/40 hover:border-cyan-400/55 hover:text-cyan-100 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {clampedMortgagePay > 0 && (
                    <div className="text-[11px] font-mono tabular-nums text-emerald-400">
                      Tomorrow&apos;s interest drops: {mortgageBreakdown.dailyInterest.toLocaleString()} →{' '}
                      {projectedMortgageAfterPay.dailyInterest.toLocaleString()} cr/day (
                      {projectedMortgageAfterPay.principal === 0
                        ? 'Mortgage Paid Off!'
                        : `-${Math.max(
                            0,
                            mortgageBreakdown.dailyInterest - projectedMortgageAfterPay.dailyInterest
                          ).toLocaleString()} cr/day`}
                      )
                    </div>
                  )}
                </form>
              </div>
            )}

            <div className="bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 flex flex-col gap-3 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
              <div className="shrink-0">
                <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-amber-400" />
                  <span>Credit Lines &amp; Loans</span>
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Borrow working capital against your captain credentials. Max limit:{' '}
                  {creditLimit.toLocaleString()} cr.
                </p>
              </div>

              <div className="space-y-2.5">
                {loanOffers.map((offer) => {
                  const canBorrow = debt + offer.repay <= creditLimit;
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
                          Principal:{' '}
                          <span className="text-amber-400">
                            +{offer.amount.toLocaleString()} cr
                          </span>{' '}
                          · Repayment:{' '}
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
                          onTakeLoan(offer.amount, offer.repay);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5 text-amber-400" />
                        <span>Borrow {offer.amount.toLocaleString()}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Debt Repayment Card */}
            <div className="shrink-0 bg-[#040810] border border-cyan-500/30 rounded-[12px] py-[14px] px-4 space-y-3 shadow-[0_0_24px_rgba(6,182,212,0.08)]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Credit Line Repayment</span>
                </h3>
                <span className="text-xs font-mono tabular-nums text-zinc-400">
                  Capacity: {availableCredit.toLocaleString()} cr
                </span>
              </div>

              {debt > 0 ? (
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={player.credits < 5000 || debt < 5000}
                      onClick={() => {
                        soundFX.playTrade();
                        onRepayDebt(5000);
                      }}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#070E18] border border-cyan-500/25 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Repay 5,000 cr
                    </button>
                    <button
                      type="button"
                      disabled={player.credits < 25000 || debt < 25000}
                      onClick={() => {
                        soundFX.playTrade();
                        onRepayDebt(25000);
                      }}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#070E18] border border-cyan-500/25 text-cyan-100 hover:bg-cyan-950/50 hover:border-cyan-400/55 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Repay 25,000 cr
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={player.credits <= 0 || debt <= 0}
                    onClick={() => {
                      soundFX.playTrade();
                      onRepayDebt(debt);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#070E18] disabled:text-zinc-600 disabled:cursor-not-allowed transition-colors"
                  >
                    <ArrowDownRight className="w-3.5 h-3.5" />
                    <span>
                      Repay All Credit Loans ({Math.min(debt, player.credits).toLocaleString()} cr)
                    </span>
                  </button>
                </div>
              ) : (
                <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 text-xs text-zinc-400">
                  {mortgageBreakdown.active
                    ? 'No Credit Line loans active. Clear your Ship Charter Mortgage above to unlock the 1.5% Prime Vault rate.'
                    : 'Zero outstanding debt. Your Savings Vault earns the full 1.5% daily Prime rate.'}
                </div>
              )}

              {syndicateDebt > 0 && (
                <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-rose-500/35 text-[11px] text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    Separate <span className="font-semibold text-rose-300">Syndicate Tab</span>{' '}
                    ({syndicateDebt.toLocaleString()} cr at 3.5%/day vigorish) is outside Central Bank jurisdiction and must be cleared through off-grid underworld brokers.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
