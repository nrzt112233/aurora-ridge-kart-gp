// audio.js — every sound is synthesized with WebAudio: an engine hum that
// follows your speed, countdown beeps, pickup chimes, a snowball splat and
// a little finish fanfare. No files, no network, starts on first input.

export function makeAudio() {
  let ctx = null, master = null, engine = null, engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.value = 70;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 640;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(master);
    engine.start();
    return true;
  }

  function tone(freq, dur, { type = 'sine', vol = 0.22, slide = 0, delay = 0 } = {}) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol = 0.16, freq = 900) {
    if (!ensure()) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(master);
    src.start();
  }

  return {
    unlock: ensure,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    engine(speedRatio, racing) {
      if (!ctx || !engine) return;
      const target = racing ? 62 + Math.abs(speedRatio) * 210 : 0;
      engine.frequency.setTargetAtTime(Math.max(40, target), ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(racing ? 0.045 : 0, ctx.currentTime, 0.12);
    },
    countBeep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, { type: 'square', vol: 0.14 }); },
    pickup() { tone(740, 0.09, { vol: 0.16 }); tone(1180, 0.14, { vol: 0.16, delay: 0.07 }); },
    coin() { tone(1560, 0.07, { type: 'triangle', vol: 0.1 }); },
    boost() { noise(0.45, 0.14, 1400); tone(220, 0.4, { type: 'sawtooth', vol: 0.07, slide: 520 }); },
    throwSnow() { noise(0.22, 0.1, 2200); },
    splat() { noise(0.3, 0.2, 500); tone(180, 0.3, { vol: 0.18, slide: -110 }); },
    shield() { tone(520, 0.3, { type: 'triangle', vol: 0.14, slide: 380 }); },
    bump() { tone(120, 0.12, { type: 'square', vol: 0.1 }); },
    lap(final) {
      const notes = final ? [660, 880, 1100] : [660, 880];
      notes.forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.16, delay: i * 0.11 }));
    },
    fanfare() {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
        tone(f, 0.34, { type: 'triangle', vol: 0.2, delay: i * 0.15 }));
    },
  };
}
