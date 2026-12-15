import React, { useRef, useState } from 'react';
import {
  X,
  Save,
  Copy,
  Play,
  Trash2,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { SHIP_CLASSES } from '../data/commodities';
import { SaveSlotId, SaveSlotSummary } from '../types/game';
import { formatGameDateWithDay } from '../utils/date';
import {
  exportSaveSlotJson,
  formatSlotLabel,
  importSaveSlotFromJson,
  SAVE_SLOT_IDS,
} from '../utils/saveSlots';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';

interface SaveSlotsModalProps {
  activeSlotId: SaveSlotId;
  slotSummaries: Record<SaveSlotId, SaveSlotSummary | null>;
  onClose: () => void;
  onSaveCopyToSlot: (targetSlotId: SaveSlotId) => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onImportedSlot: (slotId: SaveSlotId) => void;
}

function triggerJsonDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const SaveSlotsModal: React.FC<SaveSlotsModalProps> = ({
  activeSlotId,
  slotSummaries,
  onClose,
  onSaveCopyToSlot,
  onLoadSlot,
  onDeleteSlot,
  onImportedSlot,
}) => {
  const [confirmOverwriteSlot, setConfirmOverwriteSlot] = useState<SaveSlotId | null>(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    slotId: SaveSlotId;
    rawJson: string;
    fileName: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'good' | 'warn';
    text: string;
  } | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<SaveSlotId>(activeSlotId);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importTargetRef = useRef<SaveSlotId>('slot_1');

  useRightClickBack(
    true,
    () => {
      soundFX.playClick();
      if (pendingImport) {
        setPendingImport(null);
      } else if (confirmDeleteSlot) {
        setConfirmDeleteSlot(null);
      } else if (confirmOverwriteSlot) {
        setConfirmOverwriteSlot(null);
      } else {
        onClose();
      }
    },
    80
  );

  const handleExportSlot = (slotId: SaveSlotId) => {
    const exported = exportSaveSlotJson(slotId);
    if (!exported) {
      soundFX.playAlert();
      setFeedback({
        tone: 'warn',
        text: `Unable to export ${formatSlotLabel(slotId)} — slot payload unavailable.`,
      });
      return;
    }
    triggerJsonDownload(exported.filename, exported.content);
    soundFX.playSuccess();
    setFeedback({
      tone: 'good',
      text: `Exported ${formatSlotLabel(slotId)} to ${exported.filename}.`,
    });
  };

  const openImportPickerForSlot = (slotId: SaveSlotId) => {
    soundFX.playClick();
    setFeedback(null);
    setConfirmDeleteSlot(null);
    setConfirmOverwriteSlot(null);
    setPendingImport(null);
    importTargetRef.current = slotId;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const executeImport = (slotId: SaveSlotId, rawJson: string) => {
    const res = importSaveSlotFromJson(rawJson, slotId);
    if (!res.ok || !res.summary) {
      soundFX.playAlert();
      setFeedback({
        tone: 'warn',
        text: res.error ?? 'Failed to import save file.',
      });
      return;
    }
    soundFX.playSuccess();
    setPendingImport(null);
    setFeedback({
      tone: 'good',
      text: `Imported ${res.summary.captainName} (${res.summary.shipName}) into ${formatSlotLabel(slotId)}.`,
    });
    onImportedSlot(slotId);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetSlot = importTargetRef.current;
    const reader = new FileReader();
    reader.onload = () => {
      const rawJson = typeof reader.result === 'string' ? reader.result : '';
      if (!rawJson) {
        soundFX.playAlert();
        setFeedback({ tone: 'warn', text: 'Selected save file is empty.' });
        return;
      }
      if (slotSummaries[targetSlot]) {
        soundFX.playAlert();
        setPendingImport({
          slotId: targetSlot,
          rawJson,
          fileName: file.name,
        });
      } else {
        executeImport(targetSlot, rawJson);
      }
    };
    reader.onerror = () => {
      soundFX.playAlert();
      setFeedback({ tone: 'warn', text: 'Unable to read the selected file.' });
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#03070E]/88 backdrop-blur-md flex items-center justify-center p-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="w-full max-w-3xl bg-[#040810] border border-cyan-500/35 rounded-[14px] overflow-hidden flex flex-col max-h-[90vh] shadow-[0_0_32px_rgba(6,182,212,0.18)]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#070E18] border-b border-cyan-500/25 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Save className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <h3
                className="text-lg font-bold text-cyan-50"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Voyage Save Slots
              </h3>
              <p className="text-xs text-cyan-100/60">
                Active: {formatSlotLabel(activeSlotId)} · Auto-saves after every jump and trade · Export or import .json backups
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="p-1.5 rounded-lg text-cyan-200/70 hover:text-cyan-50 hover:bg-cyan-950/60 border border-transparent hover:border-cyan-500/30 transition-colors"
            aria-label="Close Save Slots"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Inline Feedback / Import Confirmation */}
        {feedback && (
          <div
            className={`mx-6 mt-4 px-3.5 py-2.5 rounded-[10px] border text-xs flex items-center justify-between gap-3 ${
              feedback.tone === 'good'
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/45 border-rose-500/45 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {feedback.tone === 'good' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span className="truncate">{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[11px] text-cyan-100/70 hover:text-cyan-50 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {pendingImport && (
          <div className="mx-6 mt-4 px-4 py-3 rounded-[10px] bg-amber-950/35 border border-amber-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-100">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                Overwrite <strong className="text-amber-300">{formatSlotLabel(pendingImport.slotId)}</strong>
                {pendingImport.slotId === activeSlotId ? ' (currently active voyage)' : ''} with{' '}
                <span className="font-mono text-cyan-200">{pendingImport.fileName}</span>?
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#070E18] border border-cyan-500/25 text-cyan-100/80 hover:text-cyan-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeImport(pendingImport.slotId, pendingImport.rawJson)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors"
              >
                Confirm Import
              </button>
            </div>
          </div>
        )}

        {/* 4 Slot Rows */}
        <div className="flex-1 min-h-0 p-6 overflow-y-auto space-y-3">
          {SAVE_SLOT_IDS.map((slotId) => {
            const summary = slotSummaries[slotId];
            const shipDef = summary
              ? SHIP_CLASSES.find((s) => s.id === summary.shipClassId) ?? SHIP_CLASSES[0]
              : null;
            const isActive = slotId === activeSlotId;
            const isSelected = slotId === selectedSlotId;
            const awaitingOverwrite = confirmOverwriteSlot === slotId;
            const awaitingDelete = confirmDeleteSlot === slotId;

            return (
              <div
                key={slotId}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!isSelected) {
                    soundFX.playClick();
                    setSelectedSlotId(slotId);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    soundFX.playClick();
                    setSelectedSlotId(slotId);
                  }
                }}
                className={`py-[14px] px-4 rounded-[12px] bg-[#070E18] border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-amber-400/80 shadow-[0_0_16px_rgba(251,191,36,0.12)]'
                    : 'border-cyan-500/25 hover:border-cyan-400/50'
                }`}
              >
                {summary ? (
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-14 h-14 rounded-[12px] bg-[#040810] border border-cyan-500/30 shrink-0 overflow-hidden flex items-center justify-center">
                        {shipDef?.imagePath && (
                          <img
                            src={shipDef.imagePath}
                            alt={summary.shipClassName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span
                            className={`font-semibold ${
                              isSelected ? 'text-amber-400' : 'text-cyan-200'
                            }`}
                          >
                            {formatSlotLabel(slotId)}
                          </span>
                          {isActive && (
                            <>
                              <span className="text-cyan-500/40" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-emerald-400 font-medium">
                                Active Auto-Save
                              </span>
                            </>
                          )}
                          <span className="text-cyan-500/40" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-cyan-100/65">{summary.difficulty}</span>
                          <span className="text-cyan-500/40" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-cyan-100/65">
                            Seed {summary.seed}
                          </span>
                        </div>

                        <div className="text-sm font-semibold text-cyan-50 truncate">
                          {summary.activeTitle && (
                            <span className="text-amber-400 mr-1.5 font-medium">
                              [{summary.activeTitle}]
                            </span>
                          )}
                          {summary.captainName} · {summary.shipName}{' '}
                          <span className="text-xs font-normal text-cyan-100/60">
                            ({summary.shipClassName})
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono tabular-nums text-cyan-100/60">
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
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-1.5 shrink-0 self-end md:self-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {awaitingOverwrite ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playSuccess();
                              onSaveCopyToSlot(slotId);
                              setConfirmOverwriteSlot(null);
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Confirm Overwrite
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmOverwriteSlot(null)}
                            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/25 text-cyan-100/80 hover:text-cyan-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                            className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-500 text-zinc-950 hover:bg-rose-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlot(null)}
                            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/25 text-cyan-100/80 hover:text-cyan-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playSuccess();
                                onLoadSlot(slotId);
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Load</span>
                            </button>
                          )}
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                setSelectedSlotId(slotId);
                                setConfirmDeleteSlot(null);
                                setConfirmOverwriteSlot(slotId);
                              }}
                              title="Save a copy of current voyage here"
                              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/25 text-cyan-100/80 hover:border-amber-400/60 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5 text-amber-400" />
                              <span>Copy Here</span>
                            </button>
                          )}
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                setSelectedSlotId(slotId);
                                setConfirmOverwriteSlot(null);
                                setConfirmDeleteSlot(slotId);
                              }}
                              title={`Delete ${formatSlotLabel(slotId)}`}
                              className="p-2 rounded-lg bg-[#040810] border border-cyan-500/25 text-cyan-200/70 hover:text-rose-400 hover:border-rose-500/70 transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div
                        className={`text-xs font-semibold ${
                          isSelected ? 'text-amber-400' : 'text-cyan-200/75'
                        }`}
                      >
                        {formatSlotLabel(slotId)} · Empty Charter Slot
                      </div>
                      <div className="text-xs text-cyan-100/50 mt-0.5">
                        Ready for a voyage copy or an imported .json save backup.
                      </div>
                    </div>
                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playSuccess();
                          onSaveCopyToSlot(slotId);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-50 hover:border-amber-400/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 text-amber-400" />
                        <span>Save Copy Here</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-[#070E18] border-t border-cyan-500/25 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={!slotSummaries[selectedSlotId]}
            onClick={() => handleExportSlot(selectedSlotId)}
            title={
              slotSummaries[selectedSlotId]
                ? `Export ${formatSlotLabel(selectedSlotId)} (.json)`
                : 'Select an occupied slot to export'
            }
            aria-label={`Export ${formatSlotLabel(selectedSlotId)}`}
            className="p-2 rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#040810] disabled:text-zinc-600 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openImportPickerForSlot(selectedSlotId)}
            title={`Import .json save into ${formatSlotLabel(selectedSlotId)}`}
            aria-label={`Import save into ${formatSlotLabel(selectedSlotId)}`}
            className="p-2 rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-100 hover:border-cyan-400/60 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
