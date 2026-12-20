// Ambient life: birds circling overhead, pigeons on the plaza that flutter
// away when she runs up, butterflies over the park, drifting blossom petals
// and a hot-air balloon far off over the city.
import * as THREE from 'three';
import { mat, mesh, rand, pick } from '../util.js';

function wingGeo() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.12, 0.55, 0, -0.05], 3));
  g.computeVertexNormals();
  return g;
}

function makeBird(color = '#3d3a4a') {
  const m = mat(color, { roughness: 0.8, side: THREE.DoubleSide });
  const g = new THREE.Group();
  g.add(mesh(new THREE.CapsuleGeometry(0.08, 0.28, 3, 6).rotateX(Math.PI / 2), m, 0, 0, 0, { cast: false }));
  const l = new THREE.Mesh(wingGeo(), m), r = new THREE.Mesh(wingGeo(), m);
  r.scale.x = -1;
  g.add(l, r);
  g.userData.wings = [l, r];
  return g;
}

function makePigeon() {
  const grey = new THREE.MeshPhysicalMaterial({ color: '#9b9aa8', roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color('#b3f0d8') });
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.13, 12, 8).scale(0.9, 0.85, 1.35), grey, 0, 0.17, 0));
  const head = new THREE.Group(); head.position.set(0, 0.3, 0.14);
  head.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), mat('#7d7b8c', { roughness: 0.6 }), 0, 0, 0));
  head.add(mesh(new THREE.ConeGeometry(0.02, 0.06, 6).rotateX(Math.PI / 2), mat('#e8a64c'), 0, -0.01, 0.08));
  for (const s of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.014, 6, 4), mat('#ff7a3a'), s * 0.05, 0.02, 0.04));
  g.add(head);
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.02, 0.16), mat('#5c5a6a'), 0, 0.14, -0.2));
  for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 4), mat('#e86a6a'), s * 0.04, 0.04, 0));
  g.userData.head = head;
  return g;
}

function makeButterfly(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.15 });
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(0.1, 0.12, 0.2, 0.1, 0.18, 0); shape.bezierCurveTo(0.2, -0.08, 0.08, -0.1, 0, 0);
  const geo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const g = new THREE.Group();
  const l = new THREE.Mesh(geo, m), r = new THREE.Mesh(geo, m); r.scale.x = -1;
  g.add(l, r, mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4).rotateX(Math.PI / 2), mat('#2b2140'), 0, 0, 0, { cast: false }));
  g.scale.setScalar(1.3);
  g.userData.wings = [l, r];
  return g;
}

function makeBalloon() {
  const g = new THREE.Group();
  const stripes = document.createElement('canvas'); stripes.width = 256; stripes.height = 16;
  const c = stripes.getContext('2d'); ['#ff6fae', '#ffd23f', '#4fb3ff', '#ffffff', '#b38cff', '#3cc9a3', '#ff8a5b', '#ffffff'].forEach((col, i) => { c.fillStyle = col; c.fillRect(i * 32, 0, 32, 16); });
  const t = new THREE.CanvasTexture(stripes); t.colorSpace = THREE.SRGBColorSpace;
  const pts = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; pts.push(new THREE.Vector2(Math.sin(a) * (i < 14 ? 1 : 1 - (i - 14) / 9) * 5, -Math.cos(a) * 6)); }
  g.add(mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), 0, 0, 0, { cast: false }));
  g.add(mesh(new THREE.CylinderGeometry(0.9, 0.7, 1, 10), mat('#a0714f', { roughness: 0.9 }), 0, -8.5, 0, { cast: false }));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; const r = mesh(new THREE.CylinderGeometry(0.03, 0.03, 3, 4), mat('#6b5546'), Math.cos(a) * 1.2, -6.6, Math.sin(a) * 1.2, { cast: false }); r.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2); g.add(r); }
  return g;
}

export function buildLife(town) {
  const s = town.scene;
  // ---- birds ----
  const flocks = [];
  for (let f = 0; f < 3; f++) {
    const fl = { c: new THREE.Vector3(rand(-30, 30), rand(20, 32), rand(-30, 30)), r: rand(25, 45), sp: rand(0.08, 0.14) * (f % 2 ? 1 : -1), ph: rand(0, 6), birds: [] };
    for (let i = 0; i < 5; i++) { const b = makeBird(); b.userData.off = new THREE.Vector3(rand(-2.5, 2.5), rand(-1, 1), rand(-2.5, 2.5)); b.userData.ph = rand(0, 6); s.add(b); fl.birds.push(b); }
    flocks.push(fl);
  }
  // ---- pigeons on the plaza ----
  const pigeons = [];
  for (let i = 0; i < 7; i++) {
    const p = makePigeon();
    const a = rand(0, Math.PI * 2), r = rand(4.6, 8.5);
    p.position.set(Math.cos(a) * r, 0.18, Math.sin(a) * r);
    p.rotation.y = rand(0, 6);
    p.userData = { ...p.userData, home: p.position.clone(), state: 'peck', t: rand(0, 3), fly: 0, vel: new THREE.Vector3() };
    s.add(p); pigeons.push(p);
  }
  // ---- butterflies over the park ----
  const butterflies = [];
  for (let i = 0; i < 9; i++) {
    const b = makeButterfly(pick(['#ffd23f', '#ff8fc8', '#8fd8ff', '#ffffff', '#ff8a5b']));
    b.userData.c = new THREE.Vector3(rand(12, 44), rand(0.8, 1.8), rand(26, 46));
    b.userData.ph = rand(0, 10); b.userData.sp = rand(0.5, 0.9);
    s.add(b); butterflies.push(b);
  }
  // ---- blossom petals drifting down ----
  const N = 160;
  const pos = new Float32Array(N * 3);
  const petals = Array.from({ length: N }, () => ({ x: rand(8, 46), y: rand(0, 7), z: rand(24, 46), v: rand(0.3, 0.6), ph: rand(0, 6) }));
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffc2da', size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
  pts.frustumCulled = false;
  s.add(pts);
  // ---- balloon ----
  const balloon = makeBalloon();
  balloon.position.set(-120, 60, -150);
  s.add(balloon);

  const tmp = new THREE.Vector3();
  return (dt, t) => {
    for (const fl of flocks) {
      const a = t * fl.sp + fl.ph;
      const cx = fl.c.x + Math.cos(a) * fl.r, cz = fl.c.z + Math.sin(a) * fl.r, cy = fl.c.y + Math.sin(t * 0.3 + fl.ph) * 2;
      const heading = Math.atan2(-Math.sin(a) * Math.sign(fl.sp), Math.cos(a) * Math.sign(fl.sp));
      for (const b of fl.birds) {
        b.position.set(cx + b.userData.off.x, cy + b.userData.off.y, cz + b.userData.off.z);
        b.rotation.y = heading;
        const flap = Math.sin(t * 9 + b.userData.ph);
        const glide = Math.sin(t * 0.7 + b.userData.ph) > 0.4 ? 0.15 : 1;
        b.userData.wings[0].rotation.z = flap * 0.7 * glide;
        b.userData.wings[1].rotation.z = -flap * 0.7 * glide;
      }
    }
    const player = town.player;
    for (const p of pigeons) {
      const u = p.userData;
      if (u.state !== 'fly' && player && Math.hypot(player.x - p.position.x, player.z - p.position.z) < 2.2) {
        u.state = 'fly'; u.fly = 0;
        tmp.set(p.position.x - player.x, 0, p.position.z - player.z).normalize();
        u.vel.set(tmp.x * 4, 5, tmp.z * 4);
        p.rotation.y = Math.atan2(tmp.x, tmp.z);
      }
      if (u.state === 'fly') {
        u.fly += dt;
        p.position.addScaledVector(u.vel, dt);
        u.vel.y -= dt * 1.5;
        if (u.fly > 4) { u.state = 'peck'; p.position.copy(u.home); const a = rand(0, Math.PI * 2), r = rand(4.6, 8.5); p.position.set(Math.cos(a) * r, 0.18, Math.sin(a) * r); u.home.copy(p.position); }
        p.visible = u.fly < 3.5;
        p.rotation.z = Math.sin(t * 30) * 0.2;
        continue;
      }
      p.visible = true; p.rotation.z = 0;
      u.t -= dt;
      if (u.t < 0) { u.t = rand(0.6, 2.5); u.hop = Math.random() < 0.4 ? 0.35 : 0; if (u.hop) p.rotation.y += rand(-1, 1); }
      if (u.hop > 0) { u.hop -= dt; p.position.x += Math.sin(p.rotation.y) * dt * 0.8; p.position.z += Math.cos(p.rotation.y) * dt * 0.8; p.position.y = 0.18 + Math.abs(Math.sin(u.hop * 18)) * 0.06; }
      else p.position.y = 0.18;
      if (Math.hypot(p.position.x, p.position.z) < 4.2 || Math.hypot(p.position.x, p.position.z) > 9) p.rotation.y += Math.PI;
      u.head.rotation.x = Math.max(0, Math.sin(t * 6 + p.position.x * 3)) * 0.9;
    }
    for (const b of butterflies) {
      const u = b.userData, k = t * u.sp + u.ph;
      b.position.set(u.c.x + Math.sin(k) * 3 + Math.sin(k * 2.3) * 0.8, u.c.y + Math.sin(k * 3.1) * 0.4, u.c.z + Math.cos(k * 0.8) * 3);
      b.rotation.y = k + Math.PI / 2;
      const f = Math.sin(t * 22 + u.ph) * 1.1;
      u.wings[0].rotation.z = f; u.wings[1].rotation.z = -f;
    }
    const pa = pg.attributes.position;
    petals.forEach((p, i) => {
      p.y -= p.v * dt; p.x += Math.sin(t + p.ph) * dt * 0.4; p.z += dt * 0.25;
      if (p.y < 0.05) { p.y = rand(4, 7); p.x = rand(8, 46); p.z = rand(24, 44); }
      pa.setXYZ(i, p.x, p.y, p.z);
    });
    pa.needsUpdate = true;
    balloon.position.x = -120 + ((t * 1.2) % 260);
    balloon.position.y = 60 + Math.sin(t * 0.2) * 3;
  };
}
