import * as THREE from 'three';
import { rbox, mat, mesh, rand, pick, canvasTex, signTexture } from './util.js';
import { ITEMS, JUDGES } from './data.js';
import { state, save } from './state.js';
import { sfx, music } from './audio.js';
import { openPanel, closePanel, esc } from './ui.js';
import { makeSky, sparkleTex, glowTex } from './town.js';
import { detailRunway } from './env/interiors.js';

const hueOf = (hex) => { const h = {}; new THREE.Color(hex).getHSL(h); return h; };

export function scoreOutfit(outfit) {
  const parts = Object.entries(outfit).filter(([, p]) => p && !p.item.startsWith('basic')).map(([slot, p]) => ({ slot, ...p }));
  const n = parts.reduce((a, p) => a + (p.slot === 'dress' ? 2 : 1), 0);
  const uniq = new Set(parts.map((p) => p.item)).size;
  const trims = parts.filter((p) => p.trim).length;
  const patterns = parts.filter((p) => p.pattern && p.pattern !== 'plain').length;
  const shinyF = ['sequin', 'gold', 'metal', 'pearl', 'plastic'];
  const shiny = parts.filter((p) => shinyF.includes(ITEMS[p.item].finish) || (p.trim && shinyF.includes(ITEMS[p.trim].finish))).length;
  const recycled = parts.filter((p) => ['trash', 'ground', 'closet'].includes(ITEMS[p.item].where)).length;
  // colour harmony: colours close together, or all very light/pastel, look put together
  const hs = parts.map((p) => hueOf(ITEMS[p.item].color));
  let harmony = 0;
  if (hs.length >= 2) {
    let maxGap = 0;
    for (const a of hs) for (const b of hs) { const d = Math.abs(a.h - b.h); maxGap = Math.max(maxGap, Math.min(d, 1 - d)); }
    harmony = maxGap < 0.08 ? 3 : maxGap < 0.18 ? 2 : maxGap > 0.42 ? 1.5 : 1;
  }
  const extras = ['head', 'back'].filter((s) => outfit[s]).length;
  const jitter = () => rand(-0.4, 0.6);
  const c = (v) => Math.max(4, Math.min(10, Math.round(v + jitter())));
  const scores = [
    c(3.5 + n * 0.7 + shiny * 1.4 + trims * 0.9),
    c(3.5 + uniq * 1.1 + recycled * 0.7 + extras * 0.9),
    c(3.5 + patterns * 1.1 + harmony + n * 0.4),
  ];
  const comments = [
    shiny ? 'So sparkly! I need sunglasses!' : trims ? 'Those trims are just darling.' : n ? 'Very chic, darling. Next time, more sparkle!' : 'A classic look! Try adding something shiny.',
    recycled >= 2 ? 'Made from things people threw away? Brilliant!' : uniq >= 3 ? 'So many materials. How creative!' : extras ? 'What a fun accessory!' : 'Hoo! Try mixing different materials.',
    patterns ? 'I adore the pattern you drew!' : harmony >= 2 ? 'Those colours go together perfectly.' : n ? 'Lovely colours! Maybe draw a pattern next time.' : 'Cute! Make something in the Workshop and come back.',
  ];
  return { scores, comments, n };
}

const lookKey = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));

export class Runway {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.bloom = true;
    this.fx = [];
    this.build();
  }

  build() {
    const s = this.scene;
    s.environment = this.game.env;
    s.environmentIntensity = 0.25;
    s.add(makeSky('#0b0b2e', '#3a2367', '#120d2b', new THREE.Vector3(0.3, 0.4, -1), 1));
    s.fog = new THREE.Fog('#1a1240', 30, 90);
    s.add(new THREE.HemisphereLight('#6b5bd6', '#1b1033', 0.7));
    const moon = mesh(new THREE.SphereGeometry(3, 32, 20), new THREE.MeshBasicMaterial({ color: '#fff6dc' }), 25, 38, -70, { cast: false });
    s.add(moon);
    const mg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff0c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
    mg.position.copy(moon.position); mg.scale.setScalar(22); s.add(mg);
    // floor
    const floor = mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#221a4a', roughness: 0.45, metalness: 0.2 }), 0, 0, 0, { cast: false });
    floor.rotation.x = -Math.PI / 2; s.add(floor);
    // city skyline silhouettes with lit windows
    const winTex = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#2a2160'; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 12) for (let x = 6; x < w; x += 14) { g.fillStyle = Math.random() < 0.45 ? pick(['#ffe2a0', '#ffd0e6', '#bde4ff']) : '#3b307a'; g.fillRect(x, y, 7, 7); } });
    for (let i = 0; i < 26; i++) {
      const w = rand(4, 9), h = rand(8, 26);
      const t = winTex.clone(); t.needsUpdate = true; t.repeat.set(w / 5, h / 8);
      const b = mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: '#ffffff', map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.45 }), -70 + i * 5.6 + rand(-1, 1), h / 2, -58 - rand(0, 16), { cast: false });
      s.add(b);
    }
    // runway
    const rw = new THREE.MeshPhysicalMaterial({ color: '#d8bfe0', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
    s.add(mesh(rbox(3, 0.6, 20, 0.15), rw, 0, 0.3, -2));
    for (const sx of [-1, 1]) {
      const strip = mesh(rbox(0.12, 0.08, 20, 0.03), new THREE.MeshStandardMaterial({ color: '#ff8fd0', emissive: sx < 0 ? '#ff5fbf' : '#6fd6ff', emissiveIntensity: 2.2 }), sx * 1.52, 0.58, -2, { cast: false });
      s.add(strip);
      for (let i = 0; i < 12; i++) s.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff2c4', emissiveIntensity: 2.5 }), sx * 1.52, 0.32, -11 + i * 1.7, { cast: false }));
    }
    // backdrop arch with curtains and sign
    const arch = new THREE.Group(); arch.position.set(0, 0, -12.5);
    const archM = new THREE.MeshPhysicalMaterial({ color: '#ffd23f', metalness: 0.7, roughness: 0.25 });
    arch.add(mesh(rbox(0.6, 8, 0.6, 0.2), archM, -4.5, 4, 0), mesh(rbox(0.6, 8, 0.6, 0.2), archM, 4.5, 4, 0), mesh(rbox(9.6, 0.6, 0.6, 0.2), archM, 0, 8, 0));
    const curtainM = new THREE.MeshPhysicalMaterial({ color: '#7a1f6b', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#ff7ad1'), side: THREE.DoubleSide });
    const cg = new THREE.PlaneGeometry(8.4, 7.7, 60, 1);
    const pos = cg.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 4) * 0.15);
    cg.computeVertexNormals();
    arch.add(mesh(cg, curtainM, 0, 3.85, -0.2));
    const signT = signTexture('Starlight Runway', { bg: '#1e1f52', fg: '#ffd23f', w: 1024, h: 220, size: 120 });
    arch.add(mesh(new THREE.PlaneGeometry(9, 1.9), new THREE.MeshStandardMaterial({ map: signT, emissive: '#ffffff', emissiveMap: signT, emissiveIntensity: 0.9 }), 0, 9.5, 0.1, { cast: false }));
    for (let i = 0; i < 18; i++) { const a = (i / 17) * Math.PI; arch.add(mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe2a0', emissiveIntensity: 3 }), Math.cos(a) * 5.6, 8.2 + Math.sin(a) * 2.6, 0.3, { cast: false })); }
    s.add(arch);
    // big glowing stars hanging above
    for (let i = 0; i < 9; i++) {
      const sh = new THREE.Shape();
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + Math.PI / 2; const r = k % 2 ? 0.25 : 0.6; sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      const st = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: pick(['#ffd23f', '#ff8fd0', '#8fd8ff']), emissiveIntensity: 2 }), rand(-6, 6), rand(6.5, 9), rand(-10, 4), { cast: false });
      st.userData.spin = rand(0.3, 1); s.add(st); this.fx.push(st);
    }
    // spotlights + visible beams
    this.spots = [];
    for (const [x, col] of [[-6, '#ffd0f0'], [6, '#d0ecff'], [0, '#ffffff']]) {
      const sp = new THREE.SpotLight(col, 22, 40, 0.24, 0.6, 1.2);
      sp.position.set(x, 12, 8);
      sp.castShadow = x === 0;
      if (sp.castShadow) { sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.0004; }
      s.add(sp, sp.target);
      const beam = mesh(new THREE.ConeGeometry(1.6, 13, 32, 1, true).translate(0, -6.5, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.018, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, 0, 0, { cast: false });
      beam.position.copy(sp.position);
      s.add(beam);
      this.spots.push({ sp, beam });
    }
    // audience of animal friends
    this.crowd = [];
    for (const sx of [-1, 1]) for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
      if (sx > 0 && row === 0 && i > 6) continue;
      const a = this.animal(pick(['bunny', 'cat', 'bear', 'poodle']), pick(['#f7f2ee', '#ffcf9e', '#c7a27c', '#a9a9b8', '#ffe0ec', '#ffffff', '#8b6a4f']));
      a.position.set(sx * (3.4 + row * 1.5), row * 0.45, -10 + i * 1.6 + rand(-0.2, 0.2));
      a.rotation.y = -sx * Math.PI / 2 + rand(-0.2, 0.2);
      a.scale.setScalar(0.85 + rand(0, 0.15));
      a.userData.ph = rand(0, 6); a.userData.y = row * 0.45;
      s.add(a);
      this.crowd.push(a);
      if (row > 0) s.add(mesh(rbox(1.4, row * 0.45, 1.5, 0.05), mat('#2e2560'), a.position.x, row * 0.225, a.position.z));
    }
    // judges' table at the end of the runway
    const jt = new THREE.Group(); jt.position.set(4.6, 0, 6.6); jt.rotation.y = -Math.PI / 2 - 0.35;
    jt.add(mesh(rbox(5, 1.1, 1.2, 0.15), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, clearcoat: 1 }), 0, 0.55, 0));
    jt.add(mesh(rbox(5.1, 0.12, 0.1, 0.03), new THREE.MeshStandardMaterial({ color: '#ff8fd0', emissive: '#ff5fbf', emissiveIntensity: 2 }), 0, 0.9, 0.62));
    this.judges = JUDGES.map((j, i) => {
      const a = this.animal(j.animal, j.color, j.accent);
      a.position.set(-1.6 + i * 1.6, 0, -0.9);
      jt.add(a);
      const card = new THREE.Group();
      const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
      const face = mesh(new THREE.PlaneGeometry(0.8, 0.6), cm, 0, 0, 0.03, { cast: false });
      card.add(mesh(rbox(0.86, 0.66, 0.04, 0.03), mat(j.accent), 0, 0, 0), face);
      card.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), mat('#c98b5b'), 0, -0.55, 0));
      card.position.set(-1.6 + i * 1.6, 0.4, -0.2);
      card.userData.face = face;
      jt.add(card);
      return { a, card, j };
    });
    s.add(jt);
    this.jt = jt;
    // confetti
    const n = 260;
    this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n);
    this.confData = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: rand(2, 8) }));
    const cc = ['#ff6fae', '#ffd23f', '#6fd6ff', '#b38cff', '#ffffff', '#3cc9a3'];
    for (let i = 0; i < n; i++) this.conf.setColorAt(i, new THREE.Color(pick(cc)));
    this.conf.visible = false;
    this.conf.frustumCulled = false;
    s.add(this.conf);
    // camera flashes
    this.envUpdate = detailRunway(s);
    this.flashes = [];
    for (let i = 0; i < 6; i++) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); f.visible = false; s.add(f); this.flashes.push({ f, life: 0 }); }
  }

  animal(kind, color, accent) {
    const g = new THREE.Group();
    const fur = new THREE.MeshPhysicalMaterial({ color, roughness: 0.8, sheen: 0.8, sheenColor: new THREE.Color('#ffffff') });
    const dark = new THREE.MeshPhysicalMaterial({ color: '#221a30', roughness: 0.15, clearcoat: 1 });
    g.add(mesh(new THREE.SphereGeometry(0.38, 18, 14).scale(1, 1.15, 0.95), fur, 0, 0.5, 0));
    const head = new THREE.Group(); head.position.y = 1.12; g.add(head);
    head.add(mesh(new THREE.SphereGeometry(0.32, 20, 16), fur, 0, 0, 0));
    for (const s of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), dark, s * 0.11, 0.04, 0.28));
    head.add(mesh(new THREE.SphereGeometry(0.04, 10, 8), mat('#ff7a9a'), 0, -0.05, 0.31));
    if (kind === 'bunny') for (const s of [-1, 1]) { const e = mesh(new THREE.CapsuleGeometry(0.07, 0.38, 4, 10), fur, s * 0.12, 0.42, 0); e.rotation.z = -s * 0.15; head.add(e); }
    if (kind === 'cat') for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.11, 0.2, 4), fur, s * 0.18, 0.28, 0); e.rotation.z = -s * 0.3; head.add(e); }
    if (kind === 'bear') for (const s of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.1, 12, 10), fur, s * 0.22, 0.24, 0));
    if (kind === 'poodle') { head.add(mesh(new THREE.SphereGeometry(0.2, 14, 10), fur, 0, 0.3, -0.02)); for (const s of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.14, 12, 10).scale(1, 1.4, 1), fur, s * 0.3, -0.05, 0)); }
    if (kind === 'owl') {
      for (const s of [-1, 1]) { head.add(mesh(new THREE.SphereGeometry(0.11, 14, 10), mat('#fff8e6'), s * 0.12, 0.04, 0.22)); const e = mesh(new THREE.ConeGeometry(0.08, 0.18, 4), fur, s * 0.2, 0.3, 0); head.add(e); }
      head.add(mesh(new THREE.ConeGeometry(0.05, 0.12, 8).rotateX(Math.PI / 2 + 0.6), mat('#f1c24b'), 0, -0.06, 0.32));
    }
    if (accent) { // judges get a bow tie
      const bt = new THREE.Group(); bt.position.set(0, 0.86, 0.3);
      for (const s of [-1, 1]) { const w = mesh(new THREE.ConeGeometry(0.08, 0.16, 4), mat(accent, { roughness: 0.4 }), s * 0.08, 0, 0); w.rotation.z = s * Math.PI / 2; bt.add(w); }
      g.add(bt);
    }
    g.userData.head = head;
    return g;
  }

  enter() {
    const g = this.game.girl;
    this.scene.add(g.root);
    g.setOutfit(state.outfit);
    g.root.position.set(0, 0.6, -11);
    g.root.rotation.y = 0;
    g.pose = false;
    this.t = 0;
    this.phase = 'intro';
    this.result = scoreOutfit(state.outfit);
    this.repeat = state.lastLook === lookKey(state.outfit);
    this.judges.forEach(({ card }) => { card.position.y = 0.4; card.userData.face.material.map = null; card.userData.face.material.needsUpdate = true; });
    this.conf.visible = false;
    this.shown = 0;
    closePanel();
    openPanel(`<div class="marquee"><small>Tonight on the Starlight Runway</small><b>${esc(state.name)}!</b></div>`, 'banner');
    music(true);
    sfx('applause');
  }

  exit() { music(false); closePanel(); this.game.girl.pose = false; }

  cardTex(n) {
    return canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2b2140'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 140px Fredoka, system-ui, sans-serif';
      g.fillText(String(n), w / 2, h / 2 + 8);
    });
  }

  finish() {
    const { scores, comments } = this.result;
    const sum = scores.reduce((a, b) => a + b, 0);
    const earned = this.repeat ? Math.ceil(sum / 2) : sum + 5;
    state.sparkles += earned;
    state.shows++;
    state.goals.shows++;
    state.best = Math.max(state.best, sum);
    state.lastLook = lookKey(state.outfit);
    save();
    this.game.refreshHud();
    sfx('fanfare');
    openPanel(`
      <h2>${sum >= 25 ? 'Superstar!' : sum >= 18 ? 'Fabulous!' : 'Great walk!'}</h2>
      <div class="judges">${JUDGES.map((j, i) => `<div class="jd"><span class="jn" style="background:${j.accent}">${scores[i]}</span><div><b>${esc(j.name)}</b><small>“${esc(comments[i])}”</small></div></div>`).join('')}</div>
      <p class="earn">You earned <b>✦ ${earned} sparkles</b>${this.repeat ? '<br><small>The judges have seen this look before. A new look earns more!</small>' : ''}</p>
      <div class="row"><button class="big" data-a="town">Back to town</button></div>
    `, 'side');
    document.querySelector('[data-a="town"]').onclick = () => { sfx('tap'); this.game.goTo('town'); };
  }

  burstConfetti() {
    this.conf.visible = true;
    this.confData.forEach((c) => { c.p.set(rand(-4, 4), rand(8, 12), rand(-2, 8)); c.v.set(rand(-1, 1), rand(-2, 0), rand(-1, 1)); c.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); });
  }

  update(dt, t, cam, input) {
    input.takeCam(); input.takeZoom();
    this.envUpdate?.(dt, t);
    this.t += dt;
    const g = this.game.girl;
    const T = this.t;
    let speed = 0;
    // timeline
    if (this.phase === 'intro' && T > 2.4) { this.phase = 'walk'; closePanel(); }
    if (this.phase === 'walk') {
      speed = 0.75;
      g.root.position.z += dt * 2.6;
      if (g.root.position.z >= 4.8) { g.root.position.z = 4.8; this.phase = 'pose'; this.poseT = T; g.spin = 1.2; sfx('applause'); }
    }
    if (this.phase === 'pose') {
      g.pose = T - this.poseT > 1.2;
      if (T - this.poseT > 3.2) { this.phase = 'score'; this.scoreT = T; g.pose = false; }
    }
    if (this.phase === 'score') {
      const k = Math.floor((T - this.scoreT) / 0.9);
      while (this.shown < Math.min(3, k + 1)) {
        const { card } = this.judges[this.shown];
        card.userData.face.material.map = this.cardTex(this.result.scores[this.shown]);
        card.userData.face.material.needsUpdate = true;
        card.userData.up = true;
        sfx('score');
        this.shown++;
      }
      if (T - this.scoreT > 3.2) { this.phase = 'done'; g.celebrate = 2.5; this.burstConfetti(); sfx('applause'); this.finish(); }
    }
    this.judges.forEach(({ card, a }, i) => {
      card.position.y = THREE.MathUtils.lerp(card.position.y, i < this.shown ? 1.9 : 0.4, 1 - Math.exp(-dt * 8));
      a.userData.head.rotation.z = Math.sin(t * 2 + i) * 0.08;
      a.position.y = i < this.shown ? Math.abs(Math.sin(t * 6 + i)) * 0.08 : 0;
    });
    g.update(dt, speed);
    // camera
    const gp = g.root.position;
    let cp, look;
    if (this.phase === 'intro') { const k = Math.min(1, T / 2.4); cp = new THREE.Vector3(Math.sin(k * 1.2 - 0.6) * 12, 5 - k * 2, 14 - k * 2); look = new THREE.Vector3(0, 2.5, -6); }
    else if (this.phase === 'walk') { cp = new THREE.Vector3(1.2, 1.9, gp.z + 5.2); look = new THREE.Vector3(0, 1.2, gp.z); }
    else if (this.phase === 'pose') { const a = (T - this.poseT) * 0.35; cp = new THREE.Vector3(Math.sin(a) * 3.8, 1.7, gp.z + Math.cos(a) * 3.8); look = new THREE.Vector3(0, 1.3, gp.z); }
    else { cp = new THREE.Vector3(-2.6, 2.6, gp.z + 6.4); look = new THREE.Vector3(1.6, 1.4, gp.z + 0.6); }
    if (!this.camInit) { cam.position.copy(cp); this.camInit = true; }
    cam.position.lerp(cp, 1 - Math.exp(-dt * 3));
    cam.lookAt(look);
    // spotlights follow her
    this.spots.forEach(({ sp, beam }, i) => {
      sp.target.position.set(gp.x + (i === 2 ? 0 : Math.sin(t * 0.8 + i * 2) * 0.6), 0.6, gp.z);
      beam.lookAt(sp.target.position); beam.rotateX(-Math.PI / 2);
    });
    for (const st of this.fx) st.rotation.y += dt * st.userData.spin;
    // crowd bounce
    for (const a of this.crowd) { a.position.y = a.userData.y + Math.abs(Math.sin(t * 4 + a.userData.ph)) * (this.phase === 'walk' || this.phase === 'done' || this.phase === 'pose' ? 0.12 : 0.03); a.userData.head.rotation.y = Math.sin(t + a.userData.ph) * 0.3; }
    // camera flashes
    if (this.phase === 'walk' || this.phase === 'pose') {
      for (const f of this.flashes) {
        if (f.life <= 0 && Math.random() < dt * 0.9) { const a = pick(this.crowd); f.f.position.copy(a.position).add(new THREE.Vector3(0, 1.4, 0)); f.life = 0.18; f.f.visible = true; }
      }
    }
    for (const f of this.flashes) { if (f.life > 0) { f.life -= dt; f.f.scale.setScalar(1.6 * (f.life / 0.18)); if (f.life <= 0) f.f.visible = false; } }
    // confetti
    if (this.conf.visible) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
      this.confData.forEach((c, i) => {
        c.v.y = Math.max(c.v.y - dt * 2, -2.2);
        c.p.addScaledVector(c.v, dt);
        c.p.x += Math.sin(t * c.w + i) * dt * 0.6;
        if (c.p.y < 0.05) c.p.y = 0.05;
        else { c.r.x += dt * c.w; c.r.y += dt * c.w * 0.7; }
        q.setFromEuler(c.r);
        m.compose(c.p, q, one);
        this.conf.setMatrixAt(i, m);
      });
      this.conf.instanceMatrix.needsUpdate = true;
    }
  }
}

