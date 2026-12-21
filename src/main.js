import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import './style.css';
import { Girl } from './girl.js';
import { Town, sparkleTex } from './town.js';
import { Workshop } from './workshop.js';
import { Store } from './store.js';
import { Runway } from './runway.js';
import { Input } from './input.js';
import { People } from './story.js';
import { state, load, save, capacity, resetSave } from './state.js';
import { ITEMS, lootFor } from './data.js';
import { unlockAudio, sfx, setMuted, audio, setMusicTrack, TRACKS } from './audio.js';
import { $, toast, swatch, bagCounts, openPanel, closePanel, esc } from './ui.js';
import { rbox, mat, mesh, pick, rand, damp } from './util.js';
import { MapView } from './map.js';

load();

// ---------- renderer ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const pmrem = new THREE.PMREMGenerator(renderer);
const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 600);
const input = new Input(canvas, $('#stick'), $('#knob'));

const game = {
  env, girl: null, mode: 'title', refreshHud, goTo, updateWagon,
};

await document.fonts?.ready?.catch?.(() => {});
const girl = new Girl();
game.girl = girl;
const town = new Town(env);
const places = { town, workshop: new Workshop(game), store: new Store(game), runway: new Runway(game) };
// townspeople you can meet and talk to (story.js)
const people = new People(game, town);
game.cameraPos = () => camera.position;

// backpack she wears around town
const pack = new THREE.Group();
pack.add(mesh(rbox(0.3, 0.34, 0.16, 0.07), new THREE.MeshPhysicalMaterial({ color: '#ff6fae', roughness: 0.5, sheen: 0.6 }), 0, 0, 0));
pack.add(mesh(rbox(0.22, 0.12, 0.06, 0.04), mat('#ffd23f', { roughness: 0.5 }), 0, -0.06, 0.09));
pack.position.set(0, 0.67, -0.19);
girl.body.add(pack);

// wagon that follows her once bought
const wagon = new THREE.Group();
{
  const red = new THREE.MeshPhysicalMaterial({ color: '#e5484d', roughness: 0.3, clearcoat: 1 });
  wagon.add(mesh(rbox(0.75, 0.3, 1.1, 0.06), red, 0, 0.38, 0));
  wagon.add(mesh(rbox(0.65, 0.22, 1.0, 0.04), mat('#b8323a'), 0, 0.46, 0));
  for (const [x, z] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) { const w = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 16), mat('#2b2a33'), x, 0.15, z); w.rotation.z = Math.PI / 2; wagon.add(w); }
  const handle = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6), mat('#2b2a33'), 0, 0.5, 0.85); handle.rotation.x = 1.1; wagon.add(handle);
  wagon.userData.load = new THREE.Group(); wagon.add(wagon.userData.load);
}
const wagonPos = new THREE.Vector3();

function updateWagon() {
  wagon.visible = state.wagon && game.mode === 'town';
  const l = wagon.userData.load;
  l.clear();
  state.bag.slice(0, 12).forEach((id, i) => {
    const b = mesh(rbox(0.2, 0.16, 0.2, 0.05), mat(ITEMS[id].color, { roughness: 0.5 }), -0.2 + (i % 3) * 0.2, 0.62 + Math.floor(i / 6) * 0.16, -0.35 + (Math.floor(i / 3) % 2) * 0.3 + (Math.floor(i / 6)) * 0.12);
    l.add(b);
  });
}

// ---------- HUD ----------
function refreshHud() {
  $('#name').textContent = state.name;
  $('#money').textContent = state.sparkles;
  $('#bagcount').textContent = `${state.bag.length}/${capacity()}`;
  $('#bagbtn').classList.toggle('full', state.bag.length >= capacity());
  $('#hud').classList.toggle('wagon', state.wagon);
  updateWagon();
}

$('#bagbtn').onclick = () => {
  unlockAudio(); sfx('tap');
  if ($('#panel').classList.contains('bag')) { closePanel(); return; }
  const list = bagCounts(state.bag);
  openPanel(`
    <div class="top"><h2>${state.wagon ? 'Backpack & wagon' : 'Backpack'}</h2><button class="x" data-close aria-label="Close">×</button></div>
    <p class="sub">${state.bag.length} of ${capacity()} spaces used</p>
    ${list.length ? `<div class="grid">${list.map(([id, n]) => `<div class="card static">${swatch(id, 48)}<span>${esc(ITEMS[id].name)}</span><small>${ITEMS[id].kind === 'fabric' ? 'Fabric' : 'Trim'} ×${n}</small></div>`).join('')}</div>`
      : '<div class="empty">Empty! Look for sparkly rings around bins, closets and on the ground.</div>'}
  `, game.mode === 'town' ? 'side bag' : 'side bag');
  $('#panel [data-close]').onclick = () => { sfx('tap'); closePanel(); };
};
function showMusic() {
  const i = state.music;
  $('#musicbtn').classList.toggle('off', i < 0);
  $('#musicbtn b').textContent = i < 0 ? 'Off' : String(i + 1);
}
$('#musicbtn').onclick = () => {
  unlockAudio();
  state.music = state.music >= TRACKS.length - 1 ? -1 : state.music + 1;
  save();
  if (game.mode !== 'runway') setMusicTrack(state.music);
  showMusic();
  toast(state.music < 0 ? '<b>Music off</b>' : `<b>♪ ${esc(TRACKS[state.music].name)}</b><br>Song ${state.music + 1} of ${TRACKS.length}`, 1800);
};
showMusic();
$('#sound').onclick = () => { unlockAudio(); setMuted(!audio.muted); $('#sound').classList.toggle('off', audio.muted); };

// ---------- moving between places ----------
let busy = false;
function goTo(mode) {
  if (busy) return;
  busy = true;
  mapView.close();
  const fade = $('#fade');
  fade.classList.toggle('night', mode === 'runway');
  fade.classList.add('on');
  sfx('door');
  setTimeout(() => {
    places[game.mode]?.exit?.();
    const from = game.mode;
    game.mode = mode;
    document.body.dataset.mode = mode;
    if (mode === 'town') enterTown(from);
    else places[mode].enter();
    places.runway.camInit = false;
    updateWagon();
    resize();
    setTimeout(() => { fade.classList.remove('on'); busy = false; }, 120);
  }, 380);
}

const camState = { yaw: 0, dist: 9.5, pitch: 0.5, target: new THREE.Vector3(), pos: new THREE.Vector3() };
function enterTown(from) {
  closePanel();
  town.scene.add(girl.root);
  town.scene.add(wagon);
  girl.pose = false;
  girl.setOutfit(state.outfit);
  const door = { workshop: town.workshopDoor, store: town.storeDoor, runway: town.runwayDoor }[from];
  if (door) {
    const out = door.clone().setY(0);
    const face = Math.atan2(out.x - (from === 'runway' ? -21 : from === 'store' ? 21 : -21), out.z - (from === 'runway' ? 19 : from === 'store' ? -18 : -19));
    girl.root.position.copy(out).add(new THREE.Vector3(Math.sin(face), 0, Math.cos(face)).multiplyScalar(1.2));
    girl.root.rotation.y = face;
    camState.yaw = face;
  } else if (!state.started) {
    girl.root.position.set(0, 0, 13);
    girl.root.rotation.y = Math.PI;
    camState.yaw = 0;
  }
  wagonPos.copy(girl.root.position);
  people.onEnterTown();
  snapCamera();
  refreshHud();
}

function snapCamera() {
  camState.target.copy(girl.root.position).add(new THREE.Vector3(0, 1.1, 0));
  camState.pos.copy(camTargetPos());
  camera.position.copy(camState.pos);
  camera.lookAt(camLookAt());
  talkLook.copy(camLookAt());
}
// pitch runs from CAM_SKY (camera down at the floor, looking up at the sky) to CAM_TOP
// (high above, looking down at the ground). Below CAM_LOW the camera stops dropping and
// tilts its gaze upward instead, so it never goes under the street.
const CAM_SKY = -0.62, CAM_LOW = -0.06, CAM_TOP = 1.45;
function camTargetPos() {
  const { yaw, dist, target } = camState;
  const pitch = Math.max(camState.pitch, CAM_LOW);
  const y = Math.max(0.22, target.y + Math.sin(pitch) * dist);
  return new THREE.Vector3(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, y, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
}
function camLookAt() {
  const up = Math.max(0, CAM_LOW - camState.pitch) * 1.6; // radians of extra upward gaze
  return camState.target.clone().setY(camState.target.y + Math.tan(Math.min(up, 1.2)) * camState.dist);
}

// ---------- town gameplay ----------
const vel = new THREE.Vector3();
const talkLook = new THREE.Vector3();
let nearSpot = null;
let fliers = [];
const NEIGHBOURS = ['Mrs. Rivera', 'Grandpa Joe', 'Ms. Kim', 'Mr. Patel', 'Auntie Rose', 'Mr. Bloom', 'Mrs. Okafor', 'Ms. Lane'];

let fullWarned = false;
function give(ids, from, { quiet = false } = {}) {
  const space = capacity() - state.bag.length;
  if (space <= 0) {
    // one quick sound and message, not a repeating alarm while she stands on something
    if (!fullWarned && !quiet) { fullWarned = true; sfx('nope'); toast(`<b>Your ${state.wagon ? 'wagon' : 'backpack'} is full!</b><br>Take your things to the Workshop.`); }
    return false;
  }
  fullWarned = false;
  ids = ids.slice(0, space);
  ids.forEach((id, i) => {
    state.bag.push(id);
    state.goals.found++;
    // a little bundle flies into her backpack
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTex, color: ITEMS[id].color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const b = mesh(rbox(0.35, 0.28, 0.35, 0.09), new THREE.MeshPhysicalMaterial({ color: ITEMS[id].color, roughness: 0.4, clearcoat: 0.6 }), 0, 0, 0);
    const g = new THREE.Group(); g.add(b, sp); sp.scale.setScalar(1);
    g.position.copy(from).setY(1.2);
    town.scene.add(g);
    fliers.push({ g, t: -i * 0.25, from: g.position.clone() });
  });
  save();
  sfx('pickup');
  toast(ids.map((id) => `${swatch(id, 22)} <b>${esc(ITEMS[id].name)}</b>`).join('<br>'));
  refreshHud();
  return true;
}

function useSpot(s) {
  unlockAudio();
  if (game.talking) return;
  if (s.kind === 'talk') { people.talk(s.npc); return; }
  if (s.kind === 'door') { goTo(s.target); return; }
  if (!s.ready) return;
  const n = s.kind === 'closet' ? (Math.random() < 0.5 ? 2 : 1) : 1 + (Math.random() < 0.3 ? 1 : 0);
  const pool = lootFor(s.loot);
  const ids = Array.from({ length: n }, () => pick(pool));
  sfx('open');
  s.open = 1.2;
  if (give(ids, s.pos)) {
    s.ready = false; s.timer = s.refill;
    if (s.kind === 'closet') setTimeout(() => toast(`<b>${pick(NEIGHBOURS)}:</b> “Take whatever you like from my closet, ${esc(state.name)}!”`), 1300);
  }
}
$('#action').addEventListener('click', () => { if (nearSpot) { sfx('tap'); useSpot(nearSpot); } });
window.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter' || e.key === 'e') && game.mode === 'town' && nearSpot && e.target.tagName !== 'INPUT') { e.preventDefault(); useSpot(nearSpot); } });

// guide arrow on the ground
const arrow = new THREE.Group();
{
  const shp = new THREE.Shape(); shp.moveTo(0, 0.55); shp.lineTo(0.42, 0); shp.lineTo(0.18, 0); shp.lineTo(0.18, -0.45); shp.lineTo(-0.18, -0.45); shp.lineTo(-0.18, 0); shp.lineTo(-0.42, 0); shp.closePath();
  const a = new THREE.Mesh(new THREE.ShapeGeometry(shp), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9, depthWrite: false }));
  a.rotation.x = -Math.PI / 2; a.position.z = 0;
  const inner = new THREE.Group(); inner.add(a); inner.position.z = 1.5;
  arrow.add(inner);
  arrow.position.y = 0.12;
  town.scene.add(arrow);
}

// town map + directions (see map.js)
const mapView = new MapView({ renderer, town, girl, hide: () => [girl.root, wagon, arrow] });
game.map = mapView;
people.addMapPins(mapView);

function currentGoal() {
  const g = state.goals;
  const nearestLoot = () => town.spots.filter((s) => s.kind !== 'door' && s.ready).sort((a, b) => a.pos.distanceTo(girl.root.position) - b.pos.distanceTo(girl.root.position))[0]?.pos;
  const story = people.goal();
  if (story) return story.target === 'loot' ? { text: story.text, target: nearestLoot() } : story;
  if (g.found < 3) return { text: `Find treasures in bins & closets (${Math.min(g.found, 3)}/3)`, target: nearestLoot() };
  if (g.sewn < 1) return { text: 'Take them to the Workshop and make something', target: town.workshopDoor };
  if (g.shows < 1) return { text: 'Show off your look at the Starlight Runway', target: town.runwayDoor };
  if (g.bought < 1 && state.sparkles >= 4) return { text: 'Spend your sparkles at Button Box', target: town.storeDoor };
  if (state.bag.length >= capacity()) return { text: 'Your bag is full! Off to the Workshop', target: town.workshopDoor };
  return { text: 'Find, make, and win more sparkles!', target: null };
}

function updateTown(dt, t) {
  // camera controls
  input.camKeys(dt);
  camState.yaw -= input.takeCam();
  camState.dist = THREE.MathUtils.clamp(camState.dist + input.takeZoom(), 3.5, 24);
  camState.pitch = THREE.MathUtils.clamp(camState.pitch + input.takeTilt(), CAM_SKY, CAM_TOP);
  const ax = game.talking ? { x: 0, y: 0 } : input.axis();
  const fwd = new THREE.Vector3(-Math.sin(camState.yaw), 0, -Math.cos(camState.yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const want = new THREE.Vector3().addScaledVector(right, ax.x).addScaledVector(fwd, -ax.y);
  const maxSpeed = 5.2;
  vel.x = damp(vel.x, want.x * maxSpeed, 10, dt);
  vel.z = damp(vel.z, want.z * maxSpeed, 10, dt);
  const p = girl.root.position;
  p.addScaledVector(vel, dt);
  town.collide(p, 0.38);
  const sp = Math.hypot(vel.x, vel.z);
  let turn = 0;
  if (sp > 0.2) {
    const targetRot = Math.atan2(vel.x, vel.z);
    let d = targetRot - girl.root.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    turn = d;
    girl.root.rotation.y += d * (1 - Math.exp(-dt * 12));
  }
  girl.root.userData.turn = damp(girl.root.userData.turn || 0, turn, 8, dt);
  girl.update(dt, Math.min(1, sp / maxSpeed));
  pack.visible = !state.outfit.back;
  // camera follow
  camState.target.lerp(new THREE.Vector3(p.x, 1.1, p.z), 1 - Math.exp(-dt * 8));
  const shot = people.shot();
  if (shot) {
    // during a conversation the camera swings round to frame both of them
    camState.pos.lerp(shot.pos, 1 - Math.exp(-dt * 3));
    talkLook.lerp(shot.target, 1 - Math.exp(-dt * 3));
  } else {
    camState.pos.lerp(camTargetPos(), 1 - Math.exp(-dt * 6));
    talkLook.lerp(camLookAt(), 1 - Math.exp(-dt * 6));
  }
  camera.position.copy(camState.pos);
  camera.lookAt(talkLook);
  town.followShadow(p);
  town.update(dt, t);
  people.update(dt, t);
  // wagon trails behind
  if (state.wagon) {
    const back = new THREE.Vector3(Math.sin(girl.root.rotation.y), 0, Math.cos(girl.root.rotation.y)).multiplyScalar(-1.3).add(p);
    if (wagonPos.distanceTo(back) > 0.05) wagonPos.lerp(back, 1 - Math.exp(-dt * 5));
    wagon.position.copy(wagonPos);
    const dir = new THREE.Vector3().subVectors(p, wagonPos);
    if (dir.lengthSq() > 0.01) wagon.rotation.y = Math.atan2(dir.x, dir.z);
  }
  // loose items on the ground: walk over them to pick up
  for (const gi of [...town.ground]) {
    if (Math.hypot(gi.g.position.x - p.x, gi.g.position.z - p.z) < 1.3) {
      if (give([gi.id], gi.g.position)) {
        gi.g.removeFromParent();
        town.ground.splice(town.ground.indexOf(gi), 1);
        setTimeout(() => town.spawnGroundItem(), 12000);
      }
    }
  }
  // fliers
  for (const f of fliers) {
    f.t += dt * 1.8;
    if (f.t < 0) continue;
    const k = Math.min(1, f.t);
    const to = p.clone().setY(1.2);
    f.g.position.lerpVectors(f.from, to, k * k);
    f.g.position.y += Math.sin(k * Math.PI) * 2;
    f.g.scale.setScalar(1 - k * 0.7);
    f.g.rotation.y += dt * 8;
    if (k >= 1) f.g.removeFromParent();
  }
  fliers = fliers.filter((f) => f.t < 1);
  // nearest interactable
  let best = null, bd = 1e9;
  for (const s of game.talking ? [] : [...town.spots, ...people.spots]) {
    const d = Math.hypot(s.pos.x - p.x, s.pos.z - p.z);
    if (d < s.r && d < bd && (s.kind === 'door' || s.ready)) { best = s; bd = d; }
  }
  if (best !== nearSpot) {
    nearSpot = best;
    const a = $('#action');
    a.classList.toggle('on', !!best);
    if (best) { a.querySelector('span').textContent = best.label; a.dataset.kind = best.kind; }
  }
  // goal + arrow
  const goal = currentGoal();
  if ($('#goal span').textContent !== goal.text) $('#goal span').textContent = goal.text;
  mapView.update(dt, t, p);
  if (!mapView.active && goal.target && goal.target.distanceTo(p) > 3.5) {
    arrow.visible = true;
    arrow.position.x = p.x; arrow.position.z = p.z;
    arrow.rotation.y = Math.atan2(goal.target.x - p.x, goal.target.z - p.z);
    arrow.children[0].position.z = 1.5 + Math.sin(t * 5) * 0.15;
  } else arrow.visible = false;
}

// ---------- title screen ----------
function titleUpdate(dt, t) {
  town.update(dt, t);
  girl.root.position.set(0, 0, 11.5);
  girl.root.rotation.y = Math.sin(t * 0.4) * 0.5;
  if (Math.random() < dt * 0.15) girl.wave = 1.4;
  girl.update(dt, 0);
  town.followShadow(girl.root.position);
  const a = t * 0.08;
  camera.position.set(Math.sin(a) * 6 + 1.5, 2.2, 11.5 + Math.cos(a) * 1 + 5);
  camera.lookAt(-1.2, 1.4, 11);
}

function startTitle() {
  town.scene.add(girl.root);
  girl.setOutfit(state.outfit);
  pack.visible = false;
  $('#nameinput').value = state.name || 'Bryce';
  $('#play').textContent = state.started ? 'Keep playing' : 'Play';
  $('#newgame').hidden = !state.started;
}
$('#play').onclick = () => {
  unlockAudio(); sfx('fanfare');
  setMusicTrack(state.music ?? 0);
  showMusic();
  const n = $('#nameinput').value.trim().slice(0, 16);
  if (n) state.name = n;
  const fresh = !state.started;
  state.started = true;
  save();
  $('#title').classList.add('gone');
  $('#hud').hidden = false;
  game.mode = 'town';
  document.body.dataset.mode = 'town';
  if (fresh) { girl.root.position.set(0, 0, 13); girl.root.rotation.y = Math.PI; camState.yaw = 0; wagonPos.copy(girl.root.position); snapCamera(); refreshHud(); setTimeout(() => toast(`<b>Hi ${esc(state.name)}!</b><br>Follow the yellow arrow to find treasures.`, 3800), 600); }
  else enterTown('');
  if (!fresh) { girl.root.position.set(0, 0, 13); girl.root.rotation.y = Math.PI; camState.yaw = 0; wagonPos.copy(girl.root.position); snapCamera(); }
};
$('#newgame').onclick = () => {
  resetSave();
  location.reload();
};

// ---------- render loop ----------
let composer, bloomPass;
function makeComposer() {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(places.runway.scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.45, 0.92);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}
makeComposer();

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // when a side panel is open on a wide screen, shift the view so she stays centred in the free space
  const panel = $('#panel');
  const side = panel.classList.contains('on') && panel.classList.contains('side') && w > 820;
  if (side) camera.setViewOffset(w, h, panel.offsetWidth * 0.45, 0, w, h); else camera.clearViewOffset();
  camera.fov = w < h ? 58 : 45;
  camera.updateProjectionMatrix();
  composer.setSize(w, h);
  composer.setPixelRatio(Math.min(pixelRatio, 1.5));
}
window.addEventListener('resize', resize);
new MutationObserver(resize).observe($('#panel'), { attributes: true, attributeFilter: ['class'] });
resize();

const clock = new THREE.Clock();
let slowFrames = 0, fastFrames = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  const t = clock.elapsedTime;
  // adaptive resolution keeps older iPads smooth
  if (dt > 1 / 40) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
  if (dt < 1 / 58) fastFrames++; else fastFrames = 0;
  if (slowFrames > 90 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); resize(); slowFrames = 0; }
  if (fastFrames > 600 && pixelRatio < Math.min(window.devicePixelRatio || 1, 2)) { pixelRatio = Math.min(pixelRatio + 0.25, 2); renderer.setPixelRatio(pixelRatio); resize(); fastFrames = 0; }

  input.enabled = game.mode === 'town' && !mapView.isOpen && !game.talking;
  if (game.mode !== 'town') input.takeTilt();
  if (game.mode === 'title') titleUpdate(dt, t);
  else if (game.mode === 'town') updateTown(dt, t);
  else places[game.mode].update(dt, t, camera, input);

  renderer.toneMappingExposure = game.mode === 'runway' ? 0.85 : 1.05;
  if (game.mode === 'runway') composer.render(dt);
  else renderer.render(game.mode === 'title' ? town.scene : places[game.mode].scene, camera);
  requestAnimationFrame(frame);
}

people.makePortraits(renderer, env);
startTitle();
refreshHud();
$('#loading').classList.add('gone');
requestAnimationFrame(frame);

// debug hooks for automated screenshots
window.__fashionista = { game, state, goTo, girl, town, places, save, people };
