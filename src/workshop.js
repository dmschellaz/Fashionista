import * as THREE from 'three';
import { room, table, sewingMachine, fabricBolt, shelf, jar, wallSign, pedestal, stringLights } from './rooms.js';
import { rbox, mat, mesh, rand, canvasTex, pick, fabricTexture } from './util.js';
import { ITEMS, PIECES, PATTERNS } from './data.js';
import { state, save } from './state.js';
import { sfx } from './audio.js';
import { openPanel, closePanel, toast, swatch, pieceIcon, bagCounts, esc } from './ui.js';
import { sparkleTex } from './town.js';
import { detailWorkshop } from './env/interiors.js';

const INKS = ['#ffffff', '#2b2140', '#ff6fae', '#ffd23f', '#4fb3ff', '#3cc9a3', '#b38cff', '#ff5d6c'];
const SLOT_NAMES = { top: 'Tops', bottom: 'Bottoms', dress: 'Dresses', back: 'Capes & wings', head: 'Hair & hats', shoes: 'Shoes' };

export class Workshop {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#ffe9f1');
    this.scene.environment = game.env;
    this.scene.environmentIntensity = 0.5;
    this.build();
    this.camPos = new THREE.Vector3(0, 2.7, 8.4);
    this.camLook = new THREE.Vector3(0, 1.0, 0.8);
    this.view = 'girl';
    this.spinY = 0;
    this.bursts = [];
  }

  build() {
    const s = this.scene;
    room(s, { w: 18, d: 13, h: 7.5, wall: '#ffe1ec', low: '#ffffff', floor: '#efcfa8' });
    s.add(wallSign('Workshop', 0, 5.6, -6.4, 6, '#ffffff', '#6b4fd8'));
    // rug + pedestal
    const rugTex = canvasTex(256, 256, (g, w) => { for (let r = 8; r > 0; r--) { g.fillStyle = r % 2 ? '#ffd0e3' : '#fff4f8'; g.beginPath(); g.arc(w / 2, w / 2, (r / 8) * (w / 2), 0, 7); g.fill(); } });
    const rug = mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }), 0, 0.01, 0.8, { cast: false });
    rug.rotation.x = -Math.PI / 2; s.add(rug);
    this.ped = pedestal(); this.ped.position.set(0, 0, 0.8); s.add(this.ped);
    // sewing station (left)
    const t1 = table(-5, -3.2, 3.2, 1.6, '#ffffff', '#ffb3d1'); s.add(t1);
    this.machine = sewingMachine(); this.machine.position.set(-5, 1.12, -3.2); s.add(this.machine);
    s.add(wallSign('Sew', -5, 4.2, -6.4, 2.4, '#ff8fc8', '#ffffff'));
    // drawing station (right): table with paper, crayons and an easel
    const t2 = table(5, -3.2, 3.2, 1.6, '#ffffff', '#9fd6ff'); s.add(t2);
    const paper = mesh(rbox(1.4, 0.02, 1, 0.01), mat('#ffffff'), 5, 1.14, -3.2); paper.rotation.y = 0.2; s.add(paper);
    ['#ff5d6c', '#ffd23f', '#4fb3ff', '#3cc9a3', '#b38cff'].forEach((c, i) => { const cr = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 8), mat(c, { roughness: 0.5 }), 5.9 + i * 0.1, 1.15, -2.7 - i * 0.05); cr.rotation.z = Math.PI / 2; cr.rotation.y = 0.3; s.add(cr); });
    const easel = new THREE.Group(); easel.position.set(7.2, 0, -4.6); easel.rotation.y = -0.5;
    for (const sx of [-0.6, 0.6]) { const leg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 8), mat('#c98b5b'), sx, 1.7, 0); leg.rotation.z = -sx * 0.12; easel.add(leg); }
    const canvasArt = canvasTex(256, 320, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff6fae'; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 50); g.lineTo(90, 120); g.lineTo(166, 120); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(90, 120); g.lineTo(60, 270); g.lineTo(196, 270); g.lineTo(166, 120); g.stroke(); g.fillStyle = '#ffd23f'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(rand(80, 180), rand(150, 260), 8, 0, 7); g.fill(); } });
    easel.add(mesh(rbox(1.5, 1.9, 0.06, 0.02), new THREE.MeshStandardMaterial({ map: canvasArt }), 0, 2.2, 0.1));
    s.add(easel);
    s.add(wallSign('Draw', 5, 4.2, -6.4, 2.4, '#4fb3ff', '#ffffff'));
    // glue + glitter station (right front)
    const t3 = table(6.6, 1.8, 2.2, 1.4, '#ffffff', '#ffd23f'); s.add(t3);
    this.glue = new THREE.Group(); this.glue.position.set(6.3, 1.12, 1.8);
    this.glue.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 14), mat('#ffffff', { roughness: 0.3 }), 0, 0.25, 0));
    this.glue.add(mesh(new THREE.ConeGeometry(0.1, 0.2, 14), mat('#ff8a5b', { roughness: 0.4 }), 0, 0.6, 0));
    s.add(this.glue);
    ['#ff6fae', '#c5a3ff', '#ffd23f'].forEach((c, i) => s.add(jar(c, 6.9 + i * 0.1 - 0.2, 1.12, 1.4 + i * 0.4)));
    s.add(wallSign('Glue', 8.9, 4.2, 1.8, 2.4, '#ffd23f', '#6b4a00').rotateY(-Math.PI / 2));
    // fabric shelves along the back wall
    const sh = shelf(-1.5, -5.9, 5, 3, 0, '#ffffff'); s.add(sh);
    const cols = ['#ff8fc8', '#8a3fb0', '#4d74b0', '#ffd23f', '#8fe0c2', '#ff5d6c', '#a9b4ff', '#ec8a34', '#ffffff'];
    for (let lv = 0; lv < 3; lv++) for (let i = 0; i < 3; i++) { const b = fabricBolt(cols[lv * 3 + i]); b.position.set(-1.5 - 1.6 + i * 1.6, 0.85 + lv * 1.1, -5.8); s.add(b); }
    // mirror
    const mirror = new THREE.Group(); mirror.position.set(3, 0, -6.2);
    mirror.add(mesh(rbox(1.7, 3.4, 0.15, 0.6), mat('#ffd23f', { metalness: 0.8, roughness: 0.25 }), 0, 2.2, 0));
    mirror.add(mesh(rbox(1.4, 3.1, 0.1, 0.5), new THREE.MeshStandardMaterial({ color: '#e8f4ff', metalness: 1, roughness: 0.05 }), 0, 2.2, 0.06));
    s.add(mirror);
    // dress form mannequin in the corner
    const form = new THREE.Group(); form.position.set(-7, 0, 1.6);
    form.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8), mat('#c98b5b'), 0, 0.7, 0));
    form.add(mesh(new THREE.LatheGeometry([[0, 1.3], [0.28, 1.35], [0.34, 1.6], [0.3, 1.85], [0.38, 2.1], [0.2, 2.35], [0, 2.4]].map(([r, y]) => new THREE.Vector2(r, y)), 24), new THREE.MeshPhysicalMaterial({ color: '#ffb3d1', roughness: 0.6, sheen: 1 }), 0, 0, 0));
    form.add(mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.06, 20), mat('#c98b5b'), 0, 0.03, 0));
    s.add(form);
    // plants
    for (const [x, z] of [[-8, -5.5], [8.2, -5.5]]) {
      s.add(mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.8, 18), mat('#ffffff', { roughness: 0.4 }), x, 0.4, z));
      for (let i = 0; i < 5; i++) s.add(mesh(new THREE.SphereGeometry(0.5, 12, 10), mat(pick(['#58b368', '#6cc35a']), { roughness: 0.9 }), x + rand(-0.3, 0.3), 1.1 + i * 0.25, z + rand(-0.3, 0.3)));
    }
    stringLights(s, new THREE.Vector3(-9, 6.5, -6.3), new THREE.Vector3(9, 6.5, -6.3), 18, 0.8);
    stringLights(s, new THREE.Vector3(-9, 6.8, -2), new THREE.Vector3(9, 6.8, 3), 18, 1.0);
    detailWorkshop(s);
    // warm fill light at the girl
    const spot = new THREE.SpotLight('#ffffff', 25, 14, 0.5, 0.6);
    spot.position.set(0, 6.5, 5); spot.target.position.set(0, 0.8, 0.8);
    s.add(spot, spot.target);
  }

  enter() {
    const g = this.game.girl;
    this.scene.add(g.root);
    g.root.position.set(0, 0.3, 0.8);
    g.root.rotation.y = 0;
    g.pose = false;
    this.view = 'girl';
    this.spinY = 0;
    this.home();
  }

  exit() { closePanel(); }

  // ----- UI -----
  home() {
    this.draft = null;
    this.game.girl.setOutfit(state.outfit);
    const made = state.made.length;
    openPanel(`
      <h2>Workshop</h2>
      <p class="sub">Turn the things you found into something amazing.</p>
      <button class="big" data-a="make">Make something new</button>
      <button class="big alt" data-a="closet" ${made ? '' : 'disabled'}>My closet${made ? ` (${made})` : ''}</button>
      <div class="row"><button class="ghost" data-a="leave">Back to town</button></div>
    `, 'side');
    this.bind({ make: () => this.choosePiece(), closet: () => this.closet(), leave: () => this.game.goTo('town') });
  }

  bind(actions) {
    const p = document.querySelector('#panel');
    p.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { sfx('tap'); actions[b.dataset.a]?.(b); }));
  }

  choosePiece() {
    const groups = {};
    for (const [id, p] of Object.entries(PIECES)) (groups[p.slot] ||= []).push(id);
    openPanel(`
      <div class="top"><button class="back" data-a="back" aria-label="Back">‹</button><h2>What will you make?</h2></div>
      <div class="scroll-y">
      ${Object.entries(groups).map(([slot, ids]) => `<h3>${SLOT_NAMES[slot]}</h3><div class="grid">${ids.map((id) => `
        <button class="card" data-a="piece" data-id="${id}">${pieceIcon(id)}<span>${PIECES[id].name}</span>${PIECES[id].needs > 1 ? `<small>needs ${PIECES[id].needs} fabric</small>` : ''}</button>`).join('')}</div>`).join('')}
      </div>`, 'side');
    this.bind({ back: () => this.home(), piece: (b) => { this.draft = { piece: b.dataset.id, pattern: 'plain', ink: '#ffffff' }; this.chooseFabric(); } });
  }

  preview() {
    const d = this.draft;
    const o = JSON.parse(JSON.stringify(state.outfit));
    if (d && d.item) {
      const slot = PIECES[d.piece].slot;
      const piece = { piece: d.piece, item: d.item, pattern: d.pattern, ink: d.ink, trim: d.trim };
      if (slot === 'dress') { delete o.top; delete o.bottom; o.dress = piece; }
      else if (slot === 'top' || slot === 'bottom') { if (o.dress) { o.top = o.top || { piece: 'tee', item: 'basic_white' }; o.bottom = o.bottom || { piece: 'skirt', item: 'basic_pink' }; delete o.dress; } o[slot] = piece; }
      else o[slot] = piece;
    }
    this.game.girl.setOutfit(o);
    return o;
  }

  chooseFabric() {
    const d = this.draft;
    const need = PIECES[d.piece].needs;
    const fabrics = bagCounts(state.bag).filter(([id]) => ITEMS[id].kind === 'fabric');
    openPanel(`
      <div class="top"><button class="back" data-a="back" aria-label="Back">‹</button><h2>${esc(PIECES[d.piece].name)}: pick a fabric</h2></div>
      ${fabrics.length ? `<div class="grid">${fabrics.map(([id, n]) => `
        <button class="card ${n < need ? 'dim' : ''}" data-a="fab" data-id="${id}" ${n < need ? 'disabled' : ''}>${swatch(id, 52)}<span>${esc(ITEMS[id].name)}</span><small>×${n}</small></button>`).join('')}</div>`
      : `<div class="empty">Your backpack has no fabric yet. Search the bins and peek in neighbours' closets around town, or buy some at Button Box.</div>`}
      `, 'side');
    this.bind({ back: () => this.choosePiece(), fab: (b) => { d.item = b.dataset.id; this.preview(); this.choosePattern(); } });
  }

  choosePattern() {
    const d = this.draft;
    this.flyTo('draw');
    openPanel(`
      <div class="top"><button class="back" data-a="back" aria-label="Back">‹</button><h2>Draw a pattern</h2></div>
      <div class="grid">${PATTERNS.map((p) => `<button class="card ${d.pattern === p.id ? 'sel' : ''}" data-a="pat" data-id="${p.id}"><span class="patprev" style="background-image:url(${fabricTexture(d.item, p.id, d.ink).image.toDataURL()})"></span><span>${p.name}</span></button>`).join('')}</div>
      <h3>Crayon colour</h3>
      <div class="inks">${INKS.map((c) => `<button class="ink ${d.ink === c ? 'sel' : ''}" data-a="ink" data-c="${c}" style="background:${c}" aria-label="colour ${c}"></button>`).join('')}</div>
      <button class="big" data-a="next">Next</button>
    `, 'side');
    this.bind({
      back: () => { this.flyTo('girl'); this.chooseFabric(); },
      pat: (b) => { d.pattern = b.dataset.id; this.preview(); this.choosePattern(); },
      ink: (b) => { d.ink = b.dataset.c; this.preview(); this.choosePattern(); },
      next: () => { this.flyTo('girl'); this.chooseTrim(); },
    });
  }

  chooseTrim() {
    const d = this.draft;
    const trims = bagCounts(state.bag).filter(([id]) => ITEMS[id].kind === 'trim');
    openPanel(`
      <div class="top"><button class="back" data-a="back" aria-label="Back">‹</button><h2>Add some sparkle?</h2></div>
      <p class="sub">Trims make the judges smile: buttons, ribbon, bottle caps, feathers.</p>
      <div class="grid">
        <button class="card ${!d.trim ? 'sel' : ''}" data-a="trim" data-id=""><span class="sw none"></span><span>No trim</span></button>
        ${trims.map(([id, n]) => `<button class="card ${d.trim === id ? 'sel' : ''}" data-a="trim" data-id="${id}">${swatch(id, 52)}<span>${esc(ITEMS[id].name)}</span><small>×${n}</small></button>`).join('')}
      </div>
      <button class="big" data-a="make">${PIECES[d.piece].tool === 'sew' ? 'Sew it!' : 'Glue it!'}</button>
    `, 'side');
    this.bind({
      back: () => this.choosePattern(),
      trim: (b) => { d.trim = b.dataset.id || undefined; this.preview(); this.chooseTrim(); },
      make: () => this.make(),
    });
  }

  make() {
    const d = this.draft;
    const tool = PIECES[d.piece].tool;
    // use up materials
    for (let i = 0; i < PIECES[d.piece].needs; i++) state.bag.splice(state.bag.indexOf(d.item), 1);
    if (d.trim) state.bag.splice(state.bag.indexOf(d.trim), 1);
    const o = this.preview();
    closePanel();
    this.flyTo(tool === 'sew' ? 'sew' : 'glue');
    this.working = tool;
    sfx(tool === 'sew' ? 'sew' : 'open');
    this.game.girl.setOutfit(state.outfit);
    setTimeout(() => {
      this.working = null;
      this.flyTo('girl');
      setTimeout(() => {
        state.outfit = o;
        state.made.push({ piece: d.piece, item: d.item, pattern: d.pattern, ink: d.ink, trim: d.trim });
        state.goals.sewn++;
        save();
        this.game.girl.setOutfit(o);
        this.game.girl.spin = 1.2;
        this.game.girl.celebrate = 1.6;
        this.burst();
        sfx('fanfare');
        const pat = d.pattern !== 'plain' ? PATTERNS.find((p) => p.id === d.pattern).name.toLowerCase() + ' ' : '';
        toast(`<b>You made a ${esc(pat + PIECES[d.piece].name.toLowerCase())}!</b><br>Made from ${esc(ITEMS[d.item].name)}`);
        this.game.refreshHud();
        setTimeout(() => this.home(), 1400);
      }, 700);
    }, 1900);
  }

  closet() {
    const items = state.made.map((m, i) => ({ ...m, i }));
    const worn = (m) => Object.values(state.outfit).some((o) => o && o.piece === m.piece && o.item === m.item && o.pattern === m.pattern && o.ink === m.ink && o.trim === m.trim);
    openPanel(`
      <div class="top"><button class="back" data-a="back" aria-label="Back">‹</button><h2>My closet</h2></div>
      <p class="sub">Tap something to wear it. Tap again to take it off.</p>
      <div class="grid scroll-y">${items.reverse().map((m) => `<button class="card ${worn(m) ? 'sel' : ''}" data-a="wear" data-i="${m.i}">${swatch(m.item, 44)}<span>${esc(PIECES[m.piece].name)}</span><small>${esc(ITEMS[m.item].name)}</small></button>`).join('')}</div>
    `, 'side');
    this.bind({
      back: () => this.home(),
      wear: (b) => {
        const m = state.made[+b.dataset.i];
        const slot = PIECES[m.piece].slot;
        const o = state.outfit;
        const piece = { piece: m.piece, item: m.item, pattern: m.pattern, ink: m.ink, trim: m.trim };
        if (worn(m)) {
          if (slot === 'dress') { delete o.dress; o.top = { piece: 'tee', item: 'basic_white', pattern: 'plain' }; o.bottom = { piece: 'skirt', item: 'basic_pink', pattern: 'dots', ink: '#ffffff' }; }
          else if (slot === 'top') o.top = { piece: 'tee', item: 'basic_white', pattern: 'plain' };
          else if (slot === 'bottom') o.bottom = { piece: 'skirt', item: 'basic_pink', pattern: 'dots', ink: '#ffffff' };
          else if (slot === 'shoes') o.shoes = { piece: 'sneakers', item: 'basic_white', pattern: 'plain' };
          else delete o[slot];
        } else if (slot === 'dress') { delete o.top; delete o.bottom; o.dress = piece; }
        else if (slot === 'top' || slot === 'bottom') {
          if (o.dress) { delete o.dress; o.top = { piece: 'tee', item: 'basic_white', pattern: 'plain' }; o.bottom = { piece: 'skirt', item: 'basic_pink', pattern: 'dots', ink: '#ffffff' }; }
          o[slot] = piece;
        } else o[slot] = piece;
        save();
        this.game.girl.setOutfit(o);
        this.game.girl.spin = 1.2;
        this.closet();
      },
    });
  }

  flyTo(view) { this.view = view; }

  burst() {
    for (let i = 0; i < 26; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, color: pick(['#ffffff', '#ffd23f', '#ff8fc8', '#9fd6ff']), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.position.set(0, 1, 0.8);
      sp.scale.setScalar(rand(0.25, 0.5));
      const v = new THREE.Vector3(rand(-1, 1), rand(0.2, 1.4), rand(-1, 1)).normalize().multiplyScalar(rand(2, 4));
      this.scene.add(sp);
      this.bursts.push({ sp, v, life: 1.2 });
    }
  }

  update(dt, t, cam, input) {
    const views = {
      girl: [new THREE.Vector3(0, 2.7, 8.4), new THREE.Vector3(0, 1.25, 0.2)],
      sew: [new THREE.Vector3(-3.6, 2.6, -0.6), new THREE.Vector3(-5, 1.3, -3.2)],
      draw: [new THREE.Vector3(3.6, 2.8, -0.4), new THREE.Vector3(5.4, 1.2, -3.4)],
      glue: [new THREE.Vector3(4.2, 2.6, 4.2), new THREE.Vector3(6.4, 1.3, 1.8)],
    };
    const [p, l] = views[this.view];
    this.camPos.lerp(p, 1 - Math.exp(-dt * 3));
    this.camLook.lerp(l, 1 - Math.exp(-dt * 3));
    cam.position.copy(this.camPos);
    cam.lookAt(this.camLook);
    // drag to turn her around on the pedestal
    this.spinY += input.takeCam();
    input.takeZoom();
    const g = this.game.girl;
    g.root.rotation.y = THREE.MathUtils.lerp(g.root.rotation.y, this.spinY + Math.sin(t * 0.5) * 0.25, 1 - Math.exp(-dt * 6));
    this.ped.rotation.y = g.root.rotation.y;
    g.update(dt, 0);
    if (this.working === 'sew') {
      this.machine.userData.needle.position.y = 0.35 + Math.sin(t * 40) * 0.06;
      this.machine.userData.wheel.rotation.x += dt * 20;
    }
    if (this.working === 'glue') this.glue.rotation.z = Math.sin(t * 20) * 0.2;
    for (const b of this.bursts) {
      b.life -= dt;
      b.v.y -= dt * 3;
      b.sp.position.addScaledVector(b.v, dt);
      b.sp.material.opacity = Math.max(0, b.life);
      b.sp.material.rotation += dt * 3;
      if (b.life <= 0) b.sp.removeFromParent();
    }
    this.bursts = this.bursts.filter((b) => b.life > 0);
  }
}
