// Nada pendek untuk pesanan baru. Browser mewajibkan interaksi dulu, jadi aktif setelah tombol Suara ditekan.
let ctx: AudioContext | null = null;
let enabled = false;

export const isSoundEnabled = () => enabled;

function tone() {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.5);
}

export function setSoundEnabled(value: boolean) {
  enabled = value;
  if (!value) return;
  ctx ??= new AudioContext();
  void ctx.resume();
  tone();
}

export function playBeep() {
  if (enabled) tone();
}
