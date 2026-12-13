import * as THREE from 'three';
import { mat, fabricMaterial, trimMaterial, rbox } from './util.js';
import { PIECES } from './data.js';

const SKIN = new THREE.MeshPhysicalMaterial({ color: '#ffd9c2', roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#ffb0a0') });
const HAIR = new THREE.MeshPhysicalMaterial({ color: '#f6cf62', roughness: 0.42, sheen: 1, sheenColor: new THREE.Color('#fff1b8'), sheenRoughness: 0.35 });
const HAIR_DARK = new THREE.MeshStandardMaterial({ color: '#e5b44a', roughness: 0.5 });
const EYE = new THREE.MeshPhysicalMaterial({ color: '#2a1d3a', roughness: 0.1, clearcoat: 1 });
const WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const CHEEK = new THREE.MeshBasicMaterial({ color: '#ff8fa3', transparent: true, opacity: 0.45, depthWrite: false });
const MOUTH = new THREE.MeshStandardMaterial({ color: '#c94a64', roughness: 0.5 });
const SOLE = mat('#ffffff', { roughness: 0.6 });

export const DEFAULT_OUTFIT = {
  top: { piece: 'tee', item: 'basic_white', pattern: 'plain' },
  bottom: { piece: 'skirt', item: 'basic_pink', pattern: 'dots', ink: '#ffffff' },
  shoes: { piece: 'sneakers', item: 'basic_white', pattern: 'plain' },
};

const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);

function sh(m) { m.castShadow = true; m.receiveShadow = true; return m; }

export class Girl {
  constructor() {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.t = 0;
    this.walk = 0;
    this.blink = 2;
    this.celebrate = 0;
    this.spin = 0;
    this.wave = 0;
    this.outfitMeshes = [];
    this.build();
    this.setOutfit(DEFAULT_OUTFIT);
  }

  build() {
    const b = this.body;
    // legs
    this.legs = [-1, 1].map((s) => {
      const pivot = new THREE.Group();
      pivot.position.set(0.075 * s, 0.5, 0);
      pivot.add(sh(new THREE.Mesh(cap(0.062, 0.3), SKIN)));
      pivot.children[0].position.y = -0.23;
      b.add(pivot);
      return pivot;
    });
    // torso
    this.torsoGeo = lathe([[0.001, 0.46], [0.125, 0.47], [0.13, 0.55], [0.14, 0.68], [0.15, 0.76], [0.1, 0.83], [0.001, 0.84]]);
    const torso = sh(new THREE.Mesh(this.torsoGeo, SKIN));
    b.add(torso);
    const neck = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 12), SKIN));
    neck.position.y = 0.87; b.add(neck);
    // arms
    this.arms = [-1, 1].map((s) => {
      const pivot = new THREE.Group();
      pivot.position.set(0.17 * s, 0.775, 0);
      const arm = sh(new THREE.Mesh(cap(0.048, 0.27), SKIN));
      arm.position.y = -0.17;
      const hand = sh(new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 12), SKIN));
      hand.position.y = -0.34;
      pivot.add(arm, hand);
      pivot.rotation.z = 0.12 * s;
      b.add(pivot);
      return pivot;
    });
    // head
    const head = new THREE.Group();
    head.position.y = 0.9;
    this.head = head;
    b.add(head);
    const skull = sh(new THREE.Mesh(new THREE.SphereGeometry(0.245, 40, 30), SKIN));
    skull.position.y = 0.2; skull.scale.set(1, 0.97, 0.96);
    head.add(skull);
    const ears = [-1, 1].map((s) => { const e = sh(new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), SKIN)); e.position.set(0.24 * s, 0.18, 0); e.scale.set(0.6, 1, 0.8); head.add(e); return e; });
    void ears;
    // face
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group();
      g.position.set(0.085 * s, 0.19, 0.205);
      const e = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), EYE);
      e.scale.set(0.042, 0.058, 0.03);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), WHITE);
      hl.position.set(0.012, 0.022, 0.026);
      const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), WHITE);
      hl2.position.set(-0.012, -0.018, 0.026);
      g.add(e, hl, hl2);
      g.rotation.y = 0.18 * s;
      head.add(g);
      return g;
    });
    // lashes
    [-1, 1].forEach((s) => {
      const l = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 6, 12, Math.PI * 0.8), EYE);
      l.position.set(0.085 * s, 0.205, 0.215); l.rotation.set(0, 0.18 * s, Math.PI * 0.1);
      this.eyes[(s + 1) / 2].userData.lash = l;
      head.add(l);
    });
    [-1, 1].forEach((s) => {
      const c = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), CHEEK);
      c.position.set(0.14 * s, 0.11, 0.2); c.rotation.y = 0.55 * s;
      head.add(c);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), SKIN);
    nose.position.set(0, 0.13, 0.24); head.add(nose);
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 8, 16, Math.PI), MOUTH);
    mouth.position.set(0, 0.075, 0.228); mouth.rotation.z = Math.PI; mouth.rotation.x = -0.25;
    head.add(mouth);
    this.mouth = mouth;

    // hair
    const hairCap = sh(new THREE.Mesh(new THREE.SphereGeometry(0.268, 40, 30, 0, Math.PI * 2, 0, Math.PI * 0.6), HAIR));
    hairCap.position.y = 0.205; hairCap.rotation.x = -0.62;
    head.add(hairCap);
    const back = sh(new THREE.Mesh(new THREE.SphereGeometry(0.26, 30, 20), HAIR));
    back.position.set(0, 0.2, -0.13); back.scale.set(0.97, 0.86, 0.7);
    head.add(back);
    // bangs
    for (let i = -3; i <= 3; i++) {
      const bang = sh(new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), HAIR));
      const a = i * 0.24;
      bang.position.set(Math.sin(a) * 0.2, 0.33 - Math.abs(i) * 0.012, Math.cos(a) * 0.2);
      bang.scale.set(0.85, 0.75, 0.5);
      bang.rotation.y = a;
      head.add(bang);
    }
    // pigtails
    this.tails = [-1, 1].map((s) => {
      const p = new THREE.Group();
      p.position.set(0.25 * s, 0.24, -0.06);
      const knot = sh(new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), HAIR_DARK));
      const tail = sh(new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), HAIR));
      tail.scale.set(0.9, 1.7, 0.9);
      tail.position.set(0.05 * s, -0.13, 0);
      const tip = sh(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 14), HAIR));
      tip.position.set(0.06 * s, -0.3, 0); tip.rotation.z = Math.PI;
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.018, 8, 16), mat('#ff6fae', { roughness: 0.4 }));
      tie.rotation.y = Math.PI / 2; tie.rotation.x = Math.PI / 2; tie.position.y = -0.01;
      p.add(knot, tail, tip, tie);
      p.rotation.z = 0.35 * s;
      head.add(p);
      return p;
    });

    // anchors for outfit pieces
    this.backAnchor = new THREE.Group();
    this.backAnchor.position.set(0, 0.8, -0.13);
    b.add(this.backAnchor);
    this.headAnchor = new THREE.Group();
    this.headAnchor.position.y = 0.2;
    head.add(this.headAnchor);
  }

  _add(parent, m) {
    sh(m);
    parent.add(m);
    this.outfitMeshes.push(m);
    return m;
  }

  setOutfit(outfit) {
    this.outfit = JSON.parse(JSON.stringify(outfit));
    for (const m of this.outfitMeshes) m.removeFromParent();
    this.outfitMeshes = [];
    this.wings = null; this.cape = null;
    const o = this.outfit;
    if (o.dress) { this.addPiece('dress', o.dress); }
    else { if (o.top) this.addPiece('top', o.top); if (o.bottom) this.addPiece('bottom', o.bottom); }
    for (const s of ['shoes', 'head', 'back']) if (o[s]) this.addPiece(s, o[s]);
  }

  addPiece(slot, p) {
    const M = fabricMaterial(p.item, p.pattern || 'plain', p.ink || '#ffffff');
    const T = p.trim ? trimMaterial(p.trim) : null;
    const b = this.body;
    const id = p.piece;
    const sleeves = (puffy) => this.arms.forEach((a) => {
      const s = puffy ? new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), M) : new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.075, 0.14, 18), M);
      s.position.y = puffy ? -0.06 : -0.06;
      this._add(a, s);
    });
    const bodice = () => {
      this._add(b, new THREE.Mesh(lathe([[0.135, 0.5], [0.142, 0.56], [0.152, 0.68], [0.163, 0.76], [0.112, 0.835], [0.06, 0.85]]), M));
    };
    if (id === 'tee' || id === 'blouse') {
      this._add(b, new THREE.Mesh(lathe([[0.15, 0.47], [0.142, 0.52], [0.145, 0.56], [0.155, 0.68], [0.165, 0.76], [0.115, 0.835], [0.06, 0.85]]), M));
      sleeves(id === 'blouse');
      if (T) [0.58, 0.66, 0.74].forEach((y) => { const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 12), T); btn.rotation.x = Math.PI / 2; btn.position.set(0, y, 0.158 + (y - 0.6) * 0.06); this._add(b, btn); });
    }
    if (id === 'skirt' || id === 'tutu' || id === 'pants') {
      if (id === 'skirt') {
        this._add(b, new THREE.Mesh(lathe([[0.135, 0.56], [0.15, 0.5], [0.2, 0.4], [0.25, 0.31], [0.252, 0.3]]), M));
        if (T) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.014, 8, 40), T); h.rotation.x = Math.PI / 2; h.position.y = 0.305; this._add(b, h); }
      } else if (id === 'tutu') {
        for (let i = 0; i < 3; i++) {
          const y = 0.52 - i * 0.045;
          const ring = new THREE.Mesh(lathe([[0.14, y + 0.03], [0.22 + i * 0.02, y - 0.03], [0.34 - i * 0.02, y - 0.07], [0.35 - i * 0.02, y - 0.075]], 36), M);
          this._add(b, ring);
        }
        if (T) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.143, 0.016, 8, 30), T); h.rotation.x = Math.PI / 2; h.position.y = 0.55; this._add(b, h); }
      } else {
        this._add(b, new THREE.Mesh(lathe([[0.14, 0.56], [0.15, 0.5], [0.155, 0.43], [0.001, 0.42]]), M));
        this.legs.forEach((l) => { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.07, 0.38, 16), M); leg.position.y = -0.2; this._add(l, leg); if (T) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 6, 18), T); c.rotation.x = Math.PI / 2; c.position.y = -0.38; this._add(l, c); } });
      }
    }
    if (id === 'gown' || id === 'party') {
      bodice();
      if (id === 'gown') {
        this._add(b, new THREE.Mesh(lathe([[0.135, 0.56], [0.16, 0.48], [0.25, 0.32], [0.36, 0.14], [0.42, 0.03], [0.425, 0.02]], 40), M));
        sleeves(true);
        if (T) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 8, 48), T); h.rotation.x = Math.PI / 2; h.position.y = 0.03; this._add(b, h); }
      } else {
        this._add(b, new THREE.Mesh(lathe([[0.135, 0.56], [0.16, 0.5], [0.24, 0.4], [0.31, 0.3], [0.315, 0.29]], 36), M));
        sleeves(true);
        if (T) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.016, 8, 40), T); h.rotation.x = Math.PI / 2; h.position.y = 0.295; this._add(b, h); }
      }
      if (T) { const belt = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.018, 8, 30), T); belt.rotation.x = Math.PI / 2; belt.position.y = 0.56; this._add(b, belt); }
    }
    if (slot === 'shoes') {
      this.legs.forEach((l) => {
        const shoe = new THREE.Mesh(rbox(0.12, 0.08, 0.2, 0.04), M);
        shoe.position.set(0, -0.44, 0.03);
        this._add(l, shoe);
        const sole = new THREE.Mesh(rbox(0.125, 0.03, 0.205, 0.012), T || SOLE);
        sole.position.set(0, -0.48, 0.03);
        this._add(l, sole);
        if (id === 'boots') { const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.2, 16), M); shaft.position.y = -0.33; this._add(l, shaft); }
      });
    }
    if (slot === 'head') {
      const a = this.headAnchor;
      if (id === 'bow') {
        const g = new THREE.Group(); g.position.set(0.1, 0.24, -0.02); g.rotation.z = -0.3;
        [-1, 1].forEach((s) => { const w = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 12), M); w.scale.set(1, 0.6, 0.35); w.position.x = 0.075 * s; w.rotation.z = 0.25 * s; g.add(w); });
        g.add(new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), T || M));
        g.children.forEach((c) => sh(c));
        this._add(a, g);
      } else if (id === 'crown') {
        const g = new THREE.Group(); g.position.y = 0.235; g.rotation.x = -0.12;
        const gold = T || M;
        g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.06, 28, 1, true), gold));
        for (let i = 0; i < 7; i++) { const a2 = (i / 7) * Math.PI * 2; const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 8), gold); c.position.set(Math.sin(a2) * 0.145, 0.07, Math.cos(a2) * 0.145); g.add(c); const gem = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), M); gem.position.set(Math.sin(a2) * 0.152, 0.0, Math.cos(a2) * 0.152); g.add(gem); }
        g.children.forEach((c) => sh(c));
        this._add(a, g);
      } else {
        const beret = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 16), M);
        beret.scale.set(1.15, 0.35, 1.15); beret.position.set(0.04, 0.24, -0.02); beret.rotation.z = -0.25;
        this._add(a, beret);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8), T || M); stem.position.set(0.02, 0.32, -0.02); this._add(a, stem);
      }
    }
    if (slot === 'back') {
      if (id === 'cape') {
        const g = new THREE.Group();
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.33, 0.68, 28, 4, true, Math.PI * 0.55, Math.PI * 0.9), M);
        c.position.y = -0.33; // the open arc of the cylinder faces backwards, so the cape hangs down her back
        g.add(c);
        if (T) { const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), T); clasp.position.set(0, -0.02, 0.18); g.add(clasp); }
        g.position.z = 0.1;
        g.children.forEach((x) => sh(x));
        this._add(this.backAnchor, g);
        this.cape = g;
      } else {
        const g = new THREE.Group();
        const wm = M.clone(); wm.transparent = true; wm.opacity = 0.7; wm.side = THREE.DoubleSide;
        const shape = new THREE.Shape(); shape.ellipse(0, 0, 0.2, 0.12, 0, Math.PI * 2);
        const geo = new THREE.ShapeGeometry(shape, 24);
        this.wings = [-1, 1].map((s) => {
          const w = new THREE.Group();
          const up = new THREE.Mesh(geo, wm); up.position.set(0.17 * s, 0.07, 0); up.rotation.z = 0.5 * s;
          const lo = new THREE.Mesh(geo, wm); lo.scale.setScalar(0.7); lo.position.set(0.13 * s, -0.12, 0); lo.rotation.z = -0.5 * s;
          w.add(up, lo);
          g.add(w);
          return w;
        });
        if (T) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), T); g.add(c); }
        g.position.z = -0.02;
        this._add(this.backAnchor, g);
      }
    }
  }

  // speed: 0..1 how fast she is walking
  update(dt, speed = 0) {
    this.t += dt;
    const t = this.t;
    this.walk += dt * (6 + 5 * speed) * (speed > 0.02 ? 1 : 0);
    const sw = Math.sin(this.walk) * 0.65 * speed;
    const breathe = Math.sin(t * 2.2) * 0.008;
    this.legs[0].rotation.x = sw; this.legs[1].rotation.x = -sw;
    let armL = -sw * 0.9, armR = sw * 0.9;
    let zL = -0.12, zR = 0.12; // left arm splays out with negative z, right with positive
    this.body.position.y = Math.abs(Math.cos(this.walk)) * 0.045 * speed + breathe;
    this.body.rotation.z = Math.sin(this.walk) * 0.03 * speed;
    this.head.rotation.y = Math.sin(t * 0.7) * 0.12 * (1 - speed);
    this.head.rotation.z = Math.sin(t * 0.9) * 0.04;
    if (this.pose) { zL = -0.85; armL = 0.25; zR = 0.85; armR = 0.25; this.head.rotation.z = 0.16; }
    if (this.celebrate > 0) {
      this.celebrate -= dt;
      const k = Math.min(1, this.celebrate * 2);
      this.body.position.y += Math.abs(Math.sin(t * 9)) * 0.12 * k;
      zL = THREE.MathUtils.lerp(zL, -2.6, k); zR = THREE.MathUtils.lerp(zR, 2.6, k);
      armL = armR = 0;
    }
    if (this.wave > 0) {
      this.wave -= dt;
      zR = 2.5 + Math.sin(t * 12) * 0.35; armR = 0;
    }
    this.arms[0].rotation.set(armL, 0, zL);
    this.arms[1].rotation.set(armR, 0, zR);

    // pigtail bounce
    const bob = Math.sin(this.walk * 2) * 0.15 * speed + Math.sin(t * 1.7) * 0.04;
    this.tails[0].rotation.z = -0.35 - bob - (this.root.userData.turn || 0) * 0.4;
    this.tails[1].rotation.z = 0.35 + bob - (this.root.userData.turn || 0) * 0.4;
    this.tails.forEach((p) => (p.rotation.x = 0.15 * speed + Math.sin(this.walk) * 0.08 * speed));
    // blink
    this.blink -= dt;
    const closed = this.blink < 0.12;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3;
    this.eyes.forEach((e) => (e.scale.y = closed ? 0.12 : 1));
    // wings + cape
    if (this.wings) this.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * (0.35 + Math.sin(t * (speed > 0.1 ? 16 : 5)) * 0.35)));
    if (this.cape) this.cape.rotation.x = 0.1 + speed * 0.45 + Math.sin(t * 6) * 0.04 * speed;
    // spin
    if (this.spin > 0) {
      this.spin = Math.max(0, this.spin - dt);
      this.body.rotation.y = (1 - this.spin / 1.2) * Math.PI * 2;
    } else this.body.rotation.y = 0;
  }
}
