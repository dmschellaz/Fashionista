// Ground, streets and the city around the play area: lawn, asphalt with lane
// markings, paver sidewalks with granite curbs, manholes and drains, and a
// skyline of apartment blocks and glass towers past the hedge.
import * as THREE from 'three';
import { rbox, mat, mesh } from '../util.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leaves, lawn, asphalt, pavers, stucco, surface, officeWindows, srand, sr, aoTex } from './textures.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);

export function buildGround(town) {
  const B = town.batch;
  const s = town.scene;
  // lawn everywhere
  const lt = lawn();
  for (const t of [lt.map, lt.bump]) t.repeat.set(400 / 6, 400 / 6);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: lt.map, bumpMap: lt.bump, bumpScale: 1.2, roughness: 0.95, color: '#f4fff0' }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true;
  s.add(g);

  const road = surface('asphalt', asphalt(), { scale: 0.25, roughness: 0.8, bumpScale: 1.2 });
  const walk = surface('pavers', pavers(), { scale: 0.5, roughness: 0.85, bumpScale: 2 });
  const curb = surface('curb', stucco('#c9c4c8'), { scale: 0.5, roughness: 0.75, bumpScale: 1 });
  const paint = mat('#f7f5ee', { roughness: 0.6 });
  const yellow = mat('#f2c230', { roughness: 0.6 });
  const L = 132; // streets run on past the hedge into the wider city
  for (const sgn of [-1, 1]) {
    const mid = sgn * (9.5 + (L - 9.5) / 2), len = L - 9.5;
    B.addMesh(mesh(flat(len, 8), road, mid, 0.02, 0, { cast: false }));
    B.addMesh(mesh(flat(8, len), road, 0, 0.02, mid, { cast: false }));
    for (const side of [-1, 1]) {
      // sidewalks + curbs
      B.addMesh(mesh(box(len, 0.25, 2.6), walk, mid, 0.1, side * 5.3, { cast: false }));
      B.addMesh(mesh(box(2.6, 0.25, len), walk, side * 5.3, 0.1, mid, { cast: false }));
      B.addMesh(mesh(box(len, 0.3, 0.32), curb, mid, 0.12, side * 4.05, { cast: false }));
      B.addMesh(mesh(box(0.32, 0.3, len), curb, side * 4.05, 0.12, mid, { cast: false }));
      // solid edge lines
      B.addMesh(mesh(flat(len, 0.14), paint, mid, 0.035, side * 3.55, { cast: false }));
      B.addMesh(mesh(flat(0.14, len), paint, side * 3.55, 0.035, mid, { cast: false }));
    }
    // dashed yellow centre line
    for (let k = 12.5; k < L; k += 3) {
      B.addMesh(mesh(flat(1.6, 0.14), yellow, sgn * k, 0.036, 0, { cast: false }));
      B.addMesh(mesh(flat(0.14, 1.6), yellow, 0, 0.036, sgn * k, { cast: false }));
    }
    // stop lines before the crosswalks
    B.addMesh(mesh(flat(0.4, 3.6), paint, sgn * 13.6, 0.036, -sgn * 1.9, { cast: false }));
    B.addMesh(mesh(flat(3.6, 0.4), paint, sgn * 1.9, 0.036, sgn * 13.6, { cast: false }));
  }
  // crosswalk stripes
  const zebra = mat('#fbfaf6', { roughness: 0.65 });
  for (const [x, z, rot] of [[11, 0, 0], [-11, 0, 0], [0, 11, 1], [0, -11, 1]]) for (let i = -3; i <= 3; i++) {
    B.addMesh(mesh(flat(rot ? 0.55 : 1.8, rot ? 1.8 : 0.55), zebra, x + (rot ? i * 1.05 : 0), 0.037, z + (rot ? 0 : i * 1.05), { cast: false }));
  }
  // manholes + storm drains
  const iron = mat('#4a4650', { roughness: 0.55, metalness: 0.7 });
  const ironRim = mat('#625d68', { roughness: 0.45, metalness: 0.7 });
  for (const [x, z] of [[20, 1.5], [-34, -1.5], [1.5, -22], [-1.5, 36], [40, -1.5], [-1.5, -42]]) {
    B.addMesh(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 20), ironRim, x, 0.03, z, { cast: false }));
    B.addMesh(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.045, 20), iron, x, 0.035, z, { cast: false }));
    for (let k = -2; k <= 2; k++) B.addMesh(mesh(box(0.6 - Math.abs(k) * 0.12, 0.02, 0.04), ironRim, x, 0.06, z + k * 0.12, { cast: false }));
  }
  for (const sgn of [-1, 1]) for (const side of [-1, 1]) for (const k of [18, 34]) {
    for (const [x, z, horiz] of [[sgn * k, side * 3.7, true], [side * 3.7, sgn * k, false]]) {
      B.addMesh(mesh(box(horiz ? 0.9 : 0.45, 0.03, horiz ? 0.45 : 0.9), iron, x, 0.03, z, { cast: false }));
      for (let i = -3; i <= 3; i++) B.addMesh(mesh(box(horiz ? 0.04 : 0.4, 0.035, horiz ? 0.4 : 0.04), ironRim, x + (horiz ? i * 0.11 : 0), 0.035, z + (horiz ? 0 : i * 0.11), { cast: false }));
    }
  }

  // world edge: a low stone wall with a leafy hedge, gaps where the streets leave town
  const stone = surface('wallstone', stucco('#d8d0cf'), { scale: 0.6, roughness: 0.9, bumpScale: 2 });
  const hedge = foliageMat('#4f9f4f');
  for (const sgn of [-1, 1]) {
    for (let i = -48; i <= 48; i += 4) {
      if (Math.abs(i) < 7) continue;
      for (const [x, z, horiz] of [[i, sgn * 50, true], [sgn * 50, i, false]]) {
        B.addMesh(mesh(box(horiz ? 4 : 0.9, 0.6, horiz ? 0.9 : 4), stone, x, 0.3, z));
        B.addMesh(mesh(lumpy(horiz ? 2.2 : 0.75, 0.85, horiz ? 0.75 : 2.2, 2, i * 7 + sgn), hedge, x, 1.25, z));
      }
    }
  }
  town.box(-60, 60, 49, 60); town.box(-60, 60, -60, -49); town.box(49, 60, -60, 60); town.box(-60, -49, -60, 60);
  // close the street openings with planters so she stays in town
  for (const sgn of [-1, 1]) {
    for (const [x, z] of [[sgn * 50.5, 0], [0, sgn * 50.5]]) {
      for (let k = -2; k <= 2; k++) {
        const px = x === 0 ? k * 1.5 : x, pz = x === 0 ? z : k * 1.5;
        B.addMesh(mesh(new THREE.CylinderGeometry(0.3, 0.34, 1, 14), mat('#e9e4ea', { roughness: 0.5 }), px, 0.5, pz));
        B.addMesh(mesh(new THREE.SphereGeometry(0.31, 14, 8), mat('#ffd23f', { roughness: 0.5 }), px, 1, pz));
      }
    }
  }
  buildSkyline(town);
}

// Organic, lumpy blob for foliage (noise-displaced icosphere, vertex-coloured AO).
export function lumpy(sx, sy, sz, detail = 2, seed = 0, ao = true) {
  let geo = new THREE.IcosahedronGeometry(1, detail);
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 5.1 + seed) * Math.sin(y * 4.3 + seed * 1.7) * Math.sin(z * 5.7 + seed * 0.3) * 0.18 + Math.sin(x * 11 + y * 9 + seed) * 0.05;
    const k = 1 + n;
    p.setXYZ(i, x * sx * k, y * sy * k, z * sz * k);
    // darker underneath and in the crevices, sunlit on top
    const v = ao ? THREE.MathUtils.clamp(0.7 + y * 0.3 + n * 1.2, 0.5, 1.15) : 1;
    col[i * 3] = v; col[i * 3 + 1] = v; col[i * 3 + 2] = v * 0.98;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  // spherical UVs so the leaf texture wraps the clump
  const uv = new Float32Array(p.count * 2);
  const wrap = Math.max(1, Math.round(2 * Math.max(sx, sz)));
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / sx, y = p.getY(i) / sy, z = p.getZ(i) / sz; uv[i * 2] = (Math.atan2(z, x) / Math.PI + 1) * wrap; uv[i * 2 + 1] = (Math.asin(THREE.MathUtils.clamp(y / Math.hypot(x, y, z), -1, 1)) / Math.PI + 0.5) * 2 * sy; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
const fcache = new Map();
export function foliageMat(color) {
  if (!fcache.has(color)) { const t = leaves(); fcache.set(color, new THREE.MeshStandardMaterial({ color, map: t.map, bumpMap: t.bump, bumpScale: 4, roughness: 0.8, vertexColors: true })); }
  return fcache.get(color);
}

// Apartment facade: rows of windows with little balconies, warm stucco.
function apartmentTex(wall) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = wall; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) {
    const px = x * 42.6 + 10, py = y * 32 + 6;
    g.fillStyle = '#ffffff'; g.fillRect(px - 2, py - 2, 26, 22);
    const gr = g.createLinearGradient(0, py, 0, py + 18); gr.addColorStop(0, '#a9c8e4'); gr.addColorStop(1, '#5f7f9f');
    g.fillStyle = gr; g.fillRect(px, py, 22, 18);
    if ((x + y) % 3 === 0) { g.fillStyle = 'rgba(60,60,80,.45)'; g.fillRect(px - 4, py + 16, 30, 5); }
    if (Math.random() < 0.15) { g.fillStyle = 'rgba(255,240,200,.8)'; g.fillRect(px + 2, py + 2, 18, 14); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function buildSkyline(town) {
  const B = town.batch;
  const apt = ['#f2d6c9', '#e9e1f5', '#d7ebe6', '#f5e7c8', '#f3d1da'].map((c) => { const m = new THREE.MeshStandardMaterial({ map: apartmentTex(c), roughness: 0.85 }); m.userData.worldUV = 1 / 25; return m; });
  const glass = [['#dfe6ef', '#6d94b8', '#b2cde4'], ['#e8e2ef', '#8a86b8', '#c9c4e6'], ['#e2efec', '#5f9c9a', '#aed8d2']].map(([f, a, b]) => { const m = new THREE.MeshStandardMaterial({ map: officeWindows(f, a, b), roughness: 0.25, metalness: 0.35 }); m.userData.worldUV = 1 / 22; return m; });
  const roof = mat('#a8a2ad', { roughness: 0.9 });
  const cap = mat('#f4f1f4', { roughness: 0.6 });
  const step = 15;
  for (let gx = -135; gx <= 135; gx += step) for (let gz = -135; gz <= 135; gz += step) {
    const x = gx + sr(-2, 2), z = gz + sr(-2, 2);
    const ring = Math.max(Math.abs(x), Math.abs(z));
    if (ring < 64 || ring > 140) continue;
    if (Math.abs(x) < 13 || Math.abs(z) < 13) continue; // keep the streets open
    const far = (ring - 64) / 76;
    const tower = srand() < 0.15 + far * 0.55;
    const w = sr(8, 12), d = sr(8, 12);
    const h = tower ? sr(26, 48 + far * 40) : sr(9, 20);
    const m = tower ? glass[(srand() * glass.length) | 0] : apt[(srand() * apt.length) | 0];
    B.addMesh(mesh(box(w, h, d), m, x, h / 2, z, { cast: false, receive: false }));
    B.addMesh(mesh(box(w + 0.4, 0.5, d + 0.4), cap, x, h + 0.2, z, { cast: false, receive: false }));
    B.addMesh(mesh(box(w - 0.6, 0.1, d - 0.6), roof, x, h + 0.5, z, { cast: false, receive: false }));
    if (srand() < 0.5) B.addMesh(mesh(box(2.4, 1.6, 2), cap, x + sr(-2, 2), h + 1.2, z + sr(-2, 2), { cast: false, receive: false }));
    if (tower && srand() < 0.3) B.addMesh(mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 6), mat('#d8d8de', { metalness: 0.7, roughness: 0.3 }), x, h + 3.4, z, { cast: false, receive: false }));
  }
  // street trees along the avenues beyond the hedge
  for (const sgn of [-1, 1]) for (let k = 58; k < 130; k += 9) for (const side of [-1, 1]) {
    for (const [x, z] of [[sgn * k, side * 8], [side * 8, sgn * k]]) {
      B.addMesh(mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.4, 6), mat('#8a5a3c', { roughness: 0.9 }), x, 1.2, z, { cast: false }));
      B.addMesh(mesh(lumpy(1.6, 1.8, 1.6, 1, k + side), foliageMat('#5aa957'), x, 3.6, z, { cast: false }));
    }
  }
}

// Soft dark disc on the ground under props (fake ambient occlusion)
const aoMat = new THREE.MeshBasicMaterial({ color: '#1d1626', alphaMap: aoTex(), transparent: true, depthWrite: false, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
export function aoBlob(B, x, z, r, y = 0.04) {
  B.addMesh(mesh(flat(r * 2, r * 2), aoMat, x, y, z, { cast: false, receive: false }));
}
