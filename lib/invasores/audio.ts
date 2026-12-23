// Sonidos de INVASORES, sintetizados con Web Audio (SPEC 15). Sin archivos.
// El volumen y el silencio son la preferencia `av-sound`, compartida con CAÍDA y BLOQUE BUSTER.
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
const arpeggio = (freqs: number[], step: number): Note[] =>
  freqs.map((freq, i) => ({
    freq,
    dur: step,
    delay: i * step,
    type: "triangle",
    gain: 0.2,
  }));
const SOUNDS = {
  latido: [{ freq: 70, dur: 0.15, type: "sine", gain: 0.2 }],
  disparo: [{ freq: 880, slideTo: 440, dur: 0.08, type: "square", gain: 0.12 }],
  invasor: [
    { freq: 400, slideTo: 80, dur: 0.14, type: "sawtooth", gain: 0.16 },
  ],
  blindaje: [{ freq: 220, dur: 0.06, type: "square", gain: 0.14 }],
  ufoMuere: [
    { freq: 1200, slideTo: 200, dur: 0.4, type: "sawtooth", gain: 0.2 },
  ],
  impacto: [{ freq: 200, slideTo: 40, dur: 0.9, type: "sawtooth", gain: 0.25 }],
  capsula: [{ freq: 500, slideTo: 1200, dur: 0.15, type: "sine", gain: 0.2 }],
  jefeGolpe: [{ freq: 150, dur: 0.05, type: "square", gain: 0.14 }],
  jefeAbanico: [{ freq: 90, dur: 0.12, type: "sawtooth", gain: 0.18 }],
  jefeMuere: [
    { freq: 300, slideTo: 40, dur: 1.1, type: "sawtooth", gain: 0.25 },
  ],
  oleada: arpeggio([523, 659, 784, 1047], 0.1),
  victoria: arpeggio([523, 659, 784, 1047, 1319, 1568], 0.12),
  derrota: [{ freq: 400, slideTo: 80, dur: 0.5, type: "sawtooth", gain: 0.15 }],
} satisfies Record<string, Note[]>;
// Sonidos que cambian de nota en cada llamada, en ciclo.
const CYCLES = {
  marcha: [131, 123, 117, 110].map((freq): Note => ({
    freq,
    dur: 0.08,
    type: "square",
    gain: 0.2,
  })),
  ufo: [880, 660].map((freq): Note => ({
    freq,
    dur: 0.08,
    type: "triangle",
    gain: 0.1,
  })),
};
const turns = { marcha: 0, ufo: 0 };
export type SoundName = keyof typeof SOUNDS | keyof typeof CYCLES;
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
    name === "marcha" || name === "ufo"
      ? [CYCLES[name][turns[name]++ % CYCLES[name].length]]
      : SOUNDS[name];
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
