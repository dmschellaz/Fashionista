// Street furniture: modern street lights, parked cars, a bus stop, hydrants,
// bike racks, bollards, street-name signs, pedestrian signals, a post box,
// picnic tables and a playground in the park.
import * as THREE from 'three';
import { rbox, mat, mesh, pick, rand } from '../util.js';
import { labelTex, posterTex, surface, planks } from './textures.js';
import { glassMat } from './buildings.js';
import { aoBlob } from './ground.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
const steel = mat('#4a4858', { roughness: 0.35, metalness: 0.75 });
const chrome = mat('#dcdde3', { roughness: 0.18, metalness: 0.95 });
const black = mat('#24222b', { roughness: 0.6 });
const rubber = mat('#1f1e24', { roughness: 0.85 });

// Place a group's meshes into the static batch.
function bake(town, g) {
  town.scene.add(g); g.updateMatrixWorld(true);
  g.traverse((m) => m.isMesh && town.batch.addMesh(m));
  g.removeFromParent();
}

function streetLight(town, x, z, facing) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = facing;
  g.add(mesh(cyl(0.22, 0.26, 0.4, 12), steel, 0, 0.2, 0));
  g.add(mesh(cyl(0.07, 0.12, 5.6, 10), steel, 0, 3, 0));
  const arm = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 5.6, 0), new THREE.Vector3(0, 6.1, 0.4), new THREE.Vector3(0, 6.2, 1.4)]);
  g.add(mesh(new THREE.TubeGeometry(arm, 10, 0.05, 6), steel, 0, 0, 0));
  g.add(mesh(rbox(0.36, 0.12, 0.9, 0.05), steel, 0, 6.16, 1.65));
  g.add(mesh(box(0.26, 0.03, 0.75), new THREE.MeshStandardMaterial({ color: '#fff9ea', emissive: '#fff1cf', emissiveIntensity: 0.8 }), 0, 6.09, 1.65, { cast: false }));
  // hanging flower basket
  g.add(mesh(cyl(0.3, 0.2, 0.3, 12), mat('#3a3848', { roughness: 0.6 }), 0, 4.2, 0.35));
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), mat(pick(['#ff6fae', '#ffffff', '#b38cff', '#ffd23f']), { roughness: 0.6 }), Math.cos(i) * 0.22, 4.42, 0.35 + Math.sin(i) * 0.22, { cast: false }));
  g.add(mesh(new THREE.SphereGeometry(0.25, 12, 8), mat('#5fae4f', { roughness: 0.8 }), 0, 4.35, 0.35, { cast: false }));
  g.add(mesh(cyl(0.012, 0.012, 0.5, 4), steel, 0, 4.6, 0.35));
  bake(town, g);
  town.circle(x, z, 0.3);
}

export function car(town, x, z, rot, col, { collide = true } = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.28, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
  const tint = new THREE.MeshStandardMaterial({ color: '#2c3644', metalness: 0.8, roughness: 0.06, envMapIntensity: 1.4 });
  // lower body, slightly tapered bonnet, cabin
  g.add(mesh(rbox(1.9, 0.7, 4.1, 0.24), paint, 0, 0.66, 0));
  g.add(mesh(rbox(1.66, 0.62, 2.1, 0.3), paint, 0, 1.22, -0.3));
  // glass all round, inset into the cabin
  g.add(mesh(rbox(1.7, 0.42, 2.16, 0.18), tint, 0, 1.27, -0.3, { cast: false }));
  g.add(mesh(box(0.06, 0.5, 0.07), paint, 0.86, 1.22, -0.2));
  g.add(mesh(box(0.06, 0.5, 0.07), paint, -0.86, 1.22, -0.2));
  // bumpers, grille, lights, plates, mirrors, door seams, handles
  for (const s of [-1, 1]) {
    g.add(mesh(rbox(1.94, 0.22, 0.2, 0.08), mat('#2d2c34', { roughness: 0.5 }), 0, 0.42, s * 2.06));
    g.add(mesh(box(0.5, 0.18, 0.04), mat('#ffffff', { roughness: 0.5 }), 0, 0.62, s * 2.08));
    g.add(mesh(rbox(0.12, 0.1, 0.24, 0.04), paint, s * 0.98, 1.08, 0.75));
    g.add(mesh(box(0.08, 0.08, 0.2), tint, s * 1.02, 1.08, 0.72));
    g.add(mesh(box(0.012, 0.5, 0.02), mat('#000000', { roughness: 0.9 }), s * 0.951, 0.72, -0.15, { cast: false }));
    g.add(mesh(box(0.03, 0.04, 0.2), chrome, s * 0.96, 0.82, 0.25, { cast: false }));
    g.add(mesh(rbox(0.34, 0.14, 0.06, 0.04), new THREE.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff4cf', emissiveIntensity: 0.6 }), s * 0.62, 0.78, 2.04, { cast: false }));
    g.add(mesh(rbox(0.36, 0.12, 0.06, 0.04), new THREE.MeshStandardMaterial({ color: '#d9202f', emissive: '#a0101a', emissiveIntensity: 0.5, roughness: 0.3 }), s * 0.62, 0.82, -2.04, { cast: false }));
  }
  g.add(mesh(rbox(0.8, 0.16, 0.05, 0.04), mat('#2a2a30', { roughness: 0.4, metalness: 0.5 }), 0, 0.66, 2.05, { cast: false }));
  for (const [sx, sz] of [[-1, -1.3], [1, -1.3], [-1, 1.3], [1, 1.3]]) {
    const w = new THREE.Group(); w.position.set(sx * 0.86, 0.36, sz); w.rotation.z = Math.PI / 2;
    w.add(mesh(cyl(0.36, 0.36, 0.26, 20), rubber, 0, 0, 0));
    w.add(mesh(cyl(0.22, 0.22, 0.27, 14), chrome, 0, 0, 0));
    w.add(mesh(cyl(0.08, 0.08, 0.29, 8), steel, 0, 0, 0));
    g.add(w);
  }
  bake(town, g);
  aoBlob(town.batch, x, z, 2.4);
  if (collide) {
    const horiz = Math.abs(Math.sin(rot)) > 0.5;
    town.box(x - (horiz ? 2.1 : 1.05), x + (horiz ? 2.1 : 1.05), z - (horiz ? 1.05 : 2.1), z + (horiz ? 1.05 : 2.1));
  }
}

function busStop(town, x, z, rot) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  const glassPanel = new THREE.MeshPhysicalMaterial({ color: '#e8f6ff', roughness: 0.05, transparent: true, opacity: 0.28, metalness: 0 });
  for (const sx of [-1.6, 1.6]) g.add(mesh(box(0.08, 2.5, 0.08), steel, sx, 1.25, 0.5), mesh(box(0.08, 2.5, 0.08), steel, sx, 1.25, -0.5));
  g.add(mesh(rbox(3.6, 0.12, 1.4, 0.05), steel, 0, 2.55, 0));
  g.add(mesh(box(3.2, 1.9, 0.03), glassPanel, 0, 1.35, -0.5, { cast: false }));
  g.add(mesh(box(0.03, 1.9, 0.9), glassPanel, -1.6, 1.35, 0, { cast: false }));
  // illuminated advert on the right side
  g.add(mesh(box(0.14, 1.9, 1.0), steel, 1.6, 1.35, 0));
  const pt = posterTex('Fashion Week', 'Starlight Runway · tonight!', { bg: ['#6b4fd8', '#ff6fae'] });
  const pm = new THREE.MeshStandardMaterial({ map: pt, emissive: '#ffffff', emissiveMap: pt, emissiveIntensity: 0.5 });
  const ad = mesh(new THREE.PlaneGeometry(0.85, 1.7), pm, 1.52, 1.35, 0, { cast: false }); ad.rotation.y = -Math.PI / 2;
  g.add(ad);
  // bench
  g.add(mesh(rbox(2.2, 0.08, 0.45, 0.03), mat('#c98b5b', { roughness: 0.6 }), -0.2, 0.5, -0.2));
  for (const sx of [-0.9, 0.5]) g.add(mesh(box(0.06, 0.5, 0.3), steel, sx, 0.25, -0.2));
  // stop sign on a pole
  g.add(mesh(cyl(0.04, 0.04, 2.9, 8), steel, -2.1, 1.45, 0.5));
  const bt = labelTex('BUS', { bg: '#2f7dd8', size: 80 });
  const bs = mesh(new THREE.CircleGeometry(0.32, 24), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.4 }), -2.1, 2.7, 0.53, { cast: false });
  g.add(bs);
  bake(town, g);
  const horiz = Math.abs(Math.sin(rot)) > 0.5;
  town.box(x - (horiz ? 0.8 : 1.8), x + (horiz ? 0.8 : 1.8), z - (horiz ? 1.8 : 0.8), z + (horiz ? 1.8 : 0.8));
}

function hydrant(town, x, z) {
  const red = new THREE.MeshPhysicalMaterial({ color: '#e5484d', roughness: 0.4, clearcoat: 0.6 });
  const g = new THREE.Group(); g.position.set(x, 0.2, z);
  g.add(mesh(cyl(0.2, 0.22, 0.12, 14), red, 0, 0.06, 0));
  g.add(mesh(cyl(0.15, 0.17, 0.6, 14), red, 0, 0.4, 0));
  g.add(mesh(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 0.7, 0));
  g.add(mesh(cyl(0.04, 0.05, 0.1, 6), chrome, 0, 0.88, 0));
  for (const s of [-1, 1]) { const n = mesh(cyl(0.07, 0.07, 0.16, 10), chrome, s * 0.2, 0.5, 0); n.rotation.z = Math.PI / 2; g.add(n); }
  bake(town, g);
  town.circle(x, z, 0.3);
}

function bikeRack(town, x, z, rot) {
  const g = new THREE.Group(); g.position.set(x, 0.2, z); g.rotation.y = rot;
  for (let i = 0; i < 3; i++) {
    const c = new THREE.TorusGeometry(0.4, 0.035, 6, 16, Math.PI);
    g.add(mesh(c, chrome, -0.8 + i * 0.8, 0.1, 0));
  }
  // a parked bike
  const frameM = mat(pick(['#3cc9a3', '#ff6fae', '#4fb3ff']), { roughness: 0.4, metalness: 0.3 });
  const bike = new THREE.Group(); bike.position.set(-0.4, 0, 0.3);
  for (const sz of [-0.5, 0.5]) { const wh = mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 20), black, 0, 0.32, sz); wh.rotation.y = Math.PI / 2; bike.add(wh); }
  const tube = (a, b) => { const v = new THREE.Vector3().subVectors(b, a); const m = mesh(cyl(0.025, 0.025, v.length(), 6), frameM, 0, 0, 0); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); bike.add(m); };
  const P = (y, z) => new THREE.Vector3(0, y, z);
  tube(P(0.32, -0.5), P(0.7, -0.1)); tube(P(0.7, -0.1), P(0.32, 0.05)); tube(P(0.32, 0.05), P(0.32, -0.5)); tube(P(0.7, -0.1), P(0.75, 0.38)); tube(P(0.75, 0.38), P(0.32, 0.5)); tube(P(0.32, 0.05), P(0.75, 0.38));
  bike.add(mesh(box(0.12, 0.05, 0.25), black, 0, 0.75, -0.12));
  bike.add(mesh(box(0.5, 0.03, 0.03), black, 0, 0.88, 0.38));
  g.add(bike);
  bake(town, g);
  town.circle(x, z, 1.1);
}

function bollards(town, x, z, horiz, n = 4) {
  const g = new THREE.Group(); g.position.set(x, 0.2, z);
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * 1.3;
    g.add(mesh(cyl(0.12, 0.14, 0.9, 12), steel, horiz ? o : 0, 0.45, horiz ? 0 : o));
    g.add(mesh(cyl(0.125, 0.125, 0.08, 12), mat('#f2c230', { roughness: 0.5 }), horiz ? o : 0, 0.75, horiz ? 0 : o));
  }
  bake(town, g);
}

function streetSign(town, x, z, a, b) {
  const g = new THREE.Group(); g.position.set(x, 0.2, z);
  g.add(mesh(cyl(0.045, 0.05, 3.3, 8), steel, 0, 1.65, 0));
  const ta = labelTex(a, { bg: '#2f7d4f' }), tb = labelTex(b, { bg: '#2f7d4f' });
  const pa = new THREE.Group(); pa.position.y = 3.15;
  pa.add(mesh(box(1.6, 0.4, 0.04), mat('#2f7d4f'), 0, 0, 0));
  for (const s of [-1, 1]) { const f = mesh(new THREE.PlaneGeometry(1.56, 0.38), new THREE.MeshStandardMaterial({ map: ta, roughness: 0.5 }), 0, 0, s * 0.025, { cast: false }); if (s < 0) f.rotation.y = Math.PI; pa.add(f); }
  const pb = new THREE.Group(); pb.position.y = 2.7; pb.rotation.y = Math.PI / 2;
  pb.add(mesh(box(1.6, 0.4, 0.04), mat('#2f7d4f'), 0, 0, 0));
  for (const s of [-1, 1]) { const f = mesh(new THREE.PlaneGeometry(1.56, 0.38), new THREE.MeshStandardMaterial({ map: tb, roughness: 0.5 }), 0, 0, s * 0.025, { cast: false }); if (s < 0) f.rotation.y = Math.PI; pb.add(f); }
  g.add(pa, pb);
  bake(town, g);
  town.circle(x, z, 0.25);
}

function pedSignal(town, x, z, rot) {
  const g = new THREE.Group(); g.position.set(x, 0.2, z); g.rotation.y = rot;
  g.add(mesh(cyl(0.06, 0.07, 2.8, 8), steel, 0, 1.4, 0));
  g.add(mesh(rbox(0.26, 0.44, 0.22, 0.05), mat('#2b2a33', { roughness: 0.5 }), 0, 2.5, 0.1));
  g.add(mesh(box(0.17, 0.14, 0.02), new THREE.MeshStandardMaterial({ color: '#e9fff4', emissive: '#7dffc8', emissiveIntensity: 0.9 }), 0, 2.41, 0.22, { cast: false }));
  g.add(mesh(box(0.17, 0.14, 0.02), mat('#3b2a2a', { roughness: 0.5 }), 0, 2.59, 0.22, { cast: false }));
  g.add(mesh(rbox(0.16, 0.22, 0.1, 0.04), mat('#f2c230', { roughness: 0.5 }), 0, 1.15, 0.08));
  bake(town, g);
  town.circle(x, z, 0.2);
}

function postBox(town, x, z) {
  const blue = new THREE.MeshPhysicalMaterial({ color: '#2f6fd8', roughness: 0.4, clearcoat: 0.5 });
  const g = new THREE.Group(); g.position.set(x, 0.2, z);
  g.add(mesh(rbox(0.7, 1.0, 0.6, 0.06), blue, 0, 0.6, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.6, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), blue, 0, 1.1, 0));
  g.add(mesh(box(0.4, 0.05, 0.04), black, 0, 0.95, 0.31));
  for (const sx of [-1, 1]) g.add(mesh(box(0.08, 0.15, 0.5), black, sx * 0.3, 0.05, 0));
  bake(town, g);
  town.circle(x, z, 0.45);
}

function picnicTable(town, x, z, rot) {
  const wood = surface('picnic', planks('#c48c5f'), { scale: 0.6, roughness: 0.7, bumpScale: 1.5 });
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  g.add(mesh(box(2.2, 0.08, 0.9), wood, 0, 0.78, 0));
  for (const s of [-1, 1]) g.add(mesh(box(2.2, 0.06, 0.32), wood, 0, 0.46, s * 0.72));
  for (const sx of [-0.85, 0.85]) for (const s of [-1, 1]) { const l = mesh(box(0.08, 0.95, 0.08), wood, sx, 0.4, s * 0.38); l.rotation.x = s * 0.45; g.add(l); }
  bake(town, g);
  aoBlob(town.batch, x, z, 1.6);
  town.circle(x, z, 1.2);
}

function playground(town, cx, cz) {
  const B = town.batch;
  // soft rubber surface
  const pad = mesh(new THREE.PlaneGeometry(10, 9).rotateX(-Math.PI / 2), mat('#e9967a', { roughness: 0.95 }), cx, 0.03, cz, { cast: false });
  B.addMesh(pad);
  B.addMesh(mesh(box(10.3, 0.18, 0.2), mat('#ffffff', { roughness: 0.6 }), cx, 0.09, cz - 4.55));
  B.addMesh(mesh(box(10.3, 0.18, 0.2), mat('#ffffff', { roughness: 0.6 }), cx, 0.09, cz + 4.55));
  // swing set
  const frame = mat('#4fb3ff', { roughness: 0.35, metalness: 0.4 });
  const sw = new THREE.Group(); sw.position.set(cx - 1.8, 0, cz - 1.8);
  for (const sx of [-2.2, 2.2]) for (const s of [-1, 1]) { const l = mesh(cyl(0.07, 0.07, 3.2, 8), frame, sx, 1.5, s * 0.55); l.rotation.x = s * 0.35; sw.add(l); }
  const top = mesh(cyl(0.08, 0.08, 4.6, 8), frame, 0, 3.0, 0); top.rotation.z = Math.PI / 2; sw.add(top);
  const seats = [];
  for (const sx of [-1, 1]) {
    const seat = new THREE.Group(); seat.position.set(sx * 1.05, 3.0, 0);
    for (const k of [-0.25, 0.25]) seat.add(mesh(cyl(0.012, 0.012, 2.4, 4), chrome, k, -1.2, 0));
    seat.add(mesh(rbox(0.6, 0.06, 0.28, 0.03), mat(sx < 0 ? '#ff6fae' : '#ffd23f', { roughness: 0.5 }), 0, -2.4, 0));
    sw.add(seat); seats.push(seat);
  }
  town.scene.add(sw);
  town.box(cx - 1.8 - 2.4, cx - 1.8 + 2.4, cz - 1.8 - 0.9, cz - 1.8 + 0.9);
  // slide tower
  const tower = new THREE.Group(); tower.position.set(cx + 2.6, 0, cz + 1.6);
  const post = mat('#ffd23f', { roughness: 0.4, metalness: 0.3 });
  for (const sx of [-0.7, 0.7]) for (const sz of [-0.7, 0.7]) tower.add(mesh(cyl(0.07, 0.07, 3.2, 8), post, sx, 1.6, sz));
  tower.add(mesh(box(1.6, 0.12, 1.6), mat('#3cc9a3', { roughness: 0.5 }), 0, 1.6, 0));
  const roofG = new THREE.ConeGeometry(1.25, 0.9, 4); roofG.rotateY(Math.PI / 4);
  tower.add(mesh(roofG, mat('#ff6fae', { roughness: 0.5 }), 0, 3.6, 0));
  const slide = mesh(box(0.8, 0.06, 3.2), new THREE.MeshPhysicalMaterial({ color: '#ff8a5b', roughness: 0.2, clearcoat: 1 }), 0, 0.85, 2.15); slide.rotation.x = 0.55; tower.add(slide);
  for (const s of [-1, 1]) { const rail = mesh(box(0.06, 0.25, 3.2), new THREE.MeshPhysicalMaterial({ color: '#ff8a5b', roughness: 0.2, clearcoat: 1 }), s * 0.42, 0.98, 2.1); rail.rotation.x = 0.55; tower.add(rail); }
  for (let i = 0; i < 5; i++) tower.add(mesh(box(0.7, 0.05, 0.12), steel, 0, 0.3 + i * 0.3, -0.95 - i * 0.12));
  for (const s of [-1, 1]) { const rl = mesh(cyl(0.03, 0.03, 1.9, 6), steel, s * 0.38, 0.95, -1.2); rl.rotation.x = -0.38; tower.add(rl); }
  bake(town, tower);
  town.box(cx + 2.6 - 0.9, cx + 2.6 + 0.9, cz + 1.6 - 0.9, cz + 1.6 + 3.6);
  // spring rider
  const rider = new THREE.Group(); rider.position.set(cx - 3, 0, cz + 2.4);
  rider.add(mesh(new THREE.TorusGeometry(0.15, 0.05, 6, 16).rotateX(Math.PI / 2), steel, 0, 0.12, 0));
  rider.add(mesh(cyl(0.05, 0.05, 0.4, 6), steel, 0, 0.3, 0));
  rider.add(mesh(new THREE.CapsuleGeometry(0.22, 0.5, 4, 10).rotateX(Math.PI / 2), mat('#b38cff', { roughness: 0.4 }), 0, 0.65, 0));
  rider.add(mesh(new THREE.SphereGeometry(0.2, 12, 10), mat('#b38cff', { roughness: 0.4 }), 0, 0.95, 0.35));
  town.scene.add(rider);
  town.circle(cx - 3, cz + 2.4, 0.5);
  return (t) => {
    seats.forEach((s, i) => { s.rotation.x = Math.sin(t * 1.4 + i * 1.7) * 0.25; });
    rider.rotation.x = Math.sin(t * 2.1) * 0.06; rider.rotation.z = Math.sin(t * 1.7) * 0.05;
  };
}

export function buildStreet(town) {
  // street lights along both avenues
  for (const x of [-37, -16, 16, 37]) for (const z of [-5.5, 5.5]) streetLight(town, x, z, z > 0 ? Math.PI : 0);
  for (const z of [-37, -16, 16, 37]) for (const x of [-5.5, 5.5]) streetLight(town, x, z, x > 0 ? -Math.PI / 2 : Math.PI / 2);
  // parked cars
  car(town, -24, 2.4, Math.PI / 2, '#ff7a8a');
  car(town, 26, -2.4, -Math.PI / 2, '#5fb8ff');
  car(town, 2.4, 30, 0, '#ffd23f');
  car(town, -2.4, -26, Math.PI, '#9b7bff');
  car(town, -40, -2.4, -Math.PI / 2, '#f4f1ec');
  car(town, 2.4, -40, 0, '#3cc9a3');
  // more traffic parked out in the wider city
  for (const [x, z, r] of [[70, 2.4, -Math.PI / 2], [96, -2.4, Math.PI / 2], [-78, -2.4, Math.PI / 2], [-2.4, 74, Math.PI], [2.4, -88, 0], [-2.4, -66, Math.PI], [2.4, 102, 0]]) car(town, x, z, r, pick(['#e8e6ea', '#2b2d38', '#ff7a8a', '#5fb8ff', '#c9ccd4', '#ffd23f']), { collide: false });
  busStop(town, 23, 5.6, 0);
  for (const [x, z] of [[-18, 4.5], [18, -4.5], [-4.5, 18], [4.5, -30]]) hydrant(town, x, z);
  bikeRack(town, -26, -5.6, 0);
  bikeRack(town, 5.6, 14.5, Math.PI / 2);
  bollards(town, -21, -4.45, true, 4);
  bollards(town, 21, -4.45, true, 4);
  streetSign(town, 6.2, 6.2, 'Ribbon Rd', 'Button Ave');
  streetSign(town, -6.2, -6.2, 'Ribbon Rd', 'Button Ave');
  for (const [x, z, r] of [[13, 4.4, Math.PI], [13, -4.4, 0], [-13, 4.4, Math.PI], [-13, -4.4, 0], [4.4, 13, -Math.PI / 2], [-4.4, 13, Math.PI / 2], [4.4, -13, -Math.PI / 2], [-4.4, -13, Math.PI / 2]]) pedSignal(town, x, z, r);
  postBox(town, -8, 5.2);
  picnicTable(town, 34, 31, 0.3);
  picnicTable(town, 15, 40, 1.4);
  town.anim.push(playground(town, 42, 37.5));
}
