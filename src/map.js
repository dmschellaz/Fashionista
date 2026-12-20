// Town map and directions.
// Open the map (button top right, or M), tap a place, press "Let's go!" and a glowing
// trail of arrows on the ground leads the way, with a light beacon over the destination
// and a distance counter at the bottom of the screen.
//
// Everything is read from the Town at runtime (door positions, closets, bins, colliders),
// so the map stays correct when the town changes. Other modules can add their own places:
//   game.map.addPlace({ id: 'nana', name: 'Nana Pearl', icon: '👵', color: '#ff8fc8', pos: () => nana.position, desc: 'Says hi!' })
import * as THREE from 'three';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { $, toast, esc } from './ui.js';
import { sfx, unlockAudio } from './audio.js';
import './map.css';

const E = 54;          // the map shows x and z from -E to E
const CELL = 1;        // path grid cell size in metres
const N = Math.round((2 * E) / CELL);
const ARRIVE = 2.4;

// ---------- path finding on a grid built from the town's colliders ----------
class Grid {
  constructor(colliders, pad = 0.55) {
    this.blocked = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -E + (i + 0.5) * CELL, z = -E + (j + 0.5) * CELL;
      for (const c of colliders) {
        const hit = c.r !== undefined
          ? Math.hypot(x - c.x, z - c.z) < c.r + pad
          : x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad;
        if (hit) { this.blocked[j * N + i] = 1; break; }
      }
    }
  }
  cell(x, z) { return [Math.floor((x + E) / CELL), Math.floor((z + E) / CELL)]; }
  free(i, j) { return i >= 0 && j >= 0 && i < N && j < N && !this.blocked[j * N + i]; }
  center(i, j) { return new THREE.Vector3(-E + (i + 0.5) * CELL, 0, -E + (j + 0.5) * CELL); }
  // nearest walkable cell to a point (spiral search)
  nearestFree(x, z) {
    const [ci, cj] = this.cell(x, z);
    if (this.free(ci, cj)) return [ci, cj];
    for (let r = 1; r < 12; r++) {
      let best = null, bd = 1e9;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !this.free(ci + di, cj + dj)) continue;
        const p = this.center(ci + di, cj + dj); const d = Math.hypot(p.x - x, p.z - z);
        if (d < bd) { bd = d; best = [ci + di, cj + dj]; }
      }
      if (best) return best;
    }
    return null;
  }
  // straight walk between two points without touching a blocked cell
  clear(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(d / (CELL * 0.3));
    for (let k = 1; k < steps; k++) {
      const x = a.x + ((b.x - a.x) * k) / steps, z = a.z + ((b.z - a.z) * k) / steps;
      // check a little either side so the line doesn't graze corners
      for (const [ox, oz] of [[0, 0], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3]]) {
        const [i, j] = this.cell(x + ox, z + oz);
        if (!this.free(i, j)) return false;
      }
    }
    return true;
  }
  // A* with 8 neighbours, then string pulling so the route is smooth
  path(from, to) {
    const s = this.nearestFree(from.x, from.z), g = this.nearestFree(to.x, to.z);
    if (!s || !g) return null;
    const si = s[1] * N + s[0], gi = g[1] * N + g[0];
    const gs = new Float32Array(N * N).fill(Infinity);
    const came = new Int32Array(N * N).fill(-1);
    const closed = new Uint8Array(N * N);
    const heap = new Heap();
    const h = (k) => { const dx = Math.abs((k % N) - g[0]), dz = Math.abs(((k / N) | 0) - g[1]); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };
    gs[si] = 0; heap.push(si, h(si));
    let found = si === gi;
    while (heap.size && !found) {
      const k = heap.pop();
      if (closed[k]) continue;
      closed[k] = 1;
      const ki = k % N, kj = (k / N) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ki + di, nj = kj + dj;
        if (!this.free(ni, nj)) continue;
        if (di && dj && (!this.free(ki + di, kj) || !this.free(ki, kj + dj))) continue; // no corner cutting
        const nk = nj * N + ni;
        const cost = gs[k] + (di && dj ? 1.4142 : 1);
        if (cost < gs[nk]) { gs[nk] = cost; came[nk] = k; heap.push(nk, cost + h(nk)); if (nk === gi) found = true; }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let k = gi; k !== -1; k = came[k]) { cells.push(this.center(k % N, (k / N) | 0)); if (k === si) break; }
    cells.reverse();
    cells[0] = from.clone().setY(0);
    cells[cells.length - 1] = this.center(g[0], g[1]);
    // string pull
    const out = [cells[0]];
    let i = 0;
    while (i < cells.length - 1) {
      let j = cells.length - 1;
      while (j > i + 1 && !this.clear(cells[i], cells[j])) j--;
      out.push(cells[j]);
      i = j;
    }
    return out;
  }
}

class Heap {
  constructor() { this.k = []; this.p = []; }
  get size() { return this.k.length; }
  push(k, p) {
    const K = this.k, P = this.p; let i = K.length; K.push(k); P.push(p);
    while (i > 0) { const u = (i - 1) >> 1; if (P[u] <= p) break; K[i] = K[u]; P[i] = P[u]; i = u; }
    K[i] = k; P[i] = p;
  }
  pop() {
    const K = this.k, P = this.p, top = K[0], lk = K.pop(), lp = P.pop();
    if (K.length) {
      let i = 0; const n = K.length;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && P[c + 1] < P[c]) c++; if (P[c] >= lp) break; K[i] = K[c]; P[i] = P[c]; i = c; }
      K[i] = lk; P[i] = lp;
    }
    return top;
  }
}

const pathLength = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);

// ---------- the map ----------
export class MapView {
  constructor({ renderer, town, girl, hide = () => [] }) {
    this.renderer = renderer;
    this.town = town;
    this.girl = girl;
    this.hide = hide;
    this.places = [];
    this.route = null;       // { place, pts, len, startLen, goal }
    this.selected = null;
    this.isOpen = false;
    this.repath = 0;
    this.buildPlaces();
    this.buildWorld();
    this.buildUi();
  }

  get active() { return !!this.route; }

  // ----- places -----
  addPlace(p) {
    const place = { kind: 'main', color: '#ff5fa2', icon: '📍', desc: '', ...p };
    this.places = this.places.filter((q) => q.id !== place.id);
    this.places.push(place);
    if (this.isOpen) this.renderPins();
    return place;
  }
  removePlace(id) {
    this.places = this.places.filter((q) => q.id !== id);
    if (this.route?.place.id === id) this.stop();
    if (this.isOpen) this.renderPins();
  }
  posOf(place) { const p = typeof place.pos === 'function' ? place.pos() : place.pos; return p || null; }

  buildPlaces() {
    const t = this.town;
    this.addPlace({ id: 'workshop', name: 'Workshop', icon: '🧵', color: '#7a5cff', pos: t.workshopDoor, desc: 'Sew and glue your outfits' });
    this.addPlace({ id: 'store', name: 'Button Box', icon: '🛍️', color: '#1fb28c', pos: t.storeDoor, desc: 'Buy fabric, ribbon and buttons' });
    this.addPlace({ id: 'runway', name: 'Starlight Runway', icon: '⭐', color: '#e5a500', pos: t.runwayDoor, desc: 'Show off your look tonight' });
    this.addPlace({ id: 'fountain', name: 'Fountain Plaza', icon: '⛲', color: '#3aa8ff', pos: new THREE.Vector3(0, 0, 5.2), mapPos: new THREE.Vector3(0, 0, 0), desc: 'The middle of town' });
    this.addPlace({ id: 'park', name: 'Flower Park', icon: '🌸', color: '#ff6fae', pos: new THREE.Vector3(30, 0, 31), mapPos: new THREE.Vector3(24, 0, 38), desc: 'Trees, flowers and a pond' });
    this.addPlace({
      id: 'treasure', name: 'Nearest treasure', icon: '✨', color: '#ff8a3d', list: true, kind: 'virtual', desc: 'The closest thing to find',
      pos: () => {
        const p = this.girl.root.position;
        const c = [...t.spots.filter((s) => s.kind !== 'door' && s.ready).map((s) => s.pos), ...t.ground.map((g) => g.g.position)];
        c.sort((a, b) => a.distanceTo(p) - b.distanceTo(p));
        return c[0] || null;
      },
    });
    // neighbours' closets and recycling bins become small pins
    t.spots.forEach((s) => {
      if (s.kind === 'closet') this.addPlace({ id: s.id, name: "Neighbour's closet", icon: '🏠', color: '#ff8fc8', kind: 'small', pos: s.pos, spot: s, desc: 'Peek inside for clothes' });
      if (s.kind === 'bin') this.addPlace({ id: s.id, name: 'Recycling bin', icon: '♻️', color: '#2fb592', kind: 'small', pos: s.pos, spot: s, desc: 'Search it for treasures' });
    });
  }

  // ----- 3D trail + beacon in the town -----
  buildWorld() {
    const scene = this.town.scene;
    // chevrons that flow along the ground toward the destination
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.42); sh.lineTo(0.42, -0.02); sh.lineTo(0.42, -0.3); sh.lineTo(0, 0.12); sh.lineTo(-0.42, -0.3); sh.lineTo(-0.42, -0.02); sh.closePath();
    const geo = new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.trail = new THREE.InstancedMesh(geo, m, 220);
    this.trail.count = 0;
    this.trail.frustumCulled = false;
    this.trail.renderOrder = 2;
    this.trail.visible = false;
    const c = new THREE.Color();
    for (let i = 0; i < 220; i++) this.trail.setColorAt(i, c.set('#ff5fa2'));
    scene.add(this.trail);
    // soft glowing strip under the chevrons
    this.strip = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffd1e6', transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.strip.renderOrder = 1;
    this.strip.frustumCulled = false;
    this.strip.visible = false;
    scene.add(this.strip);

    // beacon: a column of light, a bobbing map pin and a pulsing ring
    const b = new THREE.Group();
    const beamMat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color('#ffd23f') }, t: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 color; uniform float t; varying vec2 vU; void main(){ float a = pow(1.-vU.y, 1.6) * (.55 + .2*sin(vU.y*30. - t*4.)); float edge = sin(vU.x*3.14159*2.)*.5+.5; gl_FragColor = vec4(color, a*(.55+.45*edge)); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, 16, 32, 1, true).translate(0, 8, 0), beamMat);
    b.add(beam);
    const pin = new THREE.Group();
    const pinMat = new THREE.MeshPhysicalMaterial({ color: '#ff5fa2', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
    pin.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 20), pinMat));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 32), pinMat); tip.rotation.x = Math.PI; tip.position.y = -0.55; pin.add(tip);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 12), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.4 }));
    dot.position.z = 0.42; pin.add(dot);
    const dot2 = dot.clone(); dot2.position.z = -0.42; pin.add(dot2);
    pin.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    b.add(pin);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, depthWrite: false, toneMapped: false }));
    ring.position.y = 0.3;
    b.add(ring);
    b.visible = false;
    scene.add(b);
    this.beacon = { group: b, beam, pin, pinMat, ring, beamMat };
  }

  // ----- HUD + map screen -----
  buildUi() {
    const btn = document.createElement('button');
    btn.id = 'mapbtn';
    btn.className = 'pill mapbtn';
    btn.setAttribute('aria-label', 'Open the town map');
    btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/></svg><b>Map</b>';
    const tr = document.querySelector('#hud .tr');
    tr.insertBefore(btn, tr.firstChild);
    btn.onclick = () => { unlockAudio(); this.open(); };

    const pill = document.createElement('div');
    pill.id = 'routepill';
    pill.innerHTML = '<button class="go" aria-label="Open the map"><span class="ic"></span><span class="tx"><b></b><small></small></span></button><button class="x" aria-label="Stop directions">×</button><i class="bar"><i></i></i>';
    $('#hud').appendChild(pill);
    pill.querySelector('.go').onclick = () => { unlockAudio(); this.open(this.route?.place); };
    pill.querySelector('.x').onclick = () => { sfx('tap'); this.stop(); };
    this.pill = pill;

    const v = document.createElement('div');
    v.id = 'mapview';
    v.innerHTML = `
      <div class="mapwrap">
        <div class="mapcard">
          <canvas class="mapimg" width="2" height="2"></canvas>
          <svg class="maproute" viewBox="0 0 1000 1000" preserveAspectRatio="none"><path class="halo"/><path class="line"/></svg>
          <div class="pins"></div>
          <div class="you"><i class="cone"></i><i class="dot"></i><span>You</span></div>
          <div class="compass"><b>N</b></div>
        </div>
        <aside class="mapside">
          <div class="top"><h2>Town map</h2><button class="x" aria-label="Close map">×</button></div>
          <p class="sub">Tap where you want to go and I'll show you the way.</p>
          <div class="dests"></div>
          <div class="pick">
            <div class="pk"><span class="ic"></span><span class="tx"><b></b><small></small></span></div>
            <button class="big golet">Let's go!</button>
          </div>
        </aside>
      </div>`;
    document.body.appendChild(v);
    this.el = v;
    v.querySelector('.mapside .x').onclick = () => { sfx('tap'); this.close(); };
    v.querySelector('.golet').onclick = () => { if (this.selected) { this.start(this.selected); this.close(); } };
    v.addEventListener('pointerdown', (e) => { if (e.target === v || e.target.classList.contains('mapwrap')) this.close(); });
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'Escape' && this.isOpen) this.close();
      else if ((e.key === 'm' || e.key === 'M') && document.body.dataset.mode === 'town') this.isOpen ? this.close() : this.open();
    });
  }

  // Top-down picture of the town, rendered once from the real 3D scene
  snapshot() {
    const r = this.renderer, town = this.town, scene = town.scene;
    const SIZE = 1280;
    const cam = new THREE.OrthographicCamera(-E, E, E, -E, 1, 300);
    cam.position.set(0, 150, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
    const hidden = [...this.hide(), ...town.clouds, this.trail, this.strip, this.beacon.group, ...town.ground.map((g) => g.g),
      ...town.spots.flatMap((s) => [s.ring, s.sparkle]).filter(Boolean)].filter((o) => o && o.visible);
    hidden.forEach((o) => { o.visible = false; });
    const fog = scene.fog; scene.fog = null;
    const sc = town.sun.shadow.camera; const old = [sc.left, sc.right, sc.top, sc.bottom];
    Object.assign(sc, { left: -E - 6, right: E + 6, top: E + 6, bottom: -E - 6 }); sc.updateProjectionMatrix();
    town.followShadow(new THREE.Vector3(0, 0, 0));
    const a = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, samples: 4 });
    const b = new THREE.WebGLRenderTarget(SIZE, SIZE);
    const out = new OutputPass();
    const prevTarget = r.getRenderTarget();
    const prevExp = r.toneMappingExposure;
    r.toneMappingExposure = 1.08;
    r.setRenderTarget(a); r.clear(); r.render(scene, cam);
    out.render(r, b, a);
    const px = new Uint8Array(SIZE * SIZE * 4);
    r.readRenderTargetPixels(b, 0, 0, SIZE, SIZE, px);
    r.setRenderTarget(prevTarget);
    r.toneMappingExposure = prevExp;
    a.dispose(); b.dispose(); out.dispose();
    Object.assign(sc, { left: old[0], right: old[1], top: old[2], bottom: old[3] }); sc.updateProjectionMatrix();
    town.followShadow(this.girl.root.position);
    scene.fog = fog;
    hidden.forEach((o) => { o.visible = true; });
    const cv = this.el.querySelector('.mapimg');
    cv.width = SIZE; cv.height = SIZE;
    const g = cv.getContext('2d');
    const img = g.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) img.data.set(px.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
    g.putImageData(img, 0, 0);
    this.snapped = true;
  }

  uv(p) { return [((p.x + E) / (2 * E)) * 100, ((p.z + E) / (2 * E)) * 100]; }

  open(select) {
    if (document.body.dataset.mode !== 'town') return;
    if (!this.snapped) { try { this.snapshot(); } catch (e) { console.warn('map snapshot failed', e); } }
    document.querySelector('#panel')?.classList.contains('on') && (document.querySelector('#panel').className = 'panel', document.querySelector('#panel').innerHTML = '');
    sfx('open');
    this.isOpen = true;
    this.el.classList.add('on');
    document.body.classList.add('map-open');
    this.renderPins();
    this.renderList();
    this.select(select || this.route?.place || null, { quiet: true });
    this.placeYou();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.remove('on');
    document.body.classList.remove('map-open');
  }

  placeYou() {
    const p = this.girl.root.position;
    const [u, v] = this.uv(p);
    const you = this.el.querySelector('.you');
    you.style.left = u + '%'; you.style.top = v + '%';
    you.querySelector('.cone').style.transform = `translate(-50%,-100%) rotate(${Math.PI - this.girl.root.rotation.y}rad)`;
  }

  renderPins() {
    const box = this.el.querySelector('.pins');
    box.innerHTML = '';
    for (const pl of this.places) {
      if (pl.kind === 'virtual') continue;
      const p = pl.mapPos || this.posOf(pl);
      if (!p) continue;
      const [u, v] = this.uv(p);
      if (u < 0 || u > 100 || v < 0 || v > 100) continue;
      const b = document.createElement('button');
      b.className = `pin ${pl.kind}` + (pl.spot && !pl.spot.ready ? ' used' : '');
      b.style.left = u + '%'; b.style.top = v + '%';
      b.style.setProperty('--c', pl.color);
      b.dataset.id = pl.id;
      b.setAttribute('aria-label', pl.name);
      b.innerHTML = `<span class="ic">${pl.icon}</span>${pl.kind === 'main' ? `<span class="lb">${esc(pl.name)}</span>` : ''}`;
      b.onclick = () => { sfx('tap'); this.select(pl); };
      box.appendChild(b);
    }
    // gifts lying on the ground
    for (const g of this.town.ground) {
      const [u, v] = this.uv(g.g.position);
      const d = document.createElement('i'); d.className = 'gift'; d.style.left = u + '%'; d.style.top = v + '%';
      box.appendChild(d);
    }
  }

  renderList() {
    const box = this.el.querySelector('.dests');
    box.innerHTML = '';
    for (const pl of this.places) {
      if (pl.kind === 'small' || pl.hideInList) continue;
      const b = document.createElement('button');
      b.className = 'dest';
      b.dataset.id = pl.id;
      b.style.setProperty('--c', pl.color);
      b.innerHTML = `<span class="ic">${pl.icon}</span><span class="tx"><b>${esc(pl.name)}</b><small>${esc(pl.desc)}</small></span>`;
      if (!this.posOf(pl)) b.disabled = true;
      b.onclick = () => { sfx('tap'); this.select(pl); };
      box.appendChild(b);
    }
  }

  select(pl, { quiet = false } = {}) {
    this.selected = pl;
    this.el.querySelectorAll('.pin, .dest').forEach((e) => e.classList.toggle('sel', !!pl && e.dataset.id === pl.id));
    const pick = this.el.querySelector('.pick');
    pick.classList.toggle('on', !!pl);
    const svg = this.el.querySelector('.maproute');
    if (!pl) { svg.classList.remove('on'); return; }
    const to = this.posOf(pl);
    const pts = to && this.findPath(to);
    pick.querySelector('.ic').textContent = pl.icon;
    pick.querySelector('.ic').style.setProperty('--c', pl.color);
    pick.querySelector('b').textContent = pl.name;
    pick.querySelector('small').textContent = pts ? `${Math.max(1, Math.round(pathLength(pts)))} m away` : "Can't find a way there right now";
    pick.querySelector('.golet').disabled = !pts;
    pick.querySelector('.golet').textContent = this.route?.place.id === pl.id ? 'Keep going!' : "Let's go!";
    if (pts) {
      const d = pts.map((p, i) => { const [u, v] = this.uv(p); return `${i ? 'L' : 'M'}${(u * 10).toFixed(1)} ${(v * 10).toFixed(1)}`; }).join(' ');
      svg.querySelectorAll('path').forEach((p) => p.setAttribute('d', d));
      svg.classList.remove('on'); void svg.getBoundingClientRect(); svg.classList.add('on');
    } else svg.classList.remove('on');
    if (!quiet) this.el.querySelector('.golet').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  }

  findPath(to) {
    if (!this.grid || this.gridAge-- <= 0) { this.grid = new Grid(this.town.colliders); this.gridAge = 30; }
    return this.grid.path(this.girl.root.position, to);
  }

  // ----- following a route -----
  start(place) {
    const to = this.posOf(place);
    if (!to) return;
    const pts = this.findPath(to);
    if (!pts) { toast("<b>Hmm, I can't find a way there.</b>"); return; }
    const len = pathLength(pts);
    this.route = { place, pts, len, startLen: Math.max(len, 1), target: to.clone() };
    this.repath = 0.5;
    sfx('fanfare');
    const pill = this.pill;
    pill.querySelector('.ic').textContent = place.icon;
    pill.style.setProperty('--c', place.color);
    pill.querySelector('b').textContent = place.name;
    pill.classList.add('on');
    document.body.classList.add('routing');
    this.beacon.group.visible = true;
    this.trail.visible = true;
    this.strip.visible = true;
    this.beacon.beamMat.uniforms.color.value.set(place.color).lerp(new THREE.Color('#ffffff'), 0.25);
    this.beacon.pinMat.color.set(place.color);
    this.beacon.ring.material.color.set(place.color);
    toast(`<b>Follow the arrows to ${esc(place.name)}!</b>`, 2400);
  }

  stop() {
    this.route = null;
    this.pill.classList.remove('on');
    document.body.classList.remove('routing');
    this.beacon.group.visible = false;
    this.trail.visible = false;
    this.strip.visible = false;
  }

  // call every frame while in town; p = girl position
  update(dt, t, p) {
    if (this.isOpen) this.placeYou();
    const r = this.route;
    if (!r) return;
    // moving targets (like "nearest treasure" or people) get re-read
    const live = this.posOf(r.place);
    if (live) r.target.copy(live);
    this.repath -= dt;
    if (this.repath <= 0) {
      this.repath = 0.45;
      const pts = this.findPath(r.target);
      if (pts) { r.pts = pts; }
    } else {
      r.pts[0].set(p.x, 0, p.z);
    }
    // drop waypoints we've already passed
    while (r.pts.length > 2 && Math.hypot(r.pts[1].x - p.x, r.pts[1].z - p.z) < 0.8) r.pts.splice(1, 1);
    r.len = pathLength(r.pts);
    const end = r.pts[r.pts.length - 1];
    const near = Math.hypot(r.target.x - p.x, r.target.z - p.z);
    if (near < ARRIVE || Math.hypot(end.x - p.x, end.z - p.z) < 1.2) {
      const name = r.place.name;
      this.stop();
      sfx('score');
      toast(`<b>You made it to ${esc(name)}!</b> 🎉`, 2600);
      return;
    }
    // HUD
    const m = Math.max(1, Math.round(r.len));
    const small = this.pill.querySelector('small');
    const txt = `${m} m to go`;
    if (small.textContent !== txt) small.textContent = txt;
    this.pill.querySelector('.bar i').style.transform = `scaleX(${THREE.MathUtils.clamp(1 - r.len / r.startLen, 0, 1)})`;

    // beacon
    const bg = this.beacon;
    bg.group.position.set(r.target.x, 0, r.target.z);
    bg.pin.position.y = 3.4 + Math.sin(t * 2.6) * 0.3;
    bg.pin.rotation.y += dt * 1.6;
    const k = (t * 0.9) % 1;
    bg.ring.scale.setScalar(0.7 + k * 1.2);
    bg.ring.material.opacity = 0.9 * (1 - k);
    bg.beamMat.uniforms.t.value = t;
    // fade the beam when she's right next to it so it doesn't fill the screen
    bg.beam.visible = near > 4;

    this.layTrail(t);
  }

  layTrail(t) {
    const pts = this.route.pts;
    const SP = 1.35, Y = 0.3;
    const offset = (t * 2.2) % SP;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color(), c1 = new THREE.Color('#ff5fa2'), c2 = new THREE.Color(this.route.place.color);
    let n = 0, acc = 0, next = 1.1 + offset;
    const total = this.route.len;
    // strip vertices
    const sv = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
      if (L < 1e-3) continue;
      const yaw = Math.atan2(dx, dz);
      q.setFromAxisAngle(up, yaw);
      while (next <= acc + L && n < this.trail.instanceMatrix.count) {
        const f = (next - acc) / L;
        pos.set(a.x + dx * f, Y, a.z + dz * f);
        const along = next / Math.max(total, 1);
        const wave = 0.85 + 0.25 * Math.max(0, Math.sin(next * 0.9 - t * 7));
        const fadeIn = Math.min(1, (next - 0.6) / 1.2);
        s.setScalar(1.25 * wave * Math.max(0.2, fadeIn));
        mtx.compose(pos, q, s);
        this.trail.setMatrixAt(n, mtx);
        this.trail.setColorAt(n, col.copy(c1).lerp(c2, along));
        n++;
        next += SP;
      }
      // ribbon
      const nx = -dz / L * 0.32, nz = dx / L * 0.32;
      const y = Y - 0.02;
      sv.push(a.x + nx, y, a.z + nz, a.x - nx, y, a.z - nz, b.x + nx, y, b.z + nz, a.x - nx, y, a.z - nz, b.x - nx, y, b.z - nz, b.x + nx, y, b.z + nz);
      acc += L;
    }
    this.trail.count = n;
    this.trail.instanceMatrix.needsUpdate = true;
    if (this.trail.instanceColor) this.trail.instanceColor.needsUpdate = true;
    const g = this.strip.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3));
    g.computeBoundingSphere();
  }
}
