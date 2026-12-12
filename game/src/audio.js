// Synthesised sound for Prism Vault: no audio files, just oscillators.
// A glassy pickup, a key chime, a gate grinding open, a sentinel alarm,
// and a soft vault hum under it all. Starts on the first user gesture.

let ctx = null;
let muted = false;
let hum = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  hum = ctx.createOscillator();
  const gain = ctx.createGain();
  hum.type = "sine";
  hum.frequency.value = 110;
  gain.gain.value = 0.012;
  hum.connect(gain).connect(ctx.destination);
  hum.start();
}

export function toggleMute() {
  muted = !muted;
  if (ctx) muted ? ctx.suspend() : ctx.resume();
  return muted;
}

function tone(freq, seconds, type = "sine", volume = 0.08, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

export const sfx = {
  step: () => tone(220, 0.05, "triangle", 0.015),
  shard: () => { tone(1320, 0.12, "sine", 0.06); tone(1980, 0.16, "sine", 0.04, null, 0.05); },
  key: () => [880, 1174, 1568].forEach((f, i) => tone(f, 0.22, "triangle", 0.07, null, i * 0.07)),
  gate: () => tone(160, 0.5, "sawtooth", 0.045, 90),
  shifter: () => tone(520, 0.18, "square", 0.02, 340),
  chalk: () => tone(740, 0.07, "triangle", 0.04),
  hint: () => tone(1046, 0.3, "sine", 0.05, 1568),
  hit: () => { tone(392, 0.25, "sawtooth", 0.09, 196); tone(196, 0.35, "sawtooth", 0.07, 98, 0.08); },
  locked: () => tone(233, 0.16, "square", 0.05),
  clear: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, "triangle", 0.08, null, i * 0.1)),
  win: () => [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.5, "triangle", 0.09, null, i * 0.13)),
};
