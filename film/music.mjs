/**
 * The music of the film, played by this file: no samples and nobody else's song, so nothing to
 * license. 120 beats a minute, four chords, and a note of the chord for every tap in the storyboard.
 */
import { BEAT, LENGTH, SCENES } from "./storyboard.mjs";

const RATE = 44100;
const TAU = 2 * Math.PI;
const N = Math.ceil((LENGTH + 0.01) * RATE);

/** One stereo track, and how much of it goes to the room. */
const track = () => [new Float32Array(N), new Float32Array(N)];
const dry = track();
const room = track();

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Adds a sound: `wave(t)` for `length` seconds from `start` on. */
function add(start, length, gain, pan, wet, wave) {
  const from = Math.round(start * RATE);
  const count = Math.min(N - from, Math.round(length * RATE));
  const [l, r] = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
  for (let i = Math.max(0, -from); i < count; i++) {
    const v = wave(i / RATE) * gain;
    dry[0][from + i] += v * l;
    dry[1][from + i] += v * r;
    room[0][from + i] += v * l * wet;
    room[1][from + i] += v * r * wet;
  }
}

let seed = 1;
const noise = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};
/** A filter that remembers: only what is above, or below, about `cut` Hz. */
const filter = (cut) => {
  let low = 0;
  const k = 1 - Math.exp((-TAU * cut) / RATE);
  return (x) => {
    low += k * (x - low);
    return { low, high: x - low };
  };
};
/** Up in `a` seconds, then away with `d`; never a click at the end of `length`. */
const shape = (t, a, d, length) =>
  Math.min(1, t / a) * Math.exp(-t / d) * Math.min(1, (length - t) / 0.02);

/* ---- instruments ---- */

const marimba = (start, midi, gain = 0.2, pan = 0) => {
  const f = hz(midi);
  add(start, 1.1, gain, pan, 0.35, (t) => {
    const body = Math.sin(TAU * f * t) * shape(t, 0.003, 0.24, 1.1);
    const wood = Math.sin(TAU * f * 3.93 * t) * Math.exp(-t / 0.045) * 0.22;
    return body + wood * Math.min(1, t / 0.002);
  });
};
const keys = (start, notes, length, gain = 0.05) => {
  notes.forEach((midi, i) => {
    const f = hz(midi);
    add(start + i * 0.006, length, gain, (i - 1.5) * 0.3, 0.4, (t) => {
      const bell = Math.sin(TAU * f * 2 * t) * 0.9 * Math.exp(-t / 0.3);
      return (
        Math.sin(TAU * f * t + bell) *
        (1 + 0.08 * Math.sin(TAU * 4.6 * t)) *
        shape(t, 0.008, 1.1, length)
      );
    });
  });
};
const pad = (start, notes, length, gain = 0.022) => {
  notes.forEach((midi, i) => {
    const f = hz(midi);
    add(start, length, gain, i % 2 ? 0.6 : -0.6, 0.6, (t) => {
      const swell = Math.min(1, t / 0.9) * Math.min(1, (length - t) / 0.9);
      return swell * (Math.sin(TAU * f * 1.002 * t) + Math.sin(TAU * f * 0.998 * t));
    });
  });
};
const bass = (start, midi, length, gain = 0.2) => {
  const f = hz(midi);
  add(start, length, gain, 0, 0, (t) => {
    const v =
      Math.sin(TAU * f * t) + 0.28 * Math.sin(TAU * 2 * f * t) + 0.08 * Math.sin(TAU * 3 * f * t);
    return v * Math.min(1, t / 0.006) * Math.exp(-t / 0.55) * Math.min(1, (length - t) / 0.03);
  });
};
const kick = (start, gain = 0.42) =>
  add(start, 0.32, gain, 0, 0.02, (t) => {
    const turn = 48 * t + (72 / 28) * (1 - Math.exp(-28 * t));
    return Math.sin(TAU * turn) * shape(t, 0.002, 0.11, 0.32);
  });
const snap = (start, gain = 0.1) => {
  const [a, b] = [filter(1400), filter(5200)];
  add(start, 0.2, gain, 0.12, 0.45, (t) => {
    const v = b(a(noise()).high).low;
    const flam = t < 0.011 ? 0.5 : 1;
    return v * 2.4 * flam * Math.exp(-(t < 0.011 ? t : t - 0.011) / 0.04) * Math.min(1, t / 0.001);
  });
};
const shaker = (start, gain) => {
  const a = filter(6500);
  add(start, 0.07, gain, -0.3, 0.1, (t) => a(noise()).high * shape(t, 0.012, 0.022, 0.07));
};
/** Air, when the camera moves on. */
const whoosh = (start, gain = 0.035) => {
  const [a, b] = [filter(350), filter(1800)];
  add(
    start - 0.1,
    0.9,
    gain,
    0,
    0.5,
    (t) => b(a(noise()).high).low * Math.sin((Math.PI * t) / 0.9) ** 2 * 3,
  );
};
/** A drop of water. */
const drop = (start, midi, gain = 0.07) => {
  const f = hz(midi);
  add(
    start,
    0.22,
    gain,
    0.2,
    0.7,
    (t) => Math.sin(TAU * f * (t + 1.4 * t * t)) * shape(t, 0.004, 0.05, 0.22),
  );
};

/* ---- the song ---- */

/** Two bars each: C, A minor, F, G, all with something soft on top. */
const CHORDS = [
  { root: 36, notes: [60, 64, 67, 71] },
  { root: 33, notes: [57, 64, 67, 72] },
  { root: 41, notes: [57, 60, 64, 67] },
  { root: 43, notes: [59, 62, 64, 69] },
];
const chordAt = (beat) => CHORDS[Math.floor(beat / 8) % CHORDS.length];
/** Fits over every one of the chords. */
const PENTA = [72, 74, 76, 79, 81, 84, 86, 88];
/** [beat within two bars, step of the scale]: two answers to each other. */
const TUNES = [
  [
    [0, 2],
    [0.75, 3],
    [1.5, 4],
    [3, 3],
    [4, 2],
    [5.5, 1],
    [6, 2],
  ],
  [
    [0, 4],
    [1, 3],
    [1.75, 2],
    [3, 1],
    [4.5, 2],
    [5.25, 3],
    [6.5, 0],
  ],
  [
    [0.5, 5],
    [1.5, 4],
    [2, 3],
    [3.5, 4],
    [5, 3],
    [6, 2],
    [7, 1],
  ],
];

const beatOf = (name) => SCENES.find((s) => s.name === name).start / BEAT;
const END = beatOf("install") + 6;
/** Where the drums rest: the quiet part before the last lift. */
const calm = (beat) => beat >= beatOf("settings") && beat < beatOf("screens");

function song() {
  // Four ticks, four notes up, and the day is full.
  [60, 64, 67, 72].forEach((midi, i) => {
    marimba(0.5 + i * BEAT, midi, 0.3);
    marimba(0.5 + i * BEAT, midi + 12, 0.12, 0.3);
    drop(0.52 + i * BEAT, midi + 24);
    kick(0.5 + i * BEAT, 0.2 + i * 0.06);
  });
  pad(0, [48, 55, 60, 64], 4.4, 0.03);
  keys(2.5, [60, 64, 67, 71, 74], 1.6, 0.06);
  for (const at of [3, 3.25, 3.5, 3.625, 3.75, 3.875]) snap(at, 0.05 + (at - 3) * 0.05);

  for (let beat = 8; beat < END; beat++) {
    const at = beat * BEAT;
    const { root, notes } = chordAt(beat - 8);
    const inBar = beat % 4;
    if (beat % 8 === 0) pad(at, notes, 4.3);
    if (!calm(beat)) {
      if (inBar === 0 || inBar === 2) kick(at);
      if (inBar === 1 || inBar === 3) snap(at);
      if (inBar === 3 && beat % 8 === 7) kick(at + BEAT / 2, 0.26);
      if (beat >= 20)
        for (const [o, g] of [
          [0, 0.05],
          [0.5, 0.09],
        ])
          shaker(at + o * BEAT, g);
      if (inBar === 0) bass(at, root, 0.7);
      if (inBar === 1) bass(at + BEAT / 2, root + 12, 0.24, 0.12);
      if (inBar === 2) bass(at + BEAT / 2, root, 0.45, 0.17);
      if (inBar === 3) bass(at + BEAT / 2, root + 7, 0.24, 0.13);
    } else if (inBar === 0) bass(at, root, 1.6, 0.14);
    if (inBar === 0) keys(at, notes, 0.9);
    if (inBar === 1 || inBar === 2) keys(at + BEAT / 2, notes, 0.42, 0.036);
  }
  for (let phrase = 0; 12 + phrase * 8 < END - 4; phrase++) {
    const start = 8 + phrase * 8;
    if (phrase % 4 === 0 || start < 16) continue;
    for (const [at, step] of TUNES[phrase % TUNES.length])
      if (start + at < END - 1)
        marimba(
          (start + at) * BEAT,
          PENTA[step],
          calm(start) ? 0.1 : 0.13,
          phrase % 2 ? 0.25 : -0.25,
        );
  }

  for (const scene of SCENES.slice(1)) {
    if (scene.name !== "today") whoosh(scene.start);
    let step = 2;
    for (const what of scene.does ?? []) {
      const at = scene.start + what.at;
      if (what.tap) {
        marimba(at, PENTA[step % PENTA.length], 0.13, 0.1);
        drop(at + 0.02, PENTA[step % PENTA.length] + 12, 0.05);
        step++;
      }
      if (what.type)
        for (let i = 0; i < what.type.length; i++)
          drop(at + (i * what.for) / what.type.length, PENTA[(i * 2) % 5] + 12, 0.022);
      if (what.drag) {
        marimba(at + 0.5, 67, 0.13);
        marimba(at + 0.55 + what.for + 0.15, 72, 0.16);
      }
    }
  }
  // The icon is tapped, the app opens, and the last day fills up.
  const last = SCENES.at(-1).start;
  marimba(last + 1.3, 79, 0.16);
  const full = END * BEAT;
  [60, 64, 67, 72, 76].forEach((midi, i) => {
    marimba(full - 0.5 + i * 0.125, midi, 0.2, (i - 2) * 0.2);
    drop(full - 0.48 + i * 0.125, midi + 24, 0.05);
  });
  kick(full, 0.45);
  bass(full, 36, 2.6, 0.24);
  keys(full, [60, 64, 67, 71, 76], 2.9, 0.075);
  pad(full - 0.4, [48, 55, 60, 64, 67], 3.3, 0.035);
}

/** A small, warm room: four echoes that feed each other. */
function reverb() {
  const wet = track();
  const lines = [1557, 1617, 1491, 1422, 1277, 1356].map((n) => ({
    buffer: new Float32Array(n * 2),
    at: 0,
    low: 0,
  }));
  for (let i = 0; i < N; i++) {
    const x = (room[0][i] + room[1][i]) * 0.5;
    lines.forEach((line, k) => {
      const y = line.buffer[line.at];
      line.low += 0.35 * (y - line.low);
      line.buffer[line.at] = x + line.low * 0.8;
      line.at = (line.at + 1) % line.buffer.length;
      wet[k % 2][i] += y * 0.16;
    });
  }
  return wet;
}

/** The whole piece as a WAV file, 16 bit stereo. */
export function music() {
  song();
  const wet = reverb();
  const out = track();
  let peak = 0;
  for (let c = 0; c < 2; c++) {
    const rumble = filter(28);
    for (let i = 0; i < N; i++) {
      const v = Math.tanh(rumble(dry[c][i] + wet[c][i]).high * 1.5);
      const t = i / RATE;
      out[c][i] = v * Math.min(1, t / 0.02) * Math.min(1, Math.max(0, (LENGTH - t) / 1.2));
      peak = Math.max(peak, Math.abs(out[c][i]));
    }
  }
  const file = Buffer.alloc(44 + N * 4);
  file.write("RIFF", 0);
  file.writeUInt32LE(36 + N * 4, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(2, 22);
  file.writeUInt32LE(RATE, 24);
  file.writeUInt32LE(RATE * 4, 28);
  file.writeUInt16LE(4, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++)
    for (let c = 0; c < 2; c++)
      file.writeInt16LE(Math.round((out[c][i] / peak) * 0.89 * 32767), 44 + i * 4 + c * 2);
  return file;
}
