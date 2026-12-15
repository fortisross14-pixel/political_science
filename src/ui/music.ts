// Generated background music: no files. Three moods: office (calm, major), campaign (a
// pulse under it), night (election night, minor and tense). Mood changes wait for the next
// bar. Buses: voices → music (the Music slider) → duck (dips under stingers) → limiter.
import { audioOut, onDuck } from './audio';

export type Mood = 'office' | 'campaign' | 'night';

interface MoodDef {
  bpm: number;
  /** Chords as semitones from A2 (MIDI 45): one chord per bar. */
  chords: number[][];
  pluck: number; // chance of a pluck on each eighth note
  pulse: boolean;
  bright: number; // pad filter cutoff, Hz
}

const MOODS: Record<Mood, MoodDef> = {
  // C – G – Am – F, slow and open
  office: { bpm: 70, chords: [[3, 10, 15, 19], [-2, 5, 10, 14], [0, 7, 12, 15], [-4, 3, 8, 12]], pluck: 0.28, pulse: false, bright: 900 },
  // D – Bm – G – A, driving
  campaign: { bpm: 96, chords: [[5, 12, 17, 21], [2, 9, 14, 17], [-2, 5, 10, 14], [0, 7, 12, 16]], pluck: 0.45, pulse: true, bright: 1500 },
  // Am – F – Dm – E, tense
  night: { bpm: 84, chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [-7, 0, 5, 8], [-5, 2, 7, 11]], pluck: 0.35, pulse: true, bright: 1100 },
};

const hz = (semi: number) => 110 * 2 ** (semi / 12);

let musicBus: GainNode | undefined;
let duckBus: GainNode | undefined;
let level = 0.4;
let mood: Mood = 'office';
let nextMood: Mood = 'office';
let timer: ReturnType<typeof setInterval> | undefined;
let nextTime = 0; // when the next eighth note sounds
let step = 0; // eighth notes since start
let bar = 0;

function apply() {
  if (musicBus) musicBus.gain.value = level * level * 0.7;
}

function voice(c: AudioContext, freq: number, start: number, dur: number, type: OscillatorType, gain: number, cutoff?: number, attack = 0.01) {
  if (!duckBus || !musicBus) return;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + attack);
  g.gain.setTargetAtTime(0, start + dur * 0.6, dur * 0.25);
  let node: AudioNode = o;
  if (cutoff) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    node = node.connect(f);
  }
  node.connect(g).connect(musicBus);
  o.start(start);
  o.stop(start + dur * 1.6 + 0.1);
}

function hat(c: AudioContext, start: number, gain: number) {
  if (!musicBus) return;
  const len = Math.ceil(c.sampleRate * 0.04);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = 6000;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(musicBus);
  src.start(start);
}

function schedule(c: AudioContext) {
  const m = MOODS[mood];
  const eighth = 60 / m.bpm / 2;
  while (nextTime < c.currentTime + 0.25) {
    const inBar = step % 8;
    if (inBar === 0) {
      if (nextMood !== mood) {
        mood = nextMood;
        bar = 0;
        return schedule(c); // restart this bar in the new mood
      }
      const chord = m.chords[bar % m.chords.length]!;
      const barLen = eighth * 8;
      for (const n of chord) voice(c, hz(n), nextTime, barLen, 'sawtooth', 0.05, m.bright, barLen * 0.3);
      voice(c, hz(chord[0]! - 12), nextTime, eighth * 3, 'sine', 0.22);
    }
    const chord = m.chords[bar % m.chords.length]!;
    if (inBar === 4) voice(c, hz(chord[0]! - 12), nextTime, eighth * 3, 'sine', 0.16);
    if (Math.random() < m.pluck) {
      const n = chord[1 + Math.floor(Math.random() * 3)]! + 12 * (Math.random() < 0.4 ? 2 : 1);
      voice(c, hz(n), nextTime, eighth * 2.5, 'triangle', 0.07);
    }
    if (m.pulse) hat(c, nextTime, inBar % 2 === 0 ? 0.05 : 0.025);
    nextTime += eighth;
    step++;
    if (step % 8 === 0) bar++;
  }
}

function start() {
  if (timer || level <= 0) return;
  const out = audioOut();
  if (!out) return;
  const { c } = out;
  if (!musicBus) {
    duckBus = c.createGain();
    duckBus.connect(out.out);
    musicBus = c.createGain();
    musicBus.connect(duckBus);
    apply();
    onDuck((secs) => {
      if (!duckBus) return;
      const t = c.currentTime;
      duckBus.gain.cancelScheduledValues(t);
      duckBus.gain.setTargetAtTime(0.25, t, 0.05); // about -12 dB
      duckBus.gain.setTargetAtTime(1, t + secs, 0.4);
    });
  }
  nextTime = c.currentTime + 0.1;
  step = 0;
  timer = setInterval(() => schedule(c), 80);
}

function stop() {
  if (timer) clearInterval(timer);
  timer = undefined;
}

let armed = false;
/** Browsers only allow sound after a click: start on the first one. */
function arm() {
  if (armed || typeof window === 'undefined') return;
  armed = true;
  const go = () => {
    window.removeEventListener('pointerdown', go);
    window.removeEventListener('keydown', go);
    start();
  };
  window.addEventListener('pointerdown', go);
  window.addEventListener('keydown', go);
}

export function setMusicVolume(slider01: number) {
  level = Math.max(0, Math.min(1, slider01));
  apply();
  if (level <= 0) stop();
  else if (musicBus) start();
  else arm();
}

export function setMood(m: Mood) {
  nextMood = m;
}

// Pause with the tab hidden, so it never plays in the background.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (level > 0 && musicBus) start();
  });
}
