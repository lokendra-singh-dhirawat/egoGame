import type { Theme } from '../levels/types';
import { save } from '../systems/save';

export type Sound = 'tap' | 'draw' | 'erase' | 'launch' | 'thud' | 'boing' | 'crack' | 'break' | 'splash' | 'chirp' | 'eek' | 'nest' | 'win' | 'lose' | 'star' | 'unlock' | 'key' | 'wrong' | 'boom' | 'erupt' | 'sizzle';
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
  space: { root: 59, bpm: 80, wave: 'sine', tune: '0 . . 7 . . 14 . 12 . . 9 . . 7 . 5 . . 12 . . 16 . 14 . 11 . 7 . . .', chords: [[0, 7, 14], [9, 16, 19], [5, 12, 16], [7, 14, 17]] },
};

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

  /** Browsers only allow sound after a touch or click, so this is called from the first one. */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const ctx = this.ctx, out = ctx.createDynamicsCompressor();
    out.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.music = ctx.createGain();
    this.sfx.connect(out); this.music.connect(out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.applySettings();
    this.nextNote = ctx.currentTime + 0.1;
    setInterval(() => this.schedule(), 60);
    document.addEventListener('visibilitychange', () => void (document.hidden ? ctx.suspend() : ctx.resume()));
  }

  applySettings(): void {
    if (!this.ctx) return;
    this.sfx.gain.setTargetAtTime(save.sound ? 0.8 : 0, this.ctx.currentTime, 0.02);
    this.music.gain.setTargetAtTime(save.music ? 0.3 : 0, this.ctx.currentTime, 0.1);
  }

  playMusic(track: Track): void {
    if (track === this.track) return;
    this.track = track;
    this.step = 0;
    if (this.ctx) this.nextNote = this.ctx.currentTime + 0.15;
  }

  /** `power` runs from 0 to 1 and scales how hard a knock sounds. */
  play(sound: Sound, power = 0.6): void {
    if (!this.ctx || !save.sound || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (t - (this.lastPlayed[sound] ?? -1) < 0.045) return;
    this.lastPlayed[sound] = t;
    const { tone: o, hiss: n } = this;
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
      case 'wrong': o(t, 220, 150, 0.22, 0.25, 'square'); o(t + 0.2, 165, 105, 0.3, 0.25, 'square'); break;
      case 'boom': o(t, 130, 32, 0.6, 0.8, 'sine'); n(t, 0.5, 0.8, 600, 'lowpass'); n(t, 0.12, 0.5, 2500, 'highpass'); break;
      case 'erupt': o(t, 90, 190, 0.2, 0.25, 'sine'); n(t, 0.22, 0.16, 500, 'lowpass'); break;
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
