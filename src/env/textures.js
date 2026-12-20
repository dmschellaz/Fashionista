// Procedural surface textures for the town: colour maps plus bump maps so
// brick, siding, pavers, asphalt and shingles catch the light like real
// materials. Everything is painted into canvases at startup (no image files).
import * as THREE from 'three';

// ---------- tiny seeded noise ----------
let seed = 1337;
export const srand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const sr = (a, b) => a + srand() * (b - a);

function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, s, period) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const w = (i) => ((i % period) + period) % period;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// tileable fractal noise, 0..1
export function fbm(x, y, { oct = 4, freq = 8, s = 0 } = {}) {
  let sum = 0, amp = 0.5, norm = 0, f = freq;
  for (let o = 0; o < oct; o++) { sum += vnoise(x * f, y * f, s + o, f) * amp; norm += amp; amp *= 0.5; f *= 2; }
  return sum / norm;
}

// Precomputed tileable noise fields (256x256), sampled instead of re-running fbm per pixel.
const fields = new Map();
function field(freq, s, oct = 4) {
  const k = freq + ':' + s + ':' + oct;
  if (!fields.has(k)) {
    const f = new Float32Array(256 * 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) f[y * 256 + x] = fbm(x / 256, y / 256, { freq, s, oct });
    fields.set(k, f);
  }
  return fields.get(k);
}
const sample = (f, u, v) => f[((((v * 256) | 0) & 255) << 8) | (((u * 256) | 0) & 255)];

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; }

function toTex(c, { srgb = true, repeat = 1 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  t.generateMipmaps = true;
  return t;
}

// Overlay per-pixel noise onto a canvas (grit, grime, variation).
function grain(g, w, h, amount = 0.08, { freq = 16, s = 3, dark = 1 } = {}) {
  const nf = field(freq, s, 3);
  const img = g.getImageData(0, 0, w, h); const d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = (sample(nf, x / w, y / h) - 0.5) * 2 * amount * 255 + (Math.random() - 0.5) * amount * 120;
    const i = (y * w + x) * 4;
    d[i] += n * dark; d[i + 1] += n * dark; d[i + 2] += n * dark;
  }
  g.putImageData(img, 0, 0);
}

// A pair of canvases drawn in lockstep: colour + height (bump).
function pair(w, h, draw, opts = {}) {
  const [c, g] = canvas(w, h); const [bc, bg] = canvas(w, h);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, w, h);
  draw(g, bg, w, h);
  return { map: toTex(c, opts), bump: toTex(bc, { srgb: false, repeat: opts.repeat }) };
}

const cache = new Map();
const once = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };
const hsl = (hex, dl = 0, ds = 0, dh = 0) => { const c = new THREE.Color(hex); c.offsetHSL(dh, ds, dl); return '#' + c.getHexString(); };

// ---------- surfaces ----------

// Painted brick, 512px = 2m x 2m (worldUV scale 0.5)
export const brick = (base = '#c96f5a', mortar = '#e9e1d8') => once('brick' + base + mortar, () => pair(512, 512, (g, b, w, h) => {
  g.fillStyle = mortar; g.fillRect(0, 0, w, h);
  b.fillStyle = '#3a3a3a'; b.fillRect(0, 0, w, h);
  const rows = 26, bh = h / rows, bw = bh * 3.1;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let x = -off; x < w; x += bw) {
      g.fillStyle = hsl(base, sr(-0.06, 0.05), sr(-0.05, 0.05), sr(-0.01, 0.01));
      g.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      b.fillStyle = `rgb(${200 + sr(-20, 20) | 0},${200 + sr(-20, 20) | 0},${200 + sr(-20, 20) | 0})`;
      b.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
    }
  }
  grain(g, w, h, 0.05, { freq: 32 });
}, { repeat: 1 }));

// Smooth stucco / render with a soft trowel texture
export const stucco = (base = '#f3ece4') => once('stucco' + base, () => pair(256, 256, (g, b, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  grain(g, w, h, 0.035, { freq: 8 });
  const img = b.getImageData(0, 0, w, h); const d = img.data;
  const nf = field(16, 9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 128 + (sample(nf, x / w, y / h) - 0.5) * 120 + (Math.random() - 0.5) * 30; const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; }
  b.putImageData(img, 0, 0);
}));

// Horizontal lap siding for houses, 256px = 2m
export const siding = (base = '#ffffff') => once('siding' + base, () => pair(256, 256, (g, b, w, h) => {
  const boards = 12, bh = h / boards;
  for (let i = 0; i < boards; i++) {
    const gr = g.createLinearGradient(0, i * bh, 0, (i + 1) * bh);
    gr.addColorStop(0, hsl(base, -0.07)); gr.addColorStop(0.18, base); gr.addColorStop(1, hsl(base, 0.02));
    g.fillStyle = gr; g.fillRect(0, i * bh, w, bh);
    const br = b.createLinearGradient(0, i * bh, 0, (i + 1) * bh);
    br.addColorStop(0, '#202020'); br.addColorStop(0.15, '#909090'); br.addColorStop(1, '#e0e0e0');
    b.fillStyle = br; b.fillRect(0, i * bh, w, bh);
  }
  grain(g, w, h, 0.025, { freq: 32 });
}));

// Roof shingles, 256px = 2m
export const shingles = (base = '#ff7f9f') => once('shingle' + base, () => pair(256, 256, (g, b, w, h) => {
  g.fillStyle = hsl(base, -0.2); g.fillRect(0, 0, w, h);
  const rows = 10, rh = h / rows, sw = 26;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? sw / 2 : 0;
    for (let x = -off; x < w; x += sw) {
      const gr = g.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
      const c = hsl(base, sr(-0.07, 0.04));
      gr.addColorStop(0, hsl(c, -0.08)); gr.addColorStop(1, c);
      g.fillStyle = gr; g.fillRect(x + 1, r * rh, sw - 2, rh - 1.5);
      const br = b.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
      br.addColorStop(0, '#404040'); br.addColorStop(1, '#e8e8e8');
      b.fillStyle = br; b.fillRect(x + 1, r * rh, sw - 2, rh - 1.5);
    }
  }
  grain(g, w, h, 0.04, { freq: 32 });
}));

// Concrete pavers for sidewalks, 256px = 2m
export const pavers = () => once('pavers', () => pair(512, 512, (g, b, w, h) => {
  const n = 4, s = w / n;
  g.fillStyle = '#b9b3b8'; g.fillRect(0, 0, w, h);
  b.fillStyle = '#202020'; b.fillRect(0, 0, w, h);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = hsl('#e4dfe2', sr(-0.035, 0.02)); g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
    b.fillStyle = '#c0c0c0'; b.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
  }
  grain(g, w, h, 0.05, { freq: 24, s: 5 });
  // a few stains
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(90,80,90,.05)'; g.beginPath(); g.ellipse(sr(0, w), sr(0, h), sr(10, 40), sr(8, 30), sr(0, 3), 0, 7); g.fill(); }
}));

// Asphalt with aggregate, patches and hairline cracks, 512px = 4m
export const asphalt = () => once('asphalt', () => pair(512, 512, (g, b, w, h) => {
  const img = g.createImageData(w, h); const d = img.data;
  const bimg = b.createImageData(w, h); const bd = bimg.data;
  const af = field(6, 11);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = sample(af, x / w, y / h);
    const speck = Math.random();
    let v = 78 + (n - 0.5) * 26 + (speck > 0.93 ? 30 : speck < 0.05 ? -16 : 0);
    const i = (y * w + x) * 4;
    d[i] = v; d[i + 1] = v + 1; d[i + 2] = v + 6; d[i + 3] = 255;
    const bv = 128 + (speck - 0.5) * 120; bd[i] = bd[i + 1] = bd[i + 2] = bv; bd[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); b.putImageData(bimg, 0, 0);
  // repair patches
  // cracks
  g.strokeStyle = 'rgba(30,30,36,.55)'; b.strokeStyle = '#303030'; g.lineWidth = b.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    let x = sr(0, w), y = sr(0, h); g.beginPath(); b.beginPath(); g.moveTo(x, y); b.moveTo(x, y);
    for (let k = 0; k < 14; k++) { x += sr(-14, 14); y += sr(-14, 14); g.lineTo(x, y); b.lineTo(x, y); }
    g.stroke(); b.stroke();
  }
}));

// Grass ground with clover patches and soil peeking through, 512px = 6m
export const lawn = () => once('lawn', () => pair(512, 512, (g, b, w, h) => {
  const lf1 = field(4, 21), lf2 = field(32, 23, 2);
  const img = g.createImageData(w, h); const d = img.data;
  const bimg = b.createImageData(w, h); const bd = bimg.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = sample(lf1, x / w, y / h);
    const n2 = sample(lf2, x / w, y / h);
    const blade = Math.random();
    const i = (y * w + x) * 4;
    const k = 0.82 + (n - 0.5) * 0.5 + (n2 - 0.5) * 0.25 + (blade - 0.5) * 0.18;
    d[i] = (100 + (n > 0.62 ? 12 : 0)) * k; d[i + 1] = 176 * k; d[i + 2] = (80 - (n > 0.62 ? 6 : 0)) * k; d[i + 3] = 255;
    const bv = 128 + (blade - 0.5) * 140; bd[i] = bd[i + 1] = bd[i + 2] = bv; bd[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); b.putImageData(bimg, 0, 0);
  // tiny flowers in the lawn
  for (let i = 0; i < 40; i++) { g.fillStyle = Math.random() < 0.7 ? 'rgba(255,255,255,.85)' : 'rgba(255,222,90,.9)'; g.beginPath(); g.arc(sr(0, w), sr(0, h), sr(1, 2.2), 0, 7); g.fill(); }
}));

// Light wood planks (decks, benches, interior floors), 512px = 3m
export const planks = (base = '#d8a878') => once('planks' + base, () => pair(512, 512, (g, b, w, h) => {
  const rows = 8, rh = h / rows;
  b.fillStyle = '#202020'; b.fillRect(0, 0, w, h);
  for (let r = 0; r < rows; r++) {
    let x = -sr(0, 200);
    while (x < w) {
      const len = sr(170, 300);
      g.fillStyle = hsl(base, sr(-0.06, 0.04), 0, sr(-0.01, 0.01)); g.fillRect(x, r * rh, len - 2, rh - 2);
      for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(110,60,25,${sr(0.03, 0.08)})`; g.fillRect(x, r * rh + sr(0, rh), len, sr(0.6, 1.6)); }
      b.fillStyle = '#b8b8b8'; b.fillRect(x, r * rh, len - 2, rh - 2);
      x += len;
    }
  }
  grain(g, w, h, 0.02, { freq: 32 });
}));

// Glass curtain wall / office windows used on far skyline towers.
export const officeWindows = (frame = '#dfe6ef', glassA = '#7fa6c9', glassB = '#b7d3ea') => once('office' + frame + glassA, () => {
  const [c, g] = canvas(256, 256);
  g.fillStyle = frame; g.fillRect(0, 0, 256, 256);
  const fl = 8, col = 6;
  for (let y = 0; y < fl; y++) for (let x = 0; x < col; x++) {
    const gr = g.createLinearGradient(0, y * 32, 0, y * 32 + 26);
    const lit = Math.random();
    gr.addColorStop(0, lit > 0.85 ? '#e9f3fb' : glassB); gr.addColorStop(1, glassA);
    g.fillStyle = gr; g.fillRect(x * (256 / col) + 3, y * 32 + 5, 256 / col - 6, 24);
    if (Math.random() < 0.25) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x * (256 / col) + 3, y * 32 + 5, 8, 24); }
  }
  return toTex(c);
});

// Fluffy cumulus for billboard clouds
export const cloudTex = () => once('cloud', () => {
  const [c, g] = canvas(256, 128);
  for (let i = 0; i < 26; i++) {
    const x = sr(50, 206), y = sr(52, 92) - Math.sin(((x - 50) / 156) * Math.PI) * 22, r = sr(18, 34);
    const gr = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.6, 'rgba(250,246,255,.6)'); gr.addColorStop(1, 'rgba(235,235,250,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // flat, slightly shaded bottom
  const sh = g.createLinearGradient(0, 70, 0, 110); sh.addColorStop(0, 'rgba(200,205,230,0)'); sh.addColorStop(1, 'rgba(200,205,230,.35)');
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = sh; g.fillRect(0, 0, 256, 128);
  const t = toTex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
});

// Soft dark blob used as fake contact shadow / ambient occlusion
export const aoTex = () => once('ao', () => {
  const [c, g] = canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.5, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = toTex(c, { srgb: false }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
});
// Linear falloff strip (for AO along building bases)
export const aoStrip = () => once('aostrip', () => {
  const [c, g] = canvas(4, 64);
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = toTex(c, { srgb: false }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
});

// Painted poster / billboard art
export function posterTex(title, sub, { bg = ['#ff8fc8', '#b38cff'], fg = '#ffffff', w = 256, h = 384 } = {}) {
  return once('poster' + title + sub + bg, () => {
    const [c, g] = canvas(w, h);
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // stylised dress silhouette
    g.fillStyle = 'rgba(255,255,255,.9)';
    const cx = w / 2, top = h * 0.2;
    g.beginPath(); g.arc(cx, top, w * 0.07, 0, 7); g.fill();
    g.beginPath(); g.moveTo(cx - w * 0.08, top + w * 0.1); g.lineTo(cx + w * 0.08, top + w * 0.1); g.lineTo(cx + w * 0.26, h * 0.62); g.lineTo(cx - w * 0.26, h * 0.62); g.closePath(); g.fill();
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(255,255,255,${sr(0.3, 0.9)})`; g.beginPath(); g.arc(sr(0, w), sr(0, h * 0.7), sr(1, 3), 0, 7); g.fill(); }
    g.fillStyle = fg; g.textAlign = 'center';
    g.font = `700 ${w * 0.13}px "Fredoka", system-ui, sans-serif`; g.fillText(title, cx, h * 0.76);
    g.font = `500 ${w * 0.065}px "Fredoka", system-ui, sans-serif`; g.globalAlpha = 0.9; g.fillText(sub, cx, h * 0.86);
    return toTex(c);
  });
}

// Simple text texture for street signs etc.
export function labelTex(text, { bg = '#2f7d4f', fg = '#ffffff', w = 512, h = 128, size = 72, border = '#ffffff' } = {}) {
  return once('label' + text + bg + fg, () => {
    const [c, g] = canvas(w, h);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 ${size}px "Fredoka", system-ui, sans-serif`; g.fillText(text, w / 2, h / 2 + 4);
    const t = toTex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
}

// Standard textured material with world-space UVs (see StaticBatcher worldUV).
const matCache = new Map();
export function surface(key, tex, { scale = 0.5, bumpScale = 1, roughness = 0.85, color = '#ffffff', ...rest } = {}) {
  const k = key + scale + bumpScale + roughness + color + JSON.stringify(rest);
  if (matCache.has(k)) return matCache.get(k);
  const m = new THREE.MeshStandardMaterial({ map: tex.map || tex, bumpMap: tex.bump, bumpScale, roughness, color, ...rest });
  m.userData.worldUV = scale;
  matCache.set(k, m);
  return m;
}

// Leafy canopy texture: overlapping leaves (light/dark) + matching bump.
export const leaves = () => once('leaves', () => pair(256, 256, (g, b, w, h) => {
  g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h);
  b.fillStyle = '#404040'; b.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    const x = sr(0, w), y = sr(0, h), a = sr(0, Math.PI * 2), l = sr(5, 9);
    const v = sr(150, 255) | 0;
    for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      g.save(); g.translate(x + ox, y + oy); g.rotate(a);
      g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, l, l * 0.5, 0, 0, 7); g.fill();
      g.restore();
      b.save(); b.translate(x + ox, y + oy); b.rotate(a);
      const gr = b.createRadialGradient(0, 0, 0, 0, 0, l); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#707070');
      b.fillStyle = gr; b.beginPath(); b.ellipse(0, 0, l, l * 0.5, 0, 0, 7); b.fill();
      b.restore();
    }
  }
}));

// Circular plaza: rings of granite setts radiating from the fountain, with bump.
export const plazaStone = () => once('plaza', () => pair(1024, 1024, (g, b, w, h) => {
  g.fillStyle = '#b9b1b4'; g.fillRect(0, 0, w, h);
  b.fillStyle = '#202020'; b.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;
  const ringW = 30;
  for (let r = 40, ring = 0; r < w / 2 + 40; r += ringW, ring++) {
    const n = Math.max(8, Math.round((2 * Math.PI * (r + ringW / 2)) / 46));
    const off = ring % 2 ? 0.5 : 0;
    for (let i = 0; i < n; i++) {
      const a0 = ((i + off) / n) * Math.PI * 2, a1 = ((i + off + 1) / n) * Math.PI * 2;
      const accent = ring % 6 === 3;
      const base = accent ? '#e9c9d2' : '#e8e3e4';
      for (const [ctx, fill] of [[g, hsl(base, sr(-0.05, 0.03), sr(-0.03, 0.03))], [b, `rgb(${190 + sr(-25, 25) | 0},${190 | 0},${190 | 0})`]]) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cx, cy, r + ringW - 2, a0 + 0.012, a1 - 0.012);
        ctx.arc(cx, cy, r + 2, a1 - 0.012, a0 + 0.012, true);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  grain(g, w, h, 0.04, { freq: 32 });
}, { repeat: 1 }));
