import type { Theme } from '../levels/types';
import type { Noise } from '../traps/base';
import { save } from '../systems/save';

export type Sound = 'tap' | 'draw' | 'erase' | 'launch' | 'thud' | 'boing' | 'crack' | 'break' | 'splash' | 'chirp' | 'eek' | 'nest' | 'win' | 'lose' | 'star' | 'unlock' | 'key' | 'sizzle' | 'hop' | 'coin' | 'gem' | 'bottle' | 'flag' | 'plate' | 'door' | 'crate' | 'crumble' | 'wow' | Noise;
type Track = 'menu' | Theme;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/**
 * Original tunes written for this game. Notes are semitones above the track's root,
 * one per half beat; `.` is a rest. Each world has its own melody, pace and instrument.
 */
const TRACKS: Record<Track, { root: number; bpm: number; wave: OscillatorType; tune: string; chords: number[][] }> = {
  menu: { root: 60, bpm: 112, wave: 'triangle', tune: '4 . 7 9 . 7 4 . 2 . 5 7 . 5 2 . 4 . 7 12 . 11 9 7 5 4 2 . 7 . . .', chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]] },
  farm: { root: 62, bpm: 104, wave: 'triangle', tune: '7 . 4 5 7 . 12 . 9 . 7 . 5 4 2 . 4 . 5 7 9 . 7 5 4 . 2 . 0 . . .', chords: [[0, 4, 7], [5, 9, 12], [0, 4, 7], [7, 11, 14]] },
  forest: { root: 57, bpm: 88, wave: 'sine', tune: '0 . 3 7 . 10 7 . 8 . 7 3 . 5 3 . 0 . 3 7 . 12 10 . 8 7 5 3 2 . . .', chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [7, 10, 14]] },
  snow: { root: 65, bpm: 96, wave: 'sine', tune: '7 11 14 . 11 . 7 . 9 12 16 . 12 . 9 . 4 7 11 . 7 . 4 . 5 9 12 11 7 . . .', chords: [[0, 4, 7], [9, 12, 16], [4, 7, 11], [5, 9, 12]] },
  desert: { root: 62, bpm: 100, wave: 'triangle', tune: '0 1 4 . 5 4 1 . 0 . 7 8 7 . 5 4 5 . 8 7 5 4 1 . 4 1 0 . 0 . . .', chords: [[0, 4, 7], [1, 5, 8], [0, 4, 7], [10, 13, 17]] },
  volcano: { root: 55, bpm: 116, wave: 'triangle', tune: '0 . 3 0 5 . 3 . 7 . 5 3 5 . 0 . 10 . 7 5 7 . 3 . 5 3 0 -2 0 . . .', chords: [[0, 3, 7], [5, 8, 12], [10, 14, 17], [0, 3, 7]] },
  garden: { root: 64, bpm: 100, wave: 'triangle', tune: '4 7 9 . 7 4 2 . 0 . 4 7 12 . 9 . 11 . 9 7 4 . 7 . 5 4 2 0 2 . . .', chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]] },
  falls: { root: 60, bpm: 92, wave: 'sine', tune: '0 7 12 7 9 . 7 . 5 9 12 9 14 . 12 . 4 7 11 7 12 . 11 . 9 7 5 4 7 . . .', chords: [[0, 4, 7], [5, 9, 12], [4, 7, 11], [7, 11, 14]] },
  haunted: { root: 56, bpm: 76, wave: 'sine', tune: '0 . 1 . 7 . . 6 7 . 3 . 1 . . . 0 . 8 . 7 . 6 . 3 . 1 . 0 . . .', chords: [[0, 3, 7], [1, 5, 8], [0, 3, 6], [7, 11, 14]] },
  cave: { root: 53, bpm: 72, wave: 'sine', tune: '0 . . 7 . 10 . . 14 . 12 . . 7 . . 3 . . 10 . 7 . . 5 . 3 . 0 . . .', chords: [[0, 7, 10], [8, 12, 15], [3, 10, 14], [5, 8, 12]] },
  factory: { root: 57, bpm: 120, wave: 'square', tune: '0 0 . 3 . 5 . 0 0 0 . 7 . 5 3 . 0 0 . 3 . 5 . 10 7 . 5 . 3 . 0 .', chords: [[0, 3, 7], [0, 3, 7], [5, 8, 12], [7, 10, 14]] },
  sky: { root: 67, bpm: 90, wave: 'triangle', tune: '0 . 4 . 7 . 11 . 9 . 7 . 4 . 2 . 0 . 5 . 9 . 12 . 11 9 7 . 4 . . .', chords: [[0, 4, 7], [5, 9, 12], [2, 5, 9], [7, 11, 14]] },
  space: { root: 59, bpm: 80, wave: 'sine', tune: '0 . . 7 . . 14 . 12 . . 9 . . 7 . 5 . . 12 . . 16 . 14 . 11 . 7 . . .', chords: [[0, 7, 14], [9, 16, 19], [5, 12, 16], [7, 14, 17]] },
};

/** YouTube forbids games to watch whether the page is hidden: it says itself when to pause. */
const WATCHES_PAGE = import.meta.env.VITE_PORTAL !== 'youtube';

/** All sound is synthesised here; there are no audio files. */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfx!: GainNode;
  private music!: GainNode;
  private noise!: AudioBuffer;
  private track: Track | null = null;
  private step = 0;
  private nextNote = 0;
  private lastPlayed: Partial<Record<Sound, number>> = {};
  private rolling!: { gain: GainNode; tone: BiquadFilterNode };

  /** Browsers only allow sound after a touch or click, so this is called from the first one. */
  unlock(): void {
    if (this.ctx) { // iOS has a third state, "interrupted", after a phone call or a visit to another app.
      if (this.ctx.state !== 'running' && !this.quiet) void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const ctx = this.ctx, out = ctx.createDynamicsCompressor();
    out.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.music = ctx.createGain();
    this.sfx.connect(out); this.music.connect(out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A loop of low noise stands in for the shell rolling; `roll` turns it up and down.
    const src = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = this.noise; src.loop = true; tone.type = 'bandpass'; tone.Q.value = 1.4; tone.frequency.value = 180; gain.gain.value = 0;
    src.connect(tone).connect(gain).connect(this.sfx); src.start();
    this.rolling = { gain, tone };
    this.applySettings();
    this.nextNote = ctx.currentTime + 0.1;
    setInterval(() => this.schedule(), 60);
    if (WATCHES_PAGE) document.addEventListener('visibilitychange', () => this.settle());
    if (this.quiet) this.settle();
  }

  applySettings(): void {
    if (!this.ctx) return;
    this.sfx.gain.setTargetAtTime(save.sound ? save.soundVolume : 0, this.ctx.currentTime, 0.02);
    this.music.gain.setTargetAtTime(save.music ? save.musicVolume * 0.43 : 0, this.ctx.currentTime, 0.1);
  }

  /** How fast the shell is rolling over the ground, 0 to 1. */
  roll(speed: number, soft = false): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rolling.gain.gain.setTargetAtTime(speed * (soft ? 0.1 : 0.22), t, 0.05);
    this.rolling.tone.frequency.setTargetAtTime((soft ? 110 : 170) + speed * 330, t, 0.05);
  }

  /** Silences everything while the game is held up, by an advert for instance. */
  hush(on: boolean): void {
    this.hushed = on;
    this.settle();
  }
  /** The portal's own mute button, which overrules every setting in the game. */
  mute(on: boolean): void { this.muted = on; this.settle(); }
  private hushed = false;
  private muted = false;
  private get quiet(): boolean { return this.hushed || this.muted || (WATCHES_PAGE && document.hidden); }
  private settle(): void { if (this.ctx) void (this.quiet ? this.ctx.suspend() : this.ctx.resume()); }

  playMusic(track: Track): void {
    if (track === this.track) return;
    this.track = track;
    this.step = 0;
    if (this.ctx) this.nextNote = this.ctx.currentTime + 0.15;
  }

  /** `power` runs from 0 to 1 and scales how hard a knock sounds; `near` fades things that are far away. */
  play(sound: Sound, power = 0.6, near = 1): void {
    if (!this.ctx || !save.sound || near < 0.04 || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (t - (this.lastPlayed[sound] ?? -1) < 0.045) return;
    this.lastPlayed[sound] = t;
    const o = (at: number, from: number, to: number, len: number, vol: number, wave: OscillatorType) => this.tone(at, from, to, len, vol * near, wave);
    const n = (at: number, len: number, vol: number, freq: number, type: BiquadFilterType) => this.hiss(at, len, vol * near, freq, type);
    switch (sound) {
      case 'tap': o(t, 520, 780, 0.07, 0.2, 'triangle'); break;
      case 'draw': n(t, 0.05, 0.07, 2600 + Math.random() * 900, 'bandpass'); break;
      case 'erase': n(t, 0.16, 0.2, 1100, 'bandpass'); break;
      case 'launch': o(t, 300, 900, 0.22, 0.25, 'triangle'); n(t, 0.2, 0.08, 1800, 'highpass'); break;
      case 'thud': o(t, 190 + 60 * power, 70, 0.12, 0.15 + 0.4 * power, 'sine'); n(t, 0.05, 0.12 * power, 900, 'lowpass'); break;
      case 'boing': o(t, 180, 620, 0.16, 0.35, 'sine'); o(t + 0.12, 560, 300, 0.2, 0.2, 'sine'); break;
      case 'crack': n(t, 0.05, 0.5, 3200, 'highpass'); n(t + 0.06, 0.04, 0.35, 2600, 'highpass'); break;
      case 'break': n(t, 0.12, 0.6, 2400, 'highpass'); n(t + 0.05, 0.25, 0.4, 700, 'lowpass'); o(t + 0.05, 260, 80, 0.3, 0.3, 'sine'); break;
      case 'splash': n(t, 0.5, 0.45, 900, 'bandpass'); o(t + 0.08, 300, 900, 0.12, 0.15, 'sine'); o(t + 0.2, 380, 1000, 0.1, 0.12, 'sine'); break;
      case 'chirp': o(t, 900, 1400, 0.08, 0.16, 'sine'); o(t + 0.1, 1100, 1700, 0.09, 0.16, 'sine'); break;
      case 'eek': o(t, 800, 1350, 0.12, 0.17, 'triangle'); o(t + 0.12, 1350, 1000, 0.18, 0.13, 'triangle'); break;
      case 'nest': n(t, 0.22, 0.2, 1500, 'bandpass'); o(t + 0.02, 420, 560, 0.18, 0.25, 'sine'); break;
      case 'win': [0, 4, 7, 12, 16, 19].forEach((s, i) => o(t + i * 0.09, hz(67 + s), hz(67 + s), 0.32, 0.25, 'triangle')); break;
      case 'lose': [7, 4, 0].forEach((s, i) => o(t + i * 0.17, hz(57 + s), hz(56 + s), 0.28, 0.25, 'triangle')); break;
      case 'star': o(t, 880 + 260 * power, 1320 + 260 * power, 0.2, 0.25, 'triangle'); break;
      case 'key': [0, 5, 9, 12].forEach((s, i) => o(t + i * 0.06, hz(76 + s), hz(76 + s), 0.2, 0.2, 'triangle')); break;
      case 'hop': o(t, 330, 620, 0.12, 0.2, 'sine'); break;
      case 'wow': o(t, 600, 1100, 0.16, 0.14, 'triangle'); break;
      case 'coin': o(t, 1180, 1180, 0.05, 0.13, 'triangle'); o(t + 0.05, 1570 + 90 * power, 1570 + 90 * power, 0.13, 0.14, 'triangle'); break;
      case 'gem': [0, 7, 12, 16].forEach((s, i) => o(t + i * 0.05, hz(79 + s), hz(79 + s), 0.26, 0.17, 'sine')); break;
      case 'bottle': for (let i = 0; i < 4; i++) o(t + i * 0.07, 260 + i * 90, 420 + i * 110, 0.08, 0.2, 'sine'); break;
      case 'flag': [0, 4, 7, 12].forEach((s, i) => o(t + i * 0.07, hz(65 + s), hz(65 + s), 0.24, 0.2, 'triangle')); n(t, 0.2, 0.12, 1400, 'bandpass'); break;
      case 'plate': o(t, 240, 150, 0.08, 0.3, 'square'); n(t, 0.05, 0.25, 1500, 'bandpass'); break;
      case 'door': n(t, 0.45, 0.3, 420, 'bandpass'); o(t, 90, 130, 0.45, 0.2, 'sawtooth'); break;
      case 'crate': n(t, 0.09, 0.5, 1700, 'bandpass'); n(t + 0.07, 0.14, 0.35, 900, 'bandpass'); o(t, 210, 90, 0.12, 0.3, 'triangle'); break;
      case 'crumble': for (let i = 0; i < 4; i++) n(t + i * 0.08, 0.07, 0.25, 700 + Math.random() * 500, 'bandpass'); break;
      case 'arrow': n(t, 0.14, 0.32, 2400, 'bandpass'); o(t, 210, 120, 0.09, 0.25, 'triangle'); break;
      case 'seed': o(t, 420, 190, 0.1, 0.28, 'sine'); n(t, 0.05, 0.15, 1300, 'bandpass'); break;
      case 'laser': o(t, 1500, 420, 0.28, 0.12, 'sawtooth'); o(t, 90, 90, 0.4, 0.2, 'square'); break;
      case 'zap': for (let i = 0; i < 4; i++) n(t + i * 0.045, 0.05, 0.6, 3000 + Math.random() * 2500, 'highpass'); o(t, 120, 40, 0.5, 0.5, 'sawtooth'); break;
      case 'buzz': o(t, 185, 235, 0.32, 0.13, 'sawtooth'); o(t + 0.02, 192, 243, 0.32, 0.1, 'sawtooth'); break;
      case 'hiss': n(t, 0.42, 0.32, 5200, 'highpass'); break;
      case 'squeak': o(t, 2300, 3000, 0.06, 0.12, 'sine'); o(t + 0.09, 2600, 3300, 0.06, 0.11, 'sine'); break;
      case 'croak': for (let i = 0; i < 3; i++) o(t + i * 0.06, 150, 115, 0.05, 0.22, 'square'); break;
      case 'growl': o(t, 95, 70, 0.4, 0.3, 'sawtooth'); n(t, 0.35, 0.12, 300, 'lowpass'); break;
      case 'chomp': n(t, 0.05, 0.5, 1200, 'bandpass'); o(t, 260, 90, 0.09, 0.35, 'square'); break;
      case 'rustle': n(t, 0.12, 0.22, 3200, 'bandpass'); n(t + 0.13, 0.14, 0.2, 2600, 'bandpass'); break;
      case 'slam': o(t, 120, 38, 0.3, 0.7, 'sine'); n(t, 0.12, 0.4, 700, 'lowpass'); break;
      case 'rumble': n(t, 0.6, 0.4, 160, 'lowpass'); o(t, 60, 45, 0.5, 0.3, 'sine'); break;
      case 'burst': n(t, 0.14, 0.35, 1100, 'bandpass'); o(t, 160, 320, 0.1, 0.2, 'triangle'); break;
      case 'clank': o(t, 720, 700, 0.12, 0.12, 'square'); o(t, 1130, 1110, 0.16, 0.08, 'square'); n(t, 0.03, 0.3, 3000, 'highpass'); break;
      case 'flame': n(t, 0.5, 0.38, 520, 'bandpass'); break;
      case 'warn': o(t, 880, 880, 0.06, 0.1, 'square'); o(t + 0.1, 880, 880, 0.06, 0.1, 'square'); break;
      case 'block': o(t, 540, 300, 0.08, 0.28, 'triangle'); n(t, 0.05, 0.3, 1900, 'bandpass'); break;
      case 'sizzle': n(t, 0.7, 0.4, 4200, 'bandpass'); o(t, 500, 120, 0.4, 0.2, 'sine'); break;
      case 'unlock': [0, 7, 12, 19].forEach((s, i) => o(t + i * 0.07, hz(72 + s), hz(72 + s), 0.3, 0.18, 'sine')); break;
    }
  }

  private tone = (t: number, from: number, to: number, len: number, vol: number, wave: OscillatorType, out: AudioNode = this.sfx): void => {
    const osc = this.ctx!.createOscillator(), g = this.ctx!.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(g).connect(out);
    osc.start(t); osc.stop(t + len + 0.03);
  };

  private hiss = (t: number, len: number, vol: number, freq: number, type: BiquadFilterType, out: AudioNode = this.sfx): void => {
    const src = this.ctx!.createBufferSource(), f = this.ctx!.createBiquadFilter(), g = this.ctx!.createGain();
    src.buffer = this.noise; src.loop = true;
    f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(Math.max(0.0001, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.5); src.stop(t + len + 0.02);
  };

  /** Queues the notes due in the next moment; called on a timer. */
  private schedule(): void {
    const ctx = this.ctx!;
    if (!this.track || ctx.state !== 'running') return;
    if (!save.music) { this.nextNote = ctx.currentTime + 0.1; return; }
    if (this.nextNote < ctx.currentTime) this.nextNote = ctx.currentTime + 0.05;
    const s = TRACKS[this.track], tune = s.tune.split(' '), half = 30 / s.bpm;
    while (this.nextNote < ctx.currentTime + 0.25) {
      const i = this.step % 32, lap = Math.floor(this.step / 32) % 4, t = this.nextNote;
      const chord = s.chords[Math.floor(i / 8)];
      // The tune rests every fourth time round, leaving the backing to breathe.
      if (lap !== 3 && tune[i] !== '.') { const f = hz(s.root + 12 + Number(tune[i])); this.tone(t, f, f, half * 1.7, 0.34, s.wave, this.music); }
      if (i % 4 === 0) { const f = hz(s.root - 24 + chord[i % 8 ? 2 : 0]); this.tone(t, f, f, half * 3, 0.5, 'sine', this.music); }
      if (i % 2 === 1 || lap === 3) { const f = hz(s.root + chord[i % 3]); this.tone(t, f, f, half * 0.8, 0.13, 'triangle', this.music); }
      if (i % 4 === 2) this.hiss(t, 0.05, 0.09, 6000, 'highpass', this.music);
      this.step++;
      this.nextNote += half;
    }
  }
}

export const audio = new AudioEngine();
