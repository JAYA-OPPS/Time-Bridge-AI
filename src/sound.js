let ctx;
let muted = false;
export const setMuted = m => { muted = m; };

function tone(freq, end, length, volume, delay = 0) {
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}

export function play(kind) {
  if (muted) return;
  ctx = ctx || new AudioContext();
  ctx.resume();
  if (kind === "confirm") {          // soft two-note chime
    tone(660, 660, 0.18, 0.08);
    tone(990, 990, 0.28, 0.07, 0.09);
  } else if (kind === "tap") {       // light tick for links
    tone(1800, 900, 0.03, 0.05);
  } else {                           // button press: tick and thud
    tone(2400, 1200, 0.025, 0.05);
    tone(220, 90, 0.08, 0.18);
  }
}
