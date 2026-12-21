// Trees, shrubs, flower beds, the park pond and wind-swayed grass tufts.
import * as THREE from 'three';
import { mat, mesh, pick, rand } from '../util.js';
import { lumpy, foliageMat, aoBlob } from './ground.js';
import { surface, stucco } from './textures.js';

const LEAF = ['#5fae4f', '#4f9d48', '#6dbb57', '#58a85a', '#7cc35f'];
const BLOSSOM = ['#ffb7d2', '#ffc8dc', '#f9a6c6'];
const bark = () => surface('bark', stucco('#8b5e43'), { scale: 1.2, roughness: 0.95, bumpScale: 4 });

// A broadleaf tree: tapered trunk, a few branches and a cloud of leafy clumps.
export function tree(town, x, z, s = 1, kind = 'leaf') {
  const B = town.batch;
  const trunkH = 2.6 * s;
  const trunk = new THREE.CylinderGeometry(0.16 * s, 0.3 * s, trunkH, 9, 3);
  { const p = trunk.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / trunkH + 0.5; p.setX(i, p.getX(i) + Math.sin(y * 3 + x) * 0.08 * s); } trunk.computeVertexNormals(); }
  B.addMesh(mesh(trunk, bark(), x, trunkH / 2, z));
  // root flare
  B.addMesh(mesh(new THREE.CylinderGeometry(0.3 * s, 0.45 * s, 0.25 * s, 9), bark(), x, 0.12 * s, z));
  const branches = 3;
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * Math.PI * 2 + x;
    const br = mesh(new THREE.CylinderGeometry(0.05 * s, 0.11 * s, 1.5 * s, 6), bark(), x + Math.cos(a) * 0.35 * s, trunkH * 0.85, z + Math.sin(a) * 0.35 * s);
    br.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
    B.addMesh(br);
  }
  const cols = kind === 'blossom' ? BLOSSOM : LEAF;
  const base = pick(cols);
  const clumps = kind === 'columnar' ? 7 : 11;
  for (let i = 0; i < clumps; i++) {
    const a = rand(0, Math.PI * 2);
    const rr = kind === 'columnar' ? rand(0, 0.6) : rand(0.4, 1.6);
    const hy = kind === 'columnar' ? rand(0, 3.4) : rand(-0.4, 1.4);
    const r = (kind === 'columnar' ? rand(0.7, 1.0) : rand(0.85, 1.25)) * s;
    const c = Math.random() < 0.7 ? base : pick(cols);
    B.addMesh(mesh(lumpy(r, r * 0.85, r, 2, x * 3 + z + i), foliageMat(c), x + Math.cos(a) * rr * s, trunkH + 0.9 * s + hy * s, z + Math.sin(a) * rr * s));
  }
  // core mass so there are no see-through gaps
  B.addMesh(mesh(lumpy(1.5 * s, (kind === 'columnar' ? 2.4 : 1.2) * s, 1.5 * s, 2, x + z), foliageMat(base), x, trunkH + (kind === 'columnar' ? 1.7 : 1.0) * s, z));
  aoBlob(B, x, z, 2.2 * s);
  town.circle(x, z, 0.6 * s);
}

export function bush(town, x, z, s = 1, flowers = false) {
  const B = town.batch;
  const c = pick(['#4f9d48', '#5fae4f', '#3f8f45']);
  B.addMesh(mesh(lumpy(0.95 * s, 0.7 * s, 0.95 * s, 2, x * 5 + z), foliageMat(c), x, 0.55 * s, z));
  B.addMesh(mesh(lumpy(0.6 * s, 0.5 * s, 0.6 * s, 1, x + z * 3), foliageMat(c), x + 0.6 * s, 0.4 * s, z + 0.3 * s));
  if (flowers) for (let i = 0; i < 9; i++) {
    const a = rand(0, 6.28), r = rand(0.3, 0.85) * s;
    B.addMesh(mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(pick(['#ff6fae', '#ffffff', '#ffd23f', '#b38cff']), { roughness: 0.6 }), x + Math.cos(a) * r, 0.65 * s + rand(0, 0.35) * s, z + Math.sin(a) * r, { cast: false }));
  }
  aoBlob(B, x, z, 1.4 * s);
  town.circle(x, z, 0.8 * s);
}

export function buildNature(town) {
  const B = town.batch;
  // park (south-east)
  const park = [[10, 30], [18, 34], [28, 30], [36, 36], [44, 28], [12, 44], [26, 44], [40, 44], [30, 38]];
  park.forEach(([x, z], i) => tree(town, x, z, rand(0.95, 1.2), i % 3 === 0 ? 'blossom' : 'leaf'));
  // street trees in tree pits along the avenues
  const pit = mat('#6b5546', { roughness: 1 });
  const grate = mat('#3b3a48', { roughness: 0.5, metalness: 0.7 });
  const st = (x, z) => {
    tree(town, x, z, 0.85, Math.random() < 0.25 ? 'blossom' : Math.random() < 0.3 ? 'columnar' : 'leaf');
    B.addMesh(mesh(new THREE.BoxGeometry(1.4, 0.06, 1.4), grate, x, 0.05, z, { cast: false }));
    B.addMesh(mesh(new THREE.BoxGeometry(1.1, 0.07, 1.1), pit, x, 0.05, z, { cast: false }));
  };
  for (const x of [-44, -30, 30, 44]) for (const z of [-7.8, 7.8]) if (!(x < 0 && z > 0 && x > -30)) st(x, z);
  for (const z of [-44, -26, 26, 44]) for (const x of [-7.8, 7.8]) st(x, z);

  // flower beds in the park: low clipped borders filled with blooms
  const soil = mat('#6e5243', { roughness: 1 });
  const edge = mat('#e9e2e6', { roughness: 0.7 });
  const beds = [[16, 27.5, 6, 1.6], [34, 27.5, 6, 1.6], [20, 46.4, 4.5, 1.4], [11, 37, 1.6, 5]];
  const flowerCols = ['#ff6fae', '#ffd23f', '#ffffff', '#b38cff', '#ff8a5b', '#5fd0ff'];
  const stemM = mat('#4f9a4a', { roughness: 0.8 });
  const flowerHead = new THREE.SphereGeometry(0.1, 8, 6).scale(1, 0.6, 1);
  for (const [x, z, w, d] of beds) {
    B.addMesh(mesh(new THREE.BoxGeometry(w + 0.3, 0.25, d + 0.3), edge, x, 0.12, z));
    B.addMesh(mesh(new THREE.BoxGeometry(w, 0.26, d), soil, x, 0.14, z, { cast: false }));
    const n = Math.floor(w * d * 5);
    const col = pick(flowerCols), col2 = pick(flowerCols);
    for (let i = 0; i < n; i++) {
      const fx = x + rand(-w / 2 + 0.15, w / 2 - 0.15), fz = z + rand(-d / 2 + 0.15, d / 2 - 0.15);
      B.addMesh(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 4), stemM, fx, 0.4, fz, { cast: false }));
      B.addMesh(mesh(flowerHead, mat(Math.random() < 0.6 ? col : col2, { roughness: 0.6 }), fx, 0.58, fz, { cast: false }));
      if (i % 3 === 0) B.addMesh(mesh(new THREE.IcosahedronGeometry(0.12, 0), foliageMat('#5fae4f'), fx + 0.05, 0.36, fz, { cast: false }));
    }
    town.box(x - w / 2 - 0.2, x + w / 2 + 0.2, z - d / 2 - 0.2, z + d / 2 + 0.2);
  }
  // bushes
  for (let i = 0; i < 30; i++) {
    const x = rand(-46, 46), z = rand(-46, 46);
    if (Math.abs(x) < 9 || Math.abs(z) < 9) continue;
    if (town.colliders.some((c) => (c.minX !== undefined ? x > c.minX - 2 && x < c.maxX + 2 && z > c.minZ - 3 && z < c.maxZ + 3 : Math.hypot(x - c.x, z - c.z) < c.r + 1.5))) continue;
    bush(town, x, z, rand(0.8, 1.2), Math.random() < 0.4);
  }
  // pond with a stone edge, lily pads and reeds
  const pond = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.MeshPhysicalMaterial({ color: '#4aa7c9', roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.92, envMapIntensity: 1.4 }));
  pond.rotation.x = -Math.PI / 2; pond.position.set(24, 0.06, 38); pond.scale.set(1.3, 1, 1);
  town.scene.add(pond);
  town.pond = pond;
  const pondBed = mesh(new THREE.CircleGeometry(4.05, 48).rotateX(-Math.PI / 2).scale(1.3, 1, 1), mat('#2f6f7a', { roughness: 1 }), 24, 0.04, 38, { cast: false });
  B.addMesh(pondBed);
  const rock = surface('rock', stucco('#c9c2c4'), { scale: 1, roughness: 0.9, bumpScale: 3 });
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    const r = mesh(new THREE.DodecahedronGeometry(rand(0.35, 0.55), 0), rock, 24 + Math.cos(a) * 4.1 * 1.3, 0.12, 38 + Math.sin(a) * 4.1, { cast: true });
    r.rotation.set(rand(0, 3), rand(0, 3), 0); r.scale.y = 0.6;
    B.addMesh(r);
  }
  const pad = mat('#5aa957', { roughness: 0.6 });
  for (let i = 0; i < 7; i++) {
    const a = rand(0, 6.28), r = rand(0.5, 3);
    const p = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.02, 14, 1, false, 0.3, Math.PI * 1.8), pad, 24 + Math.cos(a) * r * 1.3, 0.08, 38 + Math.sin(a) * r, { cast: false });
    p.rotation.y = rand(0, 6); B.addMesh(p);
    if (i % 3 === 0) B.addMesh(mesh(new THREE.IcosahedronGeometry(0.1, 0), mat('#ffc8e0', { roughness: 0.5 }), p.position.x, 0.14, p.position.z, { cast: false }));
  }
  const reed = mat('#6f9a3f', { roughness: 0.8 });
  for (let i = 0; i < 28; i++) {
    const a = rand(2.2, 3.6), x = 24 + Math.cos(a) * 4.6 * 1.3, z = 38 + Math.sin(a) * 4.4;
    const r = mesh(new THREE.CylinderGeometry(0.015, 0.03, rand(0.8, 1.4), 4), reed, x + rand(-0.3, 0.3), 0.5, z + rand(-0.3, 0.3), { cast: false });
    r.rotation.set(rand(-0.15, 0.15), 0, rand(-0.15, 0.15)); B.addMesh(r);
  }
  town.box(18.5, 29.5, 33.5, 42.5);

  buildGrass(town);
}

// Thousands of grass tufts in one instanced draw, swaying in the wind.
function buildGrass(town) {
  const blades = 5;
  const pos = [], col = [];
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + rand(-0.3, 0.3);
    const ox = Math.cos(a) * 0.06, oz = Math.sin(a) * 0.06;
    const lean = rand(0.05, 0.14);
    const h = rand(0.22, 0.38);
    const w = 0.035;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    // two triangles: base quad corners narrowing to a tip
    const tipx = ox + Math.cos(a) * lean, tipz = oz + Math.sin(a) * lean;
    pos.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, tipx, h, tipz);
    col.push(0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1.15, 1.15, 1.0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  // normals pointing up look much better on grass lit from above
  const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: true, side: THREE.DoubleSide });
  const uniforms = { uTime: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 ip = instanceMatrix * vec4(0.,0.,0.,1.);
      float sway = sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.25) * 0.5 + sin(uTime * 2.7 + ip.x * 0.9) * 0.2;
      transformed.x += sway * position.y * 0.35;
      transformed.z += sway * position.y * 0.15;`);
  };
  const N = 5200;
  const im = new THREE.InstancedMesh(geo, m, N);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let k = 0, tries = 0;
  const blocked = (x, z) => {
    if (Math.abs(x) < 7 || Math.abs(z) < 7) return true; // streets + sidewalks
    if (Math.hypot(x, z) < 10.5) return true;
    return town.colliders.some((c) => (c.minX !== undefined ? x > c.minX - 0.3 && x < c.maxX + 0.3 && z > c.minZ - 0.3 && z < c.maxZ + 0.3 : c.r < 2 && Math.hypot(x - c.x, z - c.z) < c.r * 0.6));
  };
  while (k < N && tries++ < N * 6) {
    // cluster tufts so the lawn reads as patchy, natural growth
    const x = rand(-49, 49), z = rand(-49, 49);
    if (blocked(x, z)) continue;
    const near = Math.sin(x * 0.45) * Math.cos(z * 0.38) + Math.sin(x * 0.13 + z * 0.17);
    if (near < -0.4 && Math.random() < 0.7) continue;
    dummy.position.set(x, 0, z);
    dummy.rotation.y = rand(0, Math.PI * 2);
    dummy.scale.setScalar(rand(0.7, 1.5));
    dummy.updateMatrix();
    im.setMatrixAt(k, dummy.matrix);
    tint.setHSL(0.27 + rand(-0.03, 0.04), 0.5, 0.42 + rand(-0.06, 0.08));
    im.setColorAt(k, tint);
    k++;
  }
  im.count = k;
  im.receiveShadow = true;
  im.castShadow = false;
  im.frustumCulled = false;
  town.scene.add(im);
  town.grassUniforms = uniforms;
}
