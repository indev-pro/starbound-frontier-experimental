import React, { useEffect, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Music,
  X,
  Settings,
  Sliders,
  Compass,
  Keyboard,
  RotateCcw,
  Dices,
} from 'lucide-react';
import { AudioSettings, soundFX } from '../utils/sound';
import {
  GameSettings,
  getGameSettings,
  resetGameSettings,
  subscribeGameSettings,
  updateGameSettings,
} from '../utils/gameSettings';
import { useRightClickBack } from '../utils/rightClickBack';

type SettingsTab = 'SOUND' | 'GAMEPLAY' | 'CONTROLS';

interface SettingsModalProps {
  onClose: () => void;
  initialTab?: SettingsTab;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  onClose,
  initialTab = 'SOUND',
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    soundFX.getSettings()
  );
  const [isMusicPlaying, setIsMusicPlaying] = useState(() => soundFX.isAmbientPlaying);
  const [gameSettings, setGameSettings] = useState<GameSettings>(() => getGameSettings());

  useRightClickBack(
    true,
    () => {
      soundFX.playClick();
      onClose();
    },
    100
  );

  useEffect(() => {
    const syncAudio = () => {
      setAudioSettings(soundFX.getSettings());
      setIsMusicPlaying(soundFX.isAmbientPlaying);
    };
    const syncGame = () => {
      setGameSettings(getGameSettings());
    };
    const unsubAudio = soundFX.subscribe(syncAudio);
    const unsubGame = subscribeGameSettings(syncGame);
    return () => {
      unsubAudio();
      unsubGame();
    };
  }, []);

  const masterPct = Math.round(audioSettings.masterVolume * 100);
  const sfxPct = Math.round(audioSettings.sfxVolume * 100);
  const musicPct = Math.round(audioSettings.musicVolume * 100);
  const casinoPct = Math.round(audioSettings.casinoVolume * 100);

  const handleResetDefaults = () => {
    soundFX.playClick();
    soundFX.setMasterVolume(0.8);
    soundFX.setSfxVolume(0.85);
    soundFX.setMusicVolume(0.7);
    soundFX.setCasinoVolume(0.85);
    soundFX.toggleCasinoAmbience(true);
    soundFX.setMuted(false);
    resetGameSettings();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="fixed inset-0 z-[80] bg-[#03070E]/85 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-[#040810] border border-cyan-500/35 rounded-[12px] overflow-hidden flex flex-col shadow-[0_0_32px_rgba(6,182,212,0.18)] max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-[#070E18] border-b border-cyan-500/25 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-amber-400" />
            <h3
              className="text-lg font-bold text-zinc-100"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Settings
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="p-1 rounded-lg text-cyan-300/75 hover:text-cyan-100 hover:bg-[#081322] transition-colors cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="px-5 pt-3 pb-2 bg-[#070E18] border-b border-cyan-500/20 shrink-0">
          <div
            role="tablist"
            aria-label="Settings Categories"
            className="grid grid-cols-3 gap-1 p-1 bg-[#040810] border border-cyan-500/25 rounded-[12px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'SOUND'}
              onClick={() => {
                soundFX.playClick();
                setActiveTab('SOUND');
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                activeTab === 'SOUND'
                  ? 'bg-[#081322] text-amber-400 border border-cyan-400/45'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Sound</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'GAMEPLAY'}
              onClick={() => {
                soundFX.playClick();
                setActiveTab('GAMEPLAY');
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                activeTab === 'GAMEPLAY'
                  ? 'bg-[#081322] text-amber-400 border border-cyan-400/45'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Gameplay</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'CONTROLS'}
              onClick={() => {
                soundFX.playClick();
                setActiveTab('CONTROLS');
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[8px] transition-colors cursor-pointer ${
                activeTab === 'CONTROLS'
                  ? 'bg-[#081322] text-amber-400 border border-cyan-400/45'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Controls</span>
            </button>
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 min-h-0 p-6 overflow-y-auto text-xs text-zinc-300 space-y-5">
          {activeTab === 'SOUND' && (
            <>
              {/* Master Volume */}
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-zinc-200 inline-flex items-center gap-1.5 font-sans font-medium">
                    {audioSettings.muted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    Master Volume
                  </span>
                  <span className="text-amber-400 tabular-nums">
                    {audioSettings.muted ? 'MUTED' : `${masterPct}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={audioSettings.muted ? 0 : masterPct}
                  onChange={(e) => {
                    soundFX.setMasterVolume(Number(e.target.value) / 100);
                  }}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              {/* SFX Volume */}
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-zinc-200 font-sans font-medium">
                    Sound Effects (SFX)
                  </span>
                  <span className="text-amber-400 tabular-nums">{sfxPct}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sfxPct}
                  onChange={(e) => {
                    soundFX.setSfxVolume(Number(e.target.value) / 100);
                  }}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              {/* Music Volume (Main Space Ambient Loop) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-zinc-200 inline-flex items-center gap-1.5 font-sans font-medium">
                    <Music className="w-3.5 h-3.5 text-cyan-400" />
                    Ambient Space Music (Main Loop)
                  </span>
                  <span className="text-cyan-400 tabular-nums">
                    {audioSettings.musicEnabled ? `${musicPct}%` : 'OFF'}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={audioSettings.musicEnabled ? musicPct : 0}
                  onChange={(e) => {
                    soundFX.setMusicVolume(Number(e.target.value) / 100);
                  }}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              {/* Starport Casino Lounge Audio (Isolated from Main Loop) */}
              <div className="space-y-2.5 py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-medium text-zinc-200">
                      <Dices className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Starport Casino Lounge</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-400/10 text-amber-300 border border-amber-400/25">
                        Isolated Loop
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Separate from main space music loop — automatically pauses ambient music while visiting the casino.
                    </p>
                  </div>
                  <span className="font-mono text-amber-400 tabular-nums text-xs font-semibold shrink-0">
                    {audioSettings.casinoAmbienceEnabled ? `${casinoPct}%` : 'OFF'}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={audioSettings.casinoAmbienceEnabled ? casinoPct : 0}
                  onChange={(e) => {
                    soundFX.setCasinoVolume(Number(e.target.value) / 100);
                  }}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playCasinoChip();
                      soundFX.toggleCasinoAmbience();
                    }}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                      audioSettings.casinoAmbienceEnabled
                        ? 'bg-amber-400/15 border-amber-400/40 text-amber-300 hover:bg-amber-400/25'
                        : 'bg-[#040810] border-cyan-500/25 text-zinc-400 hover:bg-[#081322]'
                    }`}
                  >
                    {audioSettings.casinoAmbienceEnabled ? 'Casino Lounge: Active' : 'Casino Lounge: Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playCardShuffle();
                      soundFX.playCasinoChip();
                    }}
                    className="px-2.5 py-1 rounded text-[11px] font-medium bg-[#040810] border border-cyan-500/30 hover:border-cyan-400/55 hover:bg-[#081322] text-zinc-200 transition-colors cursor-pointer"
                  >
                    Test Casino Audio
                  </button>
                </div>
              </div>

              {/* Quick Sound Actions */}
              <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-cyan-500/20">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.setMuted(!audioSettings.muted);
                    if (audioSettings.muted) {
                      soundFX.playClick();
                    }
                  }}
                  className={`px-3 py-2 font-semibold rounded-lg border transition-colors cursor-pointer ${
                    audioSettings.muted
                      ? 'bg-rose-500/20 border-rose-400/70 text-rose-200 hover:bg-rose-500/30'
                      : 'bg-[#070E18] border-cyan-500/30 text-zinc-200 hover:bg-[#081322] hover:border-cyan-400/55'
                  }`}
                >
                  {audioSettings.muted ? 'Unmute All' : 'Mute All'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    soundFX.playSuccess();
                  }}
                  className="px-3 py-2 font-semibold rounded-lg bg-[#070E18] border border-cyan-500/30 text-zinc-100 hover:bg-[#081322] hover:border-cyan-400/55 transition-colors cursor-pointer"
                >
                  Test SFX
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    soundFX.toggleAmbientMusic();
                  }}
                  className={`px-3 py-2 font-semibold rounded-lg border transition-colors cursor-pointer ${
                    isMusicPlaying && audioSettings.musicEnabled && !audioSettings.muted
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 hover:bg-cyan-500/30'
                      : 'bg-[#070E18] border-cyan-500/30 text-zinc-200 hover:bg-[#081322] hover:border-cyan-400/55'
                  }`}
                >
                  {isMusicPlaying && audioSettings.musicEnabled ? 'Music: On' : 'Music: Off'}
                </button>
              </div>
            </>
          )}

          {activeTab === 'GAMEPLAY' && (
            <div className="space-y-3">
              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex items-center justify-between gap-4">
                <div>
                  <div className="text-zinc-100 font-semibold">
                    Auto-Open Spaceport on Arrival
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                    Automatically open the Spaceport landing view whenever your ship docks at
                    a destination system.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    updateGameSettings({
                      autoOpenSpaceport: !gameSettings.autoOpenSpaceport,
                    });
                  }}
                  className={`px-3 py-1.5 rounded-md font-mono font-semibold shrink-0 border transition-colors cursor-pointer ${
                    gameSettings.autoOpenSpaceport
                      ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                      : 'bg-[#040810] border-cyan-500/30 text-zinc-400 hover:text-zinc-200 hover:border-cyan-400/55'
                  }`}
                >
                  {gameSettings.autoOpenSpaceport ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 flex items-center justify-between gap-4">
                <div>
                  <div className="text-zinc-100 font-semibold">
                    Trade &amp; Travel Toast Banners
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                    Display brief confirmation banners for purchases, jumps, and contract
                    updates. Critical alerts always show.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    updateGameSettings({ showToasts: !gameSettings.showToasts });
                  }}
                  className={`px-3 py-1.5 rounded-md font-mono font-semibold shrink-0 border transition-colors cursor-pointer ${
                    gameSettings.showToasts
                      ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                      : 'bg-[#040810] border-cyan-500/30 text-zinc-400 hover:text-zinc-200 hover:border-cyan-400/55'
                  }`}
                >
                  {gameSettings.showToasts ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'CONTROLS' && (
            <div className="space-y-3">
              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 space-y-2.5">
                <div className="text-zinc-100 font-semibold">Galaxy Map Navigation</div>
                <div className="grid grid-cols-[120px_1fr] gap-y-1.5 gap-x-3 text-[11px]">
                  <span className="font-mono text-amber-400">Left Click</span>
                  <span className="text-zinc-400">Select star system &amp; inspect route</span>
                  <span className="font-mono text-amber-400">Click + Drag</span>
                  <span className="text-zinc-400">Pan across the sector starfield</span>
                  <span className="font-mono text-amber-400">Scroll Wheel</span>
                  <span className="text-zinc-400">Zoom in and out of hyperlanes</span>
                  <span className="font-mono text-amber-400">Right Click</span>
                  <span className="text-zinc-400">Close active modal or go back</span>
                </div>
              </div>

              <div className="py-[14px] px-4 rounded-[12px] bg-[#070E18] border border-cyan-500/25 space-y-2">
                <div className="text-zinc-100 font-semibold">Saves &amp; Persistence</div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Your voyage auto-saves locally to the active charter slot (1–4) after every
                  jump, trade, and shipyard upgrade. Audio and gameplay settings save
                  automatically across sessions.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#070E18] border-t border-cyan-500/25 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-300 bg-[#040810] border border-cyan-500/30 rounded-lg hover:bg-[#081322] hover:border-cyan-400/55 hover:text-zinc-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold bg-amber-400 text-zinc-950 rounded-lg hover:bg-amber-300 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
