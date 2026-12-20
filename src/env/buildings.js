// Detailed town buildings: textured walls (painted brick, stucco, lap siding),
// framed windows with mullions and sills, shop fronts with display windows,
// cornices, rooftop units, porches, shutters, flower boxes and wall lamps.
import * as THREE from 'three';
import { rbox, mat, mesh, pick, rand, signTexture, canvasTex, shade } from '../util.js';
import { brick, stucco, siding, shingles, surface, aoStrip, posterTex } from './textures.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const glassMat = new THREE.MeshStandardMaterial({ color: '#41607d', metalness: 0.7, roughness: 0.06, envMapIntensity: 0.9 });
const metalDark = mat('#3b3a48', { roughness: 0.35, metalness: 0.75 });
const stoneBase = () => surface('stoneBase', stucco('#cfc6c9'), { scale: 0.6, roughness: 0.9, bumpScale: 2 });
const lampGlow = new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd890', emissiveIntensity: 1.1 });
const aoMat = new THREE.MeshBasicMaterial({ map: aoStrip(), transparent: true, depthWrite: false, color: '#000000', opacity: 1 });
aoMat.map = null; aoMat.alphaMap = aoStrip(); aoMat.color.set('#1c1426'); aoMat.opacity = 0.55;
aoMat.polygonOffset = true; aoMat.polygonOffsetFactor = -2;

// Warm shop interior seen through display windows
function interiorTex(tint) {
  return canvasTex(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, shade(tint, 0.12)); gr.addColorStop(1, shade(tint, -0.12));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // pendant lights
    for (let x = 30; x < w; x += 64) { const r = g.createRadialGradient(x, 18, 0, x, 18, 30); r.addColorStop(0, 'rgba(255,245,215,.95)'); r.addColorStop(1, 'rgba(255,245,215,0)'); g.fillStyle = r; g.fillRect(x - 30, 0, 60, 60); }
    // clothes rail with garments
    g.fillStyle = 'rgba(60,50,70,.6)'; g.fillRect(10, 52, w - 20, 3);
    for (let x = 18; x < w - 14; x += 13) { g.fillStyle = pick(['#ff8fc8', '#ffd23f', '#8fd8ff', '#b38cff', '#ffffff', '#3cc9a3', '#ff8a5b']); g.beginPath(); g.moveTo(x, 56); g.lineTo(x + 9, 56); g.lineTo(x + 11, 92); g.lineTo(x - 2, 92); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h - 22, w, 22);
  }, { repeat: 1 });
}

// Roof UVs in local space so shingle rows run along the ridge.
function roofUV(geo, scale = 0.5) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) * scale, (Math.abs(p.getX(i)) * 0.55 + p.getY(i)) * scale * 1.15);
  return geo;
}

function wallMat(style, color) {
  if (style === 'brick') return surface('brick' + color, brick(color, '#f3ede6'), { scale: 0.5, roughness: 0.9, bumpScale: 3 });
  if (style === 'siding') return surface('siding' + color, siding(color), { scale: 0.5, roughness: 0.8, bumpScale: 2.5 });
  return surface('stucco' + color, stucco(color), { scale: 0.35, roughness: 0.92, bumpScale: 1.5 });
}

// A window: frame, recessed reflective glass, mullions, sill, optional shutters/flower box.
function windowUnit(g, x, y, z, { w = 1.4, h = 1.6, trim, shutters, flowers, lintel }) {
  for (const s of [-1, 1]) {
    g.add(mesh(box(0.13, h + 0.24, 0.14), trim, x + s * (w / 2 + 0.05), y, z + 0.04));
    g.add(mesh(box(w + 0.24, 0.13, 0.14), trim, x, y + s * (h / 2 + 0.05), z + 0.04));
  }
  g.add(mesh(box(w, h, 0.04), glassMat, x, y, z + 0.0, { cast: false }));
  g.add(mesh(box(0.07, h, 0.1), trim, x, y, z + 0.06));
  g.add(mesh(box(w, 0.07, 0.1), trim, x, y + h * 0.12, z + 0.06));
  g.add(mesh(box(w + 0.45, 0.1, 0.3), trim, x, y - h / 2 - 0.13, z + 0.12));
  if (lintel) g.add(mesh(box(w + 0.45, 0.18, 0.16), lintel, x, y + h / 2 + 0.2, z + 0.06));
  if (shutters) for (const s of [-1, 1]) {
    g.add(mesh(box(w * 0.42, h + 0.1, 0.06), shutters, x + s * (w / 2 + w * 0.26), y, z + 0.05));
    for (let k = -3; k <= 3; k++) g.add(mesh(box(w * 0.36, 0.035, 0.03), shutters, x + s * (w / 2 + w * 0.26), y + k * h * 0.12, z + 0.09));
  }
  if (flowers) {
    g.add(mesh(box(w + 0.2, 0.3, 0.32), flowers.box, x, y - h / 2 - 0.36, z + 0.26));
    for (let i = 0; i < 7; i++) g.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), i % 2 ? flowers.leaf : pick(flowers.petals), x - w / 2 + 0.1 + (i / 6) * w, y - h / 2 - 0.14 + rand(0, 0.08), z + 0.26 + rand(-0.06, 0.06), { cast: false }));
  }
}

function wallLamp(g, x, y, z) {
  g.add(mesh(box(0.14, 0.3, 0.08), metalDark, x, y, z + 0.04));
  g.add(mesh(box(0.05, 0.05, 0.22), metalDark, x, y + 0.08, z + 0.15));
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.26, 10), lampGlow, x, y - 0.02, z + 0.27, { cast: false }));
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.14, 0.08, 10), metalDark, x, y + 0.14, z + 0.27));
}

function ac(g, x, y, z) {
  const m = mat('#d9dbe2', { roughness: 0.5, metalness: 0.4 });
  g.add(mesh(box(1.3, 0.8, 0.9), m, x, y + 0.4, z));
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16), metalDark, x, y + 0.82, z));
}

export function makeBuilding(town, opts) {
  const { x, z, w, d, color, roof = 'flat', rot = 0, sign, signColor = '#ffffff', signInk = '#2b2140', awning, trim = '#ffffff', door = '#ffffff', windows = true, landmark, style } = opts;
  let { h } = opts;
  const house = roof !== 'flat';
  const shop = !house;
  if (shop && sign && opts.signAt !== 'top') h = Math.max(h, 7.6);
  const wallStyle = style || (house ? 'siding' : 'brick');
  const g = new THREE.Group();
  const body = wallMat(wallStyle, color);
  const trimM = mat(trim, { roughness: 0.55 });
  const accent = mat(door, { roughness: 0.45 });
  const keep = [];

  // walls on a stone plinth
  g.add(mesh(box(w, h, d), body, 0, h / 2, 0));
  g.add(mesh(box(w + 0.24, 0.6, d + 0.24), stoneBase(), 0, 0.3, 0));
  // corner pilasters + downspouts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(box(0.34, h, 0.34), trimM, sx * (w / 2 + 0.02), h / 2, sz * (d / 2 + 0.02)));
  for (const sx of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, h - 0.3, 8), mat('#e6e3ea', { roughness: 0.4, metalness: 0.5 }), sx * (w / 2 - 0.35), h / 2, d / 2 + 0.12));

  if (!house) {
    // cornice: stepped band + dentils + parapet cap
    g.add(mesh(box(w + 0.5, 0.35, d + 0.5), trimM, 0, h - 0.05, 0));
    g.add(mesh(box(w + 0.8, 0.22, d + 0.8), trimM, 0, h + 0.22, 0));
    g.add(mesh(box(w + 0.3, 0.5, d + 0.3), body, 0, h + 0.55, 0));
    g.add(mesh(box(w + 0.6, 0.14, d + 0.6), trimM, 0, h + 0.85, 0));
    for (let i = -w / 2 + 0.3; i <= w / 2 - 0.3; i += 0.45) g.add(mesh(box(0.18, 0.16, 0.12), trimM, i, h - 0.3, d / 2 + 0.28));
    // roof deck with units
    g.add(mesh(box(w - 0.2, 0.1, d - 0.2), mat('#8d8893', { roughness: 0.95 }), 0, h + 0.36, 0));
    ac(g, -w * 0.25, h + 0.4, -d * 0.2); ac(g, w * 0.2, h + 0.4, -d * 0.25);
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 10), mat('#bfc1c8', { metalness: 0.6, roughness: 0.3 }), w * 0.35, h + 0.9, d * 0.1));
  } else {
    // gable roof with shingles, fascia boards and a chimney
    const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.6, 0); shape.lineTo(0, h * 0.55); shape.lineTo(w / 2 + 0.6, 0); shape.lineTo(-w / 2 - 0.6, 0);
    const rg = new THREE.ExtrudeGeometry(shape, { depth: d + 1, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
    rg.translate(0, 0, -(d + 1) / 2);
    roofUV(rg, 0.5);
    g.add(mesh(rg, new THREE.MeshStandardMaterial({ map: shingles(roof).map, bumpMap: shingles(roof).bump, bumpScale: 3, roughness: 0.85 }), 0, h - 0.1, 0));
    // gable fill (triangle of wall above the eaves)
    const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(0, h * 0.5); tri.lineTo(w / 2, 0); tri.lineTo(-w / 2, 0);
    const tg = new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }); tg.translate(0, 0, -d / 2);
    g.add(mesh(tg, body, 0, h - 0.1, 0));
    // round attic window in the gable
    const att = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 24), trimM, 0, h + h * 0.18, d / 2 + 0.02); att.rotation.x = Math.PI / 2; g.add(att);
    const attg = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.13, 24), glassMat, 0, h + h * 0.18, d / 2 + 0.04, { cast: false }); attg.rotation.x = Math.PI / 2; g.add(attg);
    g.add(mesh(box(0.8, 1.6, 0.8), brick('#b5675a', '#e9ded5') && surface('chim', brick('#b5675a', '#e9ded5'), { scale: 0.5, bumpScale: 3 }), w * 0.25, h + h * 0.35, -d * 0.15));
    g.add(mesh(box(0.95, 0.16, 0.95), trimM, w * 0.25, h + h * 0.35 + 0.85, -d * 0.15));
    // eaves trim
    g.add(mesh(box(w + 0.3, 0.25, d + 0.3), trimM, 0, h - 0.05, 0));
  }

  // ----- front -----
  const fz = d / 2;
  const fl = { box: mat(shade(door, -0.05), { roughness: 0.6 }), leaf: mat('#4f9a4a', { roughness: 0.8 }), petals: [mat('#ff6fae', { roughness: 0.6 }), mat('#ffd23f', { roughness: 0.6 }), mat('#ffffff', { roughness: 0.6 }), mat('#b38cff', { roughness: 0.6 })] };
  const shutM = mat(shade(door, -0.08), { roughness: 0.55 });
  if (windows) {
    if (house) {
      const cols = Math.max(2, Math.floor(w / 3));
      for (let c = 0; c < cols; c++) {
        const wx = -w / 2 + (w / cols) * (c + 0.5);
        if (Math.abs(wx) < 1.8) continue;
        windowUnit(g, wx, 2.3, fz, { w: 1.3, h: 1.5, trim: trimM, shutters: shutM, flowers: fl });
      }
    } else {
      // upper-floor windows
      const top = opts.signAt === 'top' ? h - 2.6 : h - 0.6;
      const cols = Math.max(1, Math.floor(w / 2.8));
      for (let y = 5.9; y + 0.8 < top; y += 2.6) for (let c = 0; c < cols; c++) {
        const wx = -w / 2 + (w / cols) * (c + 0.5);
        windowUnit(g, wx, y, fz, { w: 1.3, h: 1.6, trim: trimM, lintel: trimM, flowers: c % 2 ? null : fl });
      }
    }
    // side windows
    for (const s of [-1, 1]) {
      const n = Math.floor(d / 3.2);
      for (let i = 0; i < n; i++) {
        const wz = -d / 2 + (d / n) * (i + 0.5);
        const wg = new THREE.Group(); wg.position.set(s * (w / 2), 0, wz); wg.rotation.y = s * Math.PI / 2;
        windowUnit(wg, 0, house ? 2.3 : 2.2, 0, { w: 1.2, h: 1.4, trim: trimM });
        if (!house && h > 7) windowUnit(wg, 0, 5.4, 0, { w: 1.2, h: 1.4, trim: trimM });
        g.add(wg);
      }
    }
  }

  // door: frame, panelled door with a glass light, step, handle, lamps
  const dw = shop ? 2.0 : 1.4, dh = shop ? 2.8 : 2.5;
  g.add(mesh(box(dw + 0.4, dh + 0.3, 0.2), trimM, 0, 0.6 + dh / 2, fz + 0.02));
  g.add(mesh(box(dw, dh, 0.1), shop ? glassMat : accent, 0, 0.6 + dh / 2 - 0.05, fz + 0.06));
  if (shop) { // glass door with metal frame and push bar
    g.add(mesh(box(0.08, dh, 0.14), accent, 0, 0.6 + dh / 2 - 0.05, fz + 0.08));
    for (const sx of [-1, 1]) g.add(mesh(box(0.08, dh, 0.14), accent, sx * dw / 2, 0.6 + dh / 2 - 0.05, fz + 0.08));
    g.add(mesh(box(dw, 0.1, 0.14), accent, 0, 0.6 + dh - 0.05, fz + 0.08));
    g.add(mesh(box(dw, 0.3, 0.14), accent, 0, 0.75, fz + 0.08));
    g.add(mesh(box(dw * 0.8, 0.06, 0.1), mat('#e9e6ef', { metalness: 0.9, roughness: 0.2 }), 0, 1.6, fz + 0.2));
  } else {
    for (const py of [1.3, 2.3]) g.add(mesh(box(dw * 0.7, 0.7, 0.06), mat(shade(door, -0.06), { roughness: 0.4 }), 0, py, fz + 0.12));
    g.add(mesh(box(dw * 0.5, 0.35, 0.05), glassMat, 0, 2.75, fz + 0.13, { cast: false }));
    g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), mat('#f1c24b', { metalness: 0.9, roughness: 0.25 }), 0.5, 1.7, fz + 0.18));
  }
  for (let i = 0; i < 3; i++) g.add(mesh(box(dw + 1.4 - i * 0.3, 0.2, 1.4 - i * 0.35), stoneBase(), 0, 0.1 + i * 0.2, fz + 0.75 - i * 0.18));
  for (const sx of [-1, 1]) wallLamp(g, sx * (dw / 2 + 0.55), 0.6 + dh * 0.75, fz);

  if (shop && !opts.posters) {
    // display windows either side of the door, with a lit interior behind
    const interior = new THREE.MeshBasicMaterial({ map: interiorTex(opts.interior || '#f6e6dc'), color: '#e8e2e0' });
    const ww = Math.min(4, (w - dw - 2.2) / 2);
    for (const sx of [-1, 1]) {
      const cx = sx * (dw / 2 + 0.5 + ww / 2);
      for (const fx of [-1, 1]) g.add(mesh(box(0.16, 2.9, 0.18), accent, cx + fx * (ww / 2 + 0.07), 2.15, fz + 0.03));
      g.add(mesh(box(ww + 0.3, 0.16, 0.18), accent, cx, 3.52, fz + 0.03));
      g.add(mesh(new THREE.PlaneGeometry(ww, 2.5), interior, cx, 2.2, fz + 0.06, { cast: false }));
      const gl = mesh(new THREE.PlaneGeometry(ww, 2.5), new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.22, envMapIntensity: 2 }), cx, 2.2, fz + 0.12, { cast: false });
      keep.push(gl); g.add(gl);
      for (let k = 1; k < 3; k++) g.add(mesh(box(0.06, 2.5, 0.1), accent, cx - ww / 2 + (ww / 3) * k, 2.2, fz + 0.14));
      g.add(mesh(box(ww + 0.4, 0.14, 0.4), trimM, cx, 0.68, fz + 0.2));
    }
  }
  if (shop && opts.signAt !== 'top') {
    // fascia band (sign sits on it)
    g.add(mesh(box(w - 0.4, 1.4, 0.24), trimM, 0, 4.25, fz + 0.06));
  }
  if (house) {
    // porch: little roof on posts over the door
    g.add(mesh(box(dw + 1.8, 0.16, 1.6), trimM, 0, 3.35, fz + 0.75));
    for (const sx of [-1, 1]) g.add(mesh(box(0.14, 2.7, 0.14), trimM, sx * (dw / 2 + 0.75), 1.95, fz + 1.45));
    g.add(mesh(box(0.5, 0.35, 0.05), mat('#ffffff'), -0.95, 2.95, fz + 0.12));
  }

  if (awning) {
    const am = new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (gg, cw, ch) => { for (let i = 0; i < 10; i++) { gg.fillStyle = i % 2 ? awning[1] : awning[0]; gg.fillRect((i * cw) / 10, 0, cw / 10 + 1, ch); } gg.fillStyle = 'rgba(0,0,0,.08)'; gg.fillRect(0, ch - 8, cw, 8); }), roughness: 0.85, side: THREE.DoubleSide });
    const aw = shop ? w - 1.2 : 3.4;
    const a = new THREE.Group(); a.position.set(0, shop ? 3.45 : 3.5, fz + 0.1);
    const slope = mesh(new THREE.PlaneGeometry(aw, 1.6), am, 0, -0.35, 0.65); slope.rotation.x = -1.0; a.add(slope);
    const val = new THREE.PlaneGeometry(aw, 0.35, 20, 1); const vp = val.attributes.position;
    for (let i = 0; i < vp.count; i++) if (vp.getY(i) < 0) vp.setY(i, vp.getY(i) - Math.abs(Math.sin(vp.getX(i) * 4)) * 0.12);
    a.add(mesh(val, am, 0, -0.85, 1.32));
    for (const sx of [-1, 1]) { const arm = mesh(box(0.04, 0.04, 1.4), metalDark, sx * (aw / 2 - 0.1), -0.4, 0.65); arm.rotation.x = 0.55; a.add(arm); }
    g.add(a);
  }

  let signFace;
  if (sign) {
    const tex = signTexture(sign, { bg: signColor, fg: signInk });
    const sm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.18 });
    const top = opts.signAt === 'top' || house;
    const sw = top ? Math.min(w - 1, 9) : Math.min(w - 2, 6.4);
    const sh2 = top ? 2.2 : 1.6;
    const sy = top ? h - 1.2 : 4.3;
    g.add(mesh(rbox(sw, sh2, 0.25, 0.1), mat(signColor === '#ffffff' ? trim : signColor, { roughness: 0.4 }), 0, sy, fz + 0.24));
    signFace = mesh(new THREE.PlaneGeometry(sw - 0.24, sh2 - 0.24), sm, 0, sy, fz + 0.38, { cast: false });
    keep.push(signFace); g.add(signFace);
    // little gooseneck lights over the sign
    for (const sx of [-0.33, 0, 0.33]) {
      const arm = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), metalDark, sx * sw, sy + sh2 / 2 + 0.1, fz + 0.6); arm.rotation.x = 1.1; g.add(arm);
      g.add(mesh(new THREE.ConeGeometry(0.12, 0.2, 10), metalDark, sx * sw, sy + sh2 / 2 + 0.2, fz + 0.92));
    }
  }
  if (opts.posters) for (const [sx, p] of [[-1, opts.posters[0]], [1, opts.posters[1]]]) {
    const px = sx * (dw / 2 + 1.8);
    g.add(mesh(box(1.5, 2.2, 0.16), mat('#ffd23f', { metalness: 0.7, roughness: 0.3 }), px, 2.1, fz + 0.04));
    const pm = new THREE.MeshStandardMaterial({ map: posterTex(p[0], p[1], { bg: p[2] }), emissive: '#ffffff', emissiveMap: posterTex(p[0], p[1], { bg: p[2] }), emissiveIntensity: 0.35, roughness: 0.3 });
    const pf = mesh(new THREE.PlaneGeometry(1.3, 1.95), pm, px, 2.1, fz + 0.13, { cast: false }); keep.push(pf); g.add(pf);
  }

  // soft contact shadow along the base of the walls
  const aoW = new THREE.PlaneGeometry(1, 1.4);
  for (const [px, pz, len, ry] of [[0, fz, w, 0], [0, -fz, w, Math.PI], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, -Math.PI / 2]]) {
    const s = new THREE.Mesh(aoW, aoMat); s.rotation.set(-Math.PI / 2, 0, ry); s.scale.x = len + 1.2;
    s.position.set(px + Math.sin(ry) * 0.82, 0.035, pz + Math.cos(ry) * 0.82);
    s.castShadow = false; s.receiveShadow = false; g.add(s);
  }

  g.position.set(x, 0, z); g.rotation.y = rot;
  town.scene.add(g);
  g.updateMatrixWorld(true);
  g.traverse((m) => { if (m.isMesh && !keep.includes(m)) town.batch.addMesh(m); });
  for (const m of [...g.children]) if (!keep.includes(m)) g.remove(m);
  if (signFace) { town.signs = town.signs || []; town.signs.push(signFace); }
  if (landmark) { const l = landmark(); l.position.set(0, h + (house ? 0.3 : 0.95), 0); g.add(l); }
  const sw = Math.abs(Math.cos(rot)) * w + Math.abs(Math.sin(rot)) * d;
  const sd = Math.abs(Math.sin(rot)) * w + Math.abs(Math.cos(rot)) * d;
  town.box(x - sw / 2 - 0.2, x + sw / 2 + 0.2, z - sd / 2 - 0.2, z + sd / 2 + 0.2);
  const front = new THREE.Vector3(Math.sin(rot), 0, Math.cos(rot));
  return { door: new THREE.Vector3(x, 0, z).addScaledVector(front, d / 2 + 1.6), group: g, front, h };
}
