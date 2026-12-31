// Synthesized locally so the form never waits for a sound file.
let audio: AudioContext | undefined;
export function muted() {
  try {
    return localStorage.getItem("ec-muted") === "yes";
  } catch {
    return false;
  }
}
// Start the context on the tap, before a server action consumes user activation.
export function prepareSound() {
  try {
    if (muted() || !window.AudioContext) return;
    const ctx = (audio ??= new AudioContext());
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
  } catch {
    // Audio is optional, including in browsers that block autoplay.
  }
}
export function sound(
  step: number,
  total: number,
  final = false,
  gesture = true,
) {
  try {
    if (muted() || !window.AudioContext) return false;
    const ctx = (audio ??= new AudioContext());
    if (ctx.state !== "running") {
      if (!gesture) {
        void ctx.resume().catch(() => {});
        return false;
      }
      void ctx.resume().catch(() => {});
    }
    const t = ctx.currentTime + 0.008;
    function hit(
      start: number,
      from: number,
      to: number,
      length: number,
      level: number,
      type: OscillatorType = "sine",
      attack = 0.006,
      bend = length * 0.32,
    ) {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t + start);
      osc.frequency.exponentialRampToValueAtTime(to, t + start + bend);
      gain.gain.setValueAtTime(0.0001, t + start);
      gain.gain.exponentialRampToValueAtTime(level, t + start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + start + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + start);
      osc.stop(t + start + length + 0.01);
    }
    if (!final) {
      const pitch = 310 * 2 ** ((1.46 * step) / Math.max(total, 1));
      // A soft tap, then a bright string-like attack settling into a round tone.
      hit(0, 940, 180, 0.039, 0.048, "triangle", 0.001, 0.012);
      hit(0.001, pitch * 1.045, pitch, 0.39, 0.18, "sine", 0.003, 0.014);
      hit(
        0.002,
        pitch * 2.04,
        pitch * 2.005,
        0.21,
        0.062,
        "triangle",
        0.002,
        0.012,
      );
      // Quiet inharmonic partials create a metallic edge that fades first.
      hit(0, pitch * 3.81, pitch * 3.76, 0.105, 0.033, "sine", 0.0015, 0.018);
      hit(
        0.003,
        pitch * 5.43,
        pitch * 5.39,
        0.075,
        0.016,
        "sine",
        0.001,
        0.012,
      );
      hit(0.009, pitch * 1.506, pitch * 1.5, 0.44, 0.044, "sine", 0.006, 0.026);
      return true;
    }
    const pitch = 990;
    hit(0, 175, 48, 0.36, 0.16);
    hit(0, pitch * 0.45, pitch, 0.16, 0.095, "triangle");
    hit(0.027, pitch * 1.014, pitch, 0.95, 0.105);
    hit(0.031, pitch * 2.16, pitch * 2.02, 0.8, 0.045);
    hit(0.08, 280, 1480, 0.34, 0.075, "triangle");
    hit(0.15, 1960, 1981, 1.05, 0.045);
    hit(0.15, 490, 495, 1.2, 0.08);
    return true;
  } catch {
    return false;
  }
}
