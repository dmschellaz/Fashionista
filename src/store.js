import * as THREE from 'three';
import { room, shelf, fabricBolt, jar, wallSign, stringLights, table } from './rooms.js';
import { rbox, mat, mesh, rand, pick } from './util.js';
import { ITEMS, STORE } from './data.js';
import { state, save, capacity } from './state.js';
import { sfx } from './audio.js';
import { openPanel, closePanel, toast, swatch, esc } from './ui.js';
import { detailStore } from './env/interiors.js';

export class Store {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e3fff4');
    this.scene.environment = game.env;
    this.scene.environmentIntensity = 0.5;
    this.build();
  }

  build() {
    const s = this.scene;
    room(s, { w: 18, d: 13, h: 7.5, wall: '#d9fbef', low: '#ffffff', floor: '#f0d8bb' });
    s.add(wallSign('Button Box', 0, 5.8, -6.4, 7, '#ffffff', '#1f9e7d'));
    // shelves of fabric bolts
    const boltCols = ['#ff6fb1', '#2b2370', '#e9b949', '#e5484d', '#ff8fc8', '#8fe0c2', '#4d74b0', '#ffd23f', '#b38cff', '#ffffff', '#ff8a5b', '#3cc9a3'];
    for (const sx of [-5.2, 0, 5.2]) {
      s.add(shelf(sx, -5.9, 4.6, 3, 0, '#ffffff'));
      for (let lv = 0; lv < 3; lv++) for (let i = 0; i < 3; i++) {
        const b = fabricBolt(pick(boltCols)); b.position.set(sx - 1.45 + i * 1.45, 0.85 + lv * 1.1, -5.8); b.scale.setScalar(0.95); s.add(b);
      }
    }
    // counter with jars of buttons and ribbon spools
    const counter = new THREE.Group(); counter.position.set(1.2, 0, -0.6);
    counter.add(mesh(rbox(4.6, 1.2, 1.4, 0.2), new THREE.MeshPhysicalMaterial({ color: '#3cc9a3', roughness: 0.35, clearcoat: 0.8 }), 0, 0.6, 0));
    counter.add(mesh(rbox(4.9, 0.12, 1.6, 0.05), mat('#ffffff', { roughness: 0.3 }), 0, 1.26, 0));
    s.add(counter);
    ['#ffd23f', '#ff6fae', '#4fb3ff', '#c5a3ff', '#fbf4ea'].forEach((c, i) => s.add(jar(c, -0.4 + i * 0.75, 1.32, -0.6)));
    // ribbon spools on a rack
    for (let i = 0; i < 6; i++) {
      const sp = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 20), new THREE.MeshPhysicalMaterial({ color: pick(['#ff86c2', '#f1c24b', '#4fb3ff', '#ff5d6c', '#3cc9a3', '#b38cff']), roughness: 0.3, sheen: 1 }), -6.8, 1.2 + (i % 3) * 0.7, -1.5 + Math.floor(i / 3) * 1.4);
      sp.rotation.x = Math.PI / 2; s.add(sp);
    }
    s.add(mesh(rbox(0.12, 2.8, 3.2, 0.04), mat('#ffffff'), -7.2, 1.6, -0.8));
    // the shopkeeper: a friendly cat
    this.cat = this.makeCat();
    this.cat.position.set(1.6, 0, -2.1);
    this.cat.scale.setScalar(1.25);
    s.add(this.cat);
    // display tables with folded fabric
    const t = table(-3, 1.2, 3, 1.6, '#ffffff', '#3cc9a3'); s.add(t);
    for (let i = 0; i < 4; i++) s.add(mesh(rbox(0.6, 0.18, 0.5, 0.06), new THREE.MeshPhysicalMaterial({ color: pick(boltCols), roughness: 0.7, sheen: 1 }), -4 + (i % 2) * 0.8 + rand(-0.1, 0.1), 1.2 + Math.floor(i / 2) * 0.19, 1.2 + rand(-0.2, 0.2)));
    stringLights(s, new THREE.Vector3(-9, 6.6, -6.2), new THREE.Vector3(9, 6.6, -6.2), 18, 0.8);
    const spot = new THREE.SpotLight('#ffffff', 22, 14, 0.6, 0.6);
    spot.position.set(-1, 6.5, 6); spot.target.position.set(-1, 0.8, 1.5);
    s.add(spot, spot.target);
    detailStore(s);
  }

  makeCat() {
    const g = new THREE.Group();
    const fur = new THREE.MeshPhysicalMaterial({ color: '#ffb469', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#ffe2c4') });
    const white = mat('#fff8f0', { roughness: 0.8 });
    g.add(mesh(new THREE.SphereGeometry(0.55, 24, 18).scale(1, 1.1, 0.9), fur, 0, 0.5, 0));
    g.add(mesh(new THREE.SphereGeometry(0.35, 20, 14), white, 0, 0.45, 0.3));
    const head = new THREE.Group(); head.position.y = 1.3; g.add(head);
    head.add(mesh(new THREE.SphereGeometry(0.45, 28, 20).scale(1.1, 1, 1), fur, 0, 0, 0));
    head.add(mesh(new THREE.SphereGeometry(0.2, 16, 12).scale(1.3, 0.8, 1), white, 0, -0.12, 0.33));
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.16, 0.3, 4), fur, s * 0.28, 0.38, 0); ear.rotation.z = -s * 0.3; head.add(ear);
      const eye = mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshPhysicalMaterial({ color: '#2a1d3a', clearcoat: 1, roughness: 0.1 }), s * 0.16, 0.05, 0.38); head.add(eye);
    }
    head.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), mat('#ff7a9a'), 0, -0.05, 0.45));
    // glasses + measuring tape around her neck
    for (const s of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.1, 0.015, 8, 20), mat('#2b2140', { metalness: 0.5, roughness: 0.3 }), s * 0.16, 0.05, 0.42); head.add(r); }
    g.add(mesh(new THREE.TorusGeometry(0.4, 0.04, 6, 30).rotateX(Math.PI / 2 - 0.2), mat('#ffd23f'), 0, 0.95, 0));
    this.catHead = head;
    return g;
  }

  enter() {
    const g = this.game.girl;
    this.scene.add(g.root);
    g.setOutfit(state.outfit);
    g.root.position.set(-2.2, 0, 1.6);
    g.root.rotation.y = 0.35;
    g.pose = false;
    g.wave = 1.2;
    this.render();
  }
  exit() { closePanel(); }

  render() {
    const full = state.bag.length >= capacity();
    openPanel(`
      <h2>Button Box</h2>
      <p class="sub">"Hello, dear! Everything is priced in sparkles." <span class="money">✦ ${state.sparkles}</span></p>
      <div class="list scroll-y">
      ${STORE.map((p) => {
        const it = p.special ? { name: p.name } : ITEMS[p.id];
        const owned = p.special && state.wagon;
        const can = !owned && state.sparkles >= p.price && (p.special || !full);
        return `<div class="li">
          ${p.special ? '<span class="sw wagon"></span>' : swatch(p.id, 46)}
          <div class="lt"><b>${esc(it.name)}</b><small>${p.special ? esc(p.desc) : ITEMS[p.id].kind === 'fabric' ? 'Fabric' : 'Trim'}</small></div>
          <button class="buy" data-id="${p.id}" ${can ? '' : 'disabled'}>${owned ? 'Yours' : '✦ ' + p.price}</button>
        </div>`;
      }).join('')}
      </div>
      ${full ? '<p class="warn">Your backpack is full. Make something in the Workshop first.</p>' : ''}
      <div class="row"><button class="ghost" data-leave>Back to town</button></div>
    `, 'side');
    const p = document.querySelector('#panel');
    p.querySelector('[data-leave]').onclick = () => { sfx('tap'); this.game.goTo('town'); };
    p.querySelectorAll('.buy').forEach((b) => b.onclick = () => this.buy(b.dataset.id));
  }

  buy(id) {
    const p = STORE.find((x) => x.id === id);
    if (state.sparkles < p.price) { sfx('nope'); return; }
    state.sparkles -= p.price;
    if (p.special) { state.wagon = true; toast('<b>You got the Little Red Wagon!</b><br>Now you can carry 24 things.'); }
    else { state.bag.push(id); toast(`<b>${esc(ITEMS[id].name)}</b> is in your backpack`); }
    state.goals.bought++;
    save();
    sfx('buy');
    this.game.girl.celebrate = 0.8;
    this.game.refreshHud();
    this.game.updateWagon();
    this.render();
  }

  update(dt, t, cam, input) {
    input.takeCam(); input.takeZoom();
    cam.position.set(Math.sin(t * 0.15) * 0.6 - 0.6, 2.9, 8.6);
    cam.lookAt(-0.4, 1.4, -0.4);
    this.catHead.rotation.z = Math.sin(t * 1.3) * 0.1;
    this.catHead.rotation.y = Math.sin(t * 0.7) * 0.2 - 0.3;
    this.game.girl.update(dt, 0);
  }
}
