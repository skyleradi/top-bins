// Procedural sound: a crowd bed, a kick thump, a goal roar and the whistle.
// Synthesised with WebAudio so the game carries no audio files and stays
// offline.  Everything is created on the first user gesture (Chrome's rule).

let ctx = null, master = null, crowd = null, crowdGain = null, muted = false;

function noiseBuffer(seconds = 2) {
  const n = ctx.sampleRate * seconds;
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) {
    // brown-ish noise reads as a crowd, not as hiss
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.2;
  }
  return buf;
}

export const audio = {
  init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(3); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.10;
    src.connect(lp).connect(crowdGain).connect(master);
    src.start();
    crowd = src;
  },
  setCrowd(level) { if (crowdGain) crowdGain.gain.setTargetAtTime(level, ctx.currentTime, 0.4); },
  kick(power = 0.6) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180 + power * 120, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.09);
    g.gain.setValueAtTime(0.5 + power * 0.4, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    o.connect(g).connect(master);
    o.start(); o.stop(ctx.currentTime + 0.15);
  },
  goal(emberScored) {
    if (!ctx) return;
    this.setCrowd(0.34);
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(2);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = emberScored ? 1100 : 500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.4);
    src.connect(bp).connect(g).connect(master);
    src.start(); src.stop(ctx.currentTime + 2.5);
    if (emberScored) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(523, ctx.currentTime);
      o.frequency.setValueAtTime(659, ctx.currentTime + 0.12);
      o.frequency.setValueAtTime(784, ctx.currentTime + 0.24);
      og.gain.setValueAtTime(0.18, ctx.currentTime);
      og.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
      o.connect(og).connect(master);
      o.start(); o.stop(ctx.currentTime + 1);
    }
    setTimeout(() => crowdGain && crowdGain.gain.setTargetAtTime(0.10, ctx.currentTime, 1.5), 2500);
  },
  whistle(long = false) {
    if (!ctx) return;
    const dur = long ? 1.1 : 0.32;
    const o = ctx.createOscillator(), g = ctx.createGain(), trill = ctx.createOscillator();
    o.type = 'square'; o.frequency.value = 2100;
    trill.frequency.value = 34;
    const tg = ctx.createGain(); tg.gain.value = 180;
    trill.connect(tg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    g.gain.setValueAtTime(0.12, ctx.currentTime + dur - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(master);
    o.start(); trill.start();
    o.stop(ctx.currentTime + dur); trill.stop(ctx.currentTime + dur);
  },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.6, ctx.currentTime, 0.05);
    return muted;
  },
};
