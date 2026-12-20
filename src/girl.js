// The player character: a 7 year old girl with a jointed body (elbows, knees, ankles),
// an expressive face, springy pigtails and detailed outfits.
//
// Public API used around the game:
//   girl.root / girl.body          add to a scene; girl.body is the hips frame (things like the backpack attach here)
//   girl.setOutfit(outfit)         dress her
//   girl.update(dt, speed)         animate; speed 0..1 is how fast she is walking
//   girl.pose / celebrate / wave / spin   runway pose, cheering, waving, twirl
//   girl.camera = camera           optional: she glances at the camera when standing still
//   girl.lookAt(vec3 | null)       turn head and eyes towards a point in the world (for talking to people)
//   girl.setExpression(name, secs) smile | grin | cheer | proud | surprised | soft | talk
//   girl.talk(secs)                move her mouth as if speaking
import * as THREE from 'three';
import { rbox } from './util.js';
import { Face, SKIN } from './girl/face.js';
import { buildHair, updateTails } from './girl/hair.js';
import { dressPiece } from './girl/outfits.js';
import { scrunchie } from './girl/geo.js';

export const DEFAULT_OUTFIT = {
  top: { piece: 'tee', item: 'basic_white', pattern: 'plain' },
  bottom: { piece: 'skirt', item: 'basic_pink', pattern: 'dots', ink: '#ffffff' },
  shoes: { piece: 'sneakers', item: 'basic_white', pattern: 'plain' },
};

const SOCK = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
const BLOOMERS = new THREE.MeshStandardMaterial({ color: '#fff4f8', roughness: 0.8 });
const LIFT = 0.04; // legs are a little longer than v1, so everything above the hips sits this much higher

const cap = (r, len, seg = 16) => new THREE.CapsuleGeometry(r, len, 6, seg);
const sh = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const smooth = (a, b, k, dt) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-k * dt));

export class Girl {
  constructor() {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.t = 0;
    this.walk = 0;
    this.celebrate = 0;
    this.spin = 0;
    this.wave = 0;
    this.pose = false;
    this.camera = null;
    this.lookTarget = null;
    this.exprHold = null; this.exprTimer = 0;
    this.talkTimer = 0;
    this.moodTimer = 4;
    this.outfitMeshes = [];
    this._mats = [];
    this._prevPos = new THREE.Vector3();
    this._vel = new THREE.Vector3();
    this._acc = new THREE.Vector3();
    this._hasPrev = false;
    this.build();
    this.setOutfit(DEFAULT_OUTFIT);
  }

  build() {
    const b = this.body;
    // ---- legs: hip -> knee -> ankle ----
    this.knees = []; this.feet = [];
    this.legs = [-1, 1].map((s) => {
      const hip = new THREE.Group();
      hip.position.set(0.075 * s, 0.5 + LIFT, 0);
      const thigh = sh(new THREE.Mesh(cap(0.066, 0.13), SKIN)); thigh.position.y = -0.11; hip.add(thigh);
      const knee = new THREE.Group(); knee.position.y = -0.24; hip.add(knee);
      const shin = sh(new THREE.Mesh(cap(0.056, 0.15), SKIN)); shin.position.y = -0.11; knee.add(shin);
      const sock = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.055, 0.07, 16), SOCK)); sock.position.y = -0.19; knee.add(sock);
      const frill = sh(new THREE.Mesh(scrunchie(0.06, 0.011, 16, 0.35), SOCK)); frill.rotation.x = Math.PI / 2; frill.position.y = -0.155; knee.add(frill);
      const foot = new THREE.Group(); foot.position.y = -0.24; knee.add(foot);
      const sockFoot = sh(new THREE.Mesh(rbox(0.098, 0.07, 0.17, 0.034), SOCK)); sockFoot.position.set(0, -0.025, 0.03); foot.add(sockFoot);
      b.add(hip);
      this.knees.push(knee); this.feet.push(foot);
      return hip;
    });

    // ---- lower body (skirts hang from here, with their own sway pivot) ----
    this.waist = new THREE.Group(); this.waist.position.y = LIFT; b.add(this.waist);
    this.waist.add(sh(new THREE.Mesh(new THREE.LatheGeometry([[0.13, 0.56], [0.142, 0.5], [0.146, 0.45], [0.11, 0.425], [0.001, 0.415]].map(([r, y]) => new THREE.Vector2(r, y)), 28), BLOOMERS)));
    this.skirtPivot = new THREE.Group(); this.skirtPivot.position.y = 0.56; this.waist.add(this.skirtPivot);
    this.skirtInner = new THREE.Group(); this.skirtInner.position.y = -0.56; this.skirtPivot.add(this.skirtInner);

    // ---- upper body pivots at the waist so she can lean and twist ----
    this.chest = new THREE.Group(); this.chest.position.y = 0.5 + LIFT; b.add(this.chest);
    this.torso = new THREE.Group(); this.torso.position.y = -0.5; this.chest.add(this.torso);
    const t = this.torso;
    t.add(sh(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0.46], [0.125, 0.47], [0.13, 0.55], [0.14, 0.68], [0.15, 0.76], [0.1, 0.83], [0.001, 0.84]].map(([r, y]) => new THREE.Vector2(r, y)), 28), SKIN)));
    const neck = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.11, 14), SKIN)); neck.position.y = 0.875; t.add(neck);

    // ---- arms: shoulder -> elbow -> wrist ----
    this.elbows = []; this.hands = [];
    this.arms = [-1, 1].map((s) => {
      const sho = new THREE.Group();
      sho.position.set(0.17 * s, 0.775, 0);
      sho.add(sh(new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), SKIN)));
      const up = sh(new THREE.Mesh(cap(0.046, 0.1), SKIN)); up.position.y = -0.075; sho.add(up);
      const elbow = new THREE.Group(); elbow.position.y = -0.15; sho.add(elbow);
      const fore = sh(new THREE.Mesh(cap(0.041, 0.1), SKIN)); fore.position.y = -0.07; elbow.add(fore);
      const hand = new THREE.Group(); hand.position.y = -0.145; elbow.add(hand);
      const palm = sh(new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), SKIN)); palm.scale.set(0.68, 1.05, 0.95); palm.position.y = -0.035; hand.add(palm);
      const fingers = sh(new THREE.Mesh(cap(0.028, 0.035, 10), SKIN)); fingers.scale.set(0.9, 1, 1.45); fingers.position.set(0, -0.07, 0.004); fingers.rotation.x = 0.15; hand.add(fingers);
      const thumb = sh(new THREE.Mesh(cap(0.015, 0.028, 8), SKIN)); thumb.position.set(-0.01 * s, -0.035, 0.038); thumb.rotation.x = 0.7; thumb.rotation.z = 0.3 * s; hand.add(thumb);
      t.add(sho);
      this.elbows.push(elbow); this.hands.push(hand);
      return sho;
    });

    // ---- head ----
    const head = new THREE.Group();
    head.position.y = 0.9;
    head.scale.setScalar(0.93);
    this.head = head;
    t.add(head);
    this.face = new Face(head);
    const hair = buildHair(head);
    this.tails = hair.tails;

    // anchors for outfit pieces
    this.backAnchor = new THREE.Group();
    this.backAnchor.position.set(0, 0.8, -0.13);
    t.add(this.backAnchor);
    this.headAnchor = new THREE.Group();
    this.headAnchor.position.y = 0.2;
    head.add(this.headAnchor);
  }

  _add(parent, m) {
    m.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
    parent.add(m);
    this.outfitMeshes.push(m);
    return m;
  }
  _own(...mats) { for (const m of mats) if (m) this._mats.push(m); }

  setOutfit(outfit) {
    this.outfit = JSON.parse(JSON.stringify(outfit));
    // free the old clothes (shared rounded boxes are cached, so keep those)
    for (const m of this.outfitMeshes) {
      m.removeFromParent();
      m.traverse((x) => { if (x.isMesh && x.geometry && x.geometry.type !== 'RoundedBoxGeometry') x.geometry.dispose(); });
    }
    for (const m of this._mats) m.dispose();
    this.outfitMeshes = [];
    this._mats = [];
    this.wings = null; this.cape = null;
    const o = this.outfit;
    if (o.dress) this.addPiece('dress', o.dress);
    else { if (o.top) this.addPiece('top', o.top); if (o.bottom) this.addPiece('bottom', o.bottom); }
    for (const s of ['shoes', 'head', 'back']) if (o[s]) this.addPiece(s, o[s]);
  }

  addPiece(slot, p) { dressPiece(this, slot, p); }

  // ---- small API for other parts of the game ----
  setExpression(name, secs = 2) { this.exprHold = name; this.exprTimer = secs; }
  talk(secs = 1.5) { this.talkTimer = secs; }
  lookAt(v) { this.lookTarget = v ? v.clone() : null; }

  _trackMotion(dt) {
    // her acceleration in her own frame drives the pigtail springs
    const p = this.root.position;
    if (!this._hasPrev || p.distanceTo(this._prevPos) > 1.5 || dt <= 0) {
      this._prevPos.copy(p); this._vel.set(0, 0, 0); this._acc.set(0, 0, 0); this._hasPrev = true;
      return this._acc;
    }
    const v = p.clone().sub(this._prevPos).divideScalar(dt);
    const a = v.clone().sub(this._vel).divideScalar(dt);
    this._vel.copy(v); this._prevPos.copy(p);
    a.applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.root.rotation.y);
    a.clampLength(0, 40);
    this._acc.lerp(a, 0.35);
    return this._acc;
  }

  _gaze() {
    // where should she look? a target, else the camera when idle
    const target = this.lookTarget || this.camera?.position;
    if (!target) return null;
    const local = this.body.worldToLocal(target.clone());
    const dx = local.x, dz = local.z, dy = local.y - 1.18;
    const yaw = Math.atan2(dx, dz);
    if (Math.abs(yaw) > 1.7) return null; // behind her
    return { yaw, pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  // speed: 0..1 how fast she is walking
  update(dt, speed = 0) {
    this.t += dt;
    const t = this.t;
    const moving = speed > 0.02;
    this.walk += dt * (6 + 5 * speed) * (moving ? 1 : 0);
    const w = this.walk;
    const idle = 1 - Math.min(1, speed * 3);
    const breathe = Math.sin(t * 2.2);
    const turn = this.root.userData.turn || 0;

    // ---- legs ----
    const sw = Math.sin(w) * 0.62 * speed;
    const shift = Math.sin(t * 0.7) * idle; // idle weight shift from foot to foot
    this.legs.forEach((leg, i) => {
      const dir = i ? -1 : 1;
      const a = sw * dir;
      leg.rotation.x = a;
      leg.rotation.z = 0;
      const swing = Math.max(0, -Math.cos(w) * dir);
      const bend = (0.08 + swing * 0.95) * speed + Math.max(0, shift * dir) * 0.08;
      this.knees[i].rotation.x = bend;
      this.feet[i].rotation.x = -(a + bend) * 0.9 - swing * 0.35 * speed;
    });

    // ---- body ----
    this.body.position.y = Math.abs(Math.cos(w)) * 0.045 * speed + breathe * 0.004 - Math.abs(shift) * 0.004;
    this.body.position.x = shift * 0.014;
    this.body.rotation.z = Math.sin(w) * 0.03 * speed + shift * 0.025;
    this.chest.rotation.set(0.07 * speed + breathe * 0.008, -Math.sin(w) * 0.08 * speed, -shift * 0.04 - turn * 0.08);
    this.chest.scale.set(1 + breathe * 0.006, 1, 1 + breathe * 0.01);

    // ---- arms ----
    let armL = -sw * 0.9, armR = sw * 0.9;
    let zL = -0.1 - 0.02 * breathe, zR = 0.1 + 0.02 * breathe;
    let elbL = -(0.18 + 0.4 * speed + Math.max(0, sw) * 0.4), elbR = -(0.18 + 0.4 * speed + Math.max(0, -sw) * 0.4);
    let ezL = 0, ezR = 0;
    let headTilt = Math.sin(t * 0.9) * 0.04;
    let expr = 'smile';
    // a happy grin every so often while standing around
    this.moodTimer -= dt;
    if (this.moodTimer < 0) this.moodTimer = 5 + Math.random() * 6;
    if (!moving && this.moodTimer < 1.4) expr = 'grin';

    if (this.pose) {
      // hands on hips, hip popped, head tilted, a wink
      zL = -0.95; zR = 0.95; armL = armR = 0.12;
      elbL = elbR = -0.25; ezL = 1.95; ezR = -1.95;
      this.body.position.x = 0.025; this.body.rotation.z = 0.05;
      this.chest.rotation.z = -0.07;
      headTilt = 0.16;
      expr = 'proud';
    }
    if (this.celebrate > 0) {
      this.celebrate -= dt;
      const k = Math.min(1, this.celebrate * 2);
      this.body.position.y += Math.abs(Math.sin(t * 9)) * 0.12 * k;
      zL = THREE.MathUtils.lerp(zL, -2.65, k); zR = THREE.MathUtils.lerp(zR, 2.65, k);
      armL = THREE.MathUtils.lerp(armL, 0, k); armR = THREE.MathUtils.lerp(armR, 0, k);
      elbL = elbR = -0.2 * k; ezL = ezR = 0;
      expr = 'cheer';
    }
    if (this.wave > 0) {
      this.wave -= dt;
      zR = 2.55; armR = -0.15; elbR = -0.1; ezR = 0.45 + Math.sin(t * 12) * 0.4;
      if (expr === 'smile') expr = 'grin';
    }
    this.arms[0].rotation.set(armL, 0, zL);
    this.arms[1].rotation.set(armR, 0, zR);
    this.elbows[0].rotation.set(elbL, 0, ezL);
    this.elbows[1].rotation.set(elbR, 0, ezR);
    this.hands.forEach((h, i) => { h.rotation.x = -0.15 - speed * 0.2; h.rotation.z = (i ? -1 : 1) * 0.08; });

    // ---- head and eyes ----
    let headYaw = Math.sin(t * 0.7) * 0.12 * idle, headPitch = 0;
    let eyeYaw = null, eyePitch = 0;
    const gaze = !this.pose && this.spin <= 0 ? this._gaze() : null;
    if (gaze && (this.lookTarget || idle > 0.5)) {
      headYaw = THREE.MathUtils.clamp(gaze.yaw * 0.55, -0.6, 0.6);
      headPitch = THREE.MathUtils.clamp(-gaze.pitch * 0.4, -0.25, 0.2);
      eyeYaw = gaze.yaw - headYaw; eyePitch = gaze.pitch + headPitch;
    }
    this.head.rotation.y = smooth(this.head.rotation.y, headYaw, 5, dt);
    this.head.rotation.x = smooth(this.head.rotation.x, headPitch - 0.07 * speed, 5, dt);
    this.head.rotation.z = smooth(this.head.rotation.z, headTilt, 6, dt);

    // ---- face ----
    if (this.talkTimer > 0) { this.talkTimer -= dt; expr = 'talk'; }
    if (this.exprTimer > 0) { this.exprTimer -= dt; expr = this.exprHold; }
    this.face.setExpression(expr);
    this.face.update(dt, t, { lookYaw: eyeYaw, lookPitch: eyePitch });

    // ---- pigtails ----
    const acc = this._trackMotion(dt);
    updateTails(this.tails, dt, { accel: acc, speed, walk: w, turn });

    // ---- skirt sways and flares ----
    const spinK = this.spin > 0 ? Math.sin((1 - this.spin / 1.2) * Math.PI) : 0;
    this.skirtPivot.rotation.x = smooth(this.skirtPivot.rotation.x, speed * 0.08 + Math.sin(w * 2) * 0.02 * speed, 6, dt);
    this.skirtPivot.rotation.z = Math.sin(w) * 0.035 * speed - shift * 0.02;
    const flare = 1 + spinK * 0.22 + this.body.position.y * 0.4;
    this.skirtPivot.scale.set(flare, 1 - spinK * 0.08, flare);

    // ---- wings and cape ----
    if (this.wings) this.wings.forEach((wg, i) => (wg.rotation.y = (i ? 1 : -1) * (0.35 + Math.sin(t * (speed > 0.1 ? 16 : 4)) * 0.32)));
    if (this.cape) this.cape.update(t, Math.max(speed, spinK * 0.8));

    // ---- twirl ----
    if (this.spin > 0) {
      this.spin = Math.max(0, this.spin - dt);
      this.body.rotation.y = (1 - this.spin / 1.2) * Math.PI * 2;
    } else this.body.rotation.y = 0;
  }
}
