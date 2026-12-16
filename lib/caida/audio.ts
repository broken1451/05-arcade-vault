// Efectos de sonido sintetizados con WebAudio (sin archivos). Cada sonido es una lista de notas.
// Nota: { freq (Hz), dur (s), delay (s), type ('square'|'sine'|'triangle'|'sawtooth'), gain (0–1), slideTo (Hz) }
interface Note {
  freq: number;
  dur: number;
  delay?: number;
  type?: OscillatorType;
  gain?: number;
  slideTo?: number;
}
const SOUNDS: Record<string, Note[]> = {
  lock:     [{ freq: 160, dur: 0.06, type: 'square', gain: 0.12 }],
  clear1:   [{ freq: 523, dur: 0.09 }, { freq: 659, dur: 0.12, delay: 0.07 }],
  clear2:   [{ freq: 523, dur: 0.09 }, { freq: 659, dur: 0.09, delay: 0.07 }, { freq: 784, dur: 0.14, delay: 0.14 }],
  clear3:   [{ freq: 523, dur: 0.08 }, { freq: 659, dur: 0.08, delay: 0.06 }, { freq: 784, dur: 0.08, delay: 0.12 }, { freq: 988, dur: 0.16, delay: 0.18 }],
  clear4:   [{ freq: 523, dur: 0.08 }, { freq: 659, dur: 0.08, delay: 0.06 }, { freq: 784, dur: 0.08, delay: 0.12 }, { freq: 1047, dur: 0.1, delay: 0.18 }, { freq: 1319, dur: 0.25, delay: 0.26, type: 'triangle' }],
  combo:    [{ freq: 440, dur: 0.07, type: 'triangle', gain: 0.18 }, { freq: 660, dur: 0.1, delay: 0.06, type: 'triangle', gain: 0.18 }],
  tspin:    [{ freq: 300, dur: 0.3, type: 'sawtooth', gain: 0.12, slideTo: 900 }, { freq: 1200, dur: 0.15, delay: 0.25, type: 'sine' }],
  b2b:      [{ freq: 880, dur: 0.08, type: 'sine' }, { freq: 1175, dur: 0.18, delay: 0.08, type: 'sine' }],
  perfect:  [{ freq: 523, dur: 0.12 }, { freq: 659, dur: 0.12, delay: 0.1 }, { freq: 784, dur: 0.12, delay: 0.2 }, { freq: 1047, dur: 0.12, delay: 0.3 }, { freq: 1568, dur: 0.5, delay: 0.4, type: 'triangle' }],
  powerup:  [{ freq: 400, dur: 0.2, type: 'sine', slideTo: 1000, gain: 0.2 }],
  ability:  [{ freq: 520, dur: 0.1, type: 'triangle', gain: 0.2 }, { freq: 780, dur: 0.18, delay: 0.08, type: 'triangle', gain: 0.2 }],
  energyFull: [{ freq: 660, dur: 0.08, type: 'sine' }, { freq: 880, dur: 0.08, delay: 0.07, type: 'sine' }, { freq: 1320, dur: 0.2, delay: 0.14, type: 'sine' }],
  gameover: [{ freq: 400, dur: 0.5, type: 'sawtooth', gain: 0.15, slideTo: 80 }],
};
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
export interface SoundSettings {
  volume: number;
  muted: boolean;
}
const KEY = "av-sound";
const DEFAULTS: SoundSettings = { volume: 0.5, muted: false };
let settings: SoundSettings | null = null;
const listeners = new Set<() => void>();
export const serverSound = () => DEFAULTS;
export function getSound(): SoundSettings {
  if (!settings) {
    try {
      settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
    } catch {
      settings = DEFAULTS;
    }
  }
  return settings!;
}
export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function applyGain() {
  const { volume, muted } = getSound();
  if (master) master.gain.value = muted ? 0 : volume * volume; // curva perceptual
}
function update(next: SoundSettings) {
  settings = next;
  applyGain();
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // sin almacenamiento, la elección dura lo que la pestaña
  }
  listeners.forEach((listener) => listener());
}
export function setVolume(value: number) {
  const volume = Math.min(1, Math.max(0, value));
  update({ volume, muted: volume > 0 ? false : getSound().muted });
}
export const toggleMute = () => update({ ...getSound(), muted: !getSound().muted });
// El contexto solo se crea tras un gesto del usuario (política de autoplay).
export function unlockAudio() {
  if (typeof AudioContext === "undefined") return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    applyGain();
  }
  if (ctx.state === "suspended") void ctx.resume();
}
export function playSound(name: string, pitch = 1) {
  const notes = SOUNDS[name];
  const { volume, muted } = getSound();
  if (!notes || !ctx || !master || muted || volume <= 0) return;
  const t0 = ctx.currentTime;
  for (const n of notes) {
    const start = t0 + (n.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = n.type ?? "square";
    osc.frequency.setValueAtTime(n.freq * pitch, start);
    if (n.slideTo) osc.frequency.exponentialRampToValueAtTime(n.slideTo * pitch, start + n.dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(n.gain ?? 0.2, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);
    osc.connect(g).connect(master);
    osc.start(start);
    osc.stop(start + n.dur + 0.02);
  }
}
