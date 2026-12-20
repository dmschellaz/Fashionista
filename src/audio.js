// Tiny synthesized sound effects and a runway beat. No audio files needed.
let ctx, master, musicGain;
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

// ---------- background music: four looping tracks made from synth notes ----------
const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
const _ = 0;
// Each track: 4 bars of 8 eighth-note steps. chords are MIDI notes per bar, melody is one MIDI note (or 0) per step.
export const TRACKS = [
  {
    name: 'Sunny Stroll', bpm: 104, lead: 'bell', arp: 'pluck', drums: 'light',
    chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
    melody: [72, _, 76, _, 79, _, 76, 74, 72, _, 69, _, 72, _, _, _, 69, _, 72, _, 77, _, 76, 74, 74, _, 71, _, 67, _, _, _],
  },
  {
    name: 'Sparkle Pop', bpm: 122, lead: 'square', arp: 'stab', drums: 'pop',
    chords: [[55, 59, 62], [50, 54, 57], [52, 55, 59], [48, 52, 55]],
    melody: [79, 79, _, 81, 83, _, 81, 79, 78, _, 74, _, 78, 79, 81, _, 79, _, 76, 79, 83, _, 81, 79, 76, _, 79, _, 74, _, _, _],
  },
  {
    name: 'Dreamy Clouds', bpm: 76, lead: 'bell', arp: 'pad', drums: 'none',
    chords: [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 60]],
    melody: [77, _, _, _, 76, _, 72, _, 74, _, _, _, 69, _, _, _, 70, _, _, _, 72, _, 74, _, 76, _, _, _, 72, _, _, _],
  },
  {
    name: 'Runway Groove', bpm: 112, lead: 'square', arp: 'pluck', drums: 'four',
    chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    melody: [76, _, 76, 74, 72, _, 69, _, _, 72, 72, _, 77, _, 76, _, 76, _, 79, _, 76, 74, 72, _, 74, _, 71, _, 67, _, 69, _],
  },
];

let musicTrack = -1, musicStep = 0, nextNoteTime = 0, schedTimer = null, override = null;

function inst(kind, f, t, dur, vol) {
  const d = musicGain;
  if (kind === 'bell') { tone(f, t, dur * 1.8, { type: 'sine', vol, dest: d }); tone(f * 2, t, dur, { type: 'sine', vol: vol * 0.25, dest: d }); }
  else if (kind === 'square') tone(f, t, dur * 0.9, { type: 'square', vol: vol * 0.35, dest: d });
  else if (kind === 'pluck') tone(f, t, dur * 0.8, { type: 'triangle', vol, dest: d });
  else if (kind === 'stab') tone(f, t, dur * 0.5, { type: 'sawtooth', vol: vol * 0.3, dest: d });
}

function pad(notes, t, dur) {
  if (!ctx) return;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + dur * 0.3); g.gain.linearRampToValueAtTime(0, t + dur);
  f.connect(g); g.connect(musicGain);
  for (const n of notes) for (const det of [-6, 6]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(n); o.detune.value = det;
    o.connect(f); o.start(t); o.stop(t + dur + 0.05);
  }
}

function playStep(tr, step, t) {
  const eighth = 60 / tr.bpm / 2;
  const bar = Math.floor(step / 8) % 4, s = step % 8;
  const chord = tr.chords[bar];
  const m = tr.melody[step % 32];
  if (m) inst(tr.lead, mf(m), t, eighth * 1.6, 0.11);
  // bass on beats 1 and 3
  if (s === 0 || s === 4) tone(mf(chord[0] - 12), t, eighth * 1.8, { type: 'sine', vol: 0.22, dest: musicGain });
  if (tr.drums === 'four' && s % 2 === 1) tone(mf(chord[0] - 12), t, eighth * 0.8, { type: 'sine', vol: 0.12, dest: musicGain });
  // harmony
  if (tr.arp === 'pad') { if (s === 0) pad(chord, t, eighth * 8); }
  else if (tr.arp === 'stab') { if (s % 2 === 1) chord.forEach((n) => inst('stab', mf(n), t, eighth, 0.07)); }
  else inst('pluck', mf(chord[s % chord.length] + 12), t, eighth, 0.06);
  // drums
  const kick = () => tone(120, t, 0.16, { type: 'sine', vol: 0.4, slide: 45, dest: musicGain });
  const hat = (v = 0.05) => noise(t, 0.04, { freq: 8000, vol: v, q: 0.7, dest: musicGain });
  const snare = () => noise(t, 0.12, { freq: 1800, vol: 0.12, q: 0.8, dest: musicGain });
  if (tr.drums === 'light') { if (s === 0 || s === 4) kick(); if (s % 2 === 1) hat(0.03); }
  if (tr.drums === 'pop') { if (s % 2 === 0) kick(); if (s === 2 || s === 6) snare(); hat(0.03); }
  if (tr.drums === 'four') { if (s % 2 === 0) kick(); if (s % 2 === 1) hat(0.06); if (s === 4) snare(); }
}

function scheduler() {
  const idx = override ?? musicTrack;
  if (!ctx || idx < 0) return;
  const tr = TRACKS[idx];
  const eighth = 60 / tr.bpm / 2;
  if (nextNoteTime < ctx.currentTime) nextNoteTime = ctx.currentTime + 0.05;
  while (nextNoteTime < ctx.currentTime + 0.2) {
    playStep(tr, musicStep, nextNoteTime);
    musicStep = (musicStep + 1) % 32;
    nextNoteTime += eighth;
  }
}

function restartMusic() {
  if (!ctx) return;
  clearInterval(schedTimer);
  musicStep = 0;
  nextNoteTime = ctx.currentTime + 0.1;
  const on = (override ?? musicTrack) >= 0;
  musicGain.gain.cancelScheduledValues(ctx.currentTime);
  musicGain.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.2);
  if (on) schedTimer = setInterval(scheduler, 25);
}

// -1 = music off, 0..3 = track
export function setMusicTrack(i) { musicTrack = i; restartMusic(); }
export function getMusicTrack() { return musicTrack; }

// The runway always plays its own groove, then the chosen track comes back.
export function music(on) {
  override = on && musicTrack >= 0 ? 3 : null;
  restartMusic();
}

// A soft little "voice" blip for people talking. pitch 1 = normal, higher = squeakier.
export function blip(pitch = 1) {
  if (!ctx || audio.muted) return;
  const f = 420 * pitch * (0.9 + Math.random() * 0.25);
  tone(f, ctx.currentTime, 0.05, { type: 'triangle', vol: 0.06, slide: f * 1.15 });
}
