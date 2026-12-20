// Extra detail for the three indoor/stage scenes: a real working studio in
// the Workshop, a boutique fit-out in Button Box, and a fashion-week stage
// rig at the Starlight Runway. Each returns an update(dt, t) for small motion.
import * as THREE from 'three';
import { rbox, mat, mesh, pick, rand, canvasTex, signTexture } from '../util.js';
import { posterTex } from './textures.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
const steel = mat('#4a4858', { roughness: 0.35, metalness: 0.75 });
const chrome = mat('#dcdde3', { roughness: 0.15, metalness: 0.95 });
const brass = mat('#d4a84b', { roughness: 0.3, metalness: 0.9 });
const COLS = ['#ff6fae', '#ffd23f', '#4fb3ff', '#3cc9a3', '#b38cff', '#ff8a5b', '#ffffff', '#e5484d', '#8fe0c2', '#2b2370'];

// Modern pendant lamp hanging from the ceiling
function pendant(s, x, z, ceil, drop = 1.6, shade = '#ffffff') {
  s.add(mesh(cyl(0.008, 0.008, drop, 4), mat('#222222'), x, ceil - drop / 2, z, { cast: false }));
  s.add(mesh(new THREE.SphereGeometry(0.38, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: shade, roughness: 0.4, side: THREE.DoubleSide }), x, ceil - drop - 0.05, z, { cast: false }));
  s.add(mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshStandardMaterial({ color: '#fff6e0', emissive: '#ffe2a8', emissiveIntensity: 2.2 }), x, ceil - drop - 0.12, z, { cast: false }));
}

// A garment on a hanger (simple dress / top silhouette)
function garment(color, kind = 'dress') {
  const g = new THREE.Group();
  const fab = new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, sheen: 1, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide });
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 4, 10, Math.PI * 1.4), chrome); hook.position.y = 0.06; g.add(hook);
  const bar = new THREE.Mesh(cyl(0.012, 0.012, 0.42, 4), mat('#c98b5b')); bar.rotation.z = Math.PI / 2; g.add(bar);
  const pts = kind === 'dress' ? [[0.001, -0.02], [0.14, -0.04], [0.13, -0.3], [0.18, -0.5], [0.3, -0.95], [0.001, -0.95]] : [[0.001, -0.02], [0.18, -0.05], [0.17, -0.5], [0.001, -0.5]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 18), fab);
  body.scale.z = 0.35; body.castShadow = true; g.add(body);
  if (kind !== 'dress') for (const s of [-1, 1]) { const sl = new THREE.Mesh(cyl(0.05, 0.07, 0.25, 8), fab); sl.position.set(s * 0.2, -0.12, 0); sl.rotation.z = s * 0.6; g.add(sl); }
  return g;
}

function clothesRack(s, x, z, rot, n = 7) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  for (const sx of [-1, 1]) {
    g.add(mesh(cyl(0.025, 0.025, 1.75, 8), chrome, sx * 1.0, 0.95, 0));
    g.add(mesh(cyl(0.02, 0.02, 0.6, 6).rotateX(Math.PI / 2), chrome, sx * 1.0, 0.08, 0));
    for (const sz of [-0.28, 0.28]) g.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), mat('#2b2a33'), sx * 1.0, 0.04, sz));
  }
  const top = mesh(cyl(0.025, 0.025, 2.1, 8), chrome, 0, 1.8, 0); top.rotation.z = Math.PI / 2; g.add(top);
  for (let i = 0; i < n; i++) {
    const gm = garment(pick(COLS), Math.random() < 0.55 ? 'dress' : 'top');
    gm.position.set(-0.85 + (i / (n - 1)) * 1.7, 1.74, 0); gm.rotation.y = Math.PI / 2 + rand(-0.15, 0.15);
    g.add(gm);
  }
  s.add(g);
  return g;
}

function mannequin(s, x, z, rot, dress) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const skin = new THREE.MeshPhysicalMaterial({ color: '#f4efe9', roughness: 0.25, clearcoat: 0.6 });
  g.add(mesh(cyl(0.3, 0.34, 0.05, 24), brass, 0, 0.03, 0));
  g.add(mesh(cyl(0.025, 0.025, 1.0, 8), brass, 0, 0.55, 0));
  const fab = new THREE.MeshPhysicalMaterial({ color: dress, roughness: 0.6, sheen: 1, sheenColor: new THREE.Color('#ffffff') });
  g.add(mesh(new THREE.LatheGeometry([[0.001, 0.95], [0.34, 1.0], [0.26, 1.35], [0.2, 1.55], [0.24, 1.8], [0.15, 1.95], [0.001, 1.97]].map(([r, y]) => new THREE.Vector2(r, y)), 24), fab, 0, 0, 0));
  g.add(mesh(cyl(0.06, 0.07, 0.16, 10), skin, 0, 2.03, 0));
  g.add(mesh(new THREE.SphereGeometry(0.15, 18, 14).scale(0.85, 1.1, 0.9), skin, 0, 2.24, 0));
  for (const sx of [-1, 1]) { const a = mesh(new THREE.CapsuleGeometry(0.045, 0.6, 4, 8), skin, sx * 0.25, 1.55, 0); a.rotation.z = sx * 0.12; g.add(a); }
  // belt + bow
  g.add(mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 24).rotateX(Math.PI / 2), mat('#ffffff', { roughness: 0.4 }), 0, 1.55, 0));
  s.add(g);
  return g;
}

function plant(s, x, z, scale = 1) {
  const pot = new THREE.MeshPhysicalMaterial({ color: '#f2ece6', roughness: 0.35, clearcoat: 0.5 });
  s.add(mesh(cyl(0.38 * scale, 0.28 * scale, 0.7 * scale, 20), pot, x, 0.35 * scale, z));
  s.add(mesh(cyl(0.02, 0.025, 1.5 * scale, 6), mat('#6b5546'), x, 1.2 * scale, z));
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.bezierCurveTo(0.18, 0.1, 0.2, 0.4, 0, 0.55); leaf.bezierCurveTo(-0.2, 0.4, -0.18, 0.1, 0, 0);
  const lg = new THREE.ShapeGeometry(leaf, 6);
  const lm = new THREE.MeshStandardMaterial({ color: '#3f8f45', roughness: 0.6, side: THREE.DoubleSide });
  for (let i = 0; i < 16; i++) {
    const l = mesh(lg, lm, x, (0.9 + (i / 16) * 1.2) * scale, z);
    l.rotation.set(-0.9 + rand(-0.3, 0.3), (i * 2.4) % (Math.PI * 2), 0, 'YXZ');
    l.scale.setScalar(scale * rand(0.8, 1.15));
    s.add(l);
  }
}

function framedArt(s, x, y, z, rotY, w, h, draw) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
  g.add(mesh(box(w + 0.12, h + 0.12, 0.05), mat('#2b2a33', { roughness: 0.5 }), 0, 0, 0));
  g.add(mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(160, Math.round(160 * h / w), draw), roughness: 0.6 }), 0, 0, 0.03, { cast: false }));
  s.add(g);
}
const sketch = (col) => (g, w, h) => {
  g.fillStyle = '#fbf8f2'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#3a3550'; g.lineWidth = 2;
  const cx = w / 2;
  g.beginPath(); g.arc(cx, h * 0.18, w * 0.07, 0, 7); g.stroke();
  g.fillStyle = col; g.beginPath(); g.moveTo(cx - w * 0.1, h * 0.28); g.lineTo(cx + w * 0.1, h * 0.28); g.lineTo(cx + w * 0.3, h * 0.8); g.lineTo(cx - w * 0.3, h * 0.8); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(cx - w * 0.05, h * 0.8); g.lineTo(cx - w * 0.06, h * 0.95); g.moveTo(cx + w * 0.05, h * 0.8); g.lineTo(cx + w * 0.06, h * 0.95); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(cx + rand(-w * 0.2, w * 0.2), h * rand(0.4, 0.75), 3, 0, 7); g.fill(); }
};

// ---------------- Workshop ----------------
export function detailWorkshop(s) {
  const W = 18, D = 13, H = 7.5;
  // pendant lights
  for (const [x, z] of [[-6.5, -2.5], [-2.6, -2.5], [2.6, -2.5], [6.5, -2.5]]) pendant(s, x, z, H, 2.5, '#ffffff');
  // small framed sketches above the fabric shelf
  [-3.4, -2.3, -1.2, -0.1].forEach((x, i) => framedArt(s, x - 0.2, 4.25, -D / 2 + 0.05, 0, 0.55, 0.7, sketch(['#ff8fc8', '#8fd8ff', '#ffd23f', '#b38cff'][i])));
  // thread spool wall rack (back wall, left)
  const rack = new THREE.Group(); rack.position.set(-7.6, 3.1, -D / 2 + 0.08);
  rack.add(mesh(box(1.7, 1.9, 0.08), mat('#f2d2a9', { roughness: 0.6 }), 0, 0, 0));
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
    const px = -0.7 + c * 0.28, py = -0.75 + r * 0.38;
    rack.add(mesh(cyl(0.012, 0.012, 0.18, 4).rotateX(Math.PI / 2), mat('#c98b5b'), px, py, 0.1));
    rack.add(mesh(cyl(0.08, 0.08, 0.17, 14), new THREE.MeshPhysicalMaterial({ color: COLS[(r * 6 + c) % COLS.length], roughness: 0.55, sheen: 1 }), px, py + 0.1, 0.14));
    rack.add(mesh(cyl(0.095, 0.095, 0.02, 14), mat('#f2d2a9'), px, py + 0.19, 0.14));
  }
  s.add(rack);
  // pegboard with tools on the right wall
  const peg = new THREE.Group(); peg.position.set(W / 2 - 0.06, 3, -3.6); peg.rotation.y = -Math.PI / 2;
  peg.add(mesh(box(2.6, 1.6, 0.05), new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(256, 160, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9d4de'; for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) { g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); } }) }), 0, 0, 0));
  // scissors
  for (const [px, py, col] of [[-0.9, 0.3, '#ff6fae'], [-0.5, 0.3, '#4fb3ff']]) {
    for (const s2 of [-1, 1]) { const ring = mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 16), mat(col, { roughness: 0.4 }), px + s2 * 0.06, py - 0.1, 0.05); peg.add(ring); const bl = mesh(box(0.03, 0.4, 0.01), chrome, px + s2 * 0.02, py + 0.15, 0.05); bl.rotation.z = s2 * 0.1; peg.add(bl); }
  }
  // ruler, tape measure, pin cushion
  peg.add(mesh(box(0.08, 1.0, 0.02), mat('#f2c230'), 0.1, 0, 0.05));
  const tape = mesh(cyl(0.16, 0.16, 0.08, 18), mat('#e5484d', { roughness: 0.4 }), 0.55, 0.3, 0.07); tape.rotation.x = Math.PI / 2; peg.add(tape);
  peg.add(mesh(box(0.04, 0.7, 0.005), mat('#fff3c4'), 0.55, -0.15, 0.05));
  peg.add(mesh(new THREE.SphereGeometry(0.15, 14, 10).scale(1, 0.7, 1), mat('#ff5d6c', { roughness: 0.8 }), 1.0, -0.2, 0.12));
  for (let i = 0; i < 6; i++) peg.add(mesh(new THREE.SphereGeometry(0.025, 6, 4), mat(pick(COLS)), 1.0 + rand(-0.1, 0.1), -0.1 + rand(-0.03, 0.05), 0.12 + rand(-0.08, 0.08)));
  // hanging fabric swatches
  for (let i = 0; i < 4; i++) peg.add(mesh(box(0.25, 0.32, 0.01), new THREE.MeshPhysicalMaterial({ color: pick(COLS), roughness: 0.8, sheen: 1 }), -0.95 + i * 0.32, -0.45, 0.04));
  s.add(peg);
  // ironing board with iron
  const ib = new THREE.Group(); ib.position.set(7.9, 0, -0.3); ib.rotation.y = Math.PI / 2 + 0.2;
  const boardShape = new THREE.Shape(); boardShape.moveTo(-0.9, -0.2); boardShape.lineTo(0.6, -0.2); boardShape.quadraticCurveTo(1.0, 0, 0.6, 0.2); boardShape.lineTo(-0.9, 0.2); boardShape.closePath();
  const bg = new THREE.ExtrudeGeometry(boardShape, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2);
  ib.add(mesh(bg, new THREE.MeshStandardMaterial({ map: canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#bfe6ff'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (let y = 0; y < h; y += 12) for (let x = (y / 12) % 2 ? 6 : 0; x < w; x += 12) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } }), roughness: 0.9 }), 0, 1.0, 0));
  for (const s2 of [-1, 1]) { const leg = mesh(cyl(0.02, 0.02, 1.3, 6), chrome, 0, 0.5, 0); leg.rotation.x = s2 * 0.5; ib.add(leg); }
  const iron = new THREE.Group(); iron.position.set(0.4, 1.0, 0);
  iron.add(mesh(new THREE.ConeGeometry(0.12, 0.32, 3).rotateZ(Math.PI / 2).scale(1, 0.4, 1), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, clearcoat: 1 }), 0, 0.05, 0));
  iron.add(mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 12, Math.PI), mat('#3cc9a3'), 0, 0.1, 0));
  ib.add(iron);
  s.add(ib);
  // rolling rack of finished outfits
  clothesRack(s, -7.6, 3.6, Math.PI / 2 - 0.25, 6);
  // storage cubby with fabric bins under the window
  const cub = new THREE.Group(); cub.position.set(-8.5, 0, -1); cub.rotation.y = Math.PI / 2;
  cub.add(mesh(rbox(2.4, 1.2, 0.8, 0.04), mat('#ffffff', { roughness: 0.5 }), 0, 0.6, 0));
  for (let i = 0; i < 3; i++) for (let r = 0; r < 2; r++) cub.add(mesh(rbox(0.68, 0.46, 0.1, 0.05), mat(['#ffd0e3', '#c5e8ff', '#fff2b8'][i], { roughness: 0.7 }), -0.78 + i * 0.78, 0.33 + r * 0.55, 0.38));
  s.add(cub);
  // framed design sketches on the left wall
  framedArt(s, -W / 2 + 0.05, 3.4, -5.0, Math.PI / 2, 0.8, 1.1, sketch('#ff8fc8'));
  framedArt(s, -W / 2 + 0.05, 4.8, -4.2, Math.PI / 2, 0.8, 1.1, sketch('#8fd8ff'));
  framedArt(s, -W / 2 + 0.05, 3.6, 3.0, Math.PI / 2, 0.8, 1.1, sketch('#ffd23f'));
  // sewing basket on the floor
  const bask = new THREE.Group(); bask.position.set(-3.1, 0, -2.4);
  bask.add(mesh(cyl(0.38, 0.3, 0.35, 18), mat('#c48c5f', { roughness: 0.9 }), 0, 0.18, 0));
  for (let i = 0; i < 4; i++) { const y = mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(pick(COLS), { roughness: 0.95 }), rand(-0.15, 0.15), 0.38, rand(-0.15, 0.15)); bask.add(y); }
  s.add(bask);
  plant(s, 8.2, 4.6, 1.1);
  // little ceiling track spot pointing at the pedestal
  s.add(mesh(box(6, 0.06, 0.1), steel, 0, H - 0.05, 2.5, { cast: false }));
  return () => {};
}

// ---------------- Button Box ----------------
export function detailStore(s) {
  const W = 18, D = 13, H = 7.5;
  for (const [x, z] of [[-5.5, 0.5], [-2.2, -0.6], [4.4, -0.6]]) pendant(s, x, z, H, 2.4, '#3cc9a3');
  // wall of buttons on the right wall
  const bw = new THREE.Group(); bw.position.set(W / 2 - 0.06, 3.1, -1.8); bw.rotation.y = -Math.PI / 2;
  bw.add(mesh(box(3.2, 2.2, 0.05), mat('#ffffff', { roughness: 0.5 }), 0, 0, 0));
  for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) {
    const col = COLS[(r + c * 3) % COLS.length];
    const b = mesh(cyl(0.12, 0.12, 0.05, 16), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, clearcoat: 1 }), -1.35 + c * 0.34, -0.85 + r * 0.34, 0.06);
    b.rotation.x = Math.PI / 2; bw.add(b);
    for (const [hx, hy] of [[-0.03, -0.03], [0.03, 0.03]]) bw.add(mesh(new THREE.CircleGeometry(0.016, 6), mat('#2b2140'), -1.35 + c * 0.34 + hx, -0.85 + r * 0.34 + hy, 0.09, { cast: false }));
  }
  const lab = signTexture('Buttons', { bg: '#3cc9a3', fg: '#ffffff', w: 512, h: 128, size: 80 });
  bw.add(mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshStandardMaterial({ map: lab }), 0, 1.4, 0.04, { cast: false }));
  s.add(bw);
  // clothes rack + mannequins
  clothesRack(s, 6.3, 2.4, -0.5, 7);
  mannequin(s, 7.6, -4.6, -0.6, '#ff8fc8');
  mannequin(s, -7.7, 3.4, 0.6, '#8fd8ff');
  // tablet register on the counter
  const reg = new THREE.Group(); reg.position.set(3.0, 1.32, -0.6); reg.rotation.y = -0.4;
  reg.add(mesh(cyl(0.04, 0.08, 0.25, 10), chrome, 0, 0.12, 0));
  const scr = mesh(rbox(0.5, 0.36, 0.03, 0.02), mat('#2b2a33', { roughness: 0.3 }), 0, 0.36, 0); scr.rotation.x = -0.4; reg.add(scr);
  const face = mesh(new THREE.PlaneGeometry(0.44, 0.3), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#bff3e3', emissiveIntensity: 0.8 }), 0, 0.365, 0.017); face.rotation.x = -0.4; reg.add(face);
  s.add(reg);
  // little paper bags and a bell
  for (const [x, c] of [[-0.9, '#ff8fc8'], [-0.5, '#ffd23f']]) {
    s.add(mesh(box(0.32, 0.4, 0.18), mat(c, { roughness: 0.9 }), x, 1.52, -0.2));
    const h = mesh(new THREE.TorusGeometry(0.08, 0.01, 4, 10, Math.PI), mat('#ffffff'), x, 1.72, -0.2); s.add(h);
  }
  s.add(mesh(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), brass, 2.3, 1.32, -0.2));
  // fitting room with a curtain (front right)
  const fr = new THREE.Group(); fr.position.set(7.6, 0, 4.8);
  const curt = new THREE.PlaneGeometry(1.6, 2.8, 30, 1); const cp = curt.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 14) * 0.05);
  curt.computeVertexNormals();
  fr.add(mesh(curt, new THREE.MeshPhysicalMaterial({ color: '#ff8fc8', roughness: 0.8, sheen: 1, side: THREE.DoubleSide }), 0, 1.6, 0));
  const rod = mesh(cyl(0.03, 0.03, 1.8, 6), brass, 0, 3.05, 0); rod.rotation.z = Math.PI / 2; fr.add(rod);
  fr.rotation.y = -0.9;
  s.add(fr);
  // yarn baskets by the display table
  for (const [x, z] of [[-5.2, 2.6], [-4.4, 3.0]]) {
    s.add(mesh(cyl(0.4, 0.32, 0.45, 18), mat('#c48c5f', { roughness: 0.9 }), x, 0.23, z));
    for (let i = 0; i < 4; i++) s.add(mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(pick(COLS), { roughness: 0.95 }), x + rand(-0.15, 0.15), 0.5, z + rand(-0.15, 0.15)));
  }
  plant(s, -8.1, -4.6, 1.1);
  plant(s, 8.2, -0.2, 0.9);
  // poster
  const pt = posterTex('New Season', 'Ribbons · Buttons · Fabric', { bg: ['#3cc9a3', '#4fb3ff'] });
  s.add(mesh(new THREE.PlaneGeometry(1.2, 1.8), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.6 }), -W / 2 + 0.06, 3.6, 3.0, { cast: false }).rotateY(Math.PI / 2));
  return () => {};
}

// ---------------- Starlight Runway ----------------
export function detailRunway(s) {
  const upd = [];
  // lighting truss over the runway
  const truss = new THREE.Group(); truss.position.set(0, 11, -2);
  const tm = mat('#9a9aa8', { roughness: 0.35, metalness: 0.85 });
  for (const sx of [-4, 4]) {
    for (const oy of [0, 0.5]) for (const oz of [-0.25, 0.25]) truss.add(mesh(cyl(0.04, 0.04, 22, 6).rotateX(Math.PI / 2), tm, sx, oy, oz + 0));
    for (let z = -10.5; z <= 10.5; z += 0.7) { const d = mesh(cyl(0.02, 0.02, 0.7, 4), tm, sx, 0.25, z); d.rotation.x = 0.8; truss.add(d); }
  }
  for (const z of [-10.5, 0, 10.5]) { const cross = mesh(cyl(0.05, 0.05, 8, 6), tm, 0, 0.25, z); cross.rotation.z = Math.PI / 2; truss.add(cross); }
  s.add(truss);
  // truss legs
  for (const sx of [-10, 10]) for (const z of [-12.5, 8.5]) s.add(mesh(box(0.35, 11.5, 0.35), tm, sx, 5.75, z, { cast: false }));
  for (const z of [-12.5, 8.5]) { const b = mesh(cyl(0.06, 0.06, 20, 6), tm, 0, 11.3, z); b.rotation.z = Math.PI / 2; s.add(b); }
  // moving head lights on the truss
  const heads = [];
  for (const sx of [-4, 4]) for (let i = 0; i < 4; i++) {
    const h = new THREE.Group(); h.position.set(sx, 10.7, -10 + i * 5.5);
    h.add(mesh(rbox(0.5, 0.35, 0.4, 0.06), mat('#1e1d26', { roughness: 0.4 }), 0, 0.1, 0));
    const yoke = new THREE.Group(); h.add(yoke);
    yoke.add(mesh(cyl(0.18, 0.22, 0.5, 14), mat('#1e1d26', { roughness: 0.4 }), 0, -0.3, 0));
    const col = pick(['#ff8fd0', '#8fd8ff', '#fff2c4', '#c5a3ff']);
    yoke.add(mesh(new THREE.CircleGeometry(0.17, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: col }), 0, -0.56, 0, { cast: false }));
    const beam = mesh(new THREE.ConeGeometry(0.55, 9, 20, 1, true).translate(0, -4.5, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.022, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, -0.56, 0, { cast: false });
    yoke.add(beam);
    s.add(h); heads.push({ yoke, ph: rand(0, 6), sx });
  }
  upd.push((dt, t) => { for (const h of heads) { h.yoke.rotation.z = Math.sin(t * 0.6 + h.ph) * 0.35 - Math.sign(h.sx) * 0.15; h.yoke.rotation.x = Math.sin(t * 0.45 + h.ph * 1.3) * 0.3; } });
  // LED video walls either side of the arch, cycling soft gradients
  const ledTex = canvasTex(128, 256, () => {});
  const ledCanvas = ledTex.image; const lg = ledCanvas.getContext('2d');
  const drawLed = (t) => {
    const gr = lg.createLinearGradient(0, 0, 128, 256);
    gr.addColorStop(0, `hsl(${(t * 20) % 360},80%,62%)`); gr.addColorStop(1, `hsl(${(t * 20 + 120) % 360},80%,55%)`);
    lg.fillStyle = gr; lg.fillRect(0, 0, 128, 256);
    lg.fillStyle = 'rgba(255,255,255,.85)'; lg.font = '600 26px "Fredoka", system-ui'; lg.textAlign = 'center';
    lg.save(); lg.translate(64, 128); lg.rotate(-Math.PI / 2); lg.fillText('FASHIONISTA', 0, 10); lg.restore();
    lg.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 256; y += 4) lg.fillRect(0, y, 128, 1);
    ledTex.needsUpdate = true;
  };
  drawLed(0);
  const ledM = new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false, color: '#c8c8c8' });
  for (const sx of [-1, 1]) {
    s.add(mesh(box(2.6, 5.4, 0.3), mat('#15141c', { roughness: 0.4 }), sx * 7.2, 3.3, -12.6));
    s.add(mesh(new THREE.PlaneGeometry(2.4, 5.2), ledM, sx * 7.2, 3.3, -12.44, { cast: false }));
  }
  let ledT = 0;
  upd.push((dt, t) => { ledT += dt; if (ledT > 0.1) { ledT = 0; drawLed(t); } });
  // photographers' pit at the end of the runway: tripods with cameras
  for (const [px, pz] of [[-2.9, 6.6], [-3.6, 7.7], [-2.7, 8.8]]) {
    const tp = new THREE.Group(); tp.position.set(px, 0, pz); tp.rotation.y = Math.atan2(-px, 4.8 - pz) + Math.PI;
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; const l = mesh(cyl(0.02, 0.02, 1.5, 5), steel, Math.cos(a) * 0.25, 0.72, Math.sin(a) * 0.25); l.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32); tp.add(l); }
    tp.add(mesh(rbox(0.36, 0.26, 0.22, 0.05), mat('#1e1d26', { roughness: 0.4 }), 0, 1.55, 0));
    const lens = mesh(cyl(0.08, 0.09, 0.28, 14), mat('#2b2a33', { roughness: 0.3 }), 0, 1.55, -0.24); lens.rotation.x = Math.PI / 2; tp.add(lens);
    tp.add(mesh(new THREE.CircleGeometry(0.065, 12), new THREE.MeshStandardMaterial({ color: '#33446a', metalness: 1, roughness: 0.05 }), 0, 1.55, -0.385).rotateY(Math.PI));
    s.add(tp);
  }
  // velvet ropes along the front rows
  const post = brass;
  const velvet = new THREE.MeshPhysicalMaterial({ color: '#b0185f', roughness: 0.7, sheen: 1, sheenColor: new THREE.Color('#ff7ad1') });
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = -9.5 + i * 3.6;
      s.add(mesh(cyl(0.05, 0.05, 0.9, 10), post, sx * 2.35, 0.45, z));
      s.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), post, sx * 2.35, 0.94, z));
      s.add(mesh(cyl(0.18, 0.2, 0.05, 16), post, sx * 2.35, 0.03, z));
      if (i < 4) {
        const pts = []; for (let k = 0; k <= 12; k++) { const tt = k / 12; pts.push(new THREE.Vector3(sx * 2.35, 0.85 - Math.sin(tt * Math.PI) * 0.25, z + tt * 3.6)); }
        s.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.03, 6), velvet, 0, 0, 0, { cast: false }));
      }
    }
  }
  // floral arrangements at the foot of the arch
  for (const sx of [-1, 1]) {
    const fx = sx * 3.2, fz = -11.8;
    s.add(mesh(cyl(0.45, 0.35, 0.8, 18), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, clearcoat: 1 }), fx, 0.4, fz));
    for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), r = rand(0, 0.55); s.add(mesh(new THREE.SphereGeometry(rand(0.1, 0.16), 10, 8), mat(pick(['#ffb3d1', '#ffffff', '#ff6fae', '#ffd0e6']), { roughness: 0.6 }), fx + Math.cos(a) * r, 0.95 + rand(0, 0.55), fz + Math.sin(a) * r)); }
    for (let i = 0; i < 10; i++) { const a = rand(0, 6.28); s.add(mesh(new THREE.SphereGeometry(0.12, 8, 6).scale(1, 0.4, 2), mat('#4f9a4a', { roughness: 0.7 }), fx + Math.cos(a) * 0.55, 0.9, fz + Math.sin(a) * 0.55)); }
  }
  // uplight cans glowing along the runway base
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = -10 + i * 4.8;
    s.add(mesh(cyl(0.15, 0.17, 0.3, 14), mat('#1e1d26', { roughness: 0.4 }), sx * 1.85, 0.15, z));
    s.add(mesh(new THREE.CircleGeometry(0.13, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: sx < 0 ? '#ffb3e6' : '#b3e6ff' }), sx * 1.85, 0.31, z, { cast: false }));
  }
  return (dt, t) => upd.forEach((f) => f(dt, t));
}
