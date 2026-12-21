// Townspeople: little 3D characters who live around town, walk about,
// turn to look at you and talk when you come close.
// The character models are built here; what they say lives in story.js.
import * as THREE from 'three';
import { rbox } from './util.js';

const geoCache = new Map();
const G = (key, make) => { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); };
const sphere = (r, w = 18, h = 14) => G(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));
const capsule = (r, len) => G(`c${r},${len}`, () => new THREE.CapsuleGeometry(r, len, 5, 12));
const cyl = (a, b, h, s = 16) => G(`y${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
const lathe = (key, pts, seg = 24) => G('l' + key, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg));
const torus = (r, t, arc = Math.PI * 2) => G(`t${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 8, 20, arc));

const matCache = new Map();
function cloth(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!matCache.has(key)) {
    matCache.set(key, o.physical
      ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, sheen: 0.5, sheenColor: new THREE.Color('#ffffff'), ...o, physical: undefined })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o }));
  }
  return matCache.get(key);
}
const EYE = cloth('#2a1d3a', { roughness: 0.15 });
const WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const CHEEK = new THREE.MeshBasicMaterial({ color: '#ff8fa3', transparent: true, opacity: 0.4, depthWrite: false });
const MOUTH = cloth('#b8405a', { roughness: 0.5 });

function m(geo, material, x = 0, y = 0, z = 0, shadow = false) {
  const o = new THREE.Mesh(geo, material);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  return o;
}

// little stripy / dotty cloth textures
const texCache = new Map();
function patternTex(kind, a, b) {
  const key = kind + a + b;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, 64, 64);
  g.fillStyle = b;
  if (kind === 'stripes') for (let i = 0; i < 4; i++) g.fillRect(0, i * 16, 64, 7);
  if (kind === 'dots') for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  if (kind === 'checks') { g.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { g.fillRect(i * 16, 0, 8, 64); g.fillRect(0, i * 16, 64, 8); } }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}
function topMat(o) {
  if (!o.pattern) return cloth(o.top, { physical: true, sheen: 0.3 });
  const key = 'pat' + o.pattern + o.top + o.topInk;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ map: patternTex(o.pattern, o.top, o.topInk), roughness: 0.75 }));
  return matCache.get(key);
}

// ---------------------------------------------------------------------------
// A person. o = { skin, hair, hairStyle, top, bottom, bottomType, shoes, kid, hat, glasses, ... }
export class Person {
  constructor(o) {
    this.o = o;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.phase = Math.random() * 6;
    this.blink = 1 + Math.random() * 3;
    this.wave = 0; this.hop = 0; this.talk = 0;
    this.lookYaw = 0;
    if (o.kind === 'dog') this.buildDog(o); else this.buildPerson(o);
    this.root.scale.setScalar(o.scale || 1);
  }

  buildPerson(o) {
    const b = this.body;
    const skin = cloth(o.skin, { roughness: 0.6 });
    const topM = topMat(o);
    const bottomM = cloth(o.bottom, { roughness: 0.75 });
    const shoeM = cloth(o.shoes || '#ffffff', { roughness: 0.5 });
    const furry = o.head === 'poodle';
    const legSkin = furry ? cloth(o.skin, { roughness: 0.95 }) : skin;
    const hipY = 0.84;
    const pants = o.bottomType === 'pants';
    const shorts = o.bottomType === 'shorts';
    // legs: thigh pivot + knee pivot, so people can walk and sit
    this.legs = [-1, 1].map((s) => {
      const hip = new THREE.Group(); hip.position.set(0.1 * s, hipY, 0);
      hip.add(m(capsule(0.085, 0.26), pants || shorts ? bottomM : (o.tights ? cloth(o.tights) : legSkin), 0, -0.2, 0, true));
      const knee = new THREE.Group(); knee.position.y = -0.4;
      knee.add(m(capsule(0.07, 0.26), pants ? bottomM : (o.tights ? cloth(o.tights) : legSkin), 0, -0.19, 0, true));
      knee.add(m(rbox(0.16, 0.11, 0.27, 0.05), shoeM, 0, -0.38, 0.045, true));
      hip.add(knee);
      b.add(hip);
      hip.userData.knee = knee;
      return hip;
    });
    // torso
    b.add(m(lathe('torso', [[0.001, 0.78], [0.17, 0.8], [0.19, 0.95], [0.205, 1.12], [0.22, 1.27], [0.17, 1.37], [0.001, 1.39]]), topM, 0, 0, 0, true));
    // bottoms
    if (o.bottomType === 'skirt' || o.bottomType === 'dress') {
      const flare = o.bottomType === 'dress' ? 0.4 : 0.34;
      b.add(m(lathe('skirt' + flare, [[0.001, 1.0], [0.2, 1.0], [0.25, 0.82], [flare, 0.55], [flare - 0.02, 0.53], [0.001, 0.53]], 28), o.bottomType === 'dress' ? topM : bottomM, 0, 0, 0, true));
    } else {
      b.add(m(lathe('hips', [[0.001, 0.72], [0.19, 0.74], [0.2, 0.86], [0.19, 0.98], [0.001, 0.99]]), bottomM, 0, 0, 0, true));
    }
    if (o.apron) {
      b.add(m(rbox(0.32, 0.5, 0.04, 0.02), cloth(o.apron), 0, 0.92, 0.2));
      b.add(m(rbox(0.16, 0.1, 0.02, 0.01), cloth('#ffffff'), 0, 0.88, 0.225));
    }
    if (o.necklace) {
      for (let i = 0; i < 11; i++) { const a = -1.2 + i * 0.24; b.add(m(sphere(0.022, 8, 6), cloth(o.necklace, { roughness: 0.2, metalness: 0.2 }), Math.sin(a) * 0.15, 1.34 - Math.cos(a * 0.8) * 0.06 + 0.02, Math.cos(a) * 0.13)); }
    }
    if (o.bag) {
      const strap = m(torus(0.3, 0.015), cloth('#6b4b33'), 0, 1.05, 0); strap.rotation.set(0, Math.PI / 2, 0.75); strap.scale.set(1, 1.25, 0.9); b.add(strap);
      b.add(m(rbox(0.26, 0.26, 0.12, 0.04), cloth(o.bag), 0.24, 0.82, 0.08, true));
      b.add(m(rbox(0.27, 0.12, 0.13, 0.03), cloth('#ffffff'), 0.24, 0.92, 0.085));
    }
    b.add(m(cyl(0.055, 0.06, 0.12, 12), skin, 0, 1.43, 0));
    // arms
    this.arms = [-1, 1].map((s) => {
      const p = new THREE.Group(); p.position.set(0.25 * s, 1.3, 0);
      p.add(m(capsule(0.066, 0.2), o.sleeves === 'none' ? skin : topM, 0, -0.14, 0, true));
      p.add(m(capsule(0.056, 0.2), o.sleeves === 'long' ? topM : skin, 0, -0.38, 0, true));
      p.add(m(sphere(0.066, 12, 10), furry ? legSkin : skin, 0, -0.55, 0));
      p.rotation.z = 0.12 * s;
      b.add(p);
      return p;
    });
    if (o.hold) this.arms[0].add(o.hold);
    // head
    const head = new THREE.Group(); head.position.y = 1.47; b.add(head); this.head = head;
    if (furry) this.buildPoodleHead(head, o, legSkin);
    else this.buildFace(head, o, skin);
    this.topY = 2.05;
  }

  buildFace(head, o, skin) {
    head.add(m(sphere(0.23, 30, 22), skin, 0, 0.2, 0, true));
    for (const s of [-1, 1]) { const e = m(sphere(0.045, 10, 8), skin, 0.225 * s, 0.18, 0); e.scale.set(0.6, 1, 0.8); head.add(e); }
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group(); g.position.set(0.078 * s, 0.2, 0.198); g.rotation.y = 0.2 * s;
      const e = m(sphere(1, 14, 10), EYE); e.scale.set(0.034, 0.046, 0.024);
      g.add(e, m(sphere(0.011, 6, 6), WHITE, 0.01, 0.018, 0.022));
      head.add(g); return g;
    });
    const hairM = cloth(o.hair, { physical: true, roughness: 0.5, sheen: 0.8 });
    for (const s of [-1, 1]) { const br = m(rbox(0.07, 0.016, 0.02, 0.008), cloth(o.brow || o.hair), 0.08 * s, 0.27, 0.205); br.rotation.z = -0.15 * s; head.add(br); }
    for (const s of [-1, 1]) { const c = m(G('cheek', () => new THREE.CircleGeometry(0.035, 16)), CHEEK, 0.135 * s, 0.13, 0.19); c.rotation.y = 0.6 * s; head.add(c); }
    head.add(m(sphere(0.024, 10, 8), skin, 0, 0.15, 0.228));
    const mouth = m(torus(0.03, 0.007, Math.PI), MOUTH, 0, 0.095, 0.2); mouth.rotation.set(-0.2, 0, Math.PI); head.add(mouth);
    this.mouth = mouth;
    if (o.glasses) {
      const fr = cloth(o.glasses, { roughness: 0.3, metalness: 0.3 });
      for (const s of [-1, 1]) head.add(m(torus(0.05, 0.008), fr, 0.08 * s, 0.2, 0.215));
      head.add(m(rbox(0.06, 0.012, 0.012, 0.005), fr, 0, 0.21, 0.225));
    }
    if (o.mustache) for (const s of [-1, 1]) { const mu = m(sphere(0.03, 10, 8), cloth(o.brow || o.hair), 0.03 * s, 0.118, 0.222); mu.scale.set(1.15, 0.45, 0.55); mu.rotation.z = 0.35 * s; head.add(mu); }
    // hair styles
    const st = o.hairStyle;
    const capH = (cover = 0.55, tilt = -0.55) => { const c = m(G('cap' + cover, () => new THREE.SphereGeometry(0.245, 28, 18, 0, Math.PI * 2, 0, Math.PI * cover)), hairM, 0, 0.21, 0, true); c.rotation.x = tilt; head.add(c); };
    if (st === 'bun') {
      capH(0.52, -0.35);
      head.add(m(sphere(0.12, 16, 12), hairM, 0, 0.44, -0.08, true));
      { const r = m(torus(0.07, 0.02), cloth('#ff8fc8'), 0, 0.42, -0.06); r.rotation.x = 1.2; head.add(r); }
    } else if (st === 'short') {
      capH(0.5, -0.5);
      const back = m(sphere(0.235, 20, 14), hairM, 0, 0.19, -0.04); back.scale.set(1.02, 0.95, 0.9); head.add(back);
    } else if (st === 'side') { // bald top, hair around the sides
      const ring = m(torus(0.2, 0.06), hairM, 0, 0.18, -0.03); ring.rotation.x = Math.PI / 2; ring.scale.set(1.12, 1.05, 1); head.add(ring);
    } else if (st === 'curly') {
      capH(0.5, -0.45);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2; const y = 0.2 + Math.sin(i * 1.7) * 0.06;
        if (Math.cos(a) > 0.55) continue; // keep the face clear
        head.add(m(sphere(0.085, 10, 8), hairM, Math.sin(a) * 0.235, y + 0.05, Math.cos(a) * 0.235 - 0.02, true));
      }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; head.add(m(sphere(0.09, 10, 8), hairM, Math.sin(a) * 0.12, 0.4, Math.cos(a) * 0.12 - 0.04)); }
      for (const s of [-1, 1]) for (let j = 0; j < 3; j++) head.add(m(sphere(0.075, 10, 8), hairM, 0.19 * s, 0.06 - j * 0.09, -0.08 - j * 0.02, true));
    } else if (st === 'puffs') {
      capH(0.55, -0.5);
      for (const s of [-1, 1]) head.add(m(sphere(0.12, 14, 10), hairM, 0.2 * s, 0.4, -0.05, true));
    }
    // hats
    if (o.hat === 'cap') { // backwards baseball cap
      const hm = cloth(o.hatColor || '#4fb3ff', { roughness: 0.5 });
      const d = m(G('dome', () => new THREE.SphereGeometry(0.25, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), hm, 0, 0.24, 0, true); d.rotation.x = -0.15; head.add(d);
      const brim = m(rbox(0.26, 0.025, 0.18, 0.01), hm, 0, 0.27, -0.27); brim.rotation.x = -0.25; head.add(brim);
      head.add(m(sphere(0.025, 8, 6), cloth('#ffffff'), 0, 0.49, -0.02));
    } else if (o.hat === 'mail') {
      const hm = cloth(o.hatColor || '#3d6fd6', { roughness: 0.5 });
      head.add(m(cyl(0.23, 0.25, 0.14, 20), hm, 0, 0.4, -0.01, true));
      const brim = m(rbox(0.26, 0.025, 0.14, 0.01), cloth('#22346e'), 0, 0.34, 0.24); brim.rotation.x = 0.2; head.add(brim);
      head.add(m(rbox(0.08, 0.06, 0.02, 0.01), cloth('#ffd23f', { metalness: 0.6, roughness: 0.3 }), 0, 0.42, 0.24));
    } else if (o.hat === 'sun') {
      const straw = cloth('#f3d18a', { roughness: 0.9 });
      head.add(m(cyl(0.48, 0.5, 0.025, 28), straw, 0, 0.36, 0, true));
      head.add(m(cyl(0.2, 0.24, 0.17, 20), straw, 0, 0.45, 0, true));
      head.add(m(cyl(0.245, 0.245, 0.05, 20), cloth(o.hatColor || '#58b368'), 0, 0.39, 0));
    }
  }

  buildPoodleHead(head, o, fur) {
    head.add(m(sphere(0.21, 24, 18), fur, 0, 0.2, 0, true));
    // top knot and ear poofs
    head.add(m(sphere(0.17, 16, 12), fur, 0, 0.42, -0.03, true));
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) head.add(m(sphere(0.095 - j * 0.008, 12, 10), fur, 0.21 * s, 0.2 - j * 0.11, -0.02, true));
    const snout = m(sphere(0.1, 16, 12), fur, 0, 0.12, 0.18); snout.scale.set(0.9, 0.75, 1.1); head.add(snout);
    head.add(m(sphere(0.035, 10, 8), EYE, 0, 0.15, 0.29));
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group(); g.position.set(0.085 * s, 0.24, 0.17); g.rotation.y = 0.3 * s;
      const e = m(sphere(1, 12, 10), EYE); e.scale.set(0.03, 0.04, 0.02);
      g.add(e, m(sphere(0.01, 6, 6), WHITE, 0.008, 0.015, 0.018));
      head.add(g); return g;
    });
    // lashes
    for (const s of [-1, 1]) { const l = m(torus(0.035, 0.006, Math.PI * 0.8), EYE, 0.085 * s, 0.25, 0.18); l.rotation.set(0, 0.3 * s, Math.PI * 0.1); head.add(l); }
    const mouth = m(torus(0.025, 0.007, Math.PI), MOUTH, 0, 0.07, 0.25); mouth.rotation.set(-0.4, 0, Math.PI); head.add(mouth); this.mouth = mouth;
    // big bow
    const bow = cloth(o.bow || '#ff5fa2', { roughness: 0.4 });
    for (const s of [-1, 1]) { const w = m(G('bowwing', () => new THREE.ConeGeometry(0.08, 0.16, 12)), bow, 0.08 * s, 0.56, -0.03); w.rotation.z = (Math.PI / 2) * s; head.add(w); }
    head.add(m(sphere(0.04, 10, 8), bow, 0, 0.56, -0.03));
    for (const s of [-1, 1]) { const c = m(G('cheek', () => new THREE.CircleGeometry(0.035, 16)), CHEEK, 0.12 * s, 0.14, 0.18); c.rotation.y = 0.6 * s; head.add(c); }
  }

  // Biscuit the puppy
  buildDog(o) {
    const b = this.body;
    const fur = cloth(o.fur, { roughness: 0.9 });
    const dark = cloth(o.ears || '#a86b3c', { roughness: 0.9 });
    const torso = m(capsule(0.16, 0.36), fur, 0, 0.42, 0, true); torso.rotation.x = Math.PI / 2; b.add(torso);
    b.add(m(sphere(0.13, 12, 10), cloth('#fff7ee', { roughness: 0.9 }), 0, 0.38, 0.17));
    this.legs = [];
    for (const [x, z] of [[-0.09, 0.18], [0.09, 0.18], [-0.09, -0.18], [0.09, -0.18]]) {
      const p = new THREE.Group(); p.position.set(x, 0.32, z);
      p.add(m(capsule(0.05, 0.16), fur, 0, -0.14, 0, true));
      p.add(m(sphere(0.06, 10, 8), cloth('#fff7ee'), 0, -0.27, 0.02));
      b.add(p); this.legs.push(p);
    }
    const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.3);
    const tt = m(capsule(0.035, 0.18), fur, 0, 0.1, -0.03); tt.rotation.x = -0.6; tail.add(tt);
    b.add(tail); this.tail = tail;
    const head = new THREE.Group(); head.position.set(0, 0.66, 0.3); b.add(head); this.head = head;
    head.add(m(sphere(0.17, 20, 16), fur, 0, 0, 0, true));
    const snout = m(sphere(0.09, 14, 10), cloth('#fff7ee', { roughness: 0.9 }), 0, -0.05, 0.13); snout.scale.set(1.1, 0.8, 1.1); head.add(snout);
    head.add(m(sphere(0.035, 10, 8), EYE, 0, -0.01, 0.23));
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group(); g.position.set(0.07 * s, 0.05, 0.14);
      const e = m(sphere(1, 12, 10), EYE); e.scale.set(0.028, 0.034, 0.02);
      g.add(e, m(sphere(0.009, 6, 6), WHITE, 0.008, 0.012, 0.017));
      head.add(g); return g;
    });
    this.ears = [-1, 1].map((s) => { const e = m(sphere(0.08, 12, 10), dark, 0.15 * s, 0.0, -0.02, true); e.scale.set(0.45, 1.1, 0.8); e.rotation.z = 0.3 * s; head.add(e); return e; });
    const tongue = m(sphere(0.03, 8, 6), cloth('#ff7a8a'), 0, -0.11, 0.17); tongue.scale.set(1, 0.4, 1.2); head.add(tongue);
    this.mouth = tongue;
    // collar with tag
    const collar = m(torus(0.12, 0.022), cloth(o.collar || '#ff5fa2'), 0, 0.55, 0.24); collar.rotation.x = 1.2; b.add(collar);
    { const tag = m(cyl(0.035, 0.035, 0.012, 12), cloth('#ffd23f', { metalness: 0.7, roughness: 0.25 }), 0, 0.45, 0.33); tag.rotation.x = Math.PI / 2; b.add(tag); }
    this.bowGroup = new THREE.Group(); this.bowGroup.visible = false; head.add(this.bowGroup);
    const bm = cloth('#ff5fa2', { roughness: 0.4 });
    for (const s of [-1, 1]) { const w = m(G('bowwing', () => new THREE.ConeGeometry(0.08, 0.16, 12)), bm, 0.07 * s, 0.17, -0.02); w.rotation.z = (Math.PI / 2) * s; w.scale.setScalar(0.7); this.bowGroup.add(w); }
    this.bowGroup.add(m(sphere(0.03, 8, 6), bm, 0, 0.17, -0.02));
    this.topY = 1.0;
  }

  // A cape (for Leo once he gets one)
  addCape(color) {
    if (this.cape) this.cape.removeFromParent();
    const geo = G('npccape', () => { const g = new THREE.CylinderGeometry(0.24, 0.42, 0.85, 20, 1, true, Math.PI * 0.55, Math.PI * 0.9); g.translate(0, -0.42, 0); return g; });
    const c = m(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide }), 0, 1.36, -0.03, true);
    this.body.add(c);
    this.cape = c;
  }

  // speed: 0..1 walking. pose: 'stand' | 'sit' | 'skate'
  update(dt, speed = 0, pose = 'stand') {
    this.phase += dt * (2 + speed * 7);
    const w = Math.sin(this.phase);
    // blink
    this.blink -= dt;
    const closed = this.blink < 0.12;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3.5;
    for (const e of this.eyes || []) e.scale.y = THREE.MathUtils.lerp(e.scale.y, closed ? 0.1 : 1, 1 - Math.exp(-dt * 30));
    // talking mouth
    if (this.mouth) {
      const open = this.talk > 0 ? 1 + Math.abs(Math.sin(this.phase * 3.3)) * 1.6 : 1;
      this.mouth.scale.y = THREE.MathUtils.lerp(this.mouth.scale.y, open, 1 - Math.exp(-dt * 20));
    }
    if (this.talk > 0) this.talk -= dt;
    // head turns toward whoever they're looking at
    if (this.head) this.head.rotation.y = THREE.MathUtils.lerp(this.head.rotation.y, this.lookYaw, 1 - Math.exp(-dt * 6));

    if (this.o.kind === 'dog') {
      const k = Math.min(1, speed * 1.5);
      this.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.phase * 1.6 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.7 * k; });
      this.tail.rotation.z = Math.sin(this.phase * (this.happy ? 9 : 3)) * (this.happy ? 0.8 : 0.4);
      this.body.position.y = Math.abs(w) * 0.04 * k + Math.max(0, Math.sin(this.hop * 10)) * (this.hop > 0 ? 0.2 : 0);
      this.ears.forEach((e, i) => { e.rotation.x = Math.sin(this.phase * 1.6 + i) * 0.2 * k; });
      if (this.hop > 0) this.hop -= dt;
      return;
    }

    const [L, R] = this.legs;
    const [AL, AR] = this.arms;
    if (pose === 'sit') {
      for (const l of this.legs) { l.rotation.x = -1.45; l.userData.knee.rotation.x = 1.45; }
      this.body.position.y = -0.27;
      AL.rotation.x = AR.rotation.x = -0.5;
    } else if (pose === 'skate') {
      L.rotation.x = -0.25; L.userData.knee.rotation.x = 0.4;
      R.rotation.x = 0.15; R.userData.knee.rotation.x = 0.3;
      this.body.position.y = -0.05 + Math.sin(this.phase * 0.7) * 0.015;
      AL.rotation.z = 0.7; AR.rotation.z = -0.7; AL.rotation.x = AR.rotation.x = 0;
    } else {
      const k = Math.min(1, speed * 1.4);
      L.rotation.x = w * 0.55 * k; R.rotation.x = -w * 0.55 * k;
      L.userData.knee.rotation.x = Math.max(0, -w) * 0.7 * k;
      R.userData.knee.rotation.x = Math.max(0, w) * 0.7 * k;
      AL.rotation.x = -w * 0.5 * k; AR.rotation.x = w * 0.5 * k;
      AL.rotation.z = 0.12; AR.rotation.z = -0.12;
      this.body.position.y = Math.abs(w) * 0.035 * k + Math.sin(this.phase * 0.5) * 0.006 * (1 - k);
    }
    // hop for joy
    if (this.hop > 0) { this.hop -= dt; this.body.position.y += Math.max(0, Math.sin(this.hop * 12)) * 0.18; }
    // wave hello with the right arm
    if (this.wave > 0) {
      this.wave -= dt;
      const k = Math.min(1, this.wave * 3);
      AR.rotation.z = THREE.MathUtils.lerp(AR.rotation.z, -2.6, k);
      AR.rotation.x = Math.sin(this.wave * 14) * 0.3 * k;
    }
    // talking adds a little head bob
    if (this.head) this.head.rotation.x = this.talk > 0 ? Math.sin(this.phase * 1.7) * 0.06 : THREE.MathUtils.lerp(this.head.rotation.x, 0, 0.1);
  }
}

// a skateboard for Leo
export function skateboard() {
  const g = new THREE.Group();
  g.add(m(rbox(0.3, 0.05, 0.95, 0.025), cloth('#ff5fa2', { roughness: 0.4 }), 0, 0.12, 0, true));
  g.add(m(rbox(0.28, 0.01, 0.9, 0.005), cloth('#2b2140', { roughness: 0.9 }), 0, 0.15, 0));
  for (const z of [-0.32, 0.32]) for (const x of [-0.12, 0.12]) { const w = m(cyl(0.045, 0.045, 0.05, 12), cloth('#ffd23f'), x, 0.05, z); w.rotation.z = Math.PI / 2; g.add(w); }
  return g;
}

// a watering can for Grandpa Joe
export function wateringCan() {
  const g = new THREE.Group();
  const c = cloth('#5fb8ff', { roughness: 0.35, metalness: 0.3 });
  g.add(m(cyl(0.09, 0.1, 0.2, 14), c, 0, -0.62, 0.08));
  const spout = m(cyl(0.015, 0.025, 0.28, 8), c, 0, -0.58, 0.25); spout.rotation.x = 1.0; g.add(spout);
  const h = m(torus(0.07, 0.015, Math.PI), c, 0, -0.5, 0.06); g.add(h);
  return g;
}

// floating bubble above someone's head: '!' new story, '…' chit-chat, '★' ready to hand in
const bubbleTex = new Map();
export function bubbleTexture(sym) {
  if (bubbleTex.has(sym)) return bubbleTex.get(sym);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const col = sym === '!' ? '#ffc21a' : sym === '★' ? '#ff5fa2' : '#ffffff';
  g.shadowColor = 'rgba(80,40,120,0.35)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
  g.fillStyle = col;
  g.beginPath(); g.arc(64, 56, 44, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(50, 92); g.lineTo(64, 116); g.lineTo(78, 92); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = sym === '…' ? '#7a5cff' : sym === '♥' ? '#ff5fa2' : '#ffffff';
  g.font = `700 ${sym === '…' ? 64 : 64}px Fredoka, system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(sym, 64, sym === '…' ? 50 : 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  bubbleTex.set(sym, t);
  return t;
}
