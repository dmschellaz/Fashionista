import * as THREE from 'three';
import { rbox, mat, mesh, canvasTex, rand, pick, signTexture } from './util.js';
import { planks } from './env/textures.js';

export const woodFloor = (base = '#e7c39b') => canvasTex(512, 512, (g, w, h) => {
  const rows = 8;
  g.fillStyle = '#c9a27c'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < rows; r++) {
    let x = -rand(0, 200);
    while (x < w) {
      const len = rand(150, 260);
      const c = new THREE.Color(base); c.offsetHSL(rand(-0.01, 0.01), 0, rand(-0.05, 0.04));
      g.fillStyle = '#' + c.getHexString();
      g.fillRect(x, (r * h) / rows, len - 2, h / rows - 2);
      g.fillStyle = 'rgba(120,70,30,.06)';
      for (let i = 0; i < 6; i++) g.fillRect(x, (r * h) / rows + rand(0, h / rows), len, 1);
      x += len;
    }
  }
}, { repeat: 3 });

// A cosy room: polished plank floor, papered walls over panelled wainscot,
// crown moulding, and a big window looking out on the town.
export function room(scene, { w = 16, d = 12, h = 7, wall = '#ffe4ee', low = '#ffffff', floor = '#e7c39b' } = {}) {
  const pl = planks(floor);
  for (const t of [pl.map, pl.bump]) t.repeat.set(w / 3, d / 3);
  const f = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshPhysicalMaterial({ map: pl.map, bumpMap: pl.bump, bumpScale: 1.5, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.25 }), 0, 0, 0, { cast: false });
  f.rotation.x = -Math.PI / 2; scene.add(f);
  // subtle striped wallpaper
  const paper = canvasTex(128, 128, (g, cw, ch) => {
    g.fillStyle = wall; g.fillRect(0, 0, cw, ch);
    const c = new THREE.Color(wall); c.offsetHSL(0, 0.02, 0.035);
    g.fillStyle = '#' + c.getHexString();
    g.fillRect(0, 0, cw / 4, ch); g.fillRect(cw / 2, 0, cw / 4, ch);
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let y = 16; y < ch; y += 32) for (const x of [cw * 0.375, cw * 0.875]) { g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); }
  }, { repeat: 1 });
  const wallM = (len) => { const t = paper.clone(); t.needsUpdate = true; t.repeat.set(len / 1.2, h / 1.2); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }); };
  const lm = mat(low, { roughness: 0.55 });
  const back = mesh(new THREE.PlaneGeometry(w, h), wallM(w), 0, h / 2, -d / 2, { cast: false }); scene.add(back);
  for (const s of [-1, 1]) { const side = mesh(new THREE.PlaneGeometry(d, h), wallM(d), (s * w) / 2, h / 2, 0, { cast: false }); side.rotation.y = -s * Math.PI / 2; scene.add(side); }
  // wainscot: base panel, raised panel frames, chair rail; plus skirting and crown moulding
  const walls = [[0, -d / 2, w, 0], [-w / 2, 0, d, Math.PI / 2], [w / 2, 0, d, -Math.PI / 2]];
  for (const [x, z, len, ry] of walls) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    g.add(mesh(new THREE.BoxGeometry(len, 1.4, 0.08), lm, 0, 0.7, 0.04));
    g.add(mesh(new THREE.BoxGeometry(len, 0.12, 0.16), lm, 0, 1.45, 0.08));
    g.add(mesh(new THREE.BoxGeometry(len, 0.22, 0.12), lm, 0, 0.11, 0.1));
    g.add(mesh(new THREE.BoxGeometry(len, 0.2, 0.2), lm, 0, h - 0.1, 0.1));
    g.add(mesh(new THREE.BoxGeometry(len, 0.08, 0.28), lm, 0, h - 0.25, 0.14));
    const n = Math.floor(len / 1.6);
    for (let i = 0; i < n; i++) {
      const px = -len / 2 + (len / n) * (i + 0.5), pw = len / n - 0.35;
      for (const yy of [0.38, 1.12]) g.add(mesh(new THREE.BoxGeometry(pw, 0.05, 0.05), lm, px, yy, 0.1));
      for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.05, 0.79, 0.05), lm, px + sx * pw / 2, 0.75, 0.1));
    }
    scene.add(g);
  }
  const ceil = mesh(new THREE.PlaneGeometry(w, d), mat('#ffffff', { roughness: 1 }), 0, h, 0, { cast: false });
  ceil.rotation.x = Math.PI / 2; scene.add(ceil);
  // window on the left wall, looking out at sky, buildings and a tree
  const frame = mat('#ffffff', { roughness: 0.45 });
  const view = new THREE.MeshBasicMaterial({ map: canvasTex(256, 192, (g, cw, ch) => {
    const sky = g.createLinearGradient(0, 0, 0, ch); sky.addColorStop(0, '#6fb2ef'); sky.addColorStop(0.7, '#d9ecfb'); g.fillStyle = sky; g.fillRect(0, 0, cw, ch);
    g.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y] of [[50, 40], [180, 28]]) { for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + k * 12, y + Math.sin(k) * 4, 12, 0, 7); g.fill(); } }
    const bc = ['#f2d6c9', '#e9e1f5', '#d7ebe6', '#f5e7c8'];
    for (let i = 0; i < 7; i++) { const bw = rand(28, 44), bh = rand(50, 110), bx = i * 38 - 6; g.fillStyle = pick(bc); g.fillRect(bx, ch - bh, bw, bh); g.fillStyle = 'rgba(80,120,170,.55)'; for (let y = ch - bh + 8; y < ch - 10; y += 14) for (let x = bx + 5; x < bx + bw - 6; x += 10) g.fillRect(x, y, 6, 8); }
    g.fillStyle = '#5fae4f'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(200 + rand(-26, 26), 120 + rand(-24, 24), rand(16, 24), 0, 7); g.fill(); }
    g.fillStyle = '#8b5e43'; g.fillRect(196, 140, 9, 60);
  }, { repeat: 1 }) });
  const win = new THREE.Group();
  win.add(mesh(new THREE.BoxGeometry(0.3, 3.4, 4.4), frame, 0, 0, 0));
  win.add(mesh(new THREE.PlaneGeometry(4.0, 3.0).rotateY(Math.PI / 2), view, 0.16, 0, 0, { cast: false }));
  win.add(mesh(new THREE.BoxGeometry(0.36, 3.0, 0.12), frame, 0.03, 0, 0));
  win.add(mesh(new THREE.BoxGeometry(0.36, 0.12, 4.0), frame, 0.03, 0, 0));
  win.add(mesh(new THREE.BoxGeometry(0.5, 0.12, 4.6), frame, 0.12, -1.75, 0));
  // sheer curtains on a brass rod
  const sheer = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.8, transparent: true, opacity: 0.75, side: THREE.DoubleSide, sheen: 1 });
  for (const s of [-1, 1]) {
    const cg = new THREE.PlaneGeometry(1.0, 3.8, 16, 1); const cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 18) * 0.05);
    cg.computeVertexNormals(); cg.rotateY(Math.PI / 2);
    win.add(mesh(cg, sheer, 0.35, -0.15, s * 2.55, { cast: false }));
  }
  const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 6.2, 8), mat('#d4a84b', { roughness: 0.3, metalness: 0.9 }), 0.4, 1.85, 0); rod.rotation.x = Math.PI / 2; win.add(rod);
  win.position.set(-w / 2 + 0.1, 3.6, -1);
  scene.add(win);
  // lights
  scene.add(new THREE.HemisphereLight('#fff5fb', '#e9c9a8', 0.9));
  const key = new THREE.DirectionalLight('#fff0dc', 2.2);
  key.position.set(-8, 9, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
  scene.add(key);
  return { f };
}

// String of glowing bulbs hanging between two points
export function stringLights(scene, a, b, n = 14, sag = 0.6) {
  const bulbCols = ['#fff2c4', '#ffd0e6', '#d6f0ff', '#fff2c4'];
  const pts = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p); }
  const curve = new THREE.CatmullRomCurve3(pts);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.012, 4), mat('#3a3550')));
  for (let i = 1; i < n; i++) {
    const p = curve.getPoint(i / n);
    const c = pick(bulbCols);
    const bm = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), bm);
    bulb.position.copy(p).y -= 0.08;
    scene.add(bulb);
  }
}

export function table(x, z, w = 3, d = 1.6, top = '#f7efe6', legs = '#c98b5b') {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  g.add(mesh(rbox(w, 0.14, d, 0.06), mat(top, { roughness: 0.45 }), 0, 1.05, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(new THREE.CylinderGeometry(0.06, 0.05, 1, 10), mat(legs, { roughness: 0.6 }), sx * (w / 2 - 0.2), 0.5, sz * (d / 2 - 0.2)));
  return g;
}

export function sewingMachine() {
  const g = new THREE.Group();
  const body = new THREE.MeshPhysicalMaterial({ color: '#fdfbff', roughness: 0.25, clearcoat: 1 });
  const accent = new THREE.MeshPhysicalMaterial({ color: '#ff6fae', roughness: 0.3, clearcoat: 1 });
  g.add(mesh(rbox(1.5, 0.25, 0.7, 0.1), body, 0, 0.125, 0));
  g.add(mesh(rbox(0.35, 0.8, 0.55, 0.12), body, 0.55, 0.6, 0));
  g.add(mesh(rbox(1.35, 0.3, 0.5, 0.12), body, 0.05, 0.95, 0));
  g.add(mesh(rbox(0.3, 0.45, 0.45, 0.1), body, -0.5, 0.65, 0));
  g.add(mesh(rbox(1.36, 0.08, 0.52, 0.04), accent, 0.05, 1.05, 0));
  const wheel = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 24), accent, 0.78, 0.85, 0); wheel.rotation.z = Math.PI / 2; g.add(wheel);
  const needle = mesh(new THREE.CylinderGeometry(0.015, 0.008, 0.35, 6), mat('#c8ccd6', { metalness: 1, roughness: 0.2 }), -0.55, 0.35, 0.1);
  g.add(needle);
  const spool = new THREE.Group();
  spool.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 14), mat('#5fb8ff', { roughness: 0.6 }), 0, 0, 0));
  for (const s of [-1, 1]) spool.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14), mat('#f2d2a9'), 0, s * 0.11, 0));
  spool.position.set(0.3, 1.25, 0);
  g.add(spool);
  g.userData = { needle, wheel };
  return g;
}

export function fabricBolt(color) {
  const g = new THREE.Group();
  const b = mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.4, 20), new THREE.MeshPhysicalMaterial({ color, roughness: 0.7, sheen: 1, sheenColor: new THREE.Color('#ffffff') }), 0, 0, 0);
  b.rotation.z = Math.PI / 2; g.add(b);
  const core = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.45, 8), mat('#d9b48c'), 0, 0, 0); core.rotation.z = Math.PI / 2; g.add(core);
  return g;
}

export function shelf(x, z, w, levels, rot = 0, color = '#ffffff') {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const m = mat(color, { roughness: 0.6 });
  for (let i = 0; i < levels; i++) g.add(mesh(rbox(w, 0.1, 0.8, 0.04), m, 0, 0.5 + i * 1.1, 0));
  for (const s of [-1, 1]) g.add(mesh(rbox(0.1, levels * 1.1 + 0.3, 0.8, 0.04), m, (s * w) / 2, (levels * 1.1 + 0.3) / 2, 0));
  g.add(mesh(rbox(w, levels * 1.1 + 0.3, 0.06, 0.02), m, 0, (levels * 1.1 + 0.3) / 2, -0.4));
  return g;
}

export function jar(color, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.45, 18), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 }), 0, 0.22, 0, { cast: false }));
  for (let i = 0; i < 9; i++) g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), mat(color, { roughness: 0.35 }), rand(-0.12, 0.12), 0.05 + i * 0.035, rand(-0.12, 0.12), { cast: false }));
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 18), mat(color, { roughness: 0.4 }), 0, 0.48, 0));
  return g;
}

export function wallSign(text, x, y, z, w = 6, bg = '#ffffff', fg = '#6b4fd8') {
  const tex = signTexture(text, { bg, fg });
  const m = mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), x, y, z, { cast: false });
  return m;
}

export function pedestal() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.3, 48), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, clearcoat: 1 }), 0, 0.15, 0));
  g.add(mesh(new THREE.TorusGeometry(1.25, 0.04, 8, 64).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffb3d6', emissive: '#ff8fc8', emissiveIntensity: 1 }), 0, 0.3, 0));
  return g;
}
