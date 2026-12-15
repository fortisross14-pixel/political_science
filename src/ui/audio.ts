// Small synthesized sounds (no audio files). Buses: master → sfx, ui. Sliders are squared
// before use, so the audible change is spread over the whole travel (audio-design skill).

type Sound = 'tick' | 'chime' | 'gavel' | 'pass' | 'fail' | 'coin' | 'click' | 'stamp';

let ctx: AudioContext | undefined;
let master: GainNode | undefined;
let sfx: GainNode | undefined;
let ui: GainNode | undefined;
let volume = 0.6;
let limiter: DynamicsCompressorNode | undefined;

function ensure(): AudioContext | undefined {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return undefined;
  if (!ctx) {
    ctx = new AudioContext();
    limiter = ctx.createDynamicsCompressor(); // safety net against summed peaks
    limiter.threshold.value = -6;
    limiter.ratio.value = 12;
    master = ctx.createGain();
    sfx = ctx.createGain();
    ui = ctx.createGain();
    sfx.connect(master);
    ui.gain.value = 0.6;
    ui.connect(master);
    master.connect(limiter).connect(ctx.destination);
    applyVolume();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function applyVolume() {
  if (master) master.gain.value = volume * volume * 0.5; // squared slider, headroom
}

export function setVolume(slider01: number) {
  volume = Math.max(0, Math.min(1, slider01));
  applyVolume();
}

/** ±range variation so repeats don't sound like a machine gun. */
const vary = (x: number, range = 0.05) => x * (1 + (Math.random() * 2 - 1) * range);

function tone(c: AudioContext, bus: GainNode, freq: number, start: number, dur: number, type: OscillatorType, gain: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(bus);
  o.start(start);
  o.stop(start + dur + 0.02);
}

function noise(c: AudioContext, bus: GainNode, start: number, dur: number, gain: number, freq: number) {
  const len = Math.ceil(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(bus);
  src.start(start);
}

/** The context and the final limiter, for the music module (its own buses, own slider). */
export function audioOut(): { c: AudioContext; out: AudioNode } | undefined {
  const c = ensure();
  return c && limiter ? { c, out: limiter } : undefined;
}

let duckHook: ((secs: number) => void) | undefined;
/** Music registers here so loud stingers dip it. */
export function onDuck(fn: (secs: number) => void) {
  duckHook = fn;
}

export function play(sound: Sound) {
  if (sound === 'pass' || sound === 'fail' || sound === 'gavel') duckHook?.(1.4);
  if (volume <= 0) return;
  const c = ensure();
  if (!c || !sfx || !ui) return;
  const t = c.currentTime + 0.005;
  switch (sound) {
    case 'tick':
      noise(c, ui, t, 0.03, 0.25, vary(3200, 0.1));
      break;
    case 'click':
      tone(c, ui, vary(900), t, 0.05, 'triangle', 0.15);
      break;
    case 'chime':
      tone(c, sfx, vary(660, 0.02), t, 0.5, 'sine', 0.25);
      tone(c, sfx, vary(990, 0.02), t + 0.09, 0.6, 'sine', 0.18);
      break;
    case 'gavel':
      tone(c, sfx, vary(140), t, 0.18, 'sine', 0.6);
      noise(c, sfx, t, 0.08, 0.6, vary(900, 0.1));
      break;
    case 'stamp':
      noise(c, sfx, t, 0.12, 0.5, vary(400, 0.1));
      tone(c, sfx, vary(90), t, 0.14, 'sine', 0.5);
      break;
    case 'pass':
      tone(c, sfx, 523, t, 0.25, 'triangle', 0.22);
      tone(c, sfx, 784, t + 0.12, 0.4, 'triangle', 0.22);
      break;
    case 'fail':
      tone(c, sfx, 392, t, 0.25, 'triangle', 0.22);
      tone(c, sfx, 277, t + 0.14, 0.45, 'triangle', 0.22);
      break;
    case 'coin':
      tone(c, sfx, vary(1320, 0.03), t, 0.12, 'square', 0.07);
      tone(c, sfx, vary(1760, 0.03), t + 0.06, 0.2, 'square', 0.07);
      break;
  }
}
