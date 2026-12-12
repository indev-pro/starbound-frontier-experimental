import casinoChatterUrl from '../assets/sounds/casino-chatter.mp3';

const AUDIO_STORAGE_KEY = 'starbound_audio_settings_v1';

export interface AudioSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  casinoVolume: number; // 0..1
  muted: boolean;
  musicEnabled: boolean;
  casinoAmbienceEnabled: boolean;
}

const DEFAULT_SETTINGS: AudioSettings = {
  masterVolume: 0.8,
  sfxVolume: 0.85,
  musicVolume: 0.7,
  casinoVolume: 0.85,
  muted: false,
  musicEnabled: true,
  casinoAmbienceEnabled: true,
};

function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.masterVolume))
          : DEFAULT_SETTINGS.masterVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_SETTINGS.musicVolume,
      casinoVolume:
        typeof parsed.casinoVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.casinoVolume))
          : DEFAULT_SETTINGS.casinoVolume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean'
          ? parsed.musicEnabled
          : DEFAULT_SETTINGS.musicEnabled,
      casinoAmbienceEnabled:
        typeof parsed.casinoAmbienceEnabled === 'boolean'
          ? parsed.casinoAmbienceEnabled
          : DEFAULT_SETTINGS.casinoAmbienceEnabled,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

const BACKGROUND_MUSIC_URL = '/assets/aistudio/scott-buckley-permafrost_chosic.com__880bf534.mp3';
const CASINO_CHATTER_SCALE = 0.45;

class SoundController {
  private ctx: AudioContext | null = null;
  private settings: AudioSettings = loadAudioSettings();
  private bgmAudio: HTMLAudioElement | null = null;
  private casinoChatterAudio: HTMLAudioElement | null = null;
  private listeners = new Set<() => void>();
  public isAmbientPlaying = false;
  private wasMusicPlayingBeforeCasino = false;

  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private casinoAmbienceWanted = false;
  private casinoAmbienceNodes: {
    ctx: AudioContext;
    masterGain: GainNode;
    source: AudioBufferSourceNode;
    lfo: OscillatorNode;
    eventTimer: number | null;
  } | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockAndStart = () => {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx
            .resume()
            .then(() => {
              this.tryResumeCasinoAmbience();
            })
            .catch(() => {});
        } else if (this.casinoAmbienceWanted) {
          this.tryResumeCasinoAmbience();
        }
        if (
          this.settings.musicEnabled &&
          !this.settings.muted &&
          this.settings.musicVolume > 0 &&
          !this.isAmbientPlaying
        ) {
          this.startAmbientMusic();
        }
        window.removeEventListener('pointerdown', unlockAndStart);
        window.removeEventListener('keydown', unlockAndStart);
      };
      window.addEventListener('pointerdown', unlockAndStart, { passive: true });
      window.addEventListener('keydown', unlockAndStart, { passive: true });
    }
  }

  get muted(): boolean {
    return this.settings.muted;
  }

  set muted(val: boolean) {
    this.setMuted(val);
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  private notify() {
    this.saveSettings();
    this.emit();
  }

  private saveSettings() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  private ensureContext(ignoreMute = false): AudioContext | null {
    if ((!ignoreMute && this.settings.muted) || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          this.tryResumeCasinoAmbience();
        })
        .catch(() => {});
    }
    return this.ctx;
  }

  private getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.whiteNoiseBuffer && this.whiteNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.whiteNoiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = buffer;
    return buffer;
  }

  private getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.pinkNoiseBuffer && this.pinkNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.pinkNoiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 3.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  private connectWithOptionalPan(
    ctx: AudioContext,
    node: AudioNode,
    dest: AudioNode,
    pan: number
  ) {
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(dest);
    } else {
      node.connect(dest);
    }
  }

  private ensureBgmAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.bgmAudio) {
      const audio = new Audio(BACKGROUND_MUSIC_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = this.getEffectiveMusicGain();
      this.bgmAudio = audio;
    }
    return this.bgmAudio;
  }

  private ensureCasinoChatterAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.casinoChatterAudio) {
      const audio = new Audio(casinoChatterUrl);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = Math.max(0, Math.min(1, this.getEffectiveCasinoGain() * CASINO_CHATTER_SCALE));
      this.casinoChatterAudio = audio;
    }
    return this.casinoChatterAudio;
  }

  private syncCasinoChatterPlayback(casinoGain: number) {
    if (!this.casinoAmbienceWanted || casinoGain <= 0.001) {
      if (this.casinoChatterAudio && !this.casinoChatterAudio.paused) {
        try {
          this.casinoChatterAudio.pause();
        } catch {
          // Ignore pause errors
        }
      }
      return;
    }

    const chatter = this.ensureCasinoChatterAudio();
    if (!chatter) return;
    chatter.volume = Math.max(0, Math.min(1, casinoGain * CASINO_CHATTER_SCALE));
    if (chatter.paused) {
      const playPromise = chatter.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    }
  }

  private stopCasinoChatterAudio() {
    if (!this.casinoChatterAudio) return;
    try {
      this.casinoChatterAudio.pause();
      this.casinoChatterAudio.currentTime = 0;
    } catch {
      // Ignore pause/reset errors
    }
  }

  private getEffectiveSfxGain(): number {
    if (this.settings.muted) return 0;
    return this.settings.masterVolume * this.settings.sfxVolume;
  }

  private getEffectiveMusicGain(): number {
    if (this.settings.muted || !this.settings.musicEnabled) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.musicVolume));
  }

  private getEffectiveCasinoGain(): number {
    if (this.settings.muted || !this.settings.casinoAmbienceEnabled) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.casinoVolume));
  }

  private updateLiveAmbientGain() {
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.getEffectiveMusicGain();
    }
    this.updateLiveCasinoGain();
  }

  private updateLiveCasinoGain() {
    const casinoGain = this.getEffectiveCasinoGain();
    this.syncCasinoChatterPlayback(casinoGain);

    if (this.casinoAmbienceNodes) {
      const { ctx, masterGain } = this.casinoAmbienceNodes;
      masterGain.gain.setTargetAtTime(0.14 * casinoGain, ctx.currentTime, 0.08);
    } else if (this.casinoAmbienceWanted && casinoGain > 0.001) {
      this.startCasinoAmbience();
    }
  }

  private tryResumeCasinoAmbience() {
    if (!this.casinoAmbienceWanted) return;
    this.syncCasinoChatterPlayback(this.getEffectiveCasinoGain());
    if (this.casinoAmbienceNodes) {
      this.updateLiveCasinoGain();
      return;
    }
    this.startCasinoAmbience();
  }

  setMasterVolume(vol: number) {
    this.settings.masterVolume = Math.max(0, Math.min(1, vol));
    if (vol > 0 && this.settings.muted) {
      this.settings.muted = false;
    }
    this.updateLiveAmbientGain();
    if (
      this.settings.musicEnabled &&
      !this.settings.muted &&
      this.settings.musicVolume > 0 &&
      !this.isAmbientPlaying &&
      !this.casinoAmbienceWanted
    ) {
      this.startAmbientMusic();
    }
    this.notify();
  }

  setSfxVolume(vol: number) {
    this.settings.sfxVolume = Math.max(0, Math.min(1, vol));
    this.notify();
  }

  setCasinoVolume(vol: number) {
    this.settings.casinoVolume = Math.max(0, Math.min(1, vol));
    if (vol > 0) {
      this.settings.casinoAmbienceEnabled = true;
    }
    this.updateLiveCasinoGain();
    this.notify();
  }

  toggleCasinoAmbience(enabled?: boolean): boolean {
    const next = enabled !== undefined ? enabled : !this.settings.casinoAmbienceEnabled;
    this.settings.casinoAmbienceEnabled = next;
    if (next && this.settings.casinoVolume === 0) {
      this.settings.casinoVolume = 0.85;
    }
    this.updateLiveCasinoGain();
    this.notify();
    return this.settings.casinoAmbienceEnabled;
  }

  setMusicVolume(vol: number) {
    this.settings.musicVolume = Math.max(0, Math.min(1, vol));
    if (vol > 0) {
      this.settings.musicEnabled = true;
      if (!this.isAmbientPlaying && !this.settings.muted && !this.casinoAmbienceWanted) {
        this.startAmbientMusic();
      }
    } else {
      this.settings.musicEnabled = false;
      this.stopAmbientMusic();
    }
    this.updateLiveAmbientGain();
    this.notify();
  }

  setMuted(muted: boolean) {
    this.settings.muted = muted;
    if (muted) {
      this.updateLiveAmbientGain();
    } else {
      if (
        this.settings.musicEnabled &&
        this.settings.musicVolume > 0 &&
        !this.isAmbientPlaying &&
        !this.casinoAmbienceWanted
      ) {
        this.startAmbientMusic();
      } else {
        this.updateLiveAmbientGain();
      }
    }
    this.notify();
  }

  toggleAmbientMusic(start?: boolean): boolean {
    const shouldStart = start !== undefined ? start : !this.isAmbientPlaying;
    this.settings.musicEnabled = shouldStart;
    if (shouldStart) {
      if (this.settings.musicVolume === 0) {
        this.settings.musicVolume = 0.7;
      }
      this.startAmbientMusic();
    } else {
      this.stopAmbientMusic();
    }
    this.notify();
    return this.isAmbientPlaying;
  }

  startAmbientMusic() {
    if (this.casinoAmbienceWanted) {
      // Hold main loop music while visiting the casino lounge; will auto-resume on lounge exit
      this.wasMusicPlayingBeforeCasino = true;
      this.isAmbientPlaying = true;
      this.emit();
      return;
    }

    const audio = this.ensureBgmAudio();
    if (!audio) return;
    this.updateLiveAmbientGain();

    if (this.isAmbientPlaying && !audio.paused) {
      return;
    }

    this.isAmbientPlaying = true;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.isAmbientPlaying = true;
          this.emit();
        })
        .catch(() => {
          this.isAmbientPlaying = false;
          this.emit();
        });
    }
  }

  stopAmbientMusic() {
    this.isAmbientPlaying = false;
    this.wasMusicPlayingBeforeCasino = false;
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
      } catch {
        // Ignore pause errors
      }
    }
  }

  // Quiet looping cantina / casino lounge ambience: distant crowd murmur, soft chatter swells, and chinking glasses
  startCasinoAmbience() {
    this.casinoAmbienceWanted = true;

    // Isolate casino sounds from main loop: pause background music during casino lounge visit
    if (this.bgmAudio && !this.bgmAudio.paused) {
      this.wasMusicPlayingBeforeCasino = true;
      try {
        this.bgmAudio.pause();
      } catch {
        // Ignore audio pause errors
      }
    }

    const casinoGain = this.getEffectiveCasinoGain();
    if (casinoGain <= 0.001) return;

    this.syncCasinoChatterPlayback(casinoGain);

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    if (this.casinoAmbienceNodes) {
      this.updateLiveCasinoGain();
      return;
    }

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.14 * casinoGain, now + 0.65);
    masterGain.connect(ctx.destination);

    // 1. Steady Space Station Hull Hum (no ocean-wave LFO sweep)
    const source = ctx.createBufferSource();
    source.buffer = this.getPinkNoiseBuffer(ctx);
    source.loop = true;

    const hullLowpass = ctx.createBiquadFilter();
    hullLowpass.type = 'lowpass';
    hullLowpass.frequency.setValueAtTime(115, now);

    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.35, now);

    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.01, now);

    source.connect(hullLowpass);
    hullLowpass.connect(bedGain);
    bedGain.connect(masterGain);

    source.start(now);
    lfo.start(now);

    // 2. Randomized Space Casino Floor Events
    const spawnLoungeDetail = () => {
      const active = this.casinoAmbienceNodes;
      if (!active || !this.casinoAmbienceWanted) return;
      const curGain = this.getEffectiveCasinoGain();
      if (curGain <= 0.001 || active.ctx.state !== 'running') return;

      const t = active.ctx.currentTime;
      const roll = Math.random();
      const pan = (Math.random() - 0.5) * 1.4;

      if (roll < 0.35) {
        // Sci-Fi Slot Machine Win Arpeggio
        const notes = [523.25, 659.25, 783.99, 1046.5];
        const startIdx = Math.floor(Math.random() * 2);
        for (let i = 0; i < 3; i++) {
          const delay = i * 0.075;
          const osc = active.ctx.createOscillator();
          const g = active.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(notes[startIdx + i] * (0.95 + Math.random() * 0.1), t + delay);

          g.gain.setValueAtTime(0.0001, t + delay);
          g.gain.linearRampToValueAtTime(0.16, t + delay + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0008, t + delay + 0.18);

          osc.connect(g);
          this.connectWithOptionalPan(active.ctx, g, active.masterGain, pan);
          osc.start(t + delay);
          osc.stop(t + delay + 0.2);
        }
      } else if (roll < 0.65) {
        // Metallic Credit Chips / Token Clink
        const taps = Math.random() < 0.6 ? [0, 0.055] : Array.of(0);
        taps.forEach((delay, idx) => {
          const baseFreq = (idx === 0 ? 3100 : 3450) + Math.random() * 400;
          [baseFreq, baseFreq * 1.48].forEach((freq, pIdx) => {
            const osc = active.ctx.createOscillator();
            const g = active.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t + delay);
            const peak = (pIdx === 0 ? 0.18 : 0.09) * (idx === 0 ? 1 : 0.75);
            g.gain.setValueAtTime(0.0001, t + delay);
            g.gain.linearRampToValueAtTime(peak, t + delay + 0.003);
            g.gain.exponentialRampToValueAtTime(0.0008, t + delay + 0.14);

            osc.connect(g);
            this.connectWithOptionalPan(active.ctx, g, active.masterGain, pan);
            osc.start(t + delay);
            osc.stop(t + delay + 0.15);
          });
        });
      } else if (roll < 0.85) {
        // Distant Alien / Droid Patron Chirp
        const osc = active.ctx.createOscillator();
        const g = active.ctx.createGain();
        osc.type = 'sine';
        const f1 = 380 + Math.random() * 320;
        const f2 = f1 * (Math.random() < 0.5 ? 1.25 : 0.78);
        osc.frequency.setValueAtTime(f1, t);
        osc.frequency.exponentialRampToValueAtTime(f2, t + 0.16);

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);

        osc.connect(g);
        this.connectWithOptionalPan(active.ctx, g, active.masterGain, pan);
        osc.start(t);
        osc.stop(t + 0.24);
      } else {
        // Slot Reel Spin Clicks
        for (let i = 0; i < 5; i++) {
          const delay = i * 0.045;
          const osc = active.ctx.createOscillator();
          const g = active.ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(180 + i * 25, t + delay);

          g.gain.setValueAtTime(0.0001, t + delay);
          g.gain.linearRampToValueAtTime(0.06, t + delay + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0008, t + delay + 0.025);

          osc.connect(g);
          this.connectWithOptionalPan(active.ctx, g, active.masterGain, pan);
          osc.start(t + delay);
          osc.stop(t + delay + 0.03);
        }
      }

      const nextDelay = 900 + Math.random() * 1700;
      active.eventTimer = window.setTimeout(spawnLoungeDetail, nextDelay);
    };

    this.casinoAmbienceNodes = {
      ctx,
      masterGain,
      source,
      lfo,
      eventTimer: window.setTimeout(spawnLoungeDetail, 600),
    };
  }

  stopCasinoAmbience() {
    this.casinoAmbienceWanted = false;
    this.stopCasinoChatterAudio();

    if (this.casinoAmbienceNodes) {
      const { ctx, masterGain, source, lfo, eventTimer } = this.casinoAmbienceNodes;
      if (eventTimer !== null) {
        window.clearTimeout(eventTimer);
      }
      try {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        source.stop(ctx.currentTime + 0.15);
        lfo.stop(ctx.currentTime + 0.15);
      } catch {
        // Ignore stop errors
      }
      this.casinoAmbienceNodes = null;
    }

    // Seamlessly restore the main ambient space music loop when departing the casino lounge
    if (
      this.wasMusicPlayingBeforeCasino &&
      this.settings.musicEnabled &&
      !this.settings.muted &&
      this.settings.musicVolume > 0
    ) {
      this.wasMusicPlayingBeforeCasino = false;
      this.startAmbientMusic();
    }
  }

  // Distinct paper-flutter / riffle-shuffle sound when a card hand is first dealt or reset
  playCardShuffle() {
    const sfx = this.getEffectiveCasinoGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const noiseBuf = this.getWhiteNoiseBuffer(ctx);
    const flutterCount = 11;

    for (let i = 0; i < flutterCount; i++) {
      // Riffle accelerates slightly toward the middle of the deck interleaving
      const progress = i / (flutterCount - 1);
      const t = now + progress * 0.22 + Math.sin(progress * Math.PI) * -0.012;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 + i * 95 + Math.random() * 220, t);
      bp.Q.setValueAtTime(1.7, t);

      const gain = ctx.createGain();
      const peak = (0.045 + Math.sin(progress * Math.PI) * 0.03) * sfx;
      gain.gain.setValueAtTime(0.0005, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.024);

      src.connect(bp);
      bp.connect(gain);
      this.connectWithOptionalPan(ctx, gain, ctx.destination, i % 2 === 0 ? -0.22 : 0.22);
      src.start(t, (i * 0.09) % 1.0, 0.03);
    }

    // Soft bridge-settle flutter at the end of the riffle
    const settleStart = now + 0.225;
    const settleSrc = ctx.createBufferSource();
    settleSrc.buffer = noiseBuf;

    const settleFilter = ctx.createBiquadFilter();
    settleFilter.type = 'bandpass';
    settleFilter.frequency.setValueAtTime(1250, settleStart);
    settleFilter.frequency.exponentialRampToValueAtTime(720, settleStart + 0.075);
    settleFilter.Q.setValueAtTime(1.3, settleStart);

    const settleGain = ctx.createGain();
    settleGain.gain.setValueAtTime(0.05 * sfx, settleStart);
    settleGain.gain.exponentialRampToValueAtTime(0.0008, settleStart + 0.08);

    settleSrc.connect(settleFilter);
    settleFilter.connect(settleGain);
    settleGain.connect(ctx.destination);
    settleSrc.start(settleStart, 0.35, 0.09);
  }

  // Tactile physical card snap (for Blackjack Hit / Double or single card placement)
  playCardSnap(offsetSec = 0) {
    const sfx = this.getEffectiveCasinoGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = ctx.currentTime + offsetSec;
    const noiseBuf = this.getWhiteNoiseBuffer(ctx);

    // High-frequency crisp card edge snap
    const snapSrc = ctx.createBufferSource();
    snapSrc.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2100, t);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.075 * sfx, t);
    snapGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.022);

    snapSrc.connect(hp);
    hp.connect(snapGain);
    snapGain.connect(ctx.destination);
    snapSrc.start(t, Math.random() * 0.7, 0.028);

    // Subtle felt/cardboard thud
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(195, t);
    bodyOsc.frequency.exponentialRampToValueAtTime(78, t + 0.028);
    bodyGain.gain.setValueAtTime(0.055 * sfx, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.032);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(t);
    bodyOsc.stop(t + 0.035);
  }

  // Haptic layered Draw Cards sound: subtle cosmic digital swoosh + physical card snap(s)
  playCardDraw(cardsDrawn = 3) {
    const sfx = this.getEffectiveCasinoGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const noiseBuf = this.getWhiteNoiseBuffer(ctx);

    // Layer 1: Subtle digital cosmic swoosh
    const swooshSrc = ctx.createBufferSource();
    swooshSrc.buffer = noiseBuf;
    const swooshFilter = ctx.createBiquadFilter();
    swooshFilter.type = 'bandpass';
    swooshFilter.frequency.setValueAtTime(340, now);
    swooshFilter.frequency.exponentialRampToValueAtTime(1850, now + 0.13);
    swooshFilter.Q.setValueAtTime(2.4, now);

    const swooshGain = ctx.createGain();
    swooshGain.gain.setValueAtTime(0.0008, now);
    swooshGain.gain.linearRampToValueAtTime(0.052 * sfx, now + 0.04);
    swooshGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);

    swooshSrc.connect(swooshFilter);
    swooshFilter.connect(swooshGain);
    swooshGain.connect(ctx.destination);
    swooshSrc.start(now, 0.15, 0.18);

    // Airy digital harmonic glide
    const shimmer = ctx.createOscillator();
    const shimmerGain = ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(520, now);
    shimmer.frequency.exponentialRampToValueAtTime(1040, now + 0.12);
    shimmerGain.gain.setValueAtTime(0.0008, now);
    shimmerGain.gain.linearRampToValueAtTime(0.026 * sfx, now + 0.03);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(ctx.destination);
    shimmer.start(now);
    shimmer.stop(now + 0.15);

    // Layer 2: Physical card snap(s) synced right onto the swoosh tail
    const snapCount = Math.max(1, Math.min(4, cardsDrawn));
    for (let i = 0; i < snapCount; i++) {
      this.playCardSnap(0.035 + i * 0.044);
    }
  }

  // Tactile dice tumble on felt table: polyhedral bounces that settle into place
  playDiceRoll() {
    const sfx = this.getEffectiveCasinoGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const noiseBuf = this.getWhiteNoiseBuffer(ctx);
    const bounces = [0, 0.045, 0.095, 0.155, 0.22, 0.275];

    bounces.forEach((offset, idx) => {
      const t = now + offset;
      const progress = idx / bounces.length;
      const amp = (1 - progress * 0.65) * sfx;

      // Soft felt thud impact
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240 - idx * 18, t);
      osc.frequency.exponentialRampToValueAtTime(80, t + 0.035);
      oscGain.gain.setValueAtTime(0.06 * amp, t);
      oscGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.038);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.04);

      // Acrylic dice edge click
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1800 + Math.random() * 800, t);
      bp.Q.setValueAtTime(4.2, t);
      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(0.07 * amp, t);
      clickGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.02);
      src.connect(bp);
      bp.connect(clickGain);
      this.connectWithOptionalPan(ctx, clickGain, ctx.destination, (Math.random() - 0.5) * 0.8);
      src.start(t, Math.random() * 0.5, 0.025);
    });
  }

  // Crisp ceramic casino chip clack
  playCasinoChip() {
    const sfx = this.getEffectiveCasinoGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const noiseBuf = this.getWhiteNoiseBuffer(ctx);

    [0, 0.016].forEach((delay, idx) => {
      const t = now + delay;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3200 + idx * 600, t);
      bp.Q.setValueAtTime(5.5, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime((idx === 0 ? 0.09 : 0.05) * sfx, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.024);

      src.connect(bp);
      bp.connect(gain);
      this.connectWithOptionalPan(ctx, gain, ctx.destination, idx === 0 ? -0.15 : 0.15);
      src.start(t, Math.random() * 0.8, 0.026);
    });
  }

  // Void Spinner / Slot stepper reel ratchet click
  playSlotSpin() {
    const sfx = this.getEffectiveCasinoGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const ticks = [0, 0.038, 0.082, 0.132, 0.19, 0.255];
    ticks.forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1400 - idx * 80, t);
      osc.frequency.exponentialRampToValueAtTime(600, t + 0.018);
      gain.gain.setValueAtTime(0.05 * sfx, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.02);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.022);
    });
  }

  // Sparkling casino victory / winning hand fanfare
  playCasinoWin() {
    const sfx = this.getEffectiveCasinoGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07 * sfx, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  // Soft muted felt loss feedback
  playCasinoLoss() {
    const sfx = this.getEffectiveCasinoGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [220, 180].forEach((freq, idx) => {
      const t = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.045 * sfx, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  playClick() {
    const sfx = this.getEffectiveSfxGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1240, now + 0.032);
    gain.gain.setValueAtTime(0.055 * sfx, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.042);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playTrade() {
    const sfx = this.getEffectiveSfxGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.075 * sfx, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.055 + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.13);
    });
  }

  playJump() {
    const sfx = this.getEffectiveSfxGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.25);
    gain.gain.setValueAtTime(0.085 * sfx, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  playAlert() {
    const sfx = this.getEffectiveSfxGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 262].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.05 * sfx, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.11 + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.11);
    });
  }

  playSuccess() {
    const sfx = this.getEffectiveSfxGain();
    if (sfx <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.075 * sfx, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.07 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.19);
    });
  }
}

export const soundFX = new SoundController();