import * as THREE from 'three';
import { rbox, mat, mesh, StaticBatcher, canvasTex, signTexture, rand, pick, shade } from './util.js';
import { ITEMS, lootFor } from './data.js';

const SKY_VERT = `varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const SKY_FRAG = `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; uniform float stars; varying vec3 vP;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
void main(){ vec3 d = normalize(vP - cameraPosition); float y = d.y;
  vec3 c = y > 0. ? mix(mid, top, pow(smoothstep(0., .6, y), .8)) : mix(mid, bot, smoothstep(0., -.2, y));
  float s = max(dot(d, normalize(sunDir)), 0.); c += vec3(1.,.85,.6) * pow(s, 64.) * .9 + vec3(1.,.8,.6) * pow(s, 6.) * .18;
  vec3 g = floor(d * 220.); float st = step(.9965, h(g)) * smoothstep(.05,.3,y) * stars; c += st;
  gl_FragColor = vec4(c, 1.); }`;

export function makeSky(top, mid, bot, sunDir, stars = 0) {
  const m = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bot: { value: new THREE.Color(bot) }, sunDir: { value: sunDir.clone() }, stars: { value: stars } },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), m);
  s.renderOrder = -1;
  return s;
}

export const glowTex = canvasTex(128, 128, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,250,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
});

export const sparkleTex = canvasTex(128, 128, (g, w) => {
  g.translate(w / 2, w / 2);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,230,250,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const r = i % 2 ? 10 : 62; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
});

const grassTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#8fd17a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2400; i++) { g.fillStyle = pick(['#86c972', '#9ad986', '#7fc06b', '#a3df8f']); g.globalAlpha = 0.5; g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(2, 9), 0, 7); g.fill(); }
  g.globalAlpha = 1;
}, { repeat: 30 });

const roadTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5d6170'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(255,255,255,${rand(0, 0.06)})`; g.fillRect(rand(0, w), rand(0, h), 2, 2); }
  g.fillStyle = '#fff3c4'; g.fillRect(w / 2 - 5, 20, 10, h / 2 - 20);
});

const plazaTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#f3e7dc'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(190,160,150,.55)'; g.lineWidth = 3;
  for (let r = 30; r < 360; r += 34) { g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke(); }
  for (let a = 0; a < 48; a++) { const an = (a / 48) * Math.PI * 2; g.beginPath(); g.moveTo(w / 2 + Math.cos(an) * 30, h / 2 + Math.sin(an) * 30); g.lineTo(w / 2 + Math.cos(an) * 360, h / 2 + Math.sin(an) * 360); g.stroke(); }
  g.fillStyle = 'rgba(255,170,200,.35)';
  for (let a = 0; a < 12; a++) { const an = (a / 12) * Math.PI * 2; g.beginPath(); g.arc(w / 2 + Math.cos(an) * 200, h / 2 + Math.sin(an) * 200, 14, 0, 7); g.fill(); }
});

function stripes(c1, c2, n = 8) {
  return canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect((i * w) / n, 0, w / n + 1, h); } });
}

export class Town {
  constructor(env) {
    this.scene = new THREE.Scene();
    this.colliders = [];  // {minX,maxX,minZ,maxZ} or {x,z,r}
    this.spots = [];      // interactables
    this.ground = [];     // loose items lying around
    this.clouds = [];
    this.anim = [];
    this.batch = new StaticBatcher();
    this.env = env;
    this.setupLights();
    this.buildGround();
    this.buildPlaza();
    this.buildBuildings();
    this.buildNature();
    this.buildProps();
    this.batch.build(this.scene);
    for (let i = 0; i < 7; i++) this.spawnGroundItem();
  }

  setupLights() {
    const s = this.scene;
    s.environment = this.env;
    s.environmentIntensity = 0.55;
    this.sunDir = new THREE.Vector3(-0.5, 0.75, 0.45).normalize();
    s.add(makeSky('#5fb8ff', '#ffe9f2', '#cfe7d6', this.sunDir));
    s.fog = new THREE.Fog('#ffeaf3', 55, 140);
    s.add(new THREE.HemisphereLight('#dff1ff', '#9bc78a', 0.9));
    const sun = new THREE.DirectionalLight('#fff1dc', 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera; c.left = -22; c.right = 22; c.top = 22; c.bottom = -22; c.near = 1; c.far = 120;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
    s.add(sun, sun.target);
    this.sun = sun;
  }

  followShadow(p) {
    this.sun.position.copy(p).addScaledVector(this.sunDir, 50);
    this.sun.target.position.copy(p);
  }

  box(minX, maxX, minZ, maxZ) { this.colliders.push({ minX, maxX, minZ, maxZ }); }
  circle(x, z, r) { this.colliders.push({ x, z, r }); }

  buildGround() {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
    grassTex.repeat.set(60, 60);
    g.rotation.x = -Math.PI / 2; g.receiveShadow = true;
    this.scene.add(g);
    const road = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 });
    const walk = mat('#ebe3ea', { roughness: 0.9 });
    const curb = mat('#d4cbd6', { roughness: 0.9 });
    // east-west road
    for (const s of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(42, 8), road.clone());
      r.material.map = roadTex.clone(); r.material.map.needsUpdate = true; r.material.map.repeat.set(10, 1); r.material.map.rotation = Math.PI / 2; r.material.map.center.set(0.5, 0.5);
      r.rotation.x = -Math.PI / 2; r.position.set(s * 29, 0.02, 0); r.receiveShadow = true; this.scene.add(r);
      const r2 = new THREE.Mesh(new THREE.PlaneGeometry(8, 42), road.clone());
      r2.material.map = roadTex.clone(); r2.material.map.needsUpdate = true; r2.material.map.repeat.set(1, 10);
      r2.rotation.x = -Math.PI / 2; r2.position.set(0, 0.02, s * 29); r2.receiveShadow = true; this.scene.add(r2);
      for (const side of [-1, 1]) {
        this.batch.addMesh(mesh(rbox(42, 0.25, 2.6, 0.1), walk, s * 29, 0.1, side * 5.3));
        this.batch.addMesh(mesh(rbox(2.6, 0.25, 42, 0.1), walk, side * 5.3, 0.1, s * 29));
        this.batch.addMesh(mesh(rbox(42, 0.28, 0.3, 0.1), curb, s * 29, 0.12, side * 4.05));
        this.batch.addMesh(mesh(rbox(0.3, 0.28, 42, 0.1), curb, side * 4.05, 0.12, s * 29));
      }
    }
    // crosswalk stripes
    const zebra = mat('#ffffff', { roughness: 0.8 });
    for (const [x, z, rot] of [[11, 0, 0], [-11, 0, 0], [0, 11, 1], [0, -11, 1]]) for (let i = -3; i <= 3; i++) {
      const m = mesh(rbox(rot ? 0.6 : 1.6, 0.04, rot ? 1.6 : 0.6, 0.02), zebra, x + (rot ? i * 1.1 : 0), 0.04, z + (rot ? 0 : i * 1.1), { cast: false });
      this.batch.addMesh(m);
    }
    // world edge: soft hills + hedge
    const hill = mat('#7cc46c', { roughness: 1 });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const r = rand(85, 110);
      const h = new THREE.Mesh(new THREE.SphereGeometry(rand(16, 30), 20, 12), hill);
      h.scale.y = rand(0.35, 0.6);
      h.position.set(Math.cos(a) * r, -2, Math.sin(a) * r);
      this.scene.add(h);
    }
    const hedge = mat('#5fae5a', { roughness: 0.9 });
    for (const s of [-1, 1]) {
      for (let i = -48; i <= 48; i += 4) {
        if (Math.abs(i) < 5) continue;
        this.batch.addMesh(mesh(rbox(4.2, 1.4, 1.4, 0.6), hedge, i, 0.7, s * 50));
        this.batch.addMesh(mesh(rbox(1.4, 1.4, 4.2, 0.6), hedge, s * 50, 0.7, i));
      }
    }
    this.box(-60, 60, 49, 60); this.box(-60, 60, -60, -49); this.box(49, 60, -60, 60); this.box(-60, -49, -60, 60);
  }

  buildPlaza() {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 0.2, 64), new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.8 }));
    p.position.y = 0.08; p.receiveShadow = true; this.scene.add(p);
    // fountain
    const stone = mat('#f6eef4', { roughness: 0.5 });
    const pinkStone = mat('#ffc2da', { roughness: 0.5 });
    this.batch.addMesh(mesh(new THREE.TorusGeometry(3.2, 0.35, 16, 60).rotateX(Math.PI / 2), stone, 0, 0.55, 0));
    this.batch.addMesh(mesh(new THREE.CylinderGeometry(3.3, 3.4, 0.5, 48), pinkStone, 0, 0.3, 0));
    this.batch.addMesh(mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.2, 24), stone, 0, 1.3, 0));
    this.batch.addMesh(mesh(new THREE.CylinderGeometry(1.4, 0.9, 0.3, 32), pinkStone, 0, 2.4, 0));
    this.batch.addMesh(mesh(new THREE.TorusGeometry(1.4, 0.12, 12, 40).rotateX(Math.PI / 2), stone, 0, 2.55, 0));
    this.batch.addMesh(mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.9, 16), stone, 0, 2.95, 0));
    const water = new THREE.MeshPhysicalMaterial({ color: '#7fd3ff', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.85, clearcoat: 1, envMapIntensity: 1.5 });
    const w1 = mesh(new THREE.CylinderGeometry(3.05, 3.05, 0.05, 48), water, 0, 0.62, 0, { cast: false });
    const w2 = mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.05, 32), water, 0, 2.5, 0, { cast: false });
    this.scene.add(w1, w2);
    this.water = [w1, w2];
    // fountain spray particles
    const n = 140;
    const pos = new Float32Array(n * 3);
    this.drops = Array.from({ length: n }, () => ({ t: Math.random(), a: Math.random() * Math.PI * 2, s: rand(0.7, 1.2) }));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.spray = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#e8f8ff', size: 0.16, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.spray);
    this.circle(0, 0, 3.8);
    // benches around the plaza
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      this.bench(Math.cos(a) * 7.2, Math.sin(a) * 7.2, -a + Math.PI / 2);
    }
    // flower pots
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      this.flowerPot(Math.cos(a) * 8.7, Math.sin(a) * 8.7);
    }
  }

  bench(x, z, rot) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
    const wood = mat('#c98b5b', { roughness: 0.7 });
    const iron = mat('#3c3a4a', { roughness: 0.4, metalness: 0.6 });
    for (let i = 0; i < 3; i++) g.add(mesh(rbox(2.2, 0.08, 0.22, 0.03), wood, 0, 0.55, -0.25 + i * 0.25));
    for (let i = 0; i < 2; i++) g.add(mesh(rbox(2.2, 0.2, 0.06, 0.03), wood, 0, 0.85 + i * 0.25, -0.42));
    for (const s of [-1, 1]) { g.add(mesh(rbox(0.08, 0.55, 0.6, 0.02), iron, s * 0.95, 0.28, -0.1)); g.add(mesh(rbox(0.08, 0.6, 0.06, 0.02), iron, s * 0.95, 0.85, -0.43)); }
    this.scene.add(g); g.updateMatrixWorld(true);
    g.traverse((m) => m.isMesh && this.batch.addMesh(m));
    g.removeFromParent();
    this.circle(x, z, 1.1);
  }

  flowerPot(x, z) {
    const pot = mat('#ffffff', { roughness: 0.5 });
    this.batch.addMesh(mesh(new THREE.CylinderGeometry(0.6, 0.45, 0.7, 20), pot, x, 0.35, z));
    this.batch.addMesh(mesh(new THREE.SphereGeometry(0.55, 14, 10), mat('#6cbf5f'), x, 0.85, z));
    const cols = ['#ff6fae', '#ffd23f', '#ffffff', '#b38cff', '#ff8a5b'];
    for (let i = 0; i < 6; i++) {
      const a = rand(0, 6.28);
      this.batch.addMesh(mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(pick(cols), { roughness: 0.6 }), x + Math.cos(a) * 0.35, 1.05 + rand(0, 0.25), z + Math.sin(a) * 0.35, { cast: false }));
    }
    this.circle(x, z, 0.6);
  }

  // A building facing +z (rot rotates the whole thing). Returns door world position.
  building({ x, z, w, d, h, color, roof = 'flat', rot = 0, sign, signColor = '#ffffff', signInk = '#2b2140', awning, trim = '#ffffff', door = '#ffffff', windows = true, landmark }) {
    const g = new THREE.Group();
    const body = mat(color, { roughness: 0.85 });
    const trimM = mat(trim, { roughness: 0.6 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#bfe6ff', roughness: 0.08, metalness: 0.1, clearcoat: 1, emissive: '#7fb8e6', emissiveIntensity: 0.25 });
    g.add(mesh(rbox(w, h, d, 0.35), body, 0, h / 2, 0));
    g.add(mesh(rbox(w + 0.4, 0.4, d + 0.4, 0.15), trimM, 0, 0.2, 0));
    if (roof === 'flat') {
      g.add(mesh(rbox(w + 0.5, 0.45, d + 0.5, 0.18), trimM, 0, h + 0.1, 0));
    } else {
      const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.6, 0); shape.lineTo(0, h * 0.55); shape.lineTo(w / 2 + 0.6, 0); shape.lineTo(-w / 2 - 0.6, 0);
      const rg = new THREE.ExtrudeGeometry(shape, { depth: d + 1, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 });
      rg.translate(0, 0, -(d + 1) / 2);
      g.add(mesh(rg, mat(roof, { roughness: 0.7 }), 0, h - 0.1, 0));
      // chimney
      g.add(mesh(rbox(0.7, 1.4, 0.7, 0.1), trimM, w * 0.25, h + h * 0.35, -d * 0.15));
    }
    // windows
    if (windows) {
      const cols = Math.max(1, Math.floor(w / 3));
      const rows = Math.max(1, Math.floor((h - 1) / 2.6));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const wx = -w / 2 + (w / cols) * (c + 0.5);
        const wy = 2.2 + r * 2.6 + (rows === 1 ? 0.3 : 0);
        if (r === 0 && Math.abs(wx) < 1.6) continue; // door
        g.add(mesh(rbox(1.5, 1.5, 0.3, 0.12), trimM, wx, wy, d / 2 + 0.02));
        g.add(mesh(rbox(1.2, 1.2, 0.3, 0.08), glass, wx, wy, d / 2 + 0.07, { cast: false }));
        g.add(mesh(rbox(1.7, 0.15, 0.5, 0.05), trimM, wx, wy - 0.82, d / 2 + 0.15));
      }
      // side windows
      for (const s of [-1, 1]) for (let i = 0; i < Math.floor(d / 3.5); i++) {
        const wz = -d / 2 + (d / Math.floor(d / 3.5)) * (i + 0.5);
        g.add(mesh(rbox(0.3, 1.4, 1.4, 0.1), trimM, s * (w / 2 + 0.02), 2.4, wz));
        g.add(mesh(rbox(0.3, 1.1, 1.1, 0.08), glass, s * (w / 2 + 0.07), 2.4, wz, { cast: false }));
      }
    }
    // door
    g.add(mesh(rbox(2.2, 3.0, 0.4, 0.2), trimM, 0, 1.5, d / 2));
    g.add(mesh(rbox(1.7, 2.6, 0.4, 0.15), mat(door, { roughness: 0.5 }), 0, 1.35, d / 2 + 0.08));
    g.add(mesh(new THREE.SphereGeometry(0.09, 10, 8), mat('#f1c24b', { metalness: 0.9, roughness: 0.25 }), 0.55, 1.35, d / 2 + 0.32));
    g.add(mesh(rbox(3, 0.2, 1.2, 0.08), trimM, 0, 0.1, d / 2 + 0.6));
    if (awning) {
      const am = new THREE.MeshStandardMaterial({ map: stripes(awning[0], awning[1]), roughness: 0.8, side: THREE.DoubleSide });
      const a = mesh(new THREE.CylinderGeometry(1.3, 1.3, 3.6, 24, 1, true, 0, Math.PI), am, 0, 3.4, d / 2 + 0.1);
      a.rotation.z = Math.PI / 2; a.rotation.y = 0; a.scale.set(1, 1, 0.75);
      g.add(a);
    }
    let signMesh;
    if (sign) {
      const tex = signTexture(sign, { bg: signColor, fg: signInk });
      const sm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.15 });
      signMesh = mesh(rbox(Math.min(w - 1, 9), 2.2, 0.3, 0.12), trimM, 0, h - 1.2, d / 2 + 0.2);
      g.add(signMesh);
      const face = mesh(new THREE.PlaneGeometry(Math.min(w - 1, 9) - 0.3, 1.9), sm, 0, h - 1.2, d / 2 + 0.36, { cast: false });
      g.add(face);
      this.signs = this.signs || [];
      this.signs.push(face);
    }
    g.position.set(x, 0, z); g.rotation.y = rot;
    this.scene.add(g);
    g.updateMatrixWorld(true);
    // static parts get merged; sign faces stay (they have their own texture)
    const keep = [];
    g.traverse((m) => { if (m.isMesh) { if (m.material.map && m.material.map.image && m.material.map !== grassTex && m.parent === g && m.geometry.type === 'PlaneGeometry') keep.push(m); else this.batch.addMesh(m); } });
    for (const m of [...g.children]) if (!keep.includes(m)) g.remove(m);
    if (landmark) { const l = landmark(); l.position.set(0, h + 0.3, 0); g.add(l); }
    // collider (axis aligned, rot is multiple of 90deg)
    const sw = Math.abs(Math.cos(rot)) * w + Math.abs(Math.sin(rot)) * d;
    const sd = Math.abs(Math.sin(rot)) * w + Math.abs(Math.cos(rot)) * d;
    this.box(x - sw / 2 - 0.2, x + sw / 2 + 0.2, z - sd / 2 - 0.2, z + sd / 2 + 0.2);
    const front = new THREE.Vector3(Math.sin(rot), 0, Math.cos(rot));
    return { door: new THREE.Vector3(x, 0, z).addScaledVector(front, d / 2 + 1.6), group: g, front };
  }

  buildBuildings() {
    // Workshop: lavender with a giant spool of thread on the roof
    const ws = this.building({
      x: -21, z: -19, w: 14, d: 10, h: 7.5, color: '#c7b5ff', trim: '#fff7fb', door: '#ff8fc8', sign: 'Workshop', signColor: '#ffffff', signInk: '#6b4fd8', awning: ['#ffffff', '#ff8fc8'],
      landmark: () => {
        const g = new THREE.Group();
        const wood = mat('#f2d2a9', { roughness: 0.6 });
        g.add(mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.45, 32), wood, 0, 0.25, 0));
        g.add(mesh(new THREE.CylinderGeometry(1.45, 1.45, 2.2, 32), new THREE.MeshPhysicalMaterial({ color: '#ff5fa2', roughness: 0.5, sheen: 1, sheenColor: new THREE.Color('#ffd0e6') }), 0, 1.55, 0));
        for (let i = 0; i < 10; i++) g.add(mesh(new THREE.TorusGeometry(1.46, 0.035, 6, 40).rotateX(Math.PI / 2), mat('#ff8fc0'), 0, 0.6 + i * 0.2, 0));
        g.add(mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.45, 32), wood, 0, 2.85, 0));
        const needle = mesh(new THREE.CylinderGeometry(0.06, 0.02, 3.4, 8), mat('#d9dde6', { metalness: 1, roughness: 0.2 }), 1.4, 2.4, 0.6);
        needle.rotation.z = -0.6; g.add(needle);
        g.userData.spin = true;
        return g;
      },
    });
    this.workshopDoor = ws.door;
    this.landmarks = [ws.group.children.at(-1)];
    // Store: Button Box, mint with a giant button
    const st = this.building({
      x: 21, z: -18, w: 12, d: 9, h: 6.5, color: '#9fe6cf', trim: '#ffffff', door: '#2fb592', sign: 'Button Box', signColor: '#ffffff', signInk: '#1f9e7d', awning: ['#ffffff', '#3cc9a3'],
      landmark: () => {
        const g = new THREE.Group();
        const b = mesh(new THREE.CylinderGeometry(2, 2, 0.5, 48), new THREE.MeshPhysicalMaterial({ color: '#ffd23f', roughness: 0.25, clearcoat: 1 }), 0, 2.4, 0);
        b.rotation.x = Math.PI / 2; g.add(b);
        const rim = mesh(new THREE.TorusGeometry(1.75, 0.2, 12, 48), new THREE.MeshPhysicalMaterial({ color: '#ffc21a', roughness: 0.25, clearcoat: 1 }), 0, 2.4, 0.25);
        g.add(rim);
        for (const [dx, dy] of [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]) { const h = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.6, 16), mat('#b9861a'), dx, 2.4 + dy, 0); h.rotation.x = Math.PI / 2; g.add(h); }
        g.add(mesh(rbox(0.3, 0.6, 0.3, 0.1), mat('#ffffff'), 0, 0.3, 0));
        g.userData.sway = true;
        return g;
      },
    });
    this.storeDoor = st.door;
    this.landmarks.push(st.group.children.at(-1));
    // Runway theatre: deep blue with a star
    const rw = this.building({
      x: -21, z: 19, w: 15, d: 11, h: 8, color: '#3b3f8f', trim: '#ffe2f0', door: '#ffd23f', rot: Math.PI, sign: 'Starlight Runway', signColor: '#1e1f52', signInk: '#ffd23f', awning: ['#1e1f52', '#ffd23f'],
      landmark: () => {
        const g = new THREE.Group();
        const shape = new THREE.Shape();
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? 0.9 : 2; shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.4, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 3 });
        geo.center();
        const s = mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb100', emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3 }), 0, 2.6, 0);
        g.add(s);
        g.userData.spin = true;
        return g;
      },
    });
    this.runwayDoor = rw.door;
    this.landmarks.push(rw.group.children.at(-1));
    // marquee bulbs on the theatre front
    const bulb = new THREE.MeshStandardMaterial({ color: '#fff2c4', emissive: '#ffd27a', emissiveIntensity: 1.2 });
    for (let i = -6; i <= 6; i++) this.batch.addMesh(mesh(new THREE.SphereGeometry(0.13, 10, 8), bulb, -21 + i * 1.1, 7.65, 19 - 5.7, { cast: false }));

    // Neighbour houses with give-away closets
    const houses = [
      { x: -40, z: -16, color: '#ffd6e0', roof: '#ff7f9f' },
      { x: 40, z: -16, color: '#fff0b8', roof: '#f39c4a' },
      { x: 22, z: 17, color: '#d6ecff', roof: '#5b8def', rot: Math.PI },
      { x: 38, z: 17, color: '#e6ffd6', roof: '#58b368', rot: Math.PI },
      { x: -40, z: 17, color: '#f0dcff', roof: '#9b6bf2', rot: Math.PI },
      { x: -14, z: -40, color: '#ffe3cc', roof: '#e8735a', rot: Math.PI / 2 },
      { x: 14, z: -40, color: '#d9fff4', roof: '#2fb592', rot: -Math.PI / 2 },
      { x: 14, z: 40, color: '#fff3d6', roof: '#e0a43a', rot: -Math.PI / 2 },
    ];
    this.houses = houses.map((hs, i) => {
      const r = this.building({ ...hs, w: 8, d: 7, h: 4.6, trim: '#ffffff', door: pick(['#ff6fae', '#4fb3ff', '#ffd23f', '#2fb592']), roof: hs.roof, rot: hs.rot || 0 });
      this.addSpot({ pos: r.door, r: 2.6, kind: 'closet', label: 'Peek in closet', loot: 'closet', refill: 75, id: 'house' + i });
      // mailbox + little garden
      const side = new THREE.Vector3(r.front.z, 0, -r.front.x);
      const mb = r.door.clone().addScaledVector(side, 3).addScaledVector(r.front, 0.6);
      this.batch.addMesh(mesh(rbox(0.12, 1.1, 0.12, 0.04), mat('#ffffff'), mb.x, 0.55, mb.z));
      this.batch.addMesh(mesh(rbox(0.55, 0.45, 0.8, 0.2), mat(hs.roof), mb.x, 1.25, mb.z));
      return r;
    });
    this.addSpot({ pos: this.workshopDoor, r: 3, kind: 'door', label: 'Go into the Workshop', target: 'workshop' });
    this.addSpot({ pos: this.storeDoor, r: 3, kind: 'door', label: 'Shop at Button Box', target: 'store' });
    this.addSpot({ pos: this.runwayDoor, r: 3, kind: 'door', label: 'Start the night show', target: 'runway' });
  }

  buildNature() {
    const trunk = mat('#a06b4a', { roughness: 0.9 });
    const leafCols = ['#6cc35a', '#58b368', '#8fd46a', '#4fa65a'];
    const leaves = leafCols.map((c) => mat(c, { roughness: 0.85 }));
    const blossom = [mat('#ffb3d1', { roughness: 0.8 }), mat('#ffd0e3', { roughness: 0.8 })];
    const tree = (x, z, s = 1, pink = false) => {
      this.batch.addMesh(mesh(new THREE.CylinderGeometry(0.22 * s, 0.32 * s, 2.4 * s, 10), trunk, x, 1.2 * s, z));
      const lm = pink ? pick(blossom) : pick(leaves);
      const geo = new THREE.IcosahedronGeometry(1, 2);
      this.batch.addMesh(mesh(geo.clone().scale(1.6 * s, 1.5 * s, 1.6 * s), lm, x, 3.1 * s, z));
      this.batch.addMesh(mesh(geo.clone().scale(1.1 * s, 1.0 * s, 1.1 * s), lm, x + 0.9 * s, 2.6 * s, z + 0.3 * s));
      this.batch.addMesh(mesh(geo.clone().scale(1.0 * s, 1.0 * s, 1.0 * s), lm, x - 0.7 * s, 2.8 * s, z - 0.5 * s));
      this.batch.addMesh(mesh(geo.clone().scale(1.0 * s, 0.9 * s, 1.0 * s), lm, x, 4.1 * s, z - 0.2 * s));
      this.circle(x, z, 0.6 * s);
    };
    // park (south-east)
    const park = [[10, 30], [18, 34], [28, 30], [36, 36], [44, 28], [12, 44], [26, 44], [40, 44], [30, 38]];
    park.forEach(([x, z], i) => tree(x, z, rand(0.9, 1.25), i % 3 === 0));
    // street trees
    for (const x of [-44, -30, 30, 44]) for (const z of [-7.8, 7.8]) if (!(x < 0 && z > 0 && x > -30)) tree(x, z, 0.85, Math.random() < 0.3);
    for (const z of [-44, -26, 26, 44]) for (const x of [-7.8, 7.8]) tree(x, z, 0.85, Math.random() < 0.3);
    // flower beds in the park
    const cols = ['#ff6fae', '#ffd23f', '#ffffff', '#b38cff', '#ff8a5b', '#5fd0ff'];
    for (let i = 0; i < 90; i++) {
      const x = rand(10, 46), z = rand(26, 46);
      this.batch.addMesh(mesh(new THREE.SphereGeometry(rand(0.12, 0.2), 8, 6), mat(pick(cols), { roughness: 0.6 }), x, 0.25, z, { cast: false }));
      this.batch.addMesh(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.25, 4), mat('#4f9a4a'), x, 0.12, z, { cast: false }));
    }
    // bushes
    const bush = mat('#5fae5a', { roughness: 0.9 });
    for (let i = 0; i < 26; i++) {
      const x = rand(-46, 46), z = rand(-46, 46);
      if (Math.abs(x) < 9 || Math.abs(z) < 9) continue;
      if (this.colliders.some((c) => c.minX !== undefined && x > c.minX - 2 && x < c.maxX + 2 && z > c.minZ - 3 && z < c.maxZ + 3)) continue;
      this.batch.addMesh(mesh(new THREE.IcosahedronGeometry(0.9, 2).scale(1, 0.75, 1), bush, x, 0.5, z));
      this.circle(x, z, 0.8);
    }
    // pond in park
    const pond = new THREE.Mesh(new THREE.CircleGeometry(4, 40), new THREE.MeshPhysicalMaterial({ color: '#6fcfff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(24, 0.06, 38); pond.scale.set(1.3, 1, 1);
    this.scene.add(pond);
    this.batch.addMesh(mesh(new THREE.TorusGeometry(4.05, 0.3, 10, 48).rotateX(Math.PI / 2).scale(1.3, 1, 1), mat('#e8e0ea'), 24, 0.08, 38));
    this.box(18.5, 29.5, 33.5, 42.5);
    // clouds
    const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.35 });
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 5; j++) { const s = new THREE.Mesh(new THREE.SphereGeometry(rand(2, 3.5), 14, 10), cm); s.position.set(j * 2.2 - 4.4, rand(-0.5, 0.8), rand(-1, 1)); c.add(s); }
      c.position.set(rand(-120, 120), rand(38, 55), rand(-120, 120));
      c.scale.setScalar(rand(0.8, 1.5));
      c.userData.v = rand(0.6, 1.4);
      this.scene.add(c); this.clouds.push(c);
    }
  }

  buildProps() {
    // lamp posts
    const pole = mat('#4a4466', { roughness: 0.4, metalness: 0.6 });
    const lampM = new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe1a0', emissiveIntensity: 0.6 });
    for (const x of [-37, -16, 16, 37]) for (const z of [-5.5, 5.5]) {
      this.batch.addMesh(mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.2, 10), pole, x, 2.1, z));
      this.batch.addMesh(mesh(new THREE.SphereGeometry(0.32, 16, 12), lampM, x, 4.4, z, { cast: false }));
      this.circle(x, z, 0.3);
    }
    // trash bins: colourful recycling bins along sidewalks
    const bins = [[-13, -5.6], [-30, 5.6], [13, 5.6], [30, -5.6], [-5.6, -18], [5.6, 22], [-5.6, 34], [5.6, -34], [44, 5.6], [-44, -5.6], [10, 10], [-10, -10]];
    bins.forEach(([x, z], i) => {
      const col = ['#3cc9a3', '#4fb3ff', '#ffb02e', '#ff6fae'][i % 4];
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const body = mesh(rbox(1.0, 1.15, 0.9, 0.15), mat(col, { roughness: 0.5 }), 0, 0.6, 0);
      const band = mesh(rbox(1.04, 0.12, 0.94, 0.05), mat('#ffffff', { roughness: 0.5 }), 0, 0.8, 0);
      const lid = new THREE.Group(); lid.position.set(0, 1.2, -0.45);
      lid.add(mesh(rbox(1.08, 0.14, 0.98, 0.07), mat(shade(col, -0.1), { roughness: 0.5 }), 0, 0, 0.45));
      g.add(body, band, lid);
      this.scene.add(g);
      this.addSpot({ pos: new THREE.Vector3(x, 0, z), r: 1.9, kind: 'bin', label: 'Search the bin', loot: 'trash', refill: 45, lid, id: 'bin' + i });
      this.circle(x, z, 0.65);
    });
    // parked cars, cute and round
    const car = (x, z, rot, col) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
      const paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
      g.add(mesh(rbox(2, 0.9, 3.8, 0.4), paint, 0, 0.75, 0));
      g.add(mesh(rbox(1.7, 0.8, 2, 0.35), paint, 0, 1.45, -0.2));
      g.add(mesh(rbox(1.75, 0.55, 1.6, 0.2), new THREE.MeshPhysicalMaterial({ color: '#cfeaff', roughness: 0.05, clearcoat: 1 }), 0, 1.5, -0.2));
      for (const [sx, sz] of [[-1, -1.2], [1, -1.2], [-1, 1.2], [1, 1.2]]) { const w = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 18), mat('#2b2a33'), sx * 0.92, 0.38, sz); w.rotation.z = Math.PI / 2; g.add(w); }
      for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff2c0', emissiveIntensity: 0.5 }), s * 0.6, 0.85, 1.9));
      this.scene.add(g); g.updateMatrixWorld(true);
      g.traverse((m) => m.isMesh && this.batch.addMesh(m));
      g.removeFromParent();
      const horiz = Math.abs(Math.sin(rot)) > 0.5;
      this.box(x - (horiz ? 2 : 1.1), x + (horiz ? 2 : 1.1), z - (horiz ? 1.1 : 2), z + (horiz ? 1.1 : 2));
    };
    car(-24, 2.4, Math.PI / 2, '#ff7a8a');
    car(26, -2.4, -Math.PI / 2, '#5fb8ff');
    car(2.4, 30, 0, '#ffd23f');
    car(-2.4, -26, Math.PI, '#9b7bff');
  }

  addSpot(s) {
    s.ready = true; s.timer = 0;
    if (s.kind !== 'door') {
      // a soft glowing ring shows that there is something to find
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.copy(s.pos).setY(0.06);
      if (s.kind === 'bin') ring.scale.setScalar(1.1);
      this.scene.add(ring);
      s.ring = ring;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, color: '#fff0fa', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.scale.setScalar(0.9);
      sp.position.copy(s.pos).setY(s.kind === 'bin' ? 1.9 : 3.6);
      this.scene.add(sp);
      s.sparkle = sp;
    } else {
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 48), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.85, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.copy(s.pos).setY(0.25);
      this.scene.add(ring);
      s.ring = ring;
    }
    this.spots.push(s);
  }

  // A little wrapped bundle lying on the ground
  spawnGroundItem() {
    const kinds = [...lootFor('ground'), ...lootFor('trash'), ...lootFor('closet')];
    const id = pick(kinds);
    let x, z, ok = false, tries = 0;
    while (!ok && tries++ < 60) {
      x = rand(-45, 45); z = rand(-45, 45);
      ok = !this.colliders.some((c) => (c.r ? Math.hypot(x - c.x, z - c.z) < c.r + 1.2 : x > c.minX - 1 && x < c.maxX + 1 && z > c.minZ - 1 && z < c.maxZ + 1));
      if (Math.hypot(x, z) < 10) ok = false;
    }
    if (!ok) return;
    const g = new THREE.Group();
    const it = ITEMS[id];
    const b = mesh(rbox(0.55, 0.42, 0.55, 0.14), new THREE.MeshPhysicalMaterial({ color: it.color, roughness: 0.4, clearcoat: 0.6 }), 0, 0, 0);
    const r1 = mesh(rbox(0.58, 0.44, 0.12, 0.05), mat('#ffffff', { roughness: 0.4 }), 0, 0, 0);
    const r2 = mesh(rbox(0.12, 0.44, 0.58, 0.05), mat('#ffffff', { roughness: 0.4 }), 0, 0, 0);
    const bow = mesh(new THREE.TorusKnotGeometry(0.09, 0.035, 32, 6, 2, 3), mat('#ffffff', { roughness: 0.4 }), 0, 0.27, 0);
    g.add(b, r1, r2, bow);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, color: it.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.setScalar(1.4);
    g.add(sp);
    g.position.set(x, 0.6, z);
    this.scene.add(g);
    this.ground.push({ id, g, t: Math.random() * 6 });
  }

  update(dt, t) {
    for (const c of this.clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 140) c.position.x = -140; }
    for (const l of this.landmarks) { if (l.userData.spin) l.rotation.y += dt * 0.6; if (l.userData.sway) l.rotation.y = Math.sin(t * 0.8) * 0.35; }
    // fountain
    const pos = this.spray.geometry.attributes.position;
    this.drops.forEach((d, i) => {
      d.t += dt * 0.7 * d.s; if (d.t > 1) { d.t = 0; d.a = Math.random() * Math.PI * 2; }
      const r = d.t * 1.35;
      pos.setXYZ(i, Math.cos(d.a) * r, 3.4 + d.t * 2.2 - d.t * d.t * 3.3, Math.sin(d.a) * r);
    });
    pos.needsUpdate = true;
    for (const w of this.water) w.rotation.y += dt * 0.3;
    for (const s of this.spots) {
      if (s.kind === 'door') { s.ring.material.opacity = 0.55 + Math.sin(t * 3) * 0.3; s.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.05); continue; }
      if (!s.ready) { s.timer -= dt; if (s.timer <= 0) s.ready = true; }
      s.ring.visible = s.ready; s.sparkle.visible = s.ready;
      if (s.ready) { s.ring.material.opacity = 0.35 + Math.sin(t * 2.5 + s.pos.x) * 0.25; s.sparkle.material.rotation = t; s.sparkle.scale.setScalar(0.8 + Math.sin(t * 4 + s.pos.z) * 0.2); }
      if (s.lid) s.lid.rotation.x = THREE.MathUtils.lerp(s.lid.rotation.x, s.open > 0 ? -1.6 : 0, 1 - Math.exp(-dt * 10));
      if (s.open > 0) s.open -= dt;
    }
    for (const gi of this.ground) {
      gi.t += dt;
      gi.g.rotation.y += dt * 1.2;
      gi.g.position.y = 0.6 + Math.sin(gi.t * 2.5) * 0.15;
      gi.g.children[4].material.rotation = gi.t;
    }
  }

  collide(p, radius = 0.4) {
    for (const c of this.colliders) {
      if (c.r !== undefined) {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
        if (d < min && d > 1e-4) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
      } else if (p.x > c.minX - radius && p.x < c.maxX + radius && p.z > c.minZ - radius && p.z < c.maxZ + radius) {
        const l = p.x - (c.minX - radius), r = c.maxX + radius - p.x, f = p.z - (c.minZ - radius), b = c.maxZ + radius - p.z;
        const m = Math.min(l, r, f, b);
        if (m === l) p.x = c.minX - radius; else if (m === r) p.x = c.maxX + radius; else if (m === f) p.z = c.minZ - radius; else p.z = c.maxZ + radius;
      }
    }
  }
}
