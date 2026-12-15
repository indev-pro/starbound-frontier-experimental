import React from 'react';
import { Compass } from 'lucide-react';

interface LoadingOverlayProps {
  title: string;
  subtitle: string;
  visible: boolean;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
  title,
  subtitle,
  visible,
}) => {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={title}
      className="fixed inset-0 z-[100] bg-[#03070E] flex items-center justify-center p-6 select-none"
    >
      <div className="w-full max-w-md bg-[#040810] border border-cyan-500/35 rounded-[12px] p-6 shadow-[0_0_32px_rgba(6,182,212,0.18)] space-y-5">
        <div className="flex items-center gap-4">
          <div className="relative w-12 h-12 rounded-[12px] bg-[#070E18] border border-cyan-500/30 flex items-center justify-center shrink-0">
            <div className="absolute inset-1 rounded-lg border border-amber-400 animate-pulse" />
            <Compass className="w-6 h-6 text-amber-400 animate-spin" style={{ animationDuration: '3.2s' }} />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-amber-400">
              Starbound Frontier
            </div>
            <h2
              className="text-lg font-bold text-zinc-100 truncate mt-0.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {title}
            </h2>
            <p className="text-xs text-zinc-400 truncate mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-1.5 w-full rounded-full bg-[#070E18] border border-cyan-500/25 overflow-hidden relative">
            <div
              className="h-full w-2/3 rounded-full bg-gradient-to-r from-amber-400/70 via-amber-300 to-teal-400 animate-pulse"
              style={{
                animationDuration: '1.1s',
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
            <span>Synchronizing Telemetry</span>
            <span>Stand by...</span>
          </div>
        </div>
      </div>
    </div>
  );
};
