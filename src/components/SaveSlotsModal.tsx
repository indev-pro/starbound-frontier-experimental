import React, { useState } from 'react';
import { X, Save, Copy, Play, Trash2 } from 'lucide-react';
import { SaveSlotId, SaveSlotSummary } from '../types/game';
import { formatGameDateWithDay } from '../utils/date';
import { formatSlotLabel, SAVE_SLOT_IDS } from '../utils/saveSlots';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

interface SaveSlotsModalProps {
  activeSlotId: SaveSlotId;
  slotSummaries: Record<SaveSlotId, SaveSlotSummary | null>;
  onClose: () => void;
  onSaveCopyToSlot: (targetSlotId: SaveSlotId) => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
}

export const SaveSlotsModal: React.FC<SaveSlotsModalProps> = ({
  activeSlotId,
  slotSummaries,
  onClose,
  onSaveCopyToSlot,
  onLoadSlot,
  onDeleteSlot,
}) => {
  const [confirmOverwriteSlot, setConfirmOverwriteSlot] = useState<SaveSlotId | null>(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);

  useRightClickBack(
    true,
    () => {
      soundFX.playClick();
      if (confirmDeleteSlot) {
        setConfirmDeleteSlot(null);
      } else if (confirmOverwriteSlot) {
        setConfirmOverwriteSlot(null);
      } else {
        onClose();
      }
    },
    80
  );

  return (
    <div className="fixed inset-0 z-[70] bg-[#0E0E10] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#161618] border border-[#242428] rounded-[12px] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#161618] border-b border-[#242428] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Save className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h3
                className="text-lg font-bold text-zinc-100"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Voyage Save Slots
              </h3>
              <p className="text-xs text-zinc-400">
                Active: {formatSlotLabel(activeSlotId)} · Auto-saves after every jump and trade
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
            aria-label="Close Save Slots"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Slot Rows */}
        <div className="flex-1 min-h-0 p-6 overflow-y-auto space-y-3">
          {SAVE_SLOT_IDS.map((slotId) => {
            const summary = slotSummaries[slotId];
            const isActive = slotId === activeSlotId;
            const awaitingOverwrite = confirmOverwriteSlot === slotId;
            const awaitingDelete = confirmDeleteSlot === slotId;

            return (
              <div
                key={slotId}
                className={`py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border transition-colors ${
                  isActive
                    ? 'border-amber-400'
                    : 'border-[#242428]'
                }`}
              >
                {summary ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span
                          className={`font-semibold ${
                            isActive ? 'text-amber-400' : 'text-zinc-200'
                          }`}
                        >
                          {formatSlotLabel(slotId)}
                        </span>
                        {isActive && (
                          <>
                            <span className="text-zinc-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-emerald-400 font-medium">
                              Active Auto-Save
                            </span>
                          </>
                        )}
                        <span className="text-zinc-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-zinc-400">{summary.difficulty}</span>
                        <span className="text-zinc-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-zinc-400">
                          Seed {summary.seed}
                        </span>
                      </div>

                      <div className="text-sm font-semibold text-zinc-100 truncate">
                        {summary.activeTitle && (
                          <span className="text-amber-400 mr-1.5 font-medium">
                            [{summary.activeTitle}]
                          </span>
                        )}
                        {summary.captainName} · {summary.shipName}{' '}
                        <span className="text-xs font-normal text-zinc-400">
                          ({summary.shipClassName})
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono tabular-nums text-zinc-400">
                        <span className="text-amber-400">
                          {summary.credits.toLocaleString()} cr
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatGameDateWithDay(summary.day)}</span>
                        <span aria-hidden="true">·</span>
                        <span>Docked: {summary.currentSystemName}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {summary.milestoneCount} / {summary.totalMilestones} Milestones
                        </span>
                      </div>
                    </div>

                    {!isActive && (
                      <div className="flex items-center gap-2 shrink-0">
                        {awaitingOverwrite ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playSuccess();
                                onSaveCopyToSlot(slotId);
                                setConfirmOverwriteSlot(null);
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
                            >
                              Confirm Overwrite
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmOverwriteSlot(null)}
                              className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#0E0E10] text-zinc-300 hover:bg-[#161618] transition-colors whitespace-nowrap shrink-0"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : awaitingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                onDeleteSlot(slotId);
                                setConfirmDeleteSlot(null);
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-500 text-zinc-950 hover:bg-rose-400 transition-colors whitespace-nowrap shrink-0"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlot(null)}
                              className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#0E0E10] text-zinc-300 hover:bg-[#161618] transition-colors whitespace-nowrap shrink-0"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playSuccess();
                                onLoadSlot(slotId);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#161618] border border-[#242428] text-zinc-100 hover:bg-[#0E0E10] transition-colors whitespace-nowrap shrink-0"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Load</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                setConfirmDeleteSlot(null);
                                setConfirmOverwriteSlot(slotId);
                              }}
                              title="Save a copy of current voyage here"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#161618] border border-[#242428] text-zinc-300 hover:bg-[#0E0E10] hover:border-[#242428] transition-colors whitespace-nowrap shrink-0"
                            >
                              <Copy className="w-3.5 h-3.5 text-amber-400" />
                              <span>Copy Here</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                setConfirmOverwriteSlot(null);
                                setConfirmDeleteSlot(slotId);
                              }}
                              title="Delete Save Slot"
                              className="p-1.5 rounded-lg bg-[#161618] border border-[#242428] text-zinc-400 hover:text-rose-400 hover:border-rose-500 transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold text-zinc-400">
                        {formatSlotLabel(slotId)} · Empty Charter Slot
                      </div>
                      <div className="text-xs text-zinc-500 mt-0.5">
                        Available for a backup copy of your current voyage or a new charter.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playSuccess();
                        onSaveCopyToSlot(slotId);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#161618] border border-[#242428] text-zinc-200 hover:bg-[#0E0E10] hover:border-amber-400 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5 text-amber-400" />
                      <span>Save Copy Here</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#161618] border-t border-[#242428] flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0E0E10] text-zinc-100 hover:bg-[#161618] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
