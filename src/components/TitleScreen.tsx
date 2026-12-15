import React, { useRef, useState } from 'react';
import {
  Play,
  Trash2,
  AlertTriangle,
  X,
  Download,
  Upload,
  CheckCircle2,
} from 'lucide-react';
import { SHIP_CLASSES } from '../data/commodities';
import {
  Difficulty,
  GalaxySize,
  SaveSlotId,
  SaveSlotSummary,
} from '../types/game';
import { formatGameDateWithDay } from '../utils/date';
import {
  exportSaveSlotJson,
  formatSlotLabel,
  importSaveSlotFromJson,
  SAVE_SLOT_IDS,
} from '../utils/saveSlots';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';
import { OperationsManualModal } from './TradersGuideModal';
import { SettingsModal } from './SettingsModal';
import buttonSteelImage from '../assets/images/title_screen/button_steel.png';
import buttonGoldImage from '../assets/images/title_screen/button_gold.png';
import titleBgImage from '../assets/images/title_screen/title_bg.png';
import { NewGameScreen } from './NewGame';

interface TitleScreenProps {
  slotSummaries: Record<SaveSlotId, SaveSlotSummary | null>;
  mostRecentSlotId: SaveSlotId | null;
  onStartNewGame: (config: {
    targetSlotId: SaveSlotId;
    captainName: string;
    shipName: string;
    seed: string;
    size: GalaxySize;
    difficulty: Difficulty;
    startingShipId: string;
    mortgagePrincipal: number;
    dailyInterestRate: number;
  }) => void;
  onContinueSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onRefreshSlots: () => void;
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

function findFirstEmptySlot(
  summaries: Record<SaveSlotId, SaveSlotSummary | null>
): SaveSlotId {
  return SAVE_SLOT_IDS.find((id) => !summaries[id]) ?? 'slot_1';
}

interface MenuImageButtonProps {
  label: string;
  accent?: 'gold' | 'steel';
  disabled?: boolean;
  onClick: () => void;
}

const MenuImageButton: React.FC<MenuImageButtonProps> = ({
  label,
  accent = 'steel',
  disabled = false,
  onClick,
}) => {
  const isGold = accent === 'gold';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`group relative block w-full transition-[transform,filter,opacity] duration-150 transform-gpu ${
        disabled
          ? 'opacity-45 cursor-not-allowed'
          : 'cursor-pointer hover:brightness-125 hover:scale-[1.02] active:scale-[0.985]'
      }`}
    >
      <img
        src={isGold ? buttonGoldImage : buttonSteelImage}
        alt=""
        aria-hidden="true"
        className="block w-full h-auto pointer-events-none select-none"
      />
      <span
        className={`absolute inset-0 z-10 flex items-center justify-center px-[13%] font-bold tracking-[0.12em] uppercase whitespace-nowrap ${
          isGold
            ? 'text-[#F3D285] group-hover:text-amber-100'
            : 'text-[#EAE3D2] group-hover:text-amber-100'
        }`}
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'clamp(9px, 1.35cqw, 18px)',
        }}
      >
        {label}
      </span>
    </button>
  );
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  slotSummaries,
  mostRecentSlotId,
  onStartNewGame,
  onContinueSlot,
  onDeleteSlot,
  onRefreshSlots,
}) => {
  const [activeModal, setActiveModal] = useState<
    'NONE' | 'NEW_GAME' | 'LOAD_GAME' | 'GUIDE' | 'SETTINGS'
  >('NONE');
  const [targetSlotId, setTargetSlotId] = useState<SaveSlotId>(() =>
    findFirstEmptySlot(slotSummaries)
  );
  const [pendingStartConfig, setPendingStartConfig] = useState<{
    targetSlotId: SaveSlotId;
    captainName: string;
    shipName: string;
    seed: string;
    size: GalaxySize;
    difficulty: Difficulty;
    startingShipId: string;
    mortgagePrincipal: number;
    dailyInterestRate: number;
  } | null>(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);
  const [pendingImport, setPendingImport] = useState<{
    slotId: SaveSlotId;
    rawJson: string;
    fileName: string;
  } | null>(null);
  const [loadFeedback, setLoadFeedback] = useState<{
    tone: 'good' | 'warn';
    text: string;
  } | null>(null);
  const [selectedLoadSlotId, setSelectedLoadSlotId] = useState<SaveSlotId>(
    () => mostRecentSlotId ?? 'slot_1'
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importTargetRef = useRef<SaveSlotId>('slot_1');

  useRightClickBack(
    activeModal === 'NEW_GAME' || activeModal === 'LOAD_GAME',
    () => {
      soundFX.playClick();
      if (pendingImport) {
        setPendingImport(null);
      } else if (confirmDeleteSlot) {
        setConfirmDeleteSlot(null);
      } else if (pendingStartConfig) {
        setPendingStartConfig(null);
      } else {
        setActiveModal('NONE');
      }
    },
    80
  );

  useRightClickBack(activeModal === 'NONE', () => {}, 10);

  const occupiedCount = SAVE_SLOT_IDS.filter((id) => Boolean(slotSummaries[id])).length;
  const recentSummary = mostRecentSlotId ? slotSummaries[mostRecentSlotId] : null;

  const handleOpenNewCharter = (slotId?: SaveSlotId) => {
    soundFX.playClick();
    setTargetSlotId(slotId ?? findFirstEmptySlot(slotSummaries));
    setPendingStartConfig(null);
    setActiveModal('NEW_GAME');
  };

  const handleExportSlot = (slotId: SaveSlotId) => {
    const exported = exportSaveSlotJson(slotId);
    if (!exported) {
      soundFX.playAlert();
      setLoadFeedback({
        tone: 'warn',
        text: `Unable to export ${formatSlotLabel(slotId)} — save payload unavailable.`,
      });
      return;
    }
    triggerJsonDownload(exported.filename, exported.content);
    soundFX.playSuccess();
    setLoadFeedback({
      tone: 'good',
      text: `Exported ${formatSlotLabel(slotId)} to ${exported.filename}.`,
    });
  };

  const openImportPickerForSlot = (slotId: SaveSlotId) => {
    soundFX.playClick();
    setLoadFeedback(null);
    setConfirmDeleteSlot(null);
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
      setLoadFeedback({
        tone: 'warn',
        text: res.error ?? 'Failed to import save file.',
      });
      return;
    }
    soundFX.playSuccess();
    setPendingImport(null);
    setLoadFeedback({
      tone: 'good',
      text: `Imported ${res.summary.captainName} (${res.summary.shipName}) into ${formatSlotLabel(slotId)}.`,
    });
    onRefreshSlots();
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
        setLoadFeedback({ tone: 'warn', text: 'Selected save file is empty.' });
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
      setLoadFeedback({ tone: 'warn', text: 'Unable to read the selected file.' });
    };
    reader.readAsText(file);
  };

  return (
    <div className="relative h-screen w-full bg-transparent text-zinc-100 flex flex-col justify-between overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Main Title Stage */}
      <main className="flex-1 min-h-0 w-full flex flex-col items-center justify-center px-2 sm:px-4 py-3">
        <div
          className="relative mx-auto overflow-hidden"
          style={{
            width: 'min(100%, 1376px, calc((100vh - 4.5rem) * 1.7916))',
            aspectRatio: '1376 / 768',
            containerType: 'inline-size',
          }}
        >
          {titleBgImage && (
            <img
              src={titleBgImage}
              alt="Starbound Frontier Title Screen"
              className="block w-full h-full object-cover pointer-events-none select-none"
            />
          )}

          {/* Button Stack aligned beneath STARBOUND FRONTIER logo on all screen sizes */}
          <div
            className="flex flex-col"
            style={{
              position: 'absolute',
              zIndex: 20,
              left: '57%',
              top: '48.5%',
              width: '30%',
              gap: 'clamp(2px, 0.65cqw, 10px)',
            }}
          >
            <MenuImageButton
              label="Continue Game"
              accent="gold"
              disabled={!mostRecentSlotId}
              onClick={() => {
                if (!mostRecentSlotId) return;
                soundFX.playSuccess();
                onContinueSlot(mostRecentSlotId);
              }}
            />

            <MenuImageButton
              label="New Game"
              onClick={() => handleOpenNewCharter()}
            />

            <MenuImageButton
              label="Load Game"
              onClick={() => {
                soundFX.playClick();
                setConfirmDeleteSlot(null);
                setPendingImport(null);
                setLoadFeedback(null);
                setSelectedLoadSlotId(mostRecentSlotId ?? 'slot_1');
                setActiveModal('LOAD_GAME');
              }}
            />

            <MenuImageButton
              label="Operations Manual"
              onClick={() => {
                soundFX.playClick();
                setActiveModal('GUIDE');
              }}
            />

            <MenuImageButton
              label="Settings"
              onClick={() => {
                soundFX.playClick();
                setActiveModal('SETTINGS');
              }}
            />
          </div>
        </div>

        {/* Quiet Active Save Status Strip */}
        <div className="mt-3 text-[11px] font-mono tabular-nums text-cyan-100/70 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 text-center">
          <span>{occupiedCount} / 4 Save Slots</span>
          {recentSummary && mostRecentSlotId && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-50">
                Latest: {formatSlotLabel(mostRecentSlotId)} (
                {recentSummary.activeTitle ? `${recentSummary.activeTitle} · ` : ''}
                {recentSummary.captainName} · {recentSummary.shipName})
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatGameDateWithDay(recentSummary.day)}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-400">
                {recentSummary.credits.toLocaleString()} cr
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {recentSummary.milestoneCount}/{recentSummary.totalMilestones} Milestones
              </span>
            </>
          )}
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="w-full max-w-[1376px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-[11px] text-cyan-100/50">
        <span>Auto-saves locally to your active slot after every jump and trade</span>
        <span>Use mouse drag &amp; scroll wheel on Galaxy Map</span>
      </footer>

      {activeModal === 'NEW_GAME' && (
        <>
          <NewGameScreen
            onCancel={() => {
              soundFX.playClick();
              setPendingStartConfig(null);
              setActiveModal('NONE');
            }}
            onStartGame={(config) => {
              const nextConfig = {
                targetSlotId,
                captainName: config.captainName,
                shipName: config.shipName,
                seed: config.seed,
                size: config.size,
                difficulty: config.difficulty,
                startingShipId: config.startingShipId,
                mortgagePrincipal: config.mortgagePrincipal,
                dailyInterestRate: config.dailyInterestRate,
              };

              if (slotSummaries[targetSlotId]) {
                soundFX.playAlert();
                setPendingStartConfig(nextConfig);
                return;
              }

              soundFX.playSuccess();
              setPendingStartConfig(null);
              setActiveModal('NONE');
              onStartNewGame(nextConfig);
            }}
          />

          {pendingStartConfig && (
            <div className="fixed inset-0 z-[60] bg-[#03070E]/82 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-[#040810] border border-cyan-500/35 rounded-[14px] p-5 space-y-4 shadow-[0_0_28px_rgba(6,182,212,0.2)]">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3
                      className="text-sm font-bold text-cyan-50"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Overwrite {formatSlotLabel(pendingStartConfig.targetSlotId)}?
                    </h3>
                    <p className="text-xs text-cyan-100/65 leading-relaxed">
                      All 4 charter slots are currently occupied. Launching this new game will replace the saved voyage in {formatSlotLabel(pendingStartConfig.targetSlotId)}.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setPendingStartConfig(null);
                    }}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#070E18] border border-cyan-500/25 text-cyan-100/80 hover:text-cyan-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cfg = pendingStartConfig;
                      soundFX.playSuccess();
                      setPendingStartConfig(null);
                      setActiveModal('NONE');
                      onStartNewGame(cfg);
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors"
                  >
                    Overwrite &amp; Launch
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* LOAD GAME: 4-Slot Voyage Archive Modal */}
      {activeModal === 'LOAD_GAME' && (
        <div className="fixed inset-0 z-50 bg-[#03070E]/88 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-[#040810] border border-cyan-500/35 rounded-[14px] overflow-hidden flex flex-col max-h-[90vh] shadow-[0_0_32px_rgba(6,182,212,0.18)]">
            <div className="px-6 py-4 bg-[#070E18] border-b border-cyan-500/25 flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2
                  className="text-lg font-bold text-cyan-50"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Load Voyage · 4 Save Slots
                </h2>
                <p className="text-xs text-cyan-100/60 mt-0.5">
                  Continue any saved captain charter, or export and import .json voyage backups
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveModal('NONE');
                }}
                className="p-1.5 rounded-lg text-cyan-200/70 hover:text-cyan-50 hover:bg-cyan-950/60 border border-transparent hover:border-cyan-500/30 transition-colors"
                aria-label="Close Load Game"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadFeedback && (
              <div
                className={`mx-6 mt-4 px-3.5 py-2.5 rounded-[10px] border text-xs flex items-center justify-between gap-3 ${
                  loadFeedback.tone === 'good'
                    ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-950/45 border-rose-500/45 text-rose-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {loadFeedback.tone === 'good' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span className="truncate">{loadFeedback.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setLoadFeedback(null)}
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
                    Overwrite <strong className="text-amber-300">{formatSlotLabel(pendingImport.slotId)}</strong> with{' '}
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

            <div className="flex-1 min-h-0 p-6 overflow-y-auto space-y-3">
              {SAVE_SLOT_IDS.map((slotId) => {
                const summary = slotSummaries[slotId];
                const shipDef = summary
                  ? SHIP_CLASSES.find((s) => s.id === summary.shipClassId) ?? SHIP_CLASSES[0]
                  : null;
                const isSelected = slotId === selectedLoadSlotId;
                const awaitingDelete = confirmDeleteSlot === slotId;

                if (!summary) {
                  return (
                    <div
                      key={slotId}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        soundFX.playClick();
                        setSelectedLoadSlotId(slotId);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          soundFX.playClick();
                          setSelectedLoadSlotId(slotId);
                        }
                      }}
                      className={`py-[14px] px-4 rounded-[12px] bg-[#070E18] border transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-amber-400/80 shadow-[0_0_16px_rgba(251,191,36,0.12)]'
                          : 'border-cyan-500/25 hover:border-cyan-400/50'
                      }`}
                    >
                      <div
                        className={`text-xs font-semibold ${
                          isSelected ? 'text-amber-400' : 'text-cyan-200/75'
                        }`}
                      >
                        {formatSlotLabel(slotId)} · Empty Charter Slot
                      </div>
                      <div className="text-xs text-cyan-100/50 mt-0.5">
                        Ready for a fresh sector seed or an imported .json save backup.
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={slotId}
                    onClick={() => {
                      if (!isSelected) {
                        soundFX.playClick();
                        setSelectedLoadSlotId(slotId);
                      }
                    }}
                    className={`py-[14px] px-4 rounded-[12px] bg-[#070E18] border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-amber-400/80 shadow-[0_0_16px_rgba(251,191,36,0.12)]'
                        : 'border-cyan-500/25 hover:border-cyan-400/50'
                    }`}
                  >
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
                              {summary.milestoneCount}/{summary.totalMilestones} Milestones
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-1.5 shrink-0 self-end md:self-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {awaitingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                onDeleteSlot(slotId);
                                setConfirmDeleteSlot(null);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500 text-zinc-950 hover:bg-rose-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlot(null)}
                              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#040810] border border-cyan-500/25 text-cyan-100/80 hover:text-cyan-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                                setActiveModal('NONE');
                                onContinueSlot(slotId);
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Load</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                setSelectedLoadSlotId(slotId);
                                setConfirmDeleteSlot(slotId);
                              }}
                              title={`Delete ${formatSlotLabel(slotId)}`}
                              className="p-2 rounded-lg bg-[#040810] border border-cyan-500/25 text-cyan-200/70 hover:text-rose-400 hover:border-rose-500/70 transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-3 bg-[#070E18] border-t border-cyan-500/25 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                disabled={!slotSummaries[selectedLoadSlotId]}
                onClick={() => handleExportSlot(selectedLoadSlotId)}
                title={
                  slotSummaries[selectedLoadSlotId]
                    ? `Export ${formatSlotLabel(selectedLoadSlotId)} (.json)`
                    : `Select an occupied slot to export`
                }
                aria-label={`Export ${formatSlotLabel(selectedLoadSlotId)}`}
                className="p-2 rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 disabled:bg-[#040810] disabled:text-zinc-600 disabled:border disabled:border-cyan-500/20 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => openImportPickerForSlot(selectedLoadSlotId)}
                title={`Import .json save into ${formatSlotLabel(selectedLoadSlotId)}`}
                aria-label={`Import save into ${formatSlotLabel(selectedLoadSlotId)}`}
                className="p-2 rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveModal('NONE');
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#040810] border border-cyan-500/30 text-cyan-100 hover:border-cyan-400/60 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'GUIDE' && (
        <OperationsManualModal onClose={() => setActiveModal('NONE')} />
      )}

      {activeModal === 'SETTINGS' && (
        <SettingsModal onClose={() => setActiveModal('NONE')} />
      )}
    </div>
  );
};
