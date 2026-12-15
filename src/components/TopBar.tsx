import React, { useState, useRef, useEffect } from 'react';
import {
  LogOut,
  Compass,
  BookOpen,
  Save,
  Menu,
  ChevronDown,
  FolderOpen,
  XCircle,
  Settings,
} from 'lucide-react';
import { SaveSlotId, StarSystem } from '../types/game';
import { formatSlotLabel } from '../utils/saveSlots';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';
import { SettingsModal } from './SettingsModal';

interface TopBarProps {
  currentSystem: StarSystem;
  onQuickSave: () => void;
  onExitToTitle: () => void;
  onSaveAndExit?: () => void;
  onOpenGuide: () => void;
  onOpenSaveSlots: () => void;
  activeSlotId: SaveSlotId;
  ticker?: React.ReactNode;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentSystem,
  onQuickSave,
  onExitToTitle,
  onSaveAndExit,
  onOpenGuide,
  onOpenSaveSlots,
  activeSlotId,
  ticker,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useRightClickBack(
    menuOpen && !showSettings,
    () => {
      soundFX.playClick();
      if (confirmExit) {
        setConfirmExit(false);
      } else {
        setMenuOpen(false);
      }
    },
    90
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmExit(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <>
    <header className="w-full bg-[#040810]/95 border-b border-cyan-500/30 shadow-[0_1px_0_0_rgba(6,182,212,0.2)] px-4 lg:px-6 py-2 lg:py-0 lg:h-14 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-4 gap-y-2 shrink-0 relative z-[56]">
      {/* Zone 1: Brand + Docked Location */}
      <div className="flex-1 flex items-center gap-2.5 min-w-0 order-1">
        <Compass className="w-5 h-5 text-amber-400 shrink-0" />
        <span
          className="text-base font-semibold tracking-tight text-zinc-100 whitespace-nowrap"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Starbound Frontier
        </span>
        <span className="hidden xl:inline text-cyan-500/40" aria-hidden="true">
          /
        </span>
        <span className="hidden xl:inline text-xs text-cyan-200/70 truncate max-w-[160px]">
          {currentSystem.name}
        </span>
      </div>

      {/* Zone 2: Centered Wire Ticker */}
      {ticker && (
        <div className="order-3 w-full flex items-center justify-center lg:order-2 lg:w-auto lg:shrink-0">
          {ticker}
        </div>
      )}

      {/* Zone 3: Active Slot Indicator & System Menu Dropdown */}
      <div className="flex-1 flex items-center justify-end gap-2 shrink-0 order-2 lg:order-3">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onOpenSaveSlots();
          }}
          title="Manage & Switch 4 Save Slots"
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[12px] bg-[#070E18] border border-cyan-500/30 text-xs font-medium text-zinc-200 hover:text-cyan-100 hover:bg-[#081322] hover:border-cyan-400/55 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5 text-amber-400" />
          <span className="font-mono">{formatSlotLabel(activeSlotId)}</span>
        </button>

        {/* System Menu Dropdown Button */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setMenuOpen(!menuOpen);
              setConfirmExit(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[12px] bg-[#070E18] border border-cyan-500/30 hover:border-cyan-400/55 text-xs font-semibold text-zinc-100 hover:bg-[#081322] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Menu className="w-4 h-4 text-amber-400" />
            <span>Menu</span>
            <ChevronDown className="w-3.5 h-3.5 text-cyan-300/75" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-[#040810]/95 backdrop-blur-md border border-cyan-500/35 rounded-[12px] shadow-[0_0_32px_rgba(6,182,212,0.22)] py-1.5 z-50 text-xs">
              <div className="px-3 py-2 border-b border-cyan-500/20 mb-1">
                <div className="text-zinc-400 font-medium">System Menu</div>
                <div className="text-[11px] font-mono text-amber-400 mt-0.5">
                  Active: {formatSlotLabel(activeSlotId)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFX.playSuccess();
                  onQuickSave();
                  setMenuOpen(false);
                }}
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#081322] hover:text-cyan-50 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4 text-amber-400" />
                <span>Quick Save</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setMenuOpen(false);
                  onOpenSaveSlots();
                }}
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#081322] hover:text-cyan-50 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-cyan-400" />
                <span>Save &amp; Load Slots</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setMenuOpen(false);
                  onOpenGuide();
                }}
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#081322] hover:text-cyan-50 transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                <span>Operations Manual</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setMenuOpen(false);
                  setShowSettings(true);
                }}
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#081322] hover:text-cyan-50 transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4 text-cyan-400" />
                <span>Settings</span>
              </button>

              <div className="border-t border-cyan-500/20 my-1" />

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setMenuOpen(false);
                  onExitToTitle();
                }}
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#081322] hover:text-cyan-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-zinc-400" />
                <span>Exit to Title Menu</span>
              </button>

              {confirmExit ? (
                <div className="px-3 py-2 bg-[#070E18] border-t border-cyan-500/25 space-y-2 mt-1">
                  <div className="text-[11px] text-rose-200 font-medium">
                    Exit game session? Progress will be saved.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setMenuOpen(false);
                        setConfirmExit(false);
                        if (onSaveAndExit) {
                          onSaveAndExit();
                        } else {
                          onQuickSave();
                          onExitToTitle();
                        }
                      }}
                      className="flex-1 py-1 px-2 text-[11px] font-semibold bg-rose-500 text-zinc-950 rounded hover:bg-rose-400 transition-colors text-center cursor-pointer"
                    >
                      Confirm Exit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmExit(false)}
                      className="py-1 px-2 text-[11px] font-medium bg-[#040810] border border-cyan-500/25 text-zinc-300 rounded hover:bg-[#081322] transition-colors text-center cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setConfirmExit(true);
                  }}
                  className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-rose-400 hover:bg-[#081322] transition-colors cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Exit Game</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
    {showSettings && (
      <SettingsModal onClose={() => setShowSettings(false)} />
    )}
    </>
  );
};
