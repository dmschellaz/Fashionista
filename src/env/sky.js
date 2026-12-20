// Daytime sky: atmospheric gradient with sun glow, billboard cumulus clouds,
// and an image-based-lighting environment baked from that sky so glass,
// paint and water reflect the real sky instead of a grey studio.
import * as THREE from 'three';
import { cloudTex, sr } from './textures.js';

const VERT = `varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); gl_Position.z = gl_Position.w; }`;
const FRAG = `uniform vec3 zenith; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;
void main(){
  vec3 d = normalize(vP - cameraPosition);
  float y = d.y;
  float t = pow(clamp(y, 0., 1.), 0.45);
  vec3 c = mix(horizon, zenith, t);
  // warm haze band just above the horizon
  c = mix(c, horizon * vec3(1.04, 1.0, 0.98), exp(-abs(y) * 18.) * 0.6);
  if (y < 0.) c = mix(horizon, ground, smoothstep(0., -0.25, y));
  float s = max(dot(d, normalize(sunDir)), 0.);
  c += sunCol * (pow(s, 900.) * 6. + pow(s, 40.) * 0.25 + pow(s, 6.) * 0.12);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const SKY = { zenith: '#3f8fe8', horizon: '#d9ecfb', ground: '#9fbf8f', sun: '#fff1d6' };

export function daySky(sunDir, colors = SKY) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      zenith: { value: new THREE.Color(colors.zenith) }, horizon: { value: new THREE.Color(colors.horizon) }, ground: { value: new THREE.Color(colors.ground) },
      sunDir: { value: sunDir.clone() }, sunCol: { value: new THREE.Color(colors.sun) },
    },
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(450, 40, 20), m);
  s.renderOrder = -1;
  s.frustumCulled = false;
  return s;
}

// Billboard clouds drifting slowly across the sky.
export function makeClouds(scene, n = 18) {
  const tex = cloudTex();
  const clouds = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: sr(0.75, 1), color: '#ffffff' });
    const s = new THREE.Sprite(m);
    const a = sr(0, Math.PI * 2), r = sr(120, 300);
    const sc = sr(45, 95);
    s.scale.set(sc, sc * 0.5, 1);
    s.position.set(Math.cos(a) * r, sr(55, 110), Math.sin(a) * r);
    s.userData.v = sr(0.6, 1.6);
    s.renderOrder = -1;
    scene.add(s);
    clouds.push(s);
  }
  return (dt) => {
    for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 320) c.position.x = -320; }
  };
}

// Bake an environment map from the sky (plus a soft green ground) for reflections.
export function skyEnvironment(renderer, sunDir, colors = SKY) {
  const scene = new THREE.Scene();
  const sky = daySky(sunDir, { ...colors, sun: '#ffe6b0' });
  sky.material = sky.material.clone();
  sky.material.fragmentShader = sky.material.fragmentShader.replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
  sky.scale.setScalar(0.1);
  scene.add(sky);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 24), new THREE.MeshBasicMaterial({ color: '#8fb07f' }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -3; scene.add(ground);
  // a ring of soft building blocks on the horizon so windows reflect a city
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, h = sr(3, 9);
    const b = new THREE.Mesh(new THREE.BoxGeometry(5, h, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(sr(0.55, 0.95), 0.25, sr(0.6, 0.78)) }));
    b.position.set(Math.cos(a) * 30, -3 + h / 2, Math.sin(a) * 30); b.lookAt(0, b.position.y, 0); scene.add(b);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.02, 0.1, 100);
  pm.dispose();
  return rt.texture;
}
