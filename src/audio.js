// Tiny synthesized sound effects and a runway beat. No audio files needed.
let ctx, master, musicGain, musicTimer;
export const audio = { muted: false };

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
  } catch { ctx = null; }
}

export function setMuted(m) {
  audio.muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.05);
}

function tone(freq, start, dur, { type = 'sine', vol = 0.25, dest, slide } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, start);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, start + dur);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g); g.connect(dest || master);
  o.start(start); o.stop(start + dur + 0.05);
}

function noise(start, dur, { vol = 0.2, freq = 2000, q = 1, dest } = {}) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(dest || master);
  src.start(start);
}

export function sfx(name) {
  if (!ctx || audio.muted) return;
  const t = ctx.currentTime;
  switch (name) {
    case 'pickup': tone(880, t, 0.12, { type: 'triangle' }); tone(1320, t + 0.07, 0.22, { type: 'triangle' }); break;
    case 'open': tone(330, t, 0.15, { type: 'triangle', slide: 520 }); noise(t, 0.12, { freq: 900, vol: 0.12 }); break;
    case 'tap': tone(660, t, 0.06, { type: 'sine', vol: 0.15 }); break;
    case 'sew': for (let i = 0; i < 10; i++) noise(t + i * 0.06, 0.04, { freq: 3200, vol: 0.18, q: 3 }); tone(523, t + 0.65, 0.15, { type: 'triangle' }); tone(784, t + 0.75, 0.3, { type: 'triangle' }); break;
    case 'buy': [988, 1319].forEach((f, i) => tone(f, t + i * 0.08, 0.25, { type: 'square', vol: 0.08 })); break;
    case 'nope': tone(220, t, 0.18, { type: 'sawtooth', vol: 0.06, slide: 160 }); break;
    case 'door': tone(392, t, 0.12, { type: 'triangle' }); tone(587, t + 0.1, 0.2, { type: 'triangle' }); break;
    case 'applause': for (let i = 0; i < 60; i++) noise(t + Math.random() * 1.8, 0.05, { freq: 1500 + Math.random() * 2500, vol: 0.12, q: 2 }); break;
    case 'score': tone(660, t, 0.1, { type: 'triangle' }); tone(990, t + 0.06, 0.18, { type: 'triangle' }); break;
    case 'fanfare': [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.12, 0.4, { type: 'triangle', vol: 0.2 })); break;
  }
}

// Simple four-on-the-floor runway groove.
export function music(on) {
  if (!ctx) return;
  clearInterval(musicTimer);
  musicGain.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.3);
  if (!on) return;
  const bpm = 112, beat = 60 / bpm;
  const notes = [392, 494, 587, 494, 440, 523, 659, 523];
  const bass = [98, 98, 110, 110, 87, 87, 98, 98];
  let step = 0;
  const tick = () => {
    if (audio.muted) { step++; return; }
    const t = ctx.currentTime + 0.05;
    tone(120, t, 0.18, { type: 'sine', vol: 0.5, slide: 45, dest: musicGain });
    if (step % 2) noise(t, 0.05, { freq: 8000, vol: 0.08, q: 0.7, dest: musicGain });
    tone(notes[step % 8], t, beat * 0.45, { type: 'triangle', vol: 0.08, dest: musicGain });
    tone(notes[step % 8] * 1.5, t + beat / 2, beat * 0.3, { type: 'sine', vol: 0.05, dest: musicGain });
    tone(bass[step % 8], t, beat * 0.9, { type: 'sawtooth', vol: 0.05, dest: musicGain });
    step++;
  };
  tick();
  musicTimer = setInterval(tick, beat * 1000);
}
