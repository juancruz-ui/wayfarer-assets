// CURVA · escena three.js: un Fitito por la costa de Mar del Plata, 12 etapas conmutables.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { hook, QUAD_VS, AO_FS, AOBLUR_FS, COMP_FS, MBLUR_FS, FINAL_FS, NOISE } from './shaders.js';
import { makeFitito, makeBoxCar } from './car.js';

const CFG = Object.assign({ W: 1080, H: 1920, v: 26, tHit: 46, scale: 1 }, window.CFG || {});
const W = Math.round(CFG.W * CFG.scale), H = Math.round(CFG.H * CFG.scale);
const V = CFG.v, RC = 70, SC = V * CFG.tHit - 29, SEA = -15;
const lerp = (a, b, t) => a + (b - a) * t, sat = (x) => Math.min(1, Math.max(0, x));
const ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function rnd(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; const h = (a, b) => rnd(a * 57 + b * 131.3);
  const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), w); }

// ---------- ruta ----------
function X(s) { let x = 4 * Math.sin(s / 150) + 2.5 * Math.sin(s / 67 + 1); if (s > SC) { const d = s - SC; x -= d * d / (2 * RC); } return x; }
function frameAt(s) { const dx = (X(s + 0.5) - X(s - 0.5)); const n = 1 / Math.hypot(1, dx); return { T: new THREE.Vector3(dx * n, 0, -n), R: new THREE.Vector3(n, 0, dx * n) }; }
function P(s, u, y = 0) { const f = frameAt(s); return new THREE.Vector3(X(s) + f.R.x * u, y, -s + f.R.z * u); }
const S0 = -60, S1 = SC + 150, DS = 2;

// ---------- renderer ----------
const gl = document.createElement('canvas'); gl.width = W; gl.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); const root = new THREE.Group(); scene.add(root);
const camera = new THREE.PerspectiveCamera(54, W / H, 0.3, 4000);

const U = { uNoise: { value: 0 }, uBump: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uRefl: { value: 0 }, uMark: { value: 1 }, tRefl: { value: null }, uRes: { value: new THREE.Vector2(W, H) } };
const M = (color, kind = 0, extra = {}) => hook(new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 1 }, extra)), kind, U);
const noRefl = []; // se ocultan en la pasada de reflejo

// ---------- cielo ----------
const skyU = { uNoise: U.uNoise, uSun: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.3, 0.9, 0.2).normalize() }, uTime: U.uTime, uHdr: { value: 1 } };
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `precision highp float; varying vec3 vD; uniform float uNoise,uSun,uTime,uHdr; uniform vec3 uSunDir; ${NOISE}
  void main(){ vec3 d=normalize(vD); float mu=max(dot(d,uSunDir),0.); float y=max(d.y,0.);
    vec3 flat_=vec3(.36,.56,.90); float disc=step(.9985,mu); vec3 c0=mix(flat_,vec3(1.,.9,.35),disc);
    vec3 day=mix(vec3(.62,.78,.95),vec3(.13,.32,.72),pow(y,.55)); vec2 cu=d.xz/(d.y+.12)*1.2+uTime*.004; float cl=smoothstep(.5,.78,fbm(cu))*smoothstep(.02,.2,d.y);
    day=mix(day,vec3(1.),cl*.85); day+=vec3(1.,.95,.8)*(step(.9992,mu)*6.+pow(mu,300.)*1.5);
    vec3 hor=mix(vec3(.95,.46,.20),vec3(.62,.30,.30),sat(1.-mu*.9)); vec3 zen=vec3(.10,.14,.34);
    vec3 sr=mix(hor,zen,pow(y,.42)); sr=mix(sr,vec3(.9,.5,.5),cl*.55*(1.-y)); float cl2=smoothstep(.45,.8,fbm(cu*.7+4.))*smoothstep(.02,.25,d.y); sr=mix(sr,vec3(.85,.42,.30)*(0.4+mu),cl2*.6);
    sr+=vec3(1.,.62,.32)*(pow(mu,14.)*.22+pow(mu,600.)*1.2)+vec3(1.,.9,.75)*smoothstep(.9989,.9996,mu)*40.*uHdr;
    vec3 c=mix(mix(c0,day,uNoise),sr,uSun); gl_FragColor=vec4(c,1.); }
  float sat(float x){return clamp(x,0.,1.);}`.replace('void main(){ vec3 d', 'float sat(float x){return clamp(x,0.,1.);}\nvoid main(){ vec3 d').replace(/\n\s*float sat\(float x\)\{return clamp\(x,0\.,1\.\);\}`?$/, '') });
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat); sky.frustumCulled = false; root.add(sky);

// ---------- luces ----------
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f80, 1.0); root.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2); root.add(sun); root.add(sun.target);
sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 320 }); sun.shadow.camera.updateProjectionMatrix();
const SUN_DAY = new THREE.Vector3(0.35, 1, 0.25).normalize(), SUN_LOW = new THREE.Vector3(0.21, 0.17, -0.96).normalize();

// ---------- terreno ----------
function ribbon(us, yfn, mat, opts = {}) {
  const pos = [], rd = [], idx = []; const n = us.length; let r = 0;
  for (let s = S0; s <= S1; s += DS, r++) { for (const u of us) { const p = P(s, u, yfn(u, s)); pos.push(p.x, p.y, p.z); rd.push(u, s); } }
  for (let i = 0; i < r - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('rd', new THREE.Float32BufferAttribute(rd, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!opts.cast; m.frustumCulled = false; root.add(m); return m;
}
const roadMat = M(0x9a9da2, 1); const road = ribbon([-4.2, -2.1, 0, 2.1, 4.2], () => 0, roadMat); noRefl.push(road);
const veredaMat = M(0xc9c6bf, 5);
noRefl.push(ribbon([4.2, 4.22, 6.9], (u) => (u > 4.21 ? 0.14 : 0), veredaMat));
ribbon([-6.4, -4.22, -4.2], (u) => (u < -4.21 ? 0.14 : 0), veredaMat);
const rockMat = M(0xc7a77a, 2);
const yR = (u, s) => { if (u <= 6.9) return 0.14; const k = ss(6.9, 13.5, u); return 0.14 - 15.6 * Math.pow(k, 0.8) + (k > 0 && k < 1 ? (vn(s * 0.11, u * 0.6) - 0.5) * 2.6 * Math.sin(k * 3.1416) : 0) - (u > 14 ? (u - 14) * 0.25 : 0); };
noRefl.push(ribbon([6.9, 7.4, 8.1, 9, 10, 11, 12.2, 13.5, 20, 45], yR, rockMat, { cast: true }));
const yL = (u, s) => { const a = -u - 6.9; if (a <= 0) return 1.15; return 1.15 + 12 * ss(0, 34, a) + (vn(s * 0.03, a * 0.08) - 0.4) * 5 * ss(4, 30, a) + vn(s * 0.2, a * 0.3) * 0.6 * ss(0, 6, a); };
const grassMat = M(0x5cae45, 3);
ribbon([-6.9, -8, -10, -13, -17, -22, -28, -35, -44, -60, -90, -150].reverse(), yL, grassMat, { cast: true });
// murete de piedra Mar del Plata
ribbon([-6.9, -6.9, -6.45, -6.45], (u, s) => 0, rockMat).visible = false;
{ const pos = [], idx = []; let r = 0; for (let s = S0; s <= S1; s += DS, r++) { for (const [u, y] of [[-6.4, 0.14], [-6.4, 1.2], [-6.95, 1.2]]) { const p = P(s, u, y); pos.push(p.x, p.y, p.z); } }
  for (let i = 0; i < r - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 1, c = a + 3, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, M(0xc7a77a, 2, { side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); }
// mar
const seaMat = M(0x2f86e6, 4, { roughness: 0.85 });
const sea = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2), seaMat); sea.position.y = SEA; sea.receiveShadow = false; sea.frustumCulled = false; root.add(sea); noRefl.push(sea);

// ---------- baranda de la costa ----------
const concrete = M(0xf1efe8, 0, { roughness: 0.9 });
const NB = Math.floor((S1 - S0) / 2.5); const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 1.05, 0.2), concrete, NB); const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 2.5), concrete, NB * 2);
const dm = new THREE.Object3D(); const barS = [];
for (let i = 0; i < NB; i++) { const s = S0 + i * 2.5; barS.push(s); const p = P(s, 6.3, 0.66); const f = frameAt(s + 1.25); dm.position.copy(p); dm.rotation.set(0, Math.atan2(-f.T.x, -f.T.z), 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); posts.setMatrixAt(i, dm.matrix);
  for (let k = 0; k < 2; k++) { const q = P(s + 1.25, 6.3, k ? 1.08 : 0.62); dm.position.copy(q); dm.updateMatrix(); rails.setMatrixAt(i * 2 + k, dm.matrix); } }
posts.castShadow = rails.castShadow = true; posts.frustumCulled = rails.frustumCulled = false; root.add(posts, rails);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0); const barSaved = [];
function setBarGap(on) { for (let i = 0; i < NB; i++) { if (barS[i] > SC + 20 && barS[i] < SC + 33) { if (!barSaved[i]) { barSaved[i] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]; posts.getMatrixAt(i, barSaved[i][0]); rails.getMatrixAt(i * 2, barSaved[i][1]); rails.getMatrixAt(i * 2 + 1, barSaved[i][2]); }
      posts.setMatrixAt(i, on ? ZERO : barSaved[i][0]); rails.setMatrixAt(i * 2, on ? ZERO : barSaved[i][1]); rails.setMatrixAt(i * 2 + 1, on ? ZERO : barSaved[i][2]); } } posts.instanceMatrix.needsUpdate = rails.instanceMatrix.needsUpdate = true; }

// ---------- postes, pinos, chalets, arbustos ----------
const wood = M(0x6b4a2f, 0); const NP = Math.floor((S1 - S0) / 38);
const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.14, 8, 8).translate(0, 4, 0), wood, NP), arms = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), wood, NP);
const wirePos = [];
for (let i = 0; i < NP; i++) { const s = S0 + i * 38 + 7; const p = P(s, -5.4, 0.14); dm.position.copy(p); dm.rotation.set(0, Math.atan2(-frameAt(s).T.x, -frameAt(s).T.z), 0); dm.updateMatrix(); poles.setMatrixAt(i, dm.matrix); dm.position.y = 7.5; dm.updateMatrix(); arms.setMatrixAt(i, dm.matrix);
  for (const uo of [-0.8, 0, 0.8]) for (let k = 0; k < 8; k++) { for (const kk of [k, k + 1]) { const f = kk / 8; const q = P(s + 38 * f, -5.4 + uo, 7.55 - 1.1 * Math.sin(f * Math.PI)); wirePos.push(q.x, q.y, q.z); } } }
poles.castShadow = arms.castShadow = true; poles.frustumCulled = arms.frustumCulled = false; root.add(poles, arms);
{ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wirePos, 3)); const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x15110e })); l.frustumCulled = false; root.add(l); }
const pineMat = M(0x2f8f3a, 0), trunkMat = M(0x5b3f29, 0);
const NT = 260; const pineGeo = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
const pines = new THREE.InstancedMesh(pineGeo, pineMat, NT * 3), trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 3, 6).translate(0, 1.5, 0), trunkMat, NT);
for (let i = 0; i < NT; i++) { const s = S0 + (S1 - S0) * rnd(i * 3.1), u = -(11 + rnd(i * 7.7) * 70); const y = yL(u, s); const p = P(s, u, y - 0.3); const sc = 0.8 + rnd(i * 1.3) * 0.9;
  dm.rotation.set(0, rnd(i) * 6, 0); dm.position.copy(p); dm.scale.setScalar(sc); dm.updateMatrix(); trunks.setMatrixAt(i, dm.matrix);
  for (let k = 0; k < 3; k++) { dm.position.set(p.x, p.y + (2.2 + k * 1.7) * sc, p.z); dm.scale.set((2.6 - k * 0.6) * sc, 3.0 * sc, (2.6 - k * 0.6) * sc); dm.updateMatrix(); pines.setMatrixAt(i * 3 + k, dm.matrix); } }
pines.castShadow = trunks.castShadow = true; pines.frustumCulled = trunks.frustumCulled = false; root.add(pines, trunks);
// chalets marplatenses: base de piedra, revoque blanco, techo de tejas
const NC = 34; const chBase = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 2.2, 7).translate(0, 1.1, 0), rockMat, NC), chWall = new THREE.InstancedMesh(new THREE.BoxGeometry(8.6, 3.2, 6.6).translate(0, 3.8, 0), M(0xf3efe4, 0), NC), chRoof = new THREE.InstancedMesh(new THREE.ConeGeometry(7.2, 3.6, 4, 1).rotateY(Math.PI / 4).translate(0, 7.2, 0), M(0xb5482c, 0), NC);
for (let i = 0; i < NC; i++) { const s = S0 + 40 + i * ((S1 - S0 - 60) / NC) + rnd(i * 9) * 12, u = -(34 + rnd(i * 5) * 26); const p = P(s, u, yL(u, s) - 0.5); dm.position.copy(p); dm.rotation.set(0, rnd(i * 2) * 0.8, 0); dm.scale.setScalar(0.9 + rnd(i * 4) * 0.5); dm.updateMatrix(); for (const m of [chBase, chWall, chRoof]) m.setMatrixAt(i, dm.matrix); }
for (const m of [chBase, chWall, chRoof]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); }
// arbustos (tamariscos) — aparecen con la malla densa
const bushGeo = new THREE.IcosahedronGeometry(1, 2); { const p = bushGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * vn(p.getX(i) * 3 + 5, p.getY(i) * 3 + p.getZ(i) * 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); } bushGeo.computeVertexNormals(); }
const NBU = 420; const bushes = new THREE.InstancedMesh(bushGeo, M(0x2c5a24, 3), NBU);
for (let i = 0; i < NBU; i++) { const s = S0 + (S1 - S0) * rnd(i * 2.3 + 1); const near = rnd(i * 5.1) < 0.6; const u = near ? -(7.3 + rnd(i * 3.3) * 4) : (7.0 + rnd(i * 3.3) * 1.2); const p = P(s, u, near ? yL(u, s) : yR(u, s)); dm.position.copy(p); dm.rotation.set(0, rnd(i) * 6, 0); const sc = 0.6 + rnd(i * 8.8) * 1.1; dm.scale.set(sc * 1.3, sc, sc * 1.3); dm.updateMatrix(); bushes.setMatrixAt(i, dm.matrix); }
bushes.castShadow = bushes.receiveShadow = true; bushes.frustumCulled = false; root.add(bushes);

// ---------- fondo: la bahía, los edificios y el faro ----------
const far = new THREE.Group(); root.add(far);
{ const bm = M(0xffffff, 6); const NBg = 64; const b = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), bm, NBg); const col = new THREE.Color(); const pal = [0xe9e4da, 0xd9c9b2, 0xcfd6dc, 0xe6d3c0, 0xbfc7cf, 0xf2ede2, 0xd0b9a0];
  for (let i = 0; i < NBg; i++) { const a = i / (NBg - 1); const ang = lerp(-1.25, 0.16, a) + (rnd(i) - 0.5) * 0.03; const r = 1250 + rnd(i * 3) * 260; const h = 45 + Math.pow(rnd(i * 7), 1.6) * 120 * (0.5 + 0.9 * Math.sin(a * 3.1)); dm.position.set(Math.sin(ang) * r, 4, -Math.cos(ang) * r); dm.rotation.set(0, -ang + 0.785, 0); dm.scale.set(24 + rnd(i * 2) * 22, h, 24 + rnd(i * 4) * 16); dm.updateMatrix(); b.setMatrixAt(i, dm.matrix); b.setColorAt(i, col.setHex(pal[i % pal.length])); }
  b.frustumCulled = false; far.add(b);
  const land = new THREE.Mesh(new THREE.RingGeometry(1150, 2600, 48, 1, Math.PI / 2 - 0.5, 2.1).rotateX(-Math.PI / 2), rockMat); land.position.y = 4; far.add(land);
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(1150, 1150, 22, 48, 1, true, Math.PI - 0.5 - 1.6 + 0 , 2.1), rockMat); cliff.position.y = -6; cliff.material = rockMat; far.add(cliff);
  // faro de Punta Mogotes: torre blanca con franjas rojas
  const faro = new THREE.Group(); const wh = M(0xf5f2ea, 0), rdm = M(0xc0392b, 0);
  for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(4.2 - k * 0.42, 4.7 - k * 0.42, 9, 14).translate(0, 4.5 + k * 9, 0), k % 2 ? rdm : wh); faro.add(m); }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 4, 12).translate(0, 47, 0), M(0x2a2a2a, 0)); const cap = new THREE.Mesh(new THREE.ConeGeometry(3, 3, 12).translate(0, 50.5, 0), rdm); faro.add(top, cap);
  const lampM = new THREE.MeshBasicMaterial({ color: 0xfff2c0 }); const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8).translate(0, 47, 0), lampM); faro.add(lamp); far.userData.lamp = lampM;
  faro.position.set(Math.sin(0.235) * 1190, 4, -Math.cos(0.235) * 1190); faro.scale.setScalar(1.5); far.add(faro); }

// ---------- lobos marinos (el monumento) ----------
function lobo(detail) { const g = new THREE.Group(); const st = M(0x8d8676, 2);
  const ped = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 3.4).translate(0, 0.8, 0), st); g.add(ped);
  if (!detail) { g.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 2.4).translate(0, 2.15, 0.2), st), new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8).translate(0, 3.1, -0.8), st)); }
  else { const body = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), st); body.scale.set(0.75, 0.7, 1.55); body.position.set(0, 2.2, 0.35); body.rotation.x = 0.25;
    const chest = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), st); chest.scale.set(0.62, 1.05, 0.66); chest.position.set(0, 2.85, -0.75); chest.rotation.x = -0.35;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), st); head.scale.set(1, 1, 1.35); head.position.set(0, 3.95, -1.2); head.rotation.x = -0.5;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), st), fr = fl.clone(); fl.scale.set(0.3, 0.9, 0.5); fl.position.set(-0.62, 2.0, -0.7); fl.rotation.z = 0.5; fr.scale.copy(fl.scale); fr.position.set(0.62, 2.0, -0.7); fr.rotation.z = -0.5;
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), st); tail.scale.set(0.9, 0.25, 0.9); tail.position.set(0, 1.75, 1.9); g.add(body, chest, head, fl, fr, tail); }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); return g; }
const lobosLo = new THREE.Group(), lobosHi = new THREE.Group(); root.add(lobosLo, lobosHi);
for (let s = 230; s < SC - 40; s += 310) for (const [grp, d] of [[lobosLo, 0], [lobosHi, 1]]) for (const ds of [0, 9]) { const l = lobo(d); const p = P(s + ds, -5.2, 0.14); l.position.copy(p); l.rotation.y = Math.atan2(-frameAt(s).T.x, -frameAt(s).T.z) + Math.PI + 0.5; l.scale.setScalar(0.62); grp.add(l); }

// ---------- autos ----------
const COLORS = [0x2f8fe8, 0xf2c81e, 0x9a3fd0, 0x2fc65a, 0xf0802a];
const HICOL = [0x66b7d8, 0xe2b43a, 0x7a3f9e, 0x2f7d4f, 0xd6682c];
const LANES = [[0, 0, 0, 0, 0], [-2.4, 21, 5, 0.31, 0.3], [-2.4, 46, 6, 0.23, 2.1], [2.4, 33, 7, 0.27, 4.0], [2.4, 62, 5, 0.19, 1.2]]; // u, s0, amp, w, fase
const cars = COLORS.map((c, i) => { const lo = makeBoxCar(c), hi = makeFitito(HICOL[i]); const g = new THREE.Group(); g.add(lo.group, hi.group); root.add(g); return { g, lo, hi, i }; });
const flameU = { uTime: U.uTime, uHdr: { value: 1 } };
const flameMat = new THREE.ShaderMaterial({ uniforms: flameU, transparent: false, side: THREE.DoubleSide,
  vertexShader: `varying float vK; uniform float uTime; void main(){ vK=uv.y; vec3 p=position; float w=sin(uTime*47.+position.x*31.)*.5+.5; p.z*=.85+.3*w; p.xy*=1.+.12*sin(uTime*63.+p.z*9.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
  fragmentShader: `precision highp float; varying float vK; uniform float uHdr; void main(){ vec3 flatc=mix(vec3(1.,.83,.2),vec3(1.,.36,.03),step(.45,vK)); vec3 hdr=mix(vec3(1.,.9,.7)*7.,vec3(1.,.30,.03)*2.6,smoothstep(.05,.8,vK)); gl_FragColor=vec4(mix(flatc,hdr,uHdr),1.); }` });
const flameGeo = new THREE.ConeGeometry(0.075, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
const flames = []; for (const sgn of [1, -1]) { const f = new THREE.Mesh(flameGeo, flameMat); f.position.set(sgn * 0.2 * 1.13, 0.27 * 1.13, 1.78 * 1.13); cars[0].g.add(f); flames.push(f); }
const nitro = new THREE.PointLight(0xff7a2a, 0, 9, 1.8); nitro.position.set(0, 0.5, 2.7); cars[0].g.add(nitro);

// ---------- humo / polvo ----------
const NPAR = 16, NSM = cars.length * NPAR; const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), NSM); puffs.frustumCulled = false; root.add(puffs); noRefl.push(puffs);
const dustGeo = new THREE.InstancedBufferGeometry(); dustGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); dustGeo.setIndex([0, 1, 2, 0, 2, 3]);
const dOff = new THREE.InstancedBufferAttribute(new Float32Array(NSM * 4 + 160), 4), dA = new THREE.InstancedBufferAttribute(new Float32Array(NSM + 40), 1); dustGeo.setAttribute('off', dOff); dustGeo.setAttribute('al', dA);
const dustU = { uCol: { value: new THREE.Color(1, 1, 1) } };
const dust = new THREE.Mesh(dustGeo, new THREE.ShaderMaterial({ uniforms: dustU, transparent: true, depthWrite: false,
  vertexShader: `attribute vec4 off; attribute float al; varying vec2 vP; varying float vA; void main(){ vP=position.xy; vA=al; vec4 mv=modelViewMatrix*vec4(off.xyz,1.); mv.xy+=position.xy*off.w; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `precision highp float; varying vec2 vP; varying float vA; uniform vec3 uCol; void main(){ float r=length(vP); float a=smoothstep(1.,.15,r)*vA; gl_FragColor=vec4(uCol,a); }` })); dust.frustumCulled = false; root.add(dust); noRefl.push(dust);

// ---------- escombros y chispas del choque ----------
const NDEB = 16; const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 1), concrete, NDEB); debris.frustumCulled = false; debris.castShadow = true; root.add(debris);
const NSPK = 46; const sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.75, 0.35) }); const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.03, 0.5), sparkMat, NSPK); sparks.frustumCulled = false; root.add(sparks);

// ---------- tiempo y movimiento ----------
const tHit = CFG.tHit; const SLOW = 0.34, TFLY = 2 / V, FALL = 2.2;
function tau(t) { if (t <= tHit) return t; const d = t - tHit; const a = Math.min(d, 0.25); let x = tHit + a - (1 - SLOW) * a * a / 0.5; if (d > 0.25) { const hold = (FALL + TFLY - 0.35) / SLOW; const e = Math.min(d - 0.25, hold); x += e * SLOW; if (d - 0.25 > hold) x += (d - 0.25 - hold); } return x; }
const hitP = P(SC, 0), hitF = frameAt(SC), tauFly = tHit + TFLY, VY0 = 3.2;
function carPose(i, ta) {
  const [u, s0, amp, w, ph] = LANES[i]; const o = { pos: new THREE.Vector3(), T: null, roll: 0, pitch: 0, air: 0, sunk: false, s: 0 };
  if (i === 0 && ta * V > SC) { const d = ta * V - SC; o.T = hitF.T; o.pos.copy(hitP).addScaledVector(hitF.T, d); o.s = SC + d;
    if (ta > tauFly) { const dt = ta - tauFly; o.air = dt; o.pos.y = VY0 * dt - 4.9 * dt * dt + 0.14 * sat(dt * 4); o.roll = dt * 2.6; o.pitch = -0.1 - dt * 0.22; if (o.pos.y < SEA + 0.3) o.sunk = true; }
    else if (d > 27) o.pos.y = 0.14; return o; }
  const s = ta * V + s0 + amp * Math.sin(ta * w + ph); const f = frameAt(s); o.pos.copy(P(s, u)); o.T = f.T; o.s = s; return o;
}
const splashT = (() => { let dt = 0; while (VY0 * dt - 4.9 * dt * dt > SEA + 0.3) dt += 0.005; return tauFly + dt; })();

// ---------- post ----------
const rtOpt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
const rtScene = new THREE.WebGLRenderTarget(W, H, { ...rtOpt, depthBuffer: true }); rtScene.depthTexture = new THREE.DepthTexture(W, H); rtScene.depthTexture.type = THREE.UnsignedIntType;
const rtRefl = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { ...rtOpt, depthBuffer: true }); U.tRefl.value = rtRefl.texture;
const rtAO = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { depthBuffer: false }), rtAO2 = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { depthBuffer: false });
const rtA = new THREE.WebGLRenderTarget(W, H, rtOpt), rtB = new THREE.WebGLRenderTarget(W, H, rtOpt);
const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qgeo = new THREE.PlaneGeometry(2, 2);
function pass(fs, uniforms) { const m = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false }); const mesh = new THREE.Mesh(qgeo, m); mesh.frustumCulled = false; return { m, mesh, u: uniforms }; }
function run(p, target) { renderer.setRenderTarget(target); renderer.render(p.mesh, qcam); }
const pAO = pass(AO_FS, { tDepth: { value: rtScene.depthTexture }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2(W >> 1, H >> 1) }, uRadius: { value: 0.9 } });
const pAOB = pass(AOBLUR_FS, { tAO: { value: rtAO.texture }, tDepth: { value: rtScene.depthTexture }, uRes: { value: new THREE.Vector2(W >> 1, H >> 1) } });
const pComp = pass(COMP_FS, { tColor: { value: rtScene.texture }, tDepth: { value: rtScene.depthTexture }, tAO: { value: rtAO2.texture }, uProjInv: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() }, uSunDir: { value: SUN_LOW }, uSunCol: { value: new THREE.Color(1.0, 0.56, 0.30).multiplyScalar(1.5) }, uFogCol: { value: new THREE.Color(0.62, 0.50, 0.55) }, uSunUV: { value: new THREE.Vector2() }, uAO: { value: 0 }, uFog: { value: 0 }, uTime: U.uTime, uSeaY: { value: SEA }, uSunVis: { value: 1 } });
const pMB = pass(MBLUR_FS, { tColor: { value: rtA.texture }, uCenter: { value: new THREE.Vector2(0.5, 0.6) }, uCar: { value: new THREE.Vector2(0.5, 0.35) }, uAmt: { value: 0.16 }, uAspect: { value: W / H } });
const pFin = pass(FINAL_FS, { tColor: { value: null }, uAces: { value: 0 }, uExpo: { value: 1 }, uTime: U.uTime, uGrade: { value: 0 } });
const bloom = new UnrealBloomPass(new THREE.Vector2(W >> 1, H >> 1), 0.32, 0.6, 1.7);

// entorno para reflejos (PMREM del cielo)
const pm = new THREE.PMREMGenerator(renderer); const envs = {};
function buildEnv(key, noise, sunrise) { const sc = new THREE.Scene(); const m = skyMat.clone(); m.uniforms = { uNoise: { value: noise }, uSun: { value: sunrise }, uSunDir: { value: sunrise ? SUN_LOW : SUN_DAY }, uTime: { value: 0 }, uHdr: { value: 0.25 } }; sc.add(new THREE.Mesh(sky.geometry, m)); envs[key] = pm.fromScene(sc, 0, 1, 5000).texture; }
buildEnv('day', 1, 0); buildEnv('sun', 1, 1);

// ---------- etapas ----------
let curStage = -1;
function setStage(n) {
  if (n === curStage) return; curStage = n;
  U.uNoise.value = n >= 1 ? 1 : 0; U.uBump.value = n >= 2 ? 1 : 0; U.uWet.value = n >= 3 ? 1 : 0; U.uRefl.value = n >= 8 ? 1 : 0;
  const low = n >= 5; skyU.uSun.value = low ? 1 : 0; skyU.uSunDir.value = low ? SUN_LOW : SUN_DAY;
  scene.environment = n >= 3 ? (low ? envs.sun : envs.day) : null; scene.environmentIntensity = low ? 0.75 : 0.5;
  hemi.color.setRGB(...(low ? [0.55, 0.50, 0.72] : [1, 1, 1])); hemi.groundColor.setRGB(...(low ? [0.34, 0.24, 0.2] : [0.5, 0.52, 0.46])); hemi.intensity = low ? 0.55 : (n >= 3 ? 0.7 : 1.05);
  sun.color.setRGB(...(low ? [1, 0.60, 0.34] : [1, 1, 1])); sun.intensity = low ? 5.2 : 2.1; sun.castShadow = low; sun.userData.dir = low ? SUN_LOW : SUN_DAY;
  const hi = n >= 6; for (const c of cars) { c.lo.group.visible = !hi; c.hi.group.visible = hi; const p = c.hi.paint; const cc = n >= 7; if ((p.clearcoat > 0) !== cc) { p.clearcoat = cc ? 1 : 0; p.clearcoatRoughness = 0.035; p.roughness = cc ? 0.42 : 0.62; p.envMapIntensity = cc ? 1.35 : 0.6; p.needsUpdate = true; } }
  bushes.visible = hi; lobosHi.visible = hi; lobosLo.visible = !hi; puffs.visible = !hi; dust.visible = hi;
  pComp.u.uAO.value = n >= 4 ? 1 : 0; pComp.u.uFog.value = n >= 9 ? 1 : 0;
  const em = n >= 11; flameU.uHdr.value = em ? 1 : 0; nitro.intensity = em ? 7 : 0; far.userData.lamp.color.setRGB(...(em ? [14, 11, 6] : [1, 0.95, 0.75]));
  for (const c of cars) c.hi.group.traverse((o) => { if (o.isMesh && o.material.emissive && o.material.emissiveIntensity !== undefined && o.material.userData.e0 === undefined) o.material.userData.e0 = o.material.emissiveIntensity; });
  cars[0].hi.group.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && o.material.userData.e0 !== undefined) o.material.emissiveIntensity = o.material.userData.e0 * (em ? 9 : 1); });
  pFin.u.uAces.value = n >= 12 ? 1 : 0; pFin.u.uGrade.value = n >= 12 ? 1 : 0; pFin.u.uExpo.value = n >= 12 ? 1 : (low ? 0.92 : 1);
}

// ---------- un cuadro ----------
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), AX = new THREE.Vector3(0, 0, 1), AXX = new THREE.Vector3(1, 0, 0);
const info = {};
function update(t) {
  const ta = tau(t); U.uTime.value = ta;
  const poses = cars.map((c) => carPose(c.i, ta));
  cars.forEach((c, k) => { const p = poses[k]; c.g.position.copy(p.pos); c.g.position.y += 0.012 * Math.sin(ta * 19 + k * 2); c.g.rotation.set(0, Math.atan2(-p.T.x, -p.T.z), 0);
    if (p.air) { c.g.rotateX(p.pitch); c.g.rotateZ(p.roll); } c.g.visible = !p.sunk; for (const w of c.hi.wheels) w.rotation.x = -ta * V / 0.31; });
  const me = poses[0]; const fly = t > tHit;
  // cámara de persecución; en el salto se queda en el borde mirando caer el auto
  const dist = 7.6 + 1.3 * Math.sin(t * 0.23), hgt = 2.9 + 0.5 * Math.sin(t * 0.31 + 1), side = 1.5 * Math.sin(t * 0.17 + 2);
  const chase = (pose) => { const R = new THREE.Vector3(-pose.T.z, 0, pose.T.x); return pose.pos.clone().addScaledVector(pose.T, -dist).addScaledVector(R, side).setY(hgt); };
  if (!fly) { camera.position.copy(chase(me)); camera.lookAt(tmpV.copy(me.pos).addScaledVector(me.T, 7).setY(1.25)); }
  else { const c0 = chase(carPose(0, tHit)); const k = ss(0, 2.6, t - tHit); const edge = hitP.clone().addScaledVector(hitF.T, 30).addScaledVector(hitF.R, -2.5).setY(5.2);
    camera.position.lerpVectors(c0, edge, k); const look = me.sunk ? carPose(0, splashT).pos : me.pos; camera.lookAt(tmpV.copy(look).setY(Math.max(look.y, SEA) + 0.6)); camera.rotateZ(-0.12 * k); }
  const fov = fly ? lerp(54, 33, ss(0.2, 2.8, t - tHit)) : 54; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); sky.position.set(camera.position.x, 0, camera.position.z);
  far.position.set(me.pos.x * 0.0 + X(Math.min(ta * V, SC)), 0, -Math.min(ta * V, SC));
  sea.position.set(camera.position.x, SEA, camera.position.z);
  const sd = sun.userData.dir || SUN_DAY; sun.target.position.copy(me.pos); sun.position.copy(me.pos).addScaledVector(sd, 150); sun.target.updateMatrixWorld();
  // humo: partículas sin estado (posición = donde estaba el auto cuando nacieron)
  const life = 1.25; let n = 0; const lowSun = curStage >= 5; dustU.uCol.value.setRGB(...(lowSun ? [1.0, 0.72, 0.58] : [0.9, 0.9, 0.9]));
  cars.forEach((c, k) => { for (let i = 0; i < NPAR; i++, n++) { const ph = (ta + i * life / NPAR) / life; const age = (ph - Math.floor(ph)) * life; const seed = Math.floor(ph) * 17 + i * 3.7 + k * 91; const p = carPose(c.i, ta - age); const a = age / life;
        const R = new THREE.Vector3(-p.T.z, 0, p.T.x); const sgn = rnd(seed) < 0.5 ? -1 : 1; tmpV.copy(p.pos).addScaledVector(p.T, -1.7).addScaledVector(R, sgn * 0.7 + (rnd(seed + 1) - 0.5) * 1.6 * a); tmpV.y += 0.25 + a * (0.5 + rnd(seed + 2) * 1.1);
        const ok = !(k === 0 && p.air > 0) && !(k === 0 && ta * V > SC + 27);
        const sz = ok ? (0.08 + 0.26 * a) * (0.7 + rnd(seed + 3) * 0.7) : 0; dm.position.copy(tmpV); dm.rotation.set(0, 0, 0); dm.scale.setScalar(sz); dm.updateMatrix(); puffs.setMatrixAt(n, dm.matrix);
        dOff.setXYZW(n, tmpV.x, tmpV.y + 0.1, tmpV.z, ok ? (0.5 + 1.9 * a) * (0.7 + rnd(seed + 3) * 0.6) : 0); dA.setX(n, 0.34 * (1 - a) * Math.min(1, a * 8)); } });
  // salpicadura al tocar el mar
  const spP = carPose(0, splashT).pos; for (let i = 0; i < 40; i++, n++) { const dt = ta - splashT; const a = sat(dt / 1.6); const ang = rnd(i * 3.3) * 6.283, sp = 2 + rnd(i * 7.1) * 7; const up = 6 + rnd(i * 1.7) * 12;
    dOff.setXYZW(n, spP.x + Math.cos(ang) * sp * dt, SEA + Math.max(0, up * dt - 4.9 * dt * dt), spP.z + Math.sin(ang) * sp * dt, dt > 0 ? 1.2 + 3 * a : 0); dA.setX(n, dt > 0 ? 0.75 * (1 - a) : 0); }
  puffs.instanceMatrix.needsUpdate = true; dOff.needsUpdate = true; dA.needsUpdate = true; dustGeo.instanceCount = n;
  // baranda rota: pedazos y chispas en caída balística
  const dh = ta - (tHit + 0.0); const broke = t >= tHit; setBarGapOnce(broke);
  for (let i = 0; i < NDEB; i++) { if (!broke) { debris.setMatrixAt(i, ZERO); continue; } const v0 = tmpV.copy(hitF.T).multiplyScalar(V * (0.45 + rnd(i * 5) * 0.5)).addScaledVector(hitF.R, (rnd(i * 2.2) - 0.35) * 9); const vy = 2 + rnd(i * 9.1) * 7;
    dm.position.copy(hitP).addScaledVector(hitF.T, 27).addScaledVector(hitF.R, (rnd(i * 4.4) - 0.5) * 2.4).addScaledVector(v0, dh); dm.position.y = 0.8 + vy * dh - 4.9 * dh * dh; dm.rotation.set(dh * (3 + rnd(i) * 6), dh * (2 + rnd(i * 3) * 5), rnd(i * 6) * 6); dm.scale.set(1, 1, 0.35 + rnd(i * 8) * 0.9); dm.updateMatrix(); debris.setMatrixAt(i, dm.position.y < SEA ? ZERO : dm.matrix); }
  for (let i = 0; i < NSPK; i++) { const lifeS = 0.5 + rnd(i * 3.9) * 0.7; if (!broke || dh > lifeS) { sparks.setMatrixAt(i, ZERO); continue; } const v0 = new THREE.Vector3().copy(hitF.T).multiplyScalar(V * (0.6 + rnd(i * 5.3) * 0.7)).addScaledVector(hitF.R, (rnd(i * 2.9) - 0.5) * 16); v0.y = 1 + rnd(i * 7.7) * 9;
    dm.position.copy(hitP).addScaledVector(hitF.T, 27).addScaledVector(v0, dh); dm.position.y = 0.5 + v0.y * dh - 4.9 * dh * dh; dm.lookAt(tmpV.copy(dm.position).add(v0)); dm.scale.set(1, 1, 1.6); dm.updateMatrix(); sparks.setMatrixAt(i, dm.matrix); }
  debris.instanceMatrix.needsUpdate = sparks.instanceMatrix.needsUpdate = true;
  // datos para el post y los rótulos
  const sp = tmpV.copy(camera.position).addScaledVector(sd, 1000).project(camera); pComp.u.uSunUV.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5); pComp.u.uSunVis.value = sp.z < 1 ? 1 : 0;
  const cp = tmpV.copy(me.pos).setY(me.pos.y + 0.8).project(camera); pMB.u.uCar.value.set(cp.x * 0.5 + 0.5, cp.y * 0.5 + 0.5);
  const vp = tmpV.copy(me.pos).addScaledVector(me.T, 400).setY(1).project(camera); pMB.u.uCenter.value.set(vp.x * 0.5 + 0.5, vp.y * 0.5 + 0.5); pMB.u.uAmt.value = fly ? 0.05 : 0.17;
  info.fly = fly; info.splash = ta >= splashT; info.tau = ta;
}
let gapState = null; function setBarGapOnce(on) { if (gapState !== on) { gapState = on; setBarGap(on); } }
sparkMat.color.setRGB(1, 0.75, 0.35);

function renderGL(stage) {
  setStage(stage); sparkMat.color.setRGB(...(stage >= 11 ? [9, 5, 1.6] : [1, 0.75, 0.35]));
  // 1) reflejo planar: la escena espejada respecto del piso
  if (stage >= 8) { root.scale.y = -1; root.updateMatrixWorld(true); for (const o of noRefl) o.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rtRefl); renderer.render(scene, camera);
    root.scale.y = 1; root.updateMatrixWorld(true); for (const o of noRefl) o.visible = true; puffs.visible = stage < 6; dust.visible = stage >= 6; renderer.shadowMap.autoUpdate = true; }
  renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
  let src = rtScene;
  if (stage >= 4) { pAO.u.uProj.value.copy(camera.projectionMatrix); pAO.u.uProjInv.value.copy(camera.projectionMatrixInverse); run(pAO, rtAO); run(pAOB, rtAO2); }
  if (stage >= 4) { pComp.u.uProjInv.value.copy(camera.projectionMatrixInverse); pComp.u.uCamWorld.value.copy(camera.matrixWorld); pComp.u.uCamPos.value.copy(camera.position); run(pComp, rtA); src = rtA; }
  if (stage >= 10) { pMB.u.tColor.value = src.texture; run(pMB, rtB); src = rtB; }
  if (stage >= 11) { bloom.render(renderer, null, src, 0, false); }
  pFin.u.tColor.value = src.texture; run(pFin, null);
}

// ---------- salida 2D: dos etapas con cortina ----------
const out = document.getElementById('out'); out.width = CFG.W; out.height = CFG.H; const ctx = out.getContext('2d');
function draw(t, stageA, stageB, wipe) { // stageB (nueva) a la izquierda de la cortina
  update(t);
  if (stageB == null || wipe <= 0) { renderGL(stageA); ctx.drawImage(gl, 0, 0, CFG.W, CFG.H); return; }
  if (wipe >= 1) { renderGL(stageB); ctx.drawImage(gl, 0, 0, CFG.W, CFG.H); return; }
  const x = Math.round(wipe * CFG.W);
  renderGL(stageA); ctx.drawImage(gl, 0, 0, CFG.W, CFG.H);
  renderGL(stageB); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x, CFG.H); ctx.clip(); ctx.drawImage(gl, 0, 0, CFG.W, CFG.H); ctx.restore();
  const g = ctx.createLinearGradient(x - 26, 0, x + 26, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - 26, 0, 52, CFG.H);
  ctx.fillStyle = '#fff'; ctx.fillRect(x - 3, 0, 6, CFG.H);
}
window.SCENE = { draw, info, CFG, tHit, splashT, tau };
window.READY = true;
