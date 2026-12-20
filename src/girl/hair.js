// Blonde hair built from soft, tapered locks: a grooved cap, a side-swept fringe, face-framing
// strands and two bouncy pigtails with scrunchies. Locks are merged so the whole head of hair
// is only a handful of draw calls on iPad.
import * as THREE from 'three';
import { taperTube, scrunchie, merge, V } from './geo.js';

const C = V(0, 0.2, 0);

function strandTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#f2c65c'); gr.addColorStop(0.5, '#f8d675'); gr.addColorStop(1, '#efc055');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 256;
    const light = Math.random() < 0.55;
    g.strokeStyle = light ? `rgba(255,246,200,${0.08 + Math.random() * 0.18})` : `rgba(200,140,50,${0.05 + Math.random() * 0.12})`;
    g.lineWidth = 0.6 + Math.random() * 1.8;
    g.beginPath(); g.moveTo(x, 0);
    g.bezierCurveTo(x + (Math.random() - 0.5) * 10, 90, x + (Math.random() - 0.5) * 10, 170, x + (Math.random() - 0.5) * 6, 256);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

let HAIR, HAIR_CAP, TIE, TIE_BEAD;
function materials() {
  if (HAIR) return;
  const map = strandTexture();
  // anisotropy gives the stretched "ring" highlight that real hair has
  HAIR = new THREE.MeshPhysicalMaterial({ map, color: '#ffffff', roughness: 0.42, sheen: 0.8, sheenColor: new THREE.Color('#fff0b5'), sheenRoughness: 0.35, anisotropy: 0.6, anisotropyRotation: Math.PI / 2 });
  const capMap = map.clone(); capMap.repeat.set(5, 1); capMap.needsUpdate = true;
  HAIR_CAP = HAIR.clone(); HAIR_CAP.map = capMap;
  TIE = new THREE.MeshPhysicalMaterial({ color: '#ff6fae', roughness: 0.5, sheen: 1, sheenColor: new THREE.Color('#ffc2dc'), sheenRoughness: 0.4 });
  TIE_BEAD = new THREE.MeshPhysicalMaterial({ color: '#ffe36e', roughness: 0.2, clearcoat: 1 });
}

const dir = (a, e, r) => V(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r).add(C);

export function buildHair(head) {
  materials();
  const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // cap: a sphere with grooves pressed in so it reads as locks, not a helmet
  const capGeo = new THREE.SphereGeometry(0.266, 48, 30, 0, Math.PI * 2, 0, Math.PI * 0.62);
  {
    const p = capGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(x, z);
      const fall = 1 - y / 0.266; // grooves deepen towards the edge
      const k = 1 - 0.018 * Math.abs(Math.sin(a * 9)) * Math.min(1, fall * 2.5);
      p.setXYZ(i, x * k, y, z * k);
    }
    capGeo.computeVertexNormals();
  }
  const cap = sh(new THREE.Mesh(capGeo, HAIR_CAP));
  cap.position.set(0, 0.205, -0.004); cap.rotation.x = -0.6;
  head.add(cap);
  // back of the head and nape
  const back = sh(new THREE.Mesh(new THREE.SphereGeometry(0.258, 36, 22), HAIR_CAP));
  back.position.set(0, 0.2, -0.12); back.scale.set(0.98, 0.9, 0.72);
  head.add(back);

  // fringe + face-framing locks, merged into one mesh
  const locks = [];
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.19 + 0.06;
    const len = 0.5 - Math.abs(i) * 0.014 + (i % 2 ? 0.015 : 0);
    const sweep = 0.07 + i * 0.012;
    const pts = [dir(a - 0.02, 1.05, 0.25), dir(a, 0.8, 0.266), dir(a + sweep * 0.6, 0.62, 0.262), dir(a + sweep, len, 0.252)];
    locks.push(taperTube(pts, { radius: (t) => 0.054 * (1 - Math.pow(t, 3.2)) + 0.006, radial: 9, tubular: 14, squashTo: C, squash: 0.38 }));
  }
  for (const s of [-1, 1]) {
    // longer strands in front of the ears that curl in at the jaw
    for (const [da, len] of [[0, 0], [0.14, 0.05]]) {
      const a = (1.22 + da) * s;
      const pts = [dir(a, 0.95, 0.255), dir(a, 0.55, 0.27), dir(a * 1.0, 0.1, 0.272), dir(a * 0.96, -0.3 + len, 0.266), dir(a * 0.86, -0.48 + len, 0.258)];
      locks.push(taperTube(pts, { radius: (t) => 0.046 * (1 - Math.pow(t, 2)) + 0.003, radial: 9, tubular: 16, squashTo: C, squash: 0.45 }));
    }
    // a few locks over the top pulled towards the pigtails
    for (const e of [0.6, 0.95, 1.25]) {
      const pts = [dir(0.25 * s, 1.35, 0.262), dir(0.9 * s, e + 0.1, 0.27), dir(1.45 * s, 0.55, 0.262)];
      locks.push(taperTube(pts, { radius: (t) => 0.045 * (1 - t * 0.6), radial: 8, tubular: 12, squashTo: C, squash: 0.35 }));
    }
  }
  const fringe = sh(new THREE.Mesh(merge(locks), HAIR));
  head.add(fringe);

  // pigtails: a scrunchie and a bundle of curling locks on a springy pivot
  const tails = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.245 * s, 0.29, -0.06);
    const parts = [];
    const core = new THREE.SphereGeometry(0.085, 20, 14); core.scale(0.85, 1.45, 0.85); core.translate(0.055 * s, -0.13, 0);
    parts.push(core);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const jx = Math.cos(a) * 0.03, jz = Math.sin(a) * 0.03;
      const curl = (i % 2 ? 1 : -1) * 0.03;
      const pts = [V(jx * 0.5, 0, jz * 0.5), V(0.07 * s + jx, -0.07, jz * 1.4), V(0.1 * s + jx * 1.4, -0.18, jz * 1.6), V(0.08 * s + jx + curl, -0.3, jz * 1.3), V(0.03 * s + jx * 0.6 + curl * 1.8, -0.38 - (i % 3) * 0.02, jz * 0.7 + curl)];
      parts.push(taperTube(pts, { radius: (t) => 0.05 * (1 - Math.pow(t, 1.8)) + 0.004, radial: 8, tubular: 16 }));
    }
    const bundle = sh(new THREE.Mesh(merge(parts), HAIR));
    const tie = sh(new THREE.Mesh(scrunchie(0.046, 0.021, 13, 0.3), TIE));
    tie.rotation.set(Math.PI / 2, 0, 0); tie.rotation.z = 0.0;
    tie.position.set(0.008 * s, -0.012, 0);
    tie.rotation.x = Math.PI / 2; tie.rotation.y = 0.35 * s;
    // little star bead on the scrunchie
    const bead = sh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.017, 1), TIE_BEAD));
    bead.position.set(0.012 * s, 0.0, 0.05);
    const stub = sh(new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), HAIR)); // hair gathered into the tie
    stub.position.set(-0.012 * s, 0.006, 0);
    pivot.add(stub, bundle, tie, bead);
    head.add(pivot);
    pivot.userData = { s, rz: 0.32 * s, rx: 0, vz: 0, vx: 0 };
    return pivot;
  });
  return { tails, cap, fringe, back, tieMaterial: TIE };
}

// Simple springs make the pigtails swing, lag and bounce.
// accel: her acceleration in her own frame (x right, y up, z forward).
export function updateTails(tails, dt, { accel, speed, walk, turn }) {
  for (const p of tails) {
    const u = p.userData, s = u.s;
    const restZ = 0.32 * s + Math.sin(walk * 2) * 0.05 * speed * s;
    const targetZ = restZ - accel.x * 0.022 - turn * 0.35 + Math.max(0, -accel.y) * 0.012 * s;
    const targetX = 0.1 * speed + accel.z * 0.02;
    u.vz += ((targetZ - u.rz) * 70 - u.vz * 5.5) * dt;
    u.vx += ((targetX - u.rx) * 60 - u.vx * 5) * dt;
    u.vz += accel.y * 0.012 * s * dt * 10;
    u.rz += u.vz * dt; u.rx += u.vx * dt;
    u.rz = THREE.MathUtils.clamp(u.rz, -1.3, 1.3); u.rx = THREE.MathUtils.clamp(u.rx, -0.9, 0.9);
    p.rotation.z = u.rz;
    p.rotation.x = u.rx;
  }
}
