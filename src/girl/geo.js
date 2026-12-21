// Geometry helpers for the character: tapered hair locks, pleated and ruffled skirts,
// shapes bent around the body. All of these return plain BufferGeometry so they can be merged.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export { V };

// A tube that follows a smooth curve and tapers to a point: a lock of hair, a ribbon tail, a lash.
// radius(t) gives the radius along the curve (t = 0..1).
// squashTo: optional point; the tube is flattened along the direction away from it (hair lies flat on the head).
export function taperTube(points, { radius = (t) => 0.04 * (1 - t), radial = 8, tubular = 16, squashTo = null, squash = 0.45, closeEnd = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos = [], uv = [], idx = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3(), off = new THREE.Vector3(), out = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    curve.getPointAt(t, p);
    const r = Math.max(0.0005, radius(t));
    if (squashTo) out.subVectors(p, squashTo).normalize();
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      n.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
      off.copy(n).multiplyScalar(r);
      if (squashTo) off.addScaledVector(out, -off.dot(out) * (1 - squash));
      pos.push(p.x + off.x, p.y + off.y, p.z + off.z);
      uv.push(j / radial, 1 - t);
    }
  }
  for (let i = 0; i < tubular; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  if (closeEnd) {
    // a tiny cap at the tip so it never shows a hole
    curve.getPointAt(1, p);
    const c = pos.length / 3; pos.push(p.x, p.y, p.z); uv.push(0.5, 0);
    const base = tubular * (radial + 1);
    for (let j = 0; j < radial; j++) idx.push(base + j, c, base + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Lathe (turned shape) with optional pleats or ruffles pushed into the surface.
// pts: [[radius, y], ...] top to bottom. pleats: number of folds around. depth(t): fold depth along the profile (t = 0 top .. 1 hem).
// wave: vertical wobble of the hem (ruffles).
export function lathe(pts, { seg = 32, pleats = 0, depth = () => 0, wave = 0, phase = 0 } = {}) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  if (pleats) {
    const p = g.attributes.position;
    const y0 = pts[0][1], y1 = pts[pts.length - 1][1];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(x, z);
      const t = (y - y0) / (y1 - y0 || 1);
      const k = 1 + depth(t) * Math.cos(a * pleats + phase);
      p.setXYZ(i, x * k, y + wave * t * t * Math.sin(a * pleats + phase), z * k);
    }
    g.computeVertexNormals();
  }
  return g;
}

// Bend a flat geometry (made in the XY plane, facing +Z) around the Y axis at radius R:
// for tiaras, collars and bands that wrap around a head or body.
export function bendAroundY(g, R) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = x / R, r = R + z;
    p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
  }
  g.computeVertexNormals();
  return g;
}

// A torus with little bumps: scrunchies and gathered waistbands.
export function scrunchie(R, r, bumps = 14, amp = 0.25) {
  const g = new THREE.TorusGeometry(R, r, 10, 48);
  const p = g.attributes.position;
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.y, v.x);
    c.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    v.sub(c).multiplyScalar(1 + amp * Math.sin(a * bumps)).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function heartShape(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.9 * s);
  h.bezierCurveTo(-0.15 * s, -0.7 * s, -1 * s, -0.25 * s, -1 * s, 0.25 * s);
  h.bezierCurveTo(-1 * s, 0.75 * s, -0.35 * s, 0.95 * s, 0, 0.5 * s);
  h.bezierCurveTo(0.35 * s, 0.95 * s, 1 * s, 0.75 * s, 1 * s, 0.25 * s);
  h.bezierCurveTo(1 * s, -0.25 * s, 0.15 * s, -0.7 * s, 0, -0.9 * s);
  return h;
}

export function starShape(r = 1, inner = 0.45, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
    const rr = i % 2 ? r * inner : r;
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  return s;
}

// Rounded thin plate from a 2D shape (patches, appliqués, collar pieces).
export function plate(shape, depth = 0.01, bevel = 0.004) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}

export function merge(list) {
  // keep only shared attributes, then merge into one geometry (one draw call instead of many)
  for (const g of list) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  const mixed = list.some((g) => g.index) && list.some((g) => !g.index);
  const ready = mixed ? list.map((g) => (g.index ? g.toNonIndexed() : g)) : list;
  const m = mergeGeometries(ready, false);
  new Set([...list, ...ready]).forEach((g) => g.dispose());
  return m;
}

// Ribbon bow: two puffy loops, a knot and two tails ending in a V notch.
export function bowGeometry(size = 1) {
  const s = size;
  const parts = [];
  [-1, 1].forEach((side) => {
    const loop = new THREE.TorusGeometry(0.055 * s, 0.022 * s, 10, 22);
    loop.scale(1, 0.62, 0.55);
    loop.rotateZ(0.18 * side);
    loop.translate(0.06 * s * side, 0.006 * s, 0);
    parts.push(loop);
    const tail = taperTube([V(0.01 * side * s, -0.01 * s, 0), V(0.03 * side * s, -0.05 * s, 0.006 * s), V(0.045 * side * s, -0.1 * s, 0)], {
      radius: (t) => 0.02 * s * (1 - t * 0.2), radial: 8, tubular: 8, squashTo: V(0.03 * side * s, -0.05 * s, -1), squash: 0.25,
    });
    parts.push(tail);
  });
  const knot = new THREE.SphereGeometry(0.026 * s, 14, 10); knot.scale(1, 1.1, 0.8);
  parts.push(knot);
  return merge(parts);
}
