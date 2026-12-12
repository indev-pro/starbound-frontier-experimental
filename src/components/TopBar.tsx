import React, { useState, useRef, useEffect } from 'react';
import {
  Map,
  Store,
  LogOut,
  Compass,
  Anchor,
  BookOpen,
  Save,
  Menu,
  ChevronDown,
  FolderOpen,
  XCircle,
  Settings,
} from 'lucide-react';
import { ActiveTab, SaveSlotId, StarSystem } from '../types/game';
import { formatSlotLabel } from '../utils/saveSlots';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';
import { SettingsModal } from './SettingsModal';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isLandingOpen: boolean;
  onOpenSpaceport: () => void;
  currentSystem: StarSystem;
  onQuickSave: () => void;
  onExitToTitle: () => void;
  onSaveAndExit?: () => void;
  onOpenGuide: () => void;
  onOpenSaveSlots: () => void;
  activeSlotId: SaveSlotId;
  activeContractCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  isLandingOpen,
  onOpenSpaceport,
  currentSystem,
  onQuickSave,
  onExitToTitle,
  onSaveAndExit,
  onOpenGuide,
  onOpenSaveSlots,
  activeSlotId,
  activeContractCount,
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

  const isBlockaded = currentSystem.activeEvent?.type === 'Pirate Blockade';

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
    <header className="w-full bg-[#161618] border-b border-[#242428] px-4 lg:px-6 h-14 flex items-center justify-between gap-3 shrink-0 relative z-[56]">
      {/* Zone 1: Brand + Docked Location */}
      <div className="flex items-center gap-2.5 min-w-0 shrink-0">
        <Compass className="w-5 h-5 text-amber-400 shrink-0" />
        <span
          className="text-base font-semibold tracking-tight text-zinc-100 whitespace-nowrap"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Starbound Frontier
        </span>
        <span className="hidden xl:inline text-zinc-600" aria-hidden="true">
          /
        </span>
        <span className="hidden xl:inline text-xs text-zinc-400 truncate max-w-[160px]">
          {currentSystem.name}
        </span>
      </div>

      {/* Zone 2: Navigation Tabs (Station · Galaxy · Market) */}
      <nav className="flex items-center gap-1 p-1 bg-[#0E0E10] border border-[#242428] rounded-[12px] overflow-x-auto">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onOpenSpaceport();
          }}
          title="Open Station Spaceport"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            isLandingOpen
              ? 'bg-[#161618] text-zinc-50'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#161618]'
          }`}
        >
          <Anchor className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Station</span>
          {activeContractCount > 0 && (
            <span className="ml-0.5 text-[11px] font-mono text-amber-400 tabular-nums">
              ({activeContractCount})
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onSelectTab('GALAXY_MAP');
          }}
          title="Open Galaxy Map"
          className={`inline-flex items-center gap-2 px-4 py-1.5 text-[13px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
            !isLandingOpen && activeTab === 'GALAXY_MAP'
              ? 'bg-[#161618] text-zinc-50'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#161618]'
          }`}
        >
          <Map className="w-[18px] h-[18px] text-sky-400 shrink-0" />
          <span>Galaxy</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onSelectTab('MARKET');
          }}
          title={isBlockaded ? 'Market Closed (Blockade)' : 'Open Station Market'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            !isLandingOpen && activeTab === 'MARKET'
              ? 'bg-[#161618] text-zinc-50'
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#161618]'
          }`}
        >
          <Store
            className={`w-4 h-4 shrink-0 ${
              isBlockaded ? 'text-rose-400' : 'text-emerald-400'
            }`}
          />
          <span>{isBlockaded ? 'Market (Closed)' : 'Market'}</span>
        </button>
      </nav>

      {/* Zone 3: Active Slot Indicator & System Menu Dropdown */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            onOpenSaveSlots();
          }}
          title="Manage & Switch 4 Save Slots"
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[12px] bg-[#0E0E10] border border-[#242428] text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:bg-[#161618] transition-colors whitespace-nowrap shrink-0"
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[12px] bg-[#0E0E10] border border-[#242428] hover:border-[#242428] text-xs font-semibold text-zinc-100 hover:bg-[#161618] transition-colors whitespace-nowrap shrink-0"
          >
            <Menu className="w-4 h-4 text-amber-400" />
            <span>Menu</span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-[#161618] border border-[#242428] rounded-[12px] shadow-2xl py-1.5 z-50 text-xs">
              <div className="px-3 py-2 border-b border-[#242428] mb-1">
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
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#0E0E10] transition-colors"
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
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#0E0E10] transition-colors"
              >
                <FolderOpen className="w-4 h-4 text-sky-400" />
                <span>Save &amp; Load Slots</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setMenuOpen(false);
                  onOpenGuide();
                }}
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#0E0E10] transition-colors"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                <span>Trader's Guide</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setMenuOpen(false);
                  setShowSettings(true);
                }}
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#0E0E10] transition-colors"
              >
                <Settings className="w-4 h-4 text-amber-400" />
                <span>Settings</span>
              </button>

              <div className="border-t border-[#242428] my-1" />

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setMenuOpen(false);
                  onExitToTitle();
                }}
                className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#0E0E10] transition-colors"
              >
                <LogOut className="w-4 h-4 text-zinc-400" />
                <span>Exit to Title Menu</span>
              </button>

              {confirmExit ? (
                <div className="px-3 py-2 bg-[#0E0E10] border-t border-[#242428] space-y-2 mt-1">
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
                      className="flex-1 py-1 px-2 text-[11px] font-semibold bg-rose-500 text-zinc-950 rounded hover:bg-rose-400 transition-colors text-center"
                    >
                      Confirm Exit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmExit(false)}
                      className="py-1 px-2 text-[11px] font-medium bg-[#0E0E10] text-zinc-300 rounded hover:bg-[#161618] transition-colors text-center"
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
                  className="w-full text-left px-3.5 py-2 inline-flex items-center gap-2.5 text-rose-400 hover:bg-[#0E0E10] transition-colors"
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
