// Sonidos de RANARIA, sintetizados con Web Audio (SPEC 16). Sin archivos.
// El volumen y el silencio son la preferencia `av-sound`, compartida con CAÍDA.
import { getSound } from "@/lib/caida/audio";
interface Note {
  freq: number; // Hz
  dur: number; // s
  delay?: number; // s
  type: OscillatorType;
  gain: number;
  slideTo?: number; // Hz
}
// Notas seguidas de la misma duración, en ms como en el spec.
const sequence = (
  freqs: number[],
  ms: number,
  type: OscillatorType = "triangle",
  gain = 0.2,
): Note[] =>
  freqs.map((freq, i) => ({
    freq,
    dur: ms / 1000,
    delay: (i * ms) / 1000,
    type,
    gain,
  }));
const SOUNDS = {
  salto: sequence([330], 40, "square", 0.1),
  saltoLargo: [
    { freq: 260, slideTo: 780, dur: 0.2, type: "triangle", gain: 0.2 },
  ],
  roce: sequence([990], 60, "sine"),
  carga: sequence([660, 990], 70),
  nenufar: sequence([523, 784, 659], 90),
  luciernaga: sequence([1320, 1760], 80),
  atropello: [
    { freq: 220, slideTo: 60, dur: 0.35, type: "sawtooth", gain: 0.22 },
  ],
  chapuzon: [{ freq: 500, slideTo: 90, dur: 0.3, type: "sine", gain: 0.25 }],
  sirena: sequence([700, 500, 700, 500], 250, "square", 0.1),
  nivel: sequence([392, 523, 659, 587, 784], 110),
  tiempo: sequence([880], 50, "square", 0.1),
} satisfies Record<string, Note[]>;
export type SoundName = keyof typeof SOUNDS;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
// El contexto solo se crea tras un gesto del usuario. Si falla, el juego sigue sin sonido.
export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
}
export function playSound(name: SoundName) {
  const { volume, muted } = getSound();
  if (!ctx || !master || muted || volume <= 0) return;
  master.gain.value = volume * volume; // curva perceptual
  const t0 = ctx.currentTime;
  const notes: Note[] = SOUNDS[name];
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
