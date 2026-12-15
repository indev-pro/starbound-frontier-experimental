import React, { useEffect, useState } from 'react';
import { AlertOctagon, RotateCcw, Terminal } from 'lucide-react';
import { soundFX } from '../../utils/sound';

interface GtrNetworkErrorProps {
  captainName: string;
  survivalSeconds: number;
  beaconsCollected: number;
  onRebootComplete: () => void;
}

const REBOOT_LINES = [
  'FLUSHING GTR-409B FLIGHT TELEMETRY BUFFER... OK',
  'CLEARING GATEWAY HANDSHAKE CHECKSUM... BYPASSED',
  'OVERRIDING MINIMUM QUALIFICATION LOCKOUT... DONE',
  'CONNECTING TO REPUBLIC BANK EMERGENCY UNDERWRITING... READY',
];

export const GtrNetworkError: React.FC<GtrNetworkErrorProps> = ({
  captainName,
  survivalSeconds,
  beaconsCollected,
  onRebootComplete,
}) => {
  const [rebooting, setRebooting] = useState(false);
  const [bootStep, setBootStep] = useState(0);

  useEffect(() => {
    if (!rebooting) return;
    if (bootStep >= REBOOT_LINES.length) {
      const doneTimer = window.setTimeout(() => {
        soundFX.playSuccess();
        onRebootComplete();
      }, 360);
      return () => window.clearTimeout(doneTimer);
    }

    const stepTimer = window.setTimeout(() => {
      soundFX.playClick();
      setBootStep((s) => s + 1);
    }, 240);

    return () => window.clearTimeout(stepTimer);
  }, [rebooting, bootStep, onRebootComplete]);

  return (
    <div className="rounded-[12px] bg-[#0B0408] border border-rose-500/55 p-5 sm:p-6 space-y-5 shadow-[inset_0_0_36px_rgba(244,63,94,0.16)] font-mono">
      {/* Terminal Error Banner */}
      <div className="flex items-start gap-3.5 border-b border-rose-500/25 pb-4">
        <div className="w-10 h-10 rounded-lg bg-rose-950/80 border border-rose-500/50 flex items-center justify-center shrink-0 text-rose-400">
          <AlertOctagon className="w-5 h-5" />
        </div>
        <div className="space-y-1 min-w-0">
          <div className="text-[11px] text-rose-400/85 tracking-wider uppercase">
            ERR_GTR_409B_SIGNAL_LOSS · GATE 04 TERMINAL FAULT
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-rose-300 tracking-tight">
            Network Error..... Please Reboot System
          </h2>
          <p className="text-xs text-zinc-300 font-sans leading-relaxed">
            Candidate <span className="text-white font-semibold">{captainName}</span> failed to
            register inside any qualifying score bracket ({survivalSeconds.toFixed(1)}s flight ·{' '}
            {beaconsCollected} beacons · 0 pts logged). Republic Gate clearance locks until terminal
            firmware resets.
          </p>
        </div>
      </div>

      {/* Diagnostic Log Readout */}
      <div className="rounded-lg bg-[#050205] border border-rose-500/25 p-3.5 text-xs space-y-1.5 text-zinc-400">
        {!rebooting ? (
          <>
            <div className="text-rose-400">&gt; TELEMETRY_SCORE_CHECK: 0 PTS (UNCLASSIFIED)</div>
            <div>&gt; ASSIGNING INTEREST TIER: [NULL] — NO BRACKET MATCH</div>
            <div>&gt; GATEWAY DISPATCH STATUS: HELD AT REPUBLIC TERMINAL 04</div>
            <div className="text-amber-300/90 pt-1">
              &gt; NOTICE: Rebooting terminal will purge blackbox telemetry and route directly to the Gate 04 clerk for your fixed starter loan.
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-semibold">
              <Terminal className="w-3.5 h-3.5 animate-spin" />
              <span>REBOOTING GTR TERMINAL KERNEL...</span>
            </div>
            {REBOOT_LINES.slice(0, bootStep).map((line) => (
              <div key={line} className="text-emerald-400">
                &gt; {line}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reboot Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <span className="text-[11px] text-zinc-400 font-sans">
          Bureaucratic Fallback: Fixed starter loan unlocked upon reboot (penalty interest applies).
        </span>
        <button
          type="button"
          disabled={rebooting}
          onClick={() => {
            soundFX.playClick();
            setRebooting(true);
            setBootStep(1);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-zinc-950 font-sans font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_20px_rgba(244,63,94,0.35)]"
        >
          <RotateCcw className={`w-4 h-4 ${rebooting ? 'animate-spin' : ''}`} />
          <span>{rebooting ? 'Rebooting System...' : 'Reboot System'}</span>
        </button>
      </div>
    </div>
  );
};
