// Her head and face: a softly shaped head, glossy eyes with irises, eyelids and lashes,
// brows, a little nose, and a painted face layer (mouth + blush) that changes with her mood.
import * as THREE from 'three';
import { taperTube, V } from './geo.js';

export const HEAD_R = 0.245;
const C = V(0, 0.2, 0); // centre of the skull inside the head group

export const SKIN = new THREE.MeshPhysicalMaterial({ color: '#ffdcc8', roughness: 0.58, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffb4a2') });
const LID = new THREE.MeshPhysicalMaterial({ color: '#fcd2bd', roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color('#ffb4a2') });
const LASH = new THREE.MeshStandardMaterial({ color: '#3b2530', roughness: 0.6 });
const BROW = new THREE.MeshStandardMaterial({ color: '#c08a3a', roughness: 0.7 });
const CATCH = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const NOSE = new THREE.MeshPhysicalMaterial({ color: '#ffd2bd', roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color('#ff9f8c') });

// Rounder cheeks, fuller back of the head, softer chin. Works on any sphere centred at the origin,
// so the head and the painted face layer bend exactly the same way.
export function shapeHead(g) {
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const cheek = Math.exp(-(((n.y + 0.38) / 0.28) ** 2)) * Math.max(0, n.z * 0.6 + 0.4);
    const sx = 1 + 0.025 * cheek - 0.07 * Math.max(0, -n.y - 0.45);
    const sz = 1 + 0.06 * Math.max(0, -n.z) * Math.max(0, n.y + 0.4) + 0.02 * cheek;
    const sy = 1 - 0.03 * Math.max(0, -n.y);
    p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- painted face layer ----------
const PHI0 = Math.PI / 2 - 0.95, PHIL = 1.9, TH0 = 1.15, THL = 1.3;
const W = 512, H = 384;
// face point (x right, y up, metres from the skull centre) -> canvas pixel
function px(x, y) {
  const r = HEAD_R;
  const th = Math.acos(THREE.MathUtils.clamp(y / r, -1, 1));
  const z = Math.sqrt(Math.max(0, r * r - x * x - y * y));
  const ph = Math.atan2(z, -x);
  return [((ph - PHI0) / PHIL) * W, ((th - TH0) / THL) * H];
}
const K = 1150; // pixels per metre near the middle of the face

const MOUTH_Y = -0.13;
const MOUTHS = {
  smile: { blush: 0.5 },
  soft: { blush: 0.42 },
  grin: { blush: 0.6 },
  cheer: { blush: 0.75 },
  o: { blush: 0.55 },
  smirk: { blush: 0.55 },
  talk: { blush: 0.5 },
};

function paintFace(kind) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const blush = MOUTHS[kind].blush;
  // blush
  for (const s of [-1, 1]) {
    const [bx, by] = px(0.128 * s, -0.088);
    const gr = g.createRadialGradient(bx, by, 0, bx, by, 0.05 * K);
    gr.addColorStop(0, `rgba(255,128,150,${blush})`);
    gr.addColorStop(0.55, `rgba(255,140,160,${blush * 0.45})`);
    gr.addColorStop(1, 'rgba(255,150,170,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(bx, by, 0.05 * K, 0.04 * K, 0, 0, 7); g.fill();
    // three tiny freckles on each cheek, very soft
    g.fillStyle = 'rgba(214,140,110,0.28)';
    for (const [fx, fy] of [[0.1, -0.07], [0.112, -0.083], [0.094, -0.088]]) { const [x, y] = px(fx * s, fy); g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
  }
  // soft shadow under the nose
  {
    const [nx, ny] = px(0, -0.103);
    const gr = g.createRadialGradient(nx, ny, 0, nx, ny, 0.02 * K);
    gr.addColorStop(0, 'rgba(220,130,110,0.28)'); gr.addColorStop(1, 'rgba(220,130,110,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(nx, ny, 0.022 * K, 0.012 * K, 0, 0, 7); g.fill();
  }
  const [mx, my] = px(0, MOUTH_Y);
  const P = (x, y) => [mx + x * K, my - y * K];
  const line = '#b5405c';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const curve = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...P(...pts[0])); g.quadraticCurveTo(...P(...pts[1]), ...P(...pts[2])); g.stroke(); };
  const openMouth = (wd, top, bottom, teeth = true, tongue = true) => {
    // a soft "D" shape: gently curved top, round bottom
    const path = () => { g.beginPath(); g.moveTo(...P(-wd, top)); g.quadraticCurveTo(...P(0, top - 0.006), ...P(wd, top)); g.bezierCurveTo(...P(wd * 0.9, top - bottom * 0.7), ...P(wd * 0.45, -bottom), ...P(0, -bottom)); g.bezierCurveTo(...P(-wd * 0.45, -bottom), ...P(-wd * 0.9, top - bottom * 0.7), ...P(-wd, top)); g.closePath(); };
    path(); g.fillStyle = '#7d2236'; g.fill();
    g.save(); path(); g.clip();
    if (tongue) { g.fillStyle = '#ff7d93'; g.beginPath(); g.ellipse(...P(0, -bottom + 0.004), wd * 0.75 * K, bottom * 0.5 * K, 0, 0, 7); g.fill(); }
    if (teeth) { g.fillStyle = '#ffffff'; g.fillRect(...P(-wd, top + 0.01), wd * 2 * K, 0.017 * K); }
    g.restore();
    path(); g.strokeStyle = line; g.lineWidth = 3.2; g.stroke();
    // little lip highlight
    g.strokeStyle = 'rgba(255,190,200,.6)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(...P(-wd * 0.3, -bottom - 0.006)); g.quadraticCurveTo(...P(0, -bottom - 0.009), ...P(wd * 0.3, -bottom - 0.006)); g.stroke();
  };
  if (kind === 'smile' || kind === 'soft') {
    const d = kind === 'smile' ? 0.024 : 0.016;
    curve([[-0.031, 0.007], [0, -d], [0.031, 0.007]], 7, line);
    // corners curl up
    for (const s of [-1, 1]) curve([[0.026 * s, 0.002], [0.033 * s, 0.006], [0.035 * s, 0.011]], 4.5, line);
    // lower lip glow
    g.strokeStyle = 'rgba(255,150,170,.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(...P(-0.012, -0.017)); g.quadraticCurveTo(...P(0, -0.021), ...P(0.012, -0.017)); g.stroke();
  } else if (kind === 'grin') openMouth(0.037, 0.007, 0.038);
  else if (kind === 'cheer') openMouth(0.038, 0.008, 0.05);
  else if (kind === 'talk') openMouth(0.022, 0.0, 0.018, true, true);
  else if (kind === 'o') {
    g.fillStyle = '#7d2236'; g.beginPath(); g.ellipse(...P(0, -0.012), 0.014 * K, 0.018 * K, 0, 0, 7); g.fill();
    g.fillStyle = '#ff7d93'; g.beginPath(); g.ellipse(...P(0, -0.022), 0.01 * K, 0.007 * K, 0, 0, 7); g.fill();
    g.strokeStyle = line; g.lineWidth = 3.2; g.beginPath(); g.ellipse(...P(0, -0.012), 0.014 * K, 0.018 * K, 0, 0, 7); g.stroke();
  } else if (kind === 'smirk') {
    curve([[-0.026, 0.0], [0.004, -0.019], [0.033, 0.013]], 7, line);
    curve([[0.029, 0.009], [0.034, 0.012], [0.036, 0.018]], 4.5, line);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Iris painted onto the eyeball. The front of a three.js sphere is at u = 0.25, v = 0.5.
function eyeTexture(iris = '#3f8fd6') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const sc = g.createLinearGradient(0, 0, 0, 256);
  sc.addColorStop(0, '#e9e4ef'); sc.addColorStop(0.42, '#ffffff'); sc.addColorStop(1, '#f4f1f6');
  g.fillStyle = sc; g.fillRect(0, 0, 512, 256);
  const cx = 128, cy = 128, r = 62;
  const ir = g.createRadialGradient(cx, cy - 8, 6, cx, cy, r);
  ir.addColorStop(0, '#0f2440'); ir.addColorStop(0.3, '#1f4f8c'); ir.addColorStop(0.62, iris); ir.addColorStop(0.86, '#8fd0ff'); ir.addColorStop(1, '#1b3a66');
  g.fillStyle = ir; g.beginPath(); g.ellipse(cx, cy, r, r * 1.02, 0, 0, 7); g.fill();
  // fibres
  g.strokeStyle = 'rgba(200,235,255,.35)'; g.lineWidth = 1.5;
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.36, cy + Math.sin(a) * r * 0.36); g.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); g.stroke(); }
  // darker top where the lid shades it
  const sh = g.createLinearGradient(0, cy - r, 0, cy);
  sh.addColorStop(0, 'rgba(10,20,50,.55)'); sh.addColorStop(1, 'rgba(10,20,50,0)');
  g.fillStyle = sh; g.beginPath(); g.ellipse(cx, cy, r, r, 0, Math.PI, 0); g.fill();
  // pupil
  g.fillStyle = '#0a0f1e'; g.beginPath(); g.ellipse(cx, cy, r * 0.42, r * 0.44, 0, 0, 7); g.fill();
  // rim
  g.strokeStyle = 'rgba(15,30,60,.85)'; g.lineWidth = 5; g.beginPath(); g.ellipse(cx, cy, r - 2, r * 1.02 - 2, 0, 0, 7); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const EYE_R = 0.057;
const OPEN_UP = -0.5, CLOSED_UP = 0.72, OPEN_LO = 0.78;

export class Face {
  constructor(head) {
    this.head = head;
    this.expr = 'smile';
    this.mouthKind = 'smile';
    this.blinkT = 1.5;
    this.blinkK = 0;
    this.look = new THREE.Vector2();
    this.lookGoal = new THREE.Vector2();
    this.lookTimer = 0;
    this.talkT = 0;
    this.wink = 0;
    this.build();
  }

  build() {
    const h = this.head;
    const skullGeo = shapeHead(new THREE.SphereGeometry(HEAD_R, 48, 36));
    const skull = new THREE.Mesh(skullGeo, SKIN);
    skull.position.copy(C);
    skull.castShadow = skull.receiveShadow = true;
    h.add(skull);
    this.skull = skull;

    // painted layer for mouth, blush and freckles
    this.faceTex = {};
    for (const k of Object.keys(MOUTHS)) this.faceTex[k] = paintFace(k);
    const decalGeo = shapeHead(new THREE.SphereGeometry(HEAD_R * 1.004, 40, 30, PHI0, PHIL, TH0, THL));
    this.decal = new THREE.Mesh(decalGeo, new THREE.MeshPhysicalMaterial({ map: this.faceTex.smile, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.decal.position.copy(C);
    this.decal.renderOrder = 1;
    h.add(this.decal);

    // ears with a little inner fold
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), SKIN);
      e.position.set(0.238 * s, 0.17, -0.005); e.scale.set(0.55, 1, 0.78);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.008, 6, 14, Math.PI * 1.3), NOSE);
      inner.position.set(0.012 * s, 0, 0.0); inner.rotation.set(0, Math.PI / 2 * s, 1.2);
      e.add(inner);
      e.castShadow = true;
      h.add(e);
    }

    // nose: a soft button with a hint of a bridge
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), NOSE);
    nose.position.set(0, 0.112, 0.232); nose.scale.set(1.2, 0.8, 0.85);
    h.add(nose);
    const nhl = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3ec', transparent: true, opacity: 0.7 }));
    nhl.position.set(0.006, 0.118, 0.247); h.add(nhl);

    // eyes
    const eyeMat = new THREE.MeshPhysicalMaterial({ map: eyeTexture(), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
    const ballGeo = new THREE.SphereGeometry(EYE_R, 40, 24);
    const upGeo = new THREE.SphereGeometry(EYE_R * 1.07, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const loGeo = new THREE.SphereGeometry(EYE_R * 1.055, 32, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const lashLine = new THREE.TorusGeometry(EYE_R * 1.08, 0.0068, 6, 28, Math.PI);
    lashLine.rotateX(Math.PI / 2);
    // eyelash curve ends thicker at the outer corner
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group();
      g.position.set(0.087 * s, 0.177, 0.183);
      g.rotation.y = 0.2 * s;
      g.scale.set(1, 1.13, 1);
      const ball = new THREE.Mesh(ballGeo, eyeMat);
      g.add(ball);
      // catchlights: they stay put while the eye looks around, which is what makes eyes feel glossy
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 8), CATCH); c1.position.set(0.017, 0.018, EYE_R * 0.93); c1.scale.z = 0.4;
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 8, 6), CATCH); c2.position.set(-0.017, -0.019, EYE_R * 0.95); c2.scale.z = 0.4;
      g.add(c1, c2);
      const up = new THREE.Group();
      const upLid = new THREE.Mesh(upGeo, LID);
      const line = new THREE.Mesh(lashLine, LASH);
      up.add(upLid, line);
      // flicked lashes at the outer corner
      for (let i = 0; i < 3; i++) {
        const a = 0.25 + i * 0.32; // angle from the outer corner towards the middle
        const base = V(Math.cos(a) * EYE_R * 1.08 * s, 0, Math.sin(a) * EYE_R * 1.08);
        const dir = base.clone().normalize();
        const lash = taperTube([base, base.clone().addScaledVector(dir, 0.012).add(V(0, 0.008, 0)), base.clone().addScaledVector(dir, 0.02).add(V(0, 0.02 - i * 0.003, 0))], { radius: (t) => 0.0042 * (1 - t * 0.85), radial: 5, tubular: 6 });
        up.add(new THREE.Mesh(lash, LASH));
      }
      up.rotation.x = OPEN_UP;
      const lo = new THREE.Mesh(loGeo, LID);
      lo.rotation.x = OPEN_LO;
      g.add(up, lo);
      g.userData = { ball, up, lo, s, glints: [c1, c2] };
      h.add(g);
      return g;
    });

    // brows
    this.brows = [-1, 1].map((s) => {
      const g = new THREE.Group();
      g.position.set(0.09 * s, 0.248, 0.227);
      g.rotation.set(-0.25, 0.4 * s, 0);
      const geo = taperTube([V(-0.03 * s, -0.006, -0.004), V(0, 0.006, 0.004), V(0.033 * s, -0.001, -0.006)], { radius: (t) => 0.0085 - 0.004 * Math.max(0, t), radial: 6, tubular: 10, squashTo: V(0, 0, -1), squash: 0.5 });
      // inner end thicker for s = -1 too: taper from inner to outer, so flip curve for left
      const brow = new THREE.Mesh(geo, BROW);
      if (s < 0) brow.scale.x = 1;
      g.add(brow);
      g.userData.base = g.position.clone();
      h.add(g);
      return g;
    });
  }

  setMouth(kind) {
    if (kind === this.mouthKind) return;
    this.mouthKind = kind;
    this.decal.material.map = this.faceTex[kind];
  }

  // expr: smile | grin | cheer | proud | surprised | talk
  setExpression(expr) { this.expr = expr; }
  blinkNow() { this.blinkT = 0.0; }

  update(dt, t, { lookYaw = null, lookPitch = 0 } = {}) {
    const e = this.expr;
    // ----- blinking -----
    this.blinkT -= dt;
    if (this.blinkT < -0.16) {
      this.blinkT = 1.8 + Math.random() * 3.2;
      if (Math.random() < 0.18) this.blinkT = 0.25; // sometimes a double blink
    }
    const blink = this.blinkT < 0 ? Math.sin((-this.blinkT / 0.16) * Math.PI) : 0;

    // ----- where the eyes look -----
    this.lookTimer -= dt;
    if (lookYaw !== null) this.lookGoal.set(THREE.MathUtils.clamp(lookYaw, -0.45, 0.45), THREE.MathUtils.clamp(lookPitch, -0.25, 0.25));
    else if (this.lookTimer < 0) {
      this.lookTimer = 0.6 + Math.random() * 2.2;
      this.lookGoal.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.22);
      if (Math.random() < 0.4) this.lookGoal.set(0, 0);
    }
    // eyes snap quickly (saccades), not slowly
    this.look.lerp(this.lookGoal, 1 - Math.exp(-dt * 22));

    // ----- per expression targets -----
    let up = OPEN_UP, lo = OPEN_LO, browY = 0, browTilt = 0, mouth = 'smile';
    if (e === 'grin') { mouth = 'grin'; lo = 0.55; browY = 0.006; }
    else if (e === 'cheer') { mouth = 'cheer'; up = CLOSED_UP; lo = 0.45; browY = 0.012; browTilt = 0.12; }
    else if (e === 'proud') { mouth = 'smirk'; lo = 0.5; browY = 0.004; }
    else if (e === 'surprised') { mouth = 'o'; up = -1.0; browY = 0.016; }
    else if (e === 'soft') { mouth = 'soft'; up = -0.62; }
    else if (e === 'talk') { mouth = Math.sin(t * 15) + Math.sin(t * 9.3) > 0.2 ? 'talk' : 'smile'; browY = 0.004 + Math.sin(t * 4) * 0.003; }
    this.setMouth(mouth);

    const k = 1 - Math.exp(-dt * 16);
    this.eyes.forEach((g) => {
      const { ball, up: U, lo: L, s } = g.userData;
      const winkHere = e === 'proud' && s < 0;
      const upT = winkHere ? CLOSED_UP : THREE.MathUtils.lerp(up, CLOSED_UP, blink);
      const loT = winkHere ? 0.42 : lo;
      // the upper lid follows the eye a little when looking up or down
      U.rotation.x = THREE.MathUtils.lerp(U.rotation.x, upT - this.look.y * 0.5 * (1 - blink), winkHere ? k : (blink > 0 ? 1 : k));
      L.rotation.x = THREE.MathUtils.lerp(L.rotation.x, loT, k);
      const shut = winkHere || blink > 0.45;
      g.userData.glints.forEach((c) => (c.visible = !shut));
      ball.rotation.y = this.look.x;
      ball.rotation.x = -this.look.y;
    });
    this.brows.forEach((b) => {
      const s = Math.sign(b.position.x);
      const raise = browY + (e === 'proud' && s > 0 ? 0.01 : 0) - blink * 0.003;
      b.position.y = THREE.MathUtils.lerp(b.position.y, b.userData.base.y + raise, k);
      b.rotation.z = THREE.MathUtils.lerp(b.rotation.z, -browTilt * s, k);
    });
  }
}
