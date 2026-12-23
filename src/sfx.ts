import type { SoundName } from "./weapons";

const SETTINGS_KEY = "astro-getka.settings.v1";
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
const BIG: ReadonlySet<SoundName> = new Set<SoundName>(["boom", "doubleBoom", "thunder", "crash", "shlak"]);

let audio: AudioContext | null = null;
let normalBus: GainNode | null = null;
let bigBus: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = loadMuted();
let lastCreakAt = 0;

function loadMuted(): boolean {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { muted?: unknown } | null;
    return parsed?.muted === true;
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ muted }));
  } catch (error) {
    console.error("Could not save sound setting", error);
  }
  if (value) navigator.vibrate?.(0);
}

/** Creates or resumes the AudioContext; call only from a user gesture (browser autoplay rule). */
export function unlockAudio(): void {
  try {
    if (!audio) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      audio = new Ctor();
      const limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.25;
      const master = audio.createGain();
      master.gain.value = 0.8;
      limiter.connect(master).connect(audio.destination);
      normalBus = audio.createGain();
      bigBus = audio.createGain();
      normalBus.connect(limiter);
      bigBus.connect(limiter);
      noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (audio.state === "suspended") void audio.resume().catch(() => undefined);
  } catch (error) {
    console.error("Web Audio is not available; playing silently", error);
    audio = null;
  }
}

export function vibrate(ms: number): void {
  if (muted || ms <= 0) return;
  try {
    navigator.vibrate?.(Math.round(ms));
  } catch {
    // Vibration is optional.
  }
}

interface ToneOptions {
  type?: OscillatorType;
  delay?: number;
  vol?: number;
  vibrato?: [rate: number, depth: number];
  mid?: number;
  big?: boolean;
}

function out(big: boolean): AudioNode {
  return (big ? bigBus : normalBus)!;
}

function envelope(ctx: AudioContext, start: number, dur: number, vol: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), start + Math.min(0.012, dur / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  return gain;
}

function tone(from: number, to: number, dur: number, o: ToneOptions = {}): void {
  const ctx = audio!;
  const start = ctx.currentTime + (o.delay ?? 0);
  const osc = ctx.createOscillator();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(Math.max(1, from), start);
  if (o.mid) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.mid), start + dur * 0.4);
  }
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + dur);
  if (o.vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = o.vibrato[0];
    depth.gain.value = o.vibrato[1];
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(start);
    lfo.stop(start + dur + 0.05);
  }
  osc.connect(envelope(ctx, start, dur, o.vol ?? 0.3)).connect(out(Boolean(o.big)));
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function noise(dur: number, filter: BiquadFilterType, from: number, to: number, o: ToneOptions & { q?: number } = {}): void {
  const ctx = audio!;
  const start = ctx.currentTime + (o.delay ?? 0);
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  const biquad = ctx.createBiquadFilter();
  biquad.type = filter;
  biquad.Q.value = o.q ?? 1;
  biquad.frequency.setValueAtTime(Math.max(20, from), start);
  if (o.mid) biquad.frequency.exponentialRampToValueAtTime(Math.max(20, o.mid), start + dur * 0.4);
  biquad.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + dur);
  source.connect(biquad).connect(envelope(ctx, start, dur, o.vol ?? 0.3)).connect(out(Boolean(o.big)));
  source.start(start, Math.random() * 0.5);
  source.stop(start + dur + 0.05);
}

function clicks(count: number, gap: number, freq: number, vol: number, delay = 0): void {
  for (let i = 0; i < count; i += 1) noise(0.025, "bandpass", freq, freq * 0.9, { delay: delay + i * gap * (0.8 + Math.random() * 0.4), vol, q: 4 });
}

/** Lowers everything except big hits for a moment so heavy impacts stay clear. */
function duck(): void {
  const ctx = audio!;
  const now = ctx.currentTime;
  normalBus!.gain.cancelScheduledValues(now);
  normalBus!.gain.setTargetAtTime(0.45, now, 0.02);
  normalBus!.gain.setTargetAtTime(1, now + 0.3, 0.12);
}

function boom(p: number, delay = 0, vol = 0.9): void {
  tone(120 * p, 35, 0.8, { delay, vol, big: true });
  noise(0.9, "lowpass", 700 * p, 80, { delay, vol: vol * 0.85, big: true });
}

export interface PlayOptions {
  /** Pitch multiplier. */
  pitch?: number;
  /** Volume multiplier. */
  volume?: number;
  /** Scale step for kill notes. */
  step?: number;
}

export function play(name: SoundName, options: PlayOptions = {}): void {
  if (muted || !audio || audio.state !== "running" || !normalBus) return;
  const p = options.pitch ?? 1;
  const v = options.volume ?? 1;
  try {
    if (BIG.has(name)) duck();
    switch (name) {
      case "tok":
        tone(320 * p, 120, 0.09, { type: "triangle", vol: 0.45 * v });
        noise(0.05, "bandpass", 1600 * p, 1200, { vol: 0.3 * v, q: 3 });
        break;
      case "crumble":
        noise(0.35, "lowpass", 1000 * p, 180, { vol: 0.5 * v });
        clicks(6, 0.04, 2200 * p, 0.35 * v);
        break;
      case "squawk":
        tone(700 * p, 480 * p, 0.3, { type: "sawtooth", mid: 1150 * p, vibrato: [32, 90], vol: 0.16 * v });
        break;
      case "bawk":
        tone(560 * p, 380 * p, 0.12, { type: "square", vibrato: [40, 60], vol: 0.14 * v });
        tone(700 * p, 300 * p, 0.2, { type: "square", vibrato: [40, 70], vol: 0.14 * v, delay: 0.13 });
        noise(0.25, "bandpass", 2400, 1200, { vol: 0.15 * v, delay: 0.05 });
        break;
      case "hum":
        tone(70 * p, 60 * p, 0.12, { type: "triangle", vol: 0.5 * v });
        tone(95 * p, 90 * p, 0.6, { type: "sawtooth", vibrato: [6, 3], vol: 0.09 * v, delay: 0.05 });
        break;
      case "crack":
        noise(0.16, "highpass", 3200 * p, 2400, { vol: 0.5 * v });
        tone(2400 * p, 2250 * p, 0.45, { vol: 0.14 * v, delay: 0.02 });
        tone(3300 * p, 3200 * p, 0.35, { vol: 0.1 * v, delay: 0.08 });
        clicks(4, 0.03, 4200, 0.25 * v, 0.02);
        break;
      case "rev":
        tone(70 * p, 260 * p, 0.55, { type: "sawtooth", vibrato: [28, 12], vol: 0.13 * v });
        break;
      case "crash":
        tone(440 * p, 440 * p, 0.08, { type: "square", vol: 0.12 * v });
        tone(554 * p, 554 * p, 0.08, { type: "square", vol: 0.12 * v, delay: 0.1 });
        tone(1900 * p, 1400 * p, 0.35, { type: "sawtooth", vibrato: [50, 120], vol: 0.06 * v, delay: 0.05 });
        noise(0.55, "lowpass", 1600 * p, 260, { vol: 0.7 * v, big: true, delay: 0.04 });
        clicks(5, 0.05, 3200, 0.3 * v, 0.06);
        break;
      case "whoosh":
        noise(0.7, "bandpass", 400 * p, 2200 * p, { vol: 0.35 * v, q: 1.4 });
        break;
      case "boom":
        boom(p, 0, 0.9 * v);
        break;
      case "beeps":
        [0, 0.13, 0.26].forEach((delay, i) => tone((i % 2 ? 900 : 1250) * p, (i % 2 ? 900 : 1250) * p, 0.07, { vol: 0.14 * v, delay }));
        break;
      case "ping":
        tone(1900 * p, 600 * p, 0.32, { vol: 0.22 * v });
        tone(3800 * p, 1200 * p, 0.2, { vol: 0.08 * v });
        boom(1.3 * p, 0.03, 0.5 * v);
        break;
      case "siren":
        tone(520 * p, 1150 * p, 0.9, { type: "sawtooth", vibrato: [7, 30], vol: 0.07 * v });
        break;
      case "doubleBoom":
        boom(p, 0, 0.8 * v);
        boom(0.8 * p, 0.16, 0.9 * v);
        break;
      case "swish":
        noise(0.18, "highpass", 1400 * p, 4200 * p, { vol: 0.32 * v });
        break;
      case "shlak":
        noise(0.07, "bandpass", 2300 * p, 1800, { vol: 1 * v, q: 0.8, big: true });
        tone(240 * p, 80, 0.12, { type: "triangle", vol: 0.6 * v, big: true });
        boom(1.2 * p, 0.04, 0.45 * v);
        break;
      case "plop":
        tone(200 * p, 520 * p, 0.09, { vol: 0.35 * v });
        break;
      case "splat":
        noise(0.3, "lowpass", 1500 * p, 260, { vol: 0.55 * v });
        tone(160 * p, 55, 0.2, { vol: 0.4 * v });
        clicks(5, 0.03, 900 * p, 0.25 * v, 0.03);
        break;
      case "squeak":
        tone(1300 * p, 1250 * p, 0.16, { type: "square", mid: 1900 * p, vibrato: [24, 60], vol: 0.07 * v });
        break;
      case "squeakPop":
        tone(1400 * p, 1200 * p, 0.14, { type: "square", mid: 2000 * p, vibrato: [24, 60], vol: 0.08 * v });
        noise(0.12, "bandpass", 900 * p, 400, { vol: 0.4 * v });
        tone(180 * p, 70, 0.18, { vol: 0.35 * v });
        break;
      case "zap":
        noise(0.2, "highpass", 2400 * p, 5000, { vol: 0.3 * v });
        tone(1300 * p, 180, 0.22, { type: "sawtooth", vol: 0.1 * v });
        break;
      case "thunder":
        clicks(8, 0.025, 4000 * p, 0.45 * v);
        noise(1.2, "lowpass", 2200 * p, 90, { vol: 0.9 * v, big: true, delay: 0.05 });
        tone(90 * p, 30, 1, { vol: 0.7 * v, big: true, delay: 0.05 });
        break;
      case "spin":
        tone(600 * p, 700 * p, 0.45, { type: "triangle", vibrato: [22, 120], vol: 0.12 * v });
        break;
      case "ding":
        tone(880 * p, 870 * p, 0.7, { vol: 0.22 * v });
        tone(1320 * p, 1310 * p, 0.55, { vol: 0.12 * v, delay: 0.02 });
        boom(1.6 * p, 0, 0.3 * v);
        break;
      case "rattle":
        clicks(10, 0.035, 1900 * p, 0.35 * v);
        break;
      case "rattleBlast":
        clicks(22, 0.03, 2100 * p, 0.4 * v);
        boom(1.5 * p, 0, 0.35 * v);
        break;
      case "crackle":
        clicks(8, 0.06, 2600 * p, 0.25 * v);
        noise(0.4, "lowpass", 500, 900, { vol: 0.15 * v });
        break;
      case "fireWhoosh":
        noise(0.7, "lowpass", 300 * p, 300, { mid: 1800 * p, vol: 0.6 * v });
        clicks(8, 0.05, 2800, 0.25 * v, 0.1);
        break;
      case "creak":
        tone(130 * p, 125 * p, 0.07, { type: "sawtooth", vibrato: [60, 8], vol: 0.05 * v });
        break;
      case "kill": {
        const note = SCALE[Math.min(SCALE.length - 1, options.step ?? 0)] * p;
        tone(note, note, 0.22, { type: "triangle", vol: 0.22 * v });
        tone(note * 2, note * 2, 0.16, { vol: 0.07 * v, delay: 0.02 });
        noise(0.4, "highpass", 5000, 3000, { vol: 0.08 * v, delay: 0.08 });
        break;
      }
      case "combo":
        [0, 0.07, 0.14].forEach((delay, i) => tone(SCALE[4 + i * 2] * p, SCALE[4 + i * 2] * p, 0.12, { type: "square", vol: 0.07 * v, delay }));
        break;
      case "shatter":
        noise(0.35, "highpass", 2600 * p, 4000, { vol: 0.5 * v });
        for (let i = 0; i < 5; i += 1) {
          const f = (2200 + Math.random() * 2600) * p;
          tone(f, f * 0.97, 0.25, { vol: 0.07 * v, delay: i * 0.03 });
        }
        break;
      case "intercept":
        tone(1000 * p, 1500 * p, 0.09, { type: "square", vol: 0.1 * v });
        tone(1000 * p, 1500 * p, 0.09, { type: "square", vol: 0.1 * v, delay: 0.11 });
        break;
      case "plate":
        tone(320 * p, 110, 0.16, { type: "square", vol: 0.16 * v });
        noise(0.1, "bandpass", 3200 * p, 2800, { vol: 0.35 * v, q: 3 });
        tone(2100 * p, 2050 * p, 0.4, { vol: 0.08 * v });
        break;
      case "coin":
        tone(988 * p, 988 * p, 0.07, { type: "square", vol: 0.08 * v });
        tone(1319 * p, 1319 * p, 0.22, { type: "square", vol: 0.08 * v, delay: 0.07 });
        break;
      case "meteor":
        noise(0.5, "bandpass", 900 * p, 180, { vol: 0.3 * v });
        tone(140 * p, 50, 0.3, { vol: 0.3 * v });
        break;
      case "golden":
        [0, 0.08, 0.16, 0.24].forEach((delay, i) => tone(SCALE[3 + i * 2] * p, SCALE[3 + i * 2] * p, 0.18, { vol: 0.14 * v, delay }));
        break;
      case "clear":
        [0, 0.1, 0.2, 0.32].forEach((delay, i) => tone(SCALE[i * 2] * p, SCALE[i * 2] * p, 0.22, { type: "triangle", vol: 0.16 * v, delay }));
        noise(1.3, "bandpass", 700, 1300, { mid: 1500, vol: 0.12 * v, q: 0.6, delay: 0.2 });
        break;
      case "miss":
        tone(620 * p, 190 * p, 0.32, { vol: 0.08 * v });
        break;
      case "toggle":
        tone(880 * p, 880 * p, 0.07, { vol: 0.12 * v });
        break;
      case "jump":
        tone(300 * p, 900 * p, 0.18, { type: "triangle", vol: 0.25 * v });
        noise(0.15, "highpass", 1200, 3000, { vol: 0.12 * v });
        break;
      case "parry":
        tone(1400 * p, 1350 * p, 0.35, { type: "square", vol: 0.1 * v });
        noise(0.12, "bandpass", 3000 * p, 2200, { vol: 0.4 * v, q: 2 });
        tone(200 * p, 90, 0.2, { type: "triangle", vol: 0.4 * v });
        break;
      case "perfect":
        [0, 0.07, 0.14, 0.21, 0.3].forEach((delay, i) => tone(SCALE[Math.min(9, 2 + i * 2)] * p, SCALE[Math.min(9, 2 + i * 2)] * p, 0.2, { type: "square", vol: 0.08 * v, delay }));
        noise(0.12, "bandpass", 3200 * p, 2400, { vol: 0.45 * v, q: 2 });
        break;
      case "bossIntro":
        tone(110 * p, 55 * p, 1.2, { type: "sawtooth", vibrato: [5, 4], vol: 0.12 * v });
        tone(165 * p, 82 * p, 1.2, { type: "triangle", vol: 0.2 * v, delay: 0.15 });
        boom(0.7 * p, 0.4, 0.5 * v);
        break;
      case "bossThrow":
        noise(0.18, "bandpass", 500 * p, 1400 * p, { vol: 0.2 * v, q: 1.5 });
        break;
      case "bossBig":
        tone(90 * p, 300 * p, 0.6, { type: "sawtooth", vibrato: [18, 20], vol: 0.12 * v });
        noise(0.7, "bandpass", 300 * p, 1800 * p, { vol: 0.3 * v, q: 1.2 });
        break;
      case "gift":
        noise(0.2, "bandpass", 1800 * p, 900, { vol: 0.3 * v });
        [0.1, 0.18, 0.26, 0.34].forEach((delay, i) => tone(SCALE[i * 2 + 1] * p, SCALE[i * 2 + 1] * p, 0.25, { type: "triangle", vol: 0.15 * v, delay }));
        break;
      case "power":
        tone(220 * p, 880 * p, 0.4, { type: "sawtooth", vol: 0.1 * v });
        boom(0.9 * p, 0.25, 0.7 * v);
        break;
    }
  } catch (error) {
    console.error(`Could not play sound ${name}`, error);
  }
}

/** Slingshot rubber creak; pitch rises with `pull` (0..1) and plays at most every 80ms. */
export function creak(pull: number): void {
  const now = performance.now();
  if (now - lastCreakAt < 80) return;
  lastCreakAt = now;
  play("creak", { pitch: 1 + Math.max(0, Math.min(1, pull)) * 2 });
}
