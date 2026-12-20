// Every piece of clothing she can wear, built with real garment details: collars, cuffs,
// pleats, ruffles, waistbands, bows, laces and buckles. dressPiece() is called by Girl.setOutfit.
import * as THREE from 'three';
import { fabricMaterial, fabricTexture, trimMaterial, rbox } from '../util.js';
import { ITEMS } from '../data.js';
import { lathe, taperTube, bendAroundY, scrunchie, heartShape, starShape, plate, bowGeometry, V } from './geo.js';

const WHITE = new THREE.MeshStandardMaterial({ color: '#fbf8f4', roughness: 0.7 });
const SOLE = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 });
const GOLD = new THREE.MeshStandardMaterial({ color: '#f2c14e', roughness: 0.25, metalness: 0.9 });
const RUBBER = new THREE.MeshStandardMaterial({ color: '#f1ece6', roughness: 0.8 });

// Slightly darker copy of a fabric for ribbing, cuffs and inner layers.
function shadeOf(M, k = 0.86) {
  const m = M.clone();
  m.color = m.color.clone().multiplyScalar(k);
  return m;
}

function gemMaterial(itemId) {
  const c = ITEMS[itemId]?.color || '#ff86c2';
  return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, emissive: new THREE.Color(c).multiplyScalar(0.18), iridescence: 0.6 });
}

const ring = (R, r, y, m, seg = 40) => { const g = new THREE.TorusGeometry(R, r, 8, seg); g.rotateX(Math.PI / 2); const x = new THREE.Mesh(g, m); x.position.y = y; return x; };

export function dressPiece(girl, slot, p) {
  const M = fabricMaterial(p.item, p.pattern || 'plain', p.ink || '#ffffff');
  const T = p.trim ? trimMaterial(p.trim) : null;
  const M2 = shadeOf(M);
  girl._own(M, M2, T);
  const add = (parent, m) => girl._add(parent, m);
  const torso = girl.torso, skirt = girl.skirtInner, waist = girl.waist;
  const id = p.piece;

  // ---------- sleeves ----------
  const shortSleeves = () => girl.arms.forEach((a) => {
    add(a, new THREE.Mesh(new THREE.SphereGeometry(0.057, 18, 12), M));
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.066, 0.12, 20, 1, true), M); s.position.y = -0.06; add(a, s);
    add(a, ring(0.064, 0.009, -0.118, M2, 24));
  });
  const puffSleeves = (cuff) => girl.arms.forEach((a) => {
    const g = lathe([[0.035, 0.035], [0.07, 0.02], [0.092, -0.03], [0.09, -0.075], [0.066, -0.105], [0.048, -0.112]], { seg: 28, pleats: 9, depth: (t) => 0.09 * Math.sin(t * Math.PI) });
    add(a, new THREE.Mesh(g, M));
    add(a, ring(0.05, 0.011, -0.11, cuff, 24));
  });
  const bodice = (m = M) => add(torso, new THREE.Mesh(lathe([[0.135, 0.5], [0.142, 0.56], [0.153, 0.68], [0.163, 0.76], [0.112, 0.835], [0.06, 0.852]], { seg: 36 }), m));
  const belt = (m) => add(torso, ring(0.142, 0.017, 0.56, m, 36));
  const bowAt = (parent, size, m, x, y, z, ry = 0, rz = 0) => { const b = new THREE.Mesh(bowGeometry(size), m); b.position.set(x, y, z); b.rotation.set(0, ry, rz); add(parent, b); return b; };

  // ---------- tops ----------
  if (id === 'tee' || id === 'blouse') {
    add(torso, new THREE.Mesh(lathe([[0.152, 0.47], [0.143, 0.52], [0.146, 0.56], [0.156, 0.68], [0.166, 0.76], [0.115, 0.835], [0.062, 0.85]], { seg: 36 }), M));
    add(torso, ring(0.064, 0.011, 0.848, M2, 28)); // ribbed neckline
    if (id === 'tee') {
      add(torso, ring(0.15, 0.01, 0.472, M2, 36)); // hem band
      shortSleeves();
      if (T) { // heart appliqué on the chest
        const h = new THREE.Mesh(plate(heartShape(0.028), 0.006, 0.003), T);
        h.position.set(0.055, 0.7, 0.152); h.rotation.set(-0.12, 0.34, -0.15); add(torso, h);
      }
    } else {
      // ruffled peplum
      add(torso, new THREE.Mesh(lathe([[0.15, 0.505], [0.172, 0.475], [0.205, 0.445], [0.208, 0.44]], { seg: 48, pleats: 16, depth: (t) => 0.14 * t, wave: 0.012 }), M));
      puffSleeves(T || M2);
      // Peter Pan collar: two rounded lobes
      for (const s of [-1, 1]) {
        const g = new THREE.LatheGeometry([new THREE.Vector2(0.066, 0.856), new THREE.Vector2(0.1, 0.84), new THREE.Vector2(0.118, 0.824), new THREE.Vector2(0.117, 0.818)], 16, s > 0 ? 0.06 : -1.6, 1.54);
        add(torso, new THREE.Mesh(g, T ? WHITE : M2));
      }
      [0.6, 0.67, 0.74].forEach((y) => {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 14), T || WHITE);
        btn.rotation.x = Math.PI / 2 - 0.12; btn.position.set(0, y, 0.157 + (y - 0.6) * 0.07); add(torso, btn);
      });
    }
  }

  // ---------- bottoms ----------
  if (id === 'skirt') {
    add(skirt, new THREE.Mesh(lathe([[0.135, 0.56], [0.15, 0.5], [0.2, 0.4], [0.25, 0.31], [0.252, 0.3]], { seg: 64, pleats: 16, depth: (t) => 0.07 * Math.min(1, t * 1.6) }), M));
    add(waist, ring(0.139, 0.016, 0.556, M2, 36));
    if (T) { add(skirt, new THREE.Mesh(lathe([[0.25, 0.325], [0.262, 0.298], [0.262, 0.293]], { seg: 64, pleats: 16, depth: () => 0.07 }), T)); bowAt(waist, 0.45, T, 0.05, 0.555, 0.15, 0.3); }
  }
  if (id === 'tutu') {
    for (let i = 0; i < 4; i++) {
      const y = 0.53 - i * 0.035;
      const w = 0.34 - i * 0.018;
      const g = lathe([[0.14, y + 0.03], [0.2 + i * 0.015, y - 0.02], [w, y - 0.07], [w + 0.006, y - 0.076]], { seg: 72, pleats: 20 + i * 4, depth: (t) => 0.12 * t, wave: 0.02, phase: i * 1.3 });
      const m = i % 2 ? M2 : M;
      add(skirt, new THREE.Mesh(g, m));
    }
    add(waist, new THREE.Mesh(scrunchie(0.145, 0.02, 22, 0.25).rotateX(Math.PI / 2).translate(0, 0.55, 0), T || M2));
    bowAt(waist, 0.6, T || M2, 0, 0.55, -0.16, Math.PI);
  }
  if (id === 'pants') {
    add(waist, new THREE.Mesh(lathe([[0.141, 0.565], [0.15, 0.5], [0.156, 0.45], [0.12, 0.425], [0.001, 0.415]], { seg: 36 }), M));
    add(waist, ring(0.142, 0.016, 0.556, M2, 36));
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12), T || GOLD); btn.rotation.x = Math.PI / 2; btn.position.set(0, 0.556, 0.158); add(waist, btn);
    for (const s of [-1, 1]) { // back pockets
      const pk = new THREE.Mesh(rbox(0.07, 0.07, 0.01, 0.01), M2); pk.position.set(0.065 * s, 0.49, -0.146); pk.rotation.y = Math.PI + 0.4 * s; add(waist, pk);
    }
    girl.legs.forEach((l, i) => {
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.072, 0.25, 18, 1, true), M); th.position.y = -0.115; add(l, th);
      const k = girl.knees[i];
      add(k, new THREE.Mesh(new THREE.SphereGeometry(0.073, 16, 12), M));
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.074, 0.2, 18, 1, true), M); sh.position.y = -0.1; add(k, sh);
      add(k, ring(0.074, 0.016, -0.195, T || M2, 24)); // rolled cuff
    });
  }

  // ---------- dresses ----------
  if (id === 'gown' || id === 'party') {
    bodice();
    puffSleeves(T || M2);
    if (id === 'gown') {
      add(skirt, new THREE.Mesh(lathe([[0.135, 0.56], [0.165, 0.48], [0.25, 0.32], [0.36, 0.14], [0.42, 0.04], [0.425, 0.03]], { seg: 72, pleats: 12, depth: (t) => 0.06 * t }), M));
      // draped overskirt that opens at the front
      const over = new THREE.LatheGeometry([[0.14, 0.565], [0.18, 0.47], [0.27, 0.32], [0.37, 0.18], [0.38, 0.16]].map(([r, y]) => new THREE.Vector2(r, y)), 48, 0.55, Math.PI * 2 - 1.1);
      add(skirt, new THREE.Mesh(over, M2));
      // ruffled hem
      add(skirt, new THREE.Mesh(lathe([[0.415, 0.075], [0.45, 0.03], [0.455, 0.022]], { seg: 96, pleats: 34, depth: () => 0.07, wave: 0.01 }), T || M2));
      bowAt(waist, 1.3, T || M2, 0, 0.55, -0.155, Math.PI);
      belt(T || M2);
      if (T) { // scattered sparkles on the skirt
        const gem = new THREE.IcosahedronGeometry(0.011, 0);
        for (let i = 0; i < 22; i++) {
          const a = i * 2.4, t = 0.25 + ((i * 0.37) % 0.7);
          const y = 0.5 - t * 0.44, r = 0.16 + t * 0.26;
          const m = new THREE.Mesh(gem, T); m.position.set(Math.sin(a) * r * 1.02, y, Math.cos(a) * r * 1.02); add(skirt, m);
        }
      }
    } else {
      add(skirt, new THREE.Mesh(lathe([[0.135, 0.56], [0.165, 0.5], [0.23, 0.42], [0.275, 0.37], [0.278, 0.365]], { seg: 64, pleats: 18, depth: (t) => 0.06 * t }), M));
      add(skirt, new THREE.Mesh(lathe([[0.235, 0.42], [0.3, 0.34], [0.335, 0.3], [0.338, 0.295]], { seg: 80, pleats: 26, depth: (t) => 0.09 * t, wave: 0.012 }), M2));
      belt(T || M2);
      bowAt(waist, 0.7, T || M2, 0.07, 0.56, 0.145, 0.45, -0.2);
    }
  }

  // ---------- shoes ----------
  if (slot === 'shoes') {
    girl.feet.forEach((f, i) => {
      const s = i ? 1 : -1;
      const sole = new THREE.Mesh(rbox(0.122, 0.03, 0.212, 0.013), id === 'boots' ? (T || RUBBER) : SOLE); sole.position.set(0, -0.046, 0.035); add(f, sole);
      const upper = new THREE.Mesh(rbox(0.11, 0.072, 0.19, 0.034), M); upper.position.set(0, -0.006, 0.03); add(f, upper);
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.056, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), id === 'boots' ? M : SOLE);
      toe.scale.set(0.98, 0.62, 0.72); toe.position.set(0, -0.032, 0.083); add(f, toe);
      if (id === 'boots') {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.17, 20, 1, true), M); shaft.position.y = 0.075; add(f, shaft);
        add(f, ring(0.071, 0.017, 0.16, T || M2, 28)); // fold-over cuff
        const heel = new THREE.Mesh(rbox(0.09, 0.03, 0.055, 0.01), T || RUBBER); heel.position.set(0, -0.056, -0.04); add(f, heel);
        const strap = new THREE.Mesh(rbox(0.118, 0.016, 0.03, 0.006), M2); strap.position.set(0, 0.03, 0.0); add(f, strap);
        const buckle = new THREE.Mesh(rbox(0.012, 0.022, 0.026, 0.004), T || GOLD); buckle.position.set(0.06 * s, 0.03, 0.0); add(f, buckle);
      } else {
        const tongue = new THREE.Mesh(rbox(0.058, 0.02, 0.07, 0.009), M2); tongue.position.set(0, 0.034, 0.012); tongue.rotation.x = -0.35; add(f, tongue);
        const laceMat = T || WHITE;
        for (let k = 0; k < 3; k++) {
          const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.064, 6), laceMat);
          l.rotation.z = Math.PI / 2; l.position.set(0, 0.032 - k * 0.008, 0.03 + k * 0.024); add(f, l);
        }
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 6, 12), laceMat); loop.position.set(0.012, 0.04, 0.022); loop.rotation.x = -0.6; add(f, loop);
        const tab = new THREE.Mesh(rbox(0.036, 0.045, 0.014, 0.006), T || SOLE); tab.position.set(0, 0.022, -0.064); add(f, tab);
        const side = new THREE.Mesh(plate(starShape(0.022, 0.48), 0.004, 0.002), T || SOLE); side.position.set(0.056 * s, -0.008, 0.035); side.rotation.y = Math.PI / 2 * s; add(f, side);
      }
    });
  }

  // ---------- head ----------
  if (slot === 'head') {
    const a = girl.headAnchor;
    if (id === 'bow') {
      const g = new THREE.Group(); g.position.set(0.15, 0.245, 0.0); g.rotation.set(0.1, 0.45, -0.55);
      g.add(new THREE.Mesh(bowGeometry(1.6), M));
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), T || M2); bead.position.z = 0.03; g.add(bead);
      add(a, g);
    } else if (id === 'crown') {
      const metal = T || GOLD;
      const g = new THREE.Group(); g.rotation.x = -0.38;
      // scalloped tiara: a flat silhouette bent around the head
      const sh = new THREE.Shape();
      const half = 0.2, n = 9;
      sh.moveTo(-half, 0);
      for (let i = 0; i <= n; i++) {
        const x = -half + (i / n) * half * 2;
        const mid = 1 - Math.abs(x) / half;
        const peak = 0.02 + 0.07 * mid * mid + (i === Math.floor(n / 2) ? 0.02 : 0);
        if (i > 0) sh.quadraticCurveTo(x - half / n, 0.012, x, 0.006);
        sh.lineTo(x, peak); sh.lineTo(x + 0.0001, 0.006);
      }
      sh.lineTo(half, 0); sh.lineTo(-half, 0);
      const tg = bendAroundY(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 4 }), 0.172);
      const tiara = new THREE.Mesh(tg, metal); tiara.position.y = 0.215; g.add(tiara);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.173, 0.006, 6, 48, 2.5), metal); band.rotation.set(Math.PI / 2, 0, -Math.PI / 2 - 1.25); band.position.y = 0.215; g.add(band);
      const gm = gemMaterial(p.item);
      girl._own(gm);
      const big = new THREE.Mesh(plate(heartShape(0.022), 0.01, 0.004), gm); big.position.set(0, 0.26, 0.178); big.rotation.x = -0.1; g.add(big);
      for (let i = -3; i <= 3; i++) {
        if (!i) continue;
        const ang = i * 0.24;
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.011 - Math.abs(i) * 0.001, 0), gm);
        gem.position.set(Math.sin(ang) * 0.183, 0.238 - Math.abs(i) * 0.006, Math.cos(ang) * 0.183); gem.rotation.y = ang; g.add(gem);
      }
      g.children.forEach((c) => { c.castShadow = true; });
      add(a, g);
    } else {
      const g = new THREE.Group(); g.position.set(0.04, 0.215, -0.02); g.rotation.set(-0.12, 0, -0.3);
      const top = new THREE.Mesh(lathe([[0.001, 0.06], [0.12, 0.05], [0.205, 0.02], [0.215, 0.0], [0.17, -0.02]], { seg: 40, pleats: 10, depth: (t) => 0.02 * t }), M);
      g.add(top);
      g.add(ring(0.168, 0.013, -0.018, M2, 40));
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.013, 0.035, 8), T || M2); stem.position.y = 0.075; g.add(stem);
      if (T) { const pin = new THREE.Mesh(plate(heartShape(0.022), 0.006, 0.003), T); pin.position.set(-0.12, 0.03, 0.12); pin.rotation.set(-0.3, -0.7, 0.3); g.add(pin); }
      add(a, g);
    }
  }

  // ---------- back ----------
  if (slot === 'back') {
    if (id === 'cape') {
      const g = new THREE.Group();
      g.position.z = 0.1;
      const cloth = makeCloth(M);
      g.add(cloth.mesh);
      // ties over the shoulders and a clasp at the front
      for (const s of [-1, 1]) {
        const tie = new THREE.Mesh(taperTube([V(0.15 * s, 0.0, -0.08), V(0.15 * s, 0.025, 0.04), V(0.08 * s, 0.0, 0.13), V(0.015 * s, -0.025, 0.16)], { radius: () => 0.011, radial: 6, tubular: 12, closeEnd: false }), T || M2);
        g.add(tie);
      }
      const clasp = new THREE.Mesh(plate(heartShape(0.026), 0.01, 0.004), T || GOLD); clasp.position.set(0, -0.03, 0.165); g.add(clasp);
      g.traverse((x) => { x.castShadow = true; });
      add(girl.backAnchor, g);
      girl.cape = cloth;
    } else {
      const g = new THREE.Group();
      const map = fabricTexture(p.item, p.pattern || 'plain', p.ink || '#ffffff');
      const wm = new THREE.MeshPhysicalMaterial({ map, color: '#ffffff', transparent: true, opacity: 0.72, side: THREE.DoubleSide, roughness: 0.25, iridescence: 1, iridescenceIOR: 1.5, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), depthWrite: false });
      const vein = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, transparent: true, opacity: 0.85 });
      girl._own(wm, vein);
      const upper = new THREE.Shape(); upper.moveTo(0, 0); upper.bezierCurveTo(0.04, 0.13, 0.2, 0.27, 0.3, 0.23); upper.bezierCurveTo(0.37, 0.19, 0.32, 0.05, 0, 0);
      const lower = new THREE.Shape(); lower.moveTo(0, 0); lower.bezierCurveTo(0.09, -0.03, 0.22, -0.11, 0.2, -0.2); lower.bezierCurveTo(0.16, -0.27, 0.05, -0.15, 0, 0);
      const wingGeo = (shape) => { const geo = new THREE.ShapeGeometry(shape, 20); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3); return geo; };
      const ug = wingGeo(upper), lg = wingGeo(lower);
      const veinsUp = [[V(0, 0, 0), V(0.12, 0.1, 0.002), V(0.27, 0.2, 0)], [V(0, 0, 0), V(0.15, 0.06, 0.002), V(0.31, 0.12, 0)], [V(0, 0, 0), V(0.1, 0.03, 0.002), V(0.24, 0.05, 0)]];
      const veinsLo = [[V(0, 0, 0), V(0.1, -0.06, 0.002), V(0.18, -0.18, 0)], [V(0, 0, 0), V(0.08, -0.08, 0.002), V(0.12, -0.19, 0)]];
      {
        girl.wings = [-1, 1].map((s) => {
          const w = new THREE.Group();
          const u = new THREE.Mesh(ug, wm); u.scale.x = s; u.position.set(0.02 * s, 0.02, 0);
          const l = new THREE.Mesh(lg, wm); l.scale.x = s; l.position.set(0.02 * s, -0.01, 0);
          w.add(u, l);
          for (const pts of [...veinsUp, ...veinsLo]) {
            const v = new THREE.Mesh(taperTube(pts.map((q) => V(q.x * s, q.y, q.z)), { radius: (t) => 0.004 * (1 - t * 0.7), radial: 4, tubular: 8 }), T || vein);
            v.position.set(0.02 * s, pts === veinsLo[0] || pts === veinsLo[1] ? -0.01 : 0.02, 0.001);
            w.add(v);
          }
          g.add(w);
          return w;
        });
      }
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), T || vein); g.add(c);
      g.position.z = -0.03;
      g.renderOrder = 2;
      add(girl.backAnchor, g);
    }
  }
}

// The cape is a small cloth sheet that billows behind her when she walks.
function makeCloth(M) {
  const rows = 12, cols = 16;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((rows + 1) * (cols + 1) * 3);
  const uv = [], idx = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    uv.push(j / cols, 1 - i / rows);
    if (i < rows && j < cols) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, M);
  const cloth = {
    mesh,
    update(t, speed) {
      const p = geo.attributes.position.array;
      let k = 0;
      for (let i = 0; i <= rows; i++) {
        const v = i / rows;
        const r = 0.17 + 0.17 * v;
        const lift = speed * 0.32 * Math.pow(v, 1.4);
        for (let j = 0; j <= cols; j++) {
          const u = (j / cols) * 2 - 1;
          const a = u * 1.38;
          const wave = Math.sin(v * 5 - t * (4 + speed * 6) + u * 2.2) * (0.012 + 0.03 * speed) * v;
          const fold = Math.cos(u * 9) * 0.012 * v; // soft vertical folds
          const rr = r + fold + wave;
          p[k++] = Math.sin(a) * rr;
          p[k++] = -v * 0.68 + lift * 0.45;
          p[k++] = -Math.cos(a) * rr - lift;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
  cloth.update(0, 0);
  geo.computeBoundingSphere();
  return cloth;
}
