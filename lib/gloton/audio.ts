// Sonidos de GLOTÓN, sintetizados con Web Audio (spec 19). Sin archivos.
// El volumen y el silencio son la preferencia `av-sound`, compartida con los demás juegos.
import { getSound } from "@/lib/caida/audio";
interface Note {
  freq: number; // Hz
  dur: number; // s
  delay?: number; // s
  type: OscillatorType;
  gain: number;
  slideTo?: number; // Hz
}
// Notas seguidas, una cada `step` segundos.
const sequence = (
  type: OscillatorType,
  gain: number,
  freqs: number[],
  step: number,
): Note[] =>
  freqs.map((freq, i) => ({ freq, dur: step, delay: i * step, type, gain }));
const slide = (
  type: OscillatorType,
  gain: number,
  freq: number,
  slideTo: number,
  dur: number,
): Note[] => [{ freq, slideTo, dur, type, gain }];
const SOUNDS = {
  digestion: slide("sine", 0.25, 220, 90, 0.3),
  pildora: sequence("triangle", 0.2, [392, 523, 659], 0.08),
  devorar: slide("sawtooth", 0.18, 150, 600, 0.18),
  carga: sequence("square", 0.12, [880, 880], 0.06),
  muerte: slide("sawtooth", 0.22, 500, 60, 0.8),
  nivel: sequence("triangle", 0.2, [523, 659, 784, 1047], 0.1),
  victoria: sequence("triangle", 0.2, [523, 659, 784, 1047, 1319, 1568], 0.12),
  eructo: slide("sawtooth", 0.25, 110, 55, 0.35),
  golosina: sequence("triangle", 0.2, [784, 1175], 0.08),
  compuerta: sequence("square", 0.1, [196, 147], 0.06),
} satisfies Record<string, Note[]>;
// El bocado alterna entre dos notas.
const BITE = sequence("square", 0.08, [330, 392], 0.04).map((note) => ({
  ...note,
  delay: 0,
}));
let bites = 0;
export type SoundName = keyof typeof SOUNDS | "bocado";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
// El contexto solo se crea tras un gesto del usuario. Si el navegador lo bloquea, no hay sonido.
export function unlockAudio() {
  if (typeof AudioContext === "undefined") return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
}
export function playSound(name: SoundName) {
  const { volume, muted } = getSound();
  if (!ctx || !master || muted || volume <= 0) return;
  const notes: Note[] =
    name === "bocado" ? [BITE[bites++ % BITE.length]] : SOUNDS[name];
  master.gain.value = volume * volume; // curva perceptual
  const t0 = ctx.currentTime;
  for (const note of notes) {
    const start = t0 + (note.delay ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = note.type;
    osc.frequency.setValueAtTime(note.freq, start);
    if (note.slideTo)
      osc.frequency.exponentialRampToValueAtTime(
        note.slideTo,
        start + note.dur,
      );
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(note.gain, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + note.dur);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + note.dur + 0.02);
  }
}
