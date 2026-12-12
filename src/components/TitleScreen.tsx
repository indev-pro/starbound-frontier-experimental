import React, { useState } from 'react';
import {
  Play,
  Trash2,
  PlusCircle,
  AlertTriangle,
  X,
} from 'lucide-react';
import { JOB_LICENSES, SHIP_CLASSES } from '../data/commodities';
import {
  Difficulty,
  GalaxySize,
  JobLicense,
  SaveSlotId,
  SaveSlotSummary,
} from '../types/game';
import { formatGameDateWithDay } from '../utils/date';
import { formatSlotLabel, SAVE_SLOT_IDS } from '../utils/saveSlots';
import { soundFX } from '../utils/sound';
import { useRightClickBack } from '../utils/rightClickBack';
import { TradersGuideModal } from './TradersGuideModal';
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
    startingLicense: JobLicense;
  }) => void;
  onContinueSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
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
    startingLicense: JobLicense;
  } | null>(null);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);

  useRightClickBack(
    activeModal === 'NEW_GAME' || activeModal === 'LOAD_GAME',
    () => {
      soundFX.playClick();
      if (confirmDeleteSlot) {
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

  return (
    <div className="relative h-screen w-full bg-transparent text-zinc-100 flex flex-col justify-between overflow-hidden">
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
                setActiveModal('LOAD_GAME');
              }}
            />

            <MenuImageButton
              label="Trader's Guide"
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
        <div className="mt-3 text-[11px] font-mono tabular-nums text-zinc-400 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 text-center">
          <span>{occupiedCount} / 4 Save Slots</span>
          {recentSummary && mostRecentSlotId && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-zinc-200">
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
      <footer className="w-full max-w-[1376px] mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-[11px] text-zinc-500">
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
              const matchedJob =
                JOB_LICENSES.find(
                  (l) => l.jobName.toLowerCase() === config.job.title.toLowerCase()
                ) ?? JOB_LICENSES[0];

              const normalizedSize: GalaxySize =
                config.galaxyScale === 'vast' ? 'Vast' : 'Standard';

              const normalizedDifficulty: Difficulty =
                config.difficulty === 'frontier'
                  ? 'Frontier'
                  : config.difficulty === 'ironclad'
                  ? 'Ironclad'
                  : 'Tycoon';

              const nextConfig = {
                targetSlotId,
                captainName: config.captainName,
                shipName: config.shipName,
                seed: config.seed,
                size: normalizedSize,
                difficulty: normalizedDifficulty,
                startingShipId: matchedJob.startingShipId,
                startingLicense: matchedJob.id,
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
            <div className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-[#161618] border border-[#242428] rounded-[12px] p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3
                      className="text-sm font-bold text-zinc-100"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Overwrite {formatSlotLabel(pendingStartConfig.targetSlotId)}?
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">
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
                    className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#0E0E10] border border-[#242428] text-zinc-300 hover:text-zinc-100 transition-colors"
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
        <div className="fixed inset-0 z-50 bg-[#0E0E10] flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#161618] border border-[#242428] rounded-[12px] overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-6 py-4 bg-[#161618] border-b border-[#242428] flex items-center justify-between gap-4 shrink-0">
              <div>
                <h2
                  className="text-lg font-bold text-zinc-100"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Load Voyage · 4 Save Slots
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Continue any saved captain charter or launch a new voyage in an empty slot
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveModal('NONE');
                }}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-[#0E0E10] transition-colors"
                aria-label="Close Load Game"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 p-6 overflow-y-auto space-y-3">
              {SAVE_SLOT_IDS.map((slotId) => {
                const summary = slotSummaries[slotId];
                const shipDef = summary
                  ? SHIP_CLASSES.find((s) => s.id === summary.shipClassId) ?? SHIP_CLASSES[0]
                  : null;
                const isMostRecent = slotId === mostRecentSlotId;
                const awaitingDelete = confirmDeleteSlot === slotId;

                if (!summary) {
                  return (
                    <div
                      key={slotId}
                      className="py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border border-[#242428] flex items-center justify-between gap-4"
                    >
                      <div>
                        <div className="text-xs font-semibold text-zinc-400">
                          {formatSlotLabel(slotId)} · Empty Charter Slot
                        </div>
                        <div className="text-xs text-zinc-500 mt-0.5">
                          Ready for a fresh sector seed and starting vessel.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenNewCharter(slotId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#161618] border border-[#242428] text-zinc-200 hover:bg-[#0E0E10] hover:border-amber-400 transition-colors whitespace-nowrap shrink-0"
                      >
                        <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
                        <span>New Game Here</span>
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    key={slotId}
                    className={`py-[14px] px-4 rounded-[12px] bg-[#0E0E10] border transition-colors ${
                      isMostRecent
                        ? 'border-amber-400'
                        : 'border-[#242428]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-14 h-14 rounded-[12px] bg-[#161618] border border-[#242428] shrink-0 overflow-hidden flex items-center justify-center">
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
                                isMostRecent ? 'text-amber-400' : 'text-zinc-300'
                              }`}
                            >
                              {formatSlotLabel(slotId)}
                            </span>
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
                              {summary.milestoneCount}/{summary.totalMilestones} Milestones
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {awaitingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                onDeleteSlot(slotId);
                                setConfirmDeleteSlot(null);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-500 text-zinc-950 hover:bg-rose-400 transition-colors whitespace-nowrap shrink-0"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlot(null)}
                              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0E0E10] text-zinc-300 hover:bg-[#161618] transition-colors whitespace-nowrap shrink-0"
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
                              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                                isMostRecent
                                  ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
                                  : 'bg-[#161618] border border-[#242428] text-zinc-100 hover:bg-[#0E0E10]'
                              }`}
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Load</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                setConfirmDeleteSlot(slotId);
                              }}
                              title={`Delete ${formatSlotLabel(slotId)}`}
                              className="p-2 rounded-lg bg-[#161618] border border-[#242428] text-zinc-400 hover:text-rose-400 hover:border-rose-500 transition-colors shrink-0"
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

            <div className="px-6 py-3 bg-[#161618] border-t border-[#242428] flex items-center justify-between gap-4 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenNewCharter()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Start New Game</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setActiveModal('NONE');
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0E0E10] text-zinc-100 hover:bg-[#161618] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}            

      {activeModal === 'GUIDE' && (
        <TradersGuideModal onClose={() => setActiveModal('NONE')} />
      )}

      {activeModal === 'SETTINGS' && (
        <SettingsModal onClose={() => setActiveModal('NONE')} />
      )}
    </div>
  );
};
