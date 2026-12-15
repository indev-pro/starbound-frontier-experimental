import React, { useState } from 'react';
import {
  BookOpen,
  FolderOpen,
  LogOut,
  Menu,
  Save,
  Settings,
  X,
  XCircle,
} from 'lucide-react';
import { SaveSlotId } from '../types/game';
import { formatSlotLabel } from '../utils/saveSlots';
import { useRightClickBack } from '../utils/rightClickBack';
import { soundFX } from '../utils/sound';
import { SettingsModal } from './SettingsModal';

interface SystemMenuModalProps {
  activeSlotId: SaveSlotId;
  onClose: () => void;
  onQuickSave: () => void;
  onOpenSaveSlots: () => void;
  onOpenGuide: () => void;
  onExitToTitle: () => void;
  onSaveAndExit?: () => void;
}

export const SystemMenuModal: React.FC<SystemMenuModalProps> = ({
  activeSlotId,
  onClose,
  onQuickSave,
  onOpenSaveSlots,
  onOpenGuide,
  onExitToTitle,
  onSaveAndExit,
}) => {
  const [confirmExit, setConfirmExit] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  useRightClickBack(
    !showSettings,
    () => {
      soundFX.playClick();
      if (confirmExit) {
        setConfirmExit(false);
      } else {
        onClose();
      }
    },
    90
  );

  if (showSettings) {
    return <SettingsModal onClose={() => setShowSettings(false)} />;
  }

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundFX.playClick();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-label="System Menu"
        className="w-full max-w-sm bg-[#040810]/95 backdrop-blur-[12px] border border-cyan-500/35 rounded-[14px] shadow-[0_0_36px_rgba(6,182,212,0.22),inset_0_0_14px_rgba(6,182,212,0.06)] overflow-hidden text-xs"
      >
        <div className="px-4 py-3 border-b border-cyan-500/20 bg-[#070E18]/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Menu className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <div
                className="text-sm font-semibold text-cyan-50 truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                System Menu
              </div>
              <div className="text-[11px] font-mono text-amber-400">
                Active: {formatSlotLabel(activeSlotId)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            aria-label="Close System Menu"
            className="p-1.5 rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-300/75 hover:text-cyan-100 hover:border-cyan-400/60 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-2.5 space-y-1">
          <button
            type="button"
            onClick={() => {
              soundFX.playSuccess();
              onQuickSave();
              onClose();
            }}
            className="w-full text-left px-3.5 py-2.5 rounded-lg inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#070E18] hover:text-cyan-50 border border-transparent hover:border-cyan-500/25 transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4 text-amber-400" />
            <span>Quick Save</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
              onOpenSaveSlots();
            }}
            className="w-full text-left px-3.5 py-2.5 rounded-lg inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#070E18] hover:text-cyan-50 border border-transparent hover:border-cyan-500/25 transition-colors cursor-pointer"
          >
            <FolderOpen className="w-4 h-4 text-cyan-400" />
            <span>Save &amp; Load Slots</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
              onOpenGuide();
            }}
            className="w-full text-left px-3.5 py-2.5 rounded-lg inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#070E18] hover:text-cyan-50 border border-transparent hover:border-cyan-500/25 transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>Operations Manual</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setShowSettings(true);
            }}
            className="w-full text-left px-3.5 py-2.5 rounded-lg inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#070E18] hover:text-cyan-50 border border-transparent hover:border-cyan-500/25 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-cyan-400" />
            <span>Settings</span>
          </button>

          <div className="border-t border-cyan-500/20 my-1.5" />

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
              onExitToTitle();
            }}
            className="w-full text-left px-3.5 py-2.5 rounded-lg inline-flex items-center gap-2.5 text-zinc-200 hover:bg-[#070E18] hover:text-cyan-50 border border-transparent hover:border-cyan-500/25 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-zinc-400" />
            <span>Exit to Title Menu</span>
          </button>

          {confirmExit ? (
            <div className="p-3 rounded-lg bg-[#070E18] border border-cyan-500/30 space-y-2 mt-1">
              <div className="text-[11px] text-rose-200 font-medium">
                Exit game session? Progress will be saved.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setConfirmExit(false);
                    onClose();
                    if (onSaveAndExit) {
                      onSaveAndExit();
                    } else {
                      onQuickSave();
                      onExitToTitle();
                    }
                  }}
                  className="flex-1 py-1.5 px-2 text-[11px] font-semibold bg-rose-500 text-zinc-950 rounded hover:bg-rose-400 transition-colors text-center cursor-pointer"
                >
                  Confirm Exit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmExit(false)}
                  className="py-1.5 px-2.5 text-[11px] font-medium bg-[#040810] border border-cyan-500/30 text-zinc-300 rounded hover:bg-[#081322] hover:text-zinc-100 transition-colors text-center cursor-pointer"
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
              className="w-full text-left px-3.5 py-2.5 rounded-lg inline-flex items-center gap-2.5 text-rose-400 hover:bg-[#070E18] transition-colors cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              <span>Exit Game</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
