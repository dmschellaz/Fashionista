import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ITEMS } from './data.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const damp = (a, b, lambda, dt) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-lambda * dt));

const boxCache = new Map();
export function rbox(w, h, d, r = 0.1, seg = 3) {
  const key = [w, h, d, r, seg].join();
  if (!boxCache.has(key)) boxCache.set(key, new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2)));
  return boxCache.get(key);
}

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts }));
  return matCache.get(key);
}

export function mesh(geo, material, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

// Box-projected UVs from world position, so brick, siding and paving keep the
// same real-world size on every wall they are merged onto. scale = repeats per metre.
export function worldUV(g, scale = 0.5) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ny > nx && ny > nz) uv.setXY(i, x * scale, z * scale);
    else if (nx > nz) uv.setXY(i, z * scale * Math.sign(n.getX(i) || 1), y * scale);
    else uv.setXY(i, x * -scale * Math.sign(n.getZ(i) || 1) * -1, y * scale);
  }
  uv.needsUpdate = true;
  return g;
}

// Collects many static meshes and merges them per material: far fewer draw calls on iPad.
export class StaticBatcher {
  constructor() { this.groups = new Map(); }
  add(geo, material, matrix, { cast = true, receive = true } = {}) {
    const key = material.uuid + cast + receive;
    if (!this.groups.has(key)) this.groups.set(key, { material, cast, receive, geos: [] });
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(matrix);
    const keep = material.vertexColors ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv'];
    for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
    if (material.vertexColors && !g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (material.userData.worldUV) worldUV(g, material.userData.worldUV);
    this.groups.get(key).geos.push(g);
  }
  addMesh(m) {
    m.updateMatrixWorld(true);
    this.add(m.geometry, m.material, m.matrixWorld, { cast: m.castShadow, receive: m.receiveShadow });
  }
  build(parent) {
    for (const { material, cast, receive, geos } of this.groups.values()) {
      const merged = mergeGeometries(geos, false);
      const m = new THREE.Mesh(merged, material);
      m.castShadow = cast;
      m.receiveShadow = receive;
      m.matrixAutoUpdate = false;
      parent.add(m);
    }
  }
}

// ---------- canvas textures ----------
export function canvasTex(w, h, draw, { repeat = 1, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}
function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.4, y - s, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.4, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}

const shade = (hex, amt) => {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, clamp(hsl.l + amt, 0, 1));
  return '#' + c.getHexString();
};
export { shade };

// A fabric swatch: base finish texture + drawn pattern in the trim colour.
const fabricCache = new Map();
export function fabricTexture(itemId, pattern = 'plain', ink = '#ffffff') {
  const key = itemId + pattern + ink;
  if (fabricCache.has(key)) return fabricCache.get(key);
  const it = ITEMS[itemId];
  const tex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = it.color; g.fillRect(0, 0, w, h);
    const f = it.finish;
    if (f === 'denim') {
      for (let i = -h; i < w; i += 4) { g.strokeStyle = i % 8 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,40,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); }
      g.strokeStyle = '#e8a64c'; g.setLineDash([8, 6]); g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20); g.setLineDash([]);
    } else if (f === 'paper') {
      g.fillStyle = '#5b5a57';
      for (let y = 14; y < h; y += 12) for (let x = 8; x < w - 10; x += rand(14, 40)) g.fillRect(x, y, rand(8, 30), 4);
      g.font = 'bold 26px Georgia'; g.fillText('NEWS', 70, 40);
    } else if (f === 'plastic' && itemId === 'bubble_wrap') {
      for (let y = 16; y < h; y += 32) for (let x = (y / 32) % 2 ? 32 : 16; x < w; x += 32) {
        const gr = g.createRadialGradient(x - 4, y - 4, 2, x, y, 13);
        gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(160,210,240,.25)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill();
      }
    } else if (f === 'natural' && itemId === 'leaves') {
      const cols = ['#ec8a34', '#d9542b', '#f2b23a', '#b9651f', '#8fb04b'];
      for (let i = 0; i < 60; i++) { g.fillStyle = pick(cols); g.save(); g.translate(rand(0, w), rand(0, h)); g.rotate(rand(0, 6)); g.beginPath(); g.ellipse(0, 0, 18, 9, 0, 0, 7); g.fill(); g.restore(); }
    } else if (f === 'lace') {
      g.strokeStyle = 'rgba(220,200,180,.9)'; g.lineWidth = 2;
      for (let y = 0; y <= h; y += 32) for (let x = 0; x <= w; x += 32) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.stroke(); g.beginPath(); g.arc(x + 16, y + 16, 5, 0, 7); g.stroke(); }
    } else if (f === 'sequin' ) {
      for (let y = 0; y < h; y += 10) for (let x = (y / 10) % 2 ? 5 : 0; x < w; x += 10) { g.fillStyle = shade(it.color, rand(-0.15, 0.25)); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    } else if (f === 'rainbow') {
      const cols = ['#ff5d6c', '#ff9f43', '#ffd23f', '#5fd68a', '#4fb3ff', '#a07bff'];
      cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * h) / cols.length, w, h / cols.length + 1); });
    } else if (f === 'galaxy') {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d1650'); gr.addColorStop(0.5, '#4b2a8f'); gr.addColorStop(1, '#162a6b');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${rand(0.3, 1)})`; g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(0.5, 2.2), 0, 7); g.fill(); }
    } else if (f === 'gingham') {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(229,72,77,.55)';
      for (let i = 0; i < w; i += 32) { g.fillRect(i, 0, 16, h); g.fillRect(0, i, w, 16); }
    } else if (f === 'gold') {
      for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,240,190,${rand(0, 0.35)})`; g.fillRect(rand(0, w), rand(0, h), 3, 3); }
    } else {
      // soft woven noise
      for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},.05)`; g.fillRect(rand(0, w), rand(0, h), 2, 2); }
    }
    // drawn pattern
    g.fillStyle = ink; g.strokeStyle = ink;
    if (pattern === 'dots') for (let y = 0; y <= h; y += 42) for (let x = (y / 42) % 2 ? 21 : 0; x <= w + 21; x += 42) { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }
    if (pattern === 'stripes') for (let x = 0; x < w; x += 42) g.fillRect(x, 0, 14, h);
    if (pattern === 'stars') for (let y = 21; y < h; y += 64) for (let x = (y / 64) % 2 ? 53 : 21; x < w + 30; x += 64) star(g, x, y, 14);
    if (pattern === 'hearts') for (let y = 28; y < h + 20; y += 64) for (let x = (y / 64) % 2 ? 53 : 21; x < w + 30; x += 64) heart(g, x, y, 13);
    if (pattern === 'checks') { g.globalAlpha = 0.45; for (let i = 0; i < w; i += 42) { g.fillRect(i, 0, 21, h); g.fillRect(0, i, w, 21); } g.globalAlpha = 1; }
  }, { repeat: 2 });
  fabricCache.set(key, tex);
  return tex;
}

// A 3D material for a piece of clothing made of itemId.
export function fabricMaterial(itemId, pattern, ink) {
  const it = ITEMS[itemId];
  const map = fabricTexture(itemId, pattern, ink);
  const base = { map, color: '#ffffff', roughness: 0.8, metalness: 0, side: THREE.DoubleSide };
  switch (it.finish) {
    case 'tulle': return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.6, transparent: true, opacity: 0.85, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.4 });
    case 'velvet': case 'galaxy': return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(shade(it.color, 0.35)), sheenRoughness: 0.3 });
    case 'silk': case 'rainbow': return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.35, sheen: 0.8, sheenColor: new THREE.Color('#ffffff'), clearcoat: 0.3 });
    case 'sequin': return new THREE.MeshStandardMaterial({ ...base, roughness: 0.25, metalness: 0.65 });
    case 'gold': return new THREE.MeshStandardMaterial({ ...base, roughness: 0.28, metalness: 0.9 });
    case 'plastic': return new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.9 });
    case 'paper': return new THREE.MeshStandardMaterial({ ...base, roughness: 0.95 });
    default: return new THREE.MeshStandardMaterial({ ...base });
  }
}

export function trimMaterial(itemId) {
  const it = ITEMS[itemId];
  const shiny = ['metal', 'sequin', 'pearl'].includes(it.finish);
  return new THREE.MeshStandardMaterial({ color: it.color, roughness: shiny ? 0.2 : 0.6, metalness: it.finish === 'metal' ? 0.85 : it.finish === 'sequin' ? 0.6 : 0 });
}

// Sign with text, painted to a texture.
export function signTexture(text, { bg = '#ffffff', fg = '#2b2140', w = 1024, h = 256, font = 'Fredoka', size = 140, sub } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 ${size}px "${font}", system-ui, sans-serif`;
    g.fillText(text, w / 2, sub ? h * 0.42 : h / 2 + 6);
    if (sub) { g.font = `500 ${size * 0.36}px "${font}", system-ui, sans-serif`; g.globalAlpha = 0.75; g.fillText(sub, w / 2, h * 0.8); }
  }, { repeat: 1 });
}

// CSS for a swatch in the UI that matches the 3D look.
export function swatchCss(itemId) {
  const it = ITEMS[itemId];
  const c = it.color;
  const map = {
    rainbow: 'linear-gradient(180deg,#ff5d6c,#ff9f43,#ffd23f,#5fd68a,#4fb3ff,#a07bff)',
    galaxy: 'radial-gradient(circle at 30% 30%,#fff 0 1px,transparent 2px),radial-gradient(circle at 70% 60%,#fff 0 1px,transparent 2px),linear-gradient(135deg,#1d1650,#4b2a8f,#162a6b)',
    gingham: 'repeating-linear-gradient(0deg,rgba(229,72,77,.55) 0 6px,transparent 6px 12px),repeating-linear-gradient(90deg,rgba(229,72,77,.55) 0 6px,#fff 6px 12px)',
    gold: 'linear-gradient(135deg,#b8862b,#ffe7a1 45%,#d9a43c 60%,#fff1c4)',
    metal: `linear-gradient(135deg,${shade(c, -0.15)},${shade(c, 0.3)} 50%,${shade(c, -0.05)})`,
    sequin: `radial-gradient(circle,${shade(c, 0.25)} 0 2px,transparent 3px) 0 0/7px 7px,${c}`,
    denim: `repeating-linear-gradient(45deg,rgba(255,255,255,.12) 0 2px,transparent 2px 5px),${c}`,
    paper: `repeating-linear-gradient(180deg,${c} 0 5px,#9b998f 5px 7px)`,
    leaves: '',
  };
  return map[it.finish] || (itemId === 'leaves' ? 'radial-gradient(circle at 30% 30%,#d9542b 0 25%,transparent 26%),radial-gradient(circle at 70% 70%,#f2b23a 0 25%,transparent 26%),#ec8a34' : `radial-gradient(circle at 35% 30%,${shade(c, 0.18)},${c} 60%,${shade(c, -0.12)})`);
}
