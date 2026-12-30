// Autos: versión "caja" (escena base) y Fitito de malla densa (etapa 6 en adelante).
import * as THREE from 'three';

const lerp = (a, b, t) => a + (b - a) * t;
const sat = (x) => Math.min(1, Math.max(0, x));
const ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Perfil del Fitito (largo sobre Z, trompa en -Z)
const ZN = -1.62, ZT = 1.66, Y0 = 0.2, YB = 0.86, YR = 1.37;
export function topH(z) {
  let h;
  if (z < -0.85) h = lerp(0.66, 0.9, ss(ZN, -0.85, z));
  else if (z < -0.42) h = lerp(0.9, YR - 0.02, ss(-0.9, -0.40, z));
  else if (z < 0.5) h = YR - 0.02 + 0.03 * Math.sin(Math.PI * (z + 0.42) / 0.92);
  else if (z < 1.02) h = lerp(YR - 0.02, 0.95, ss(0.48, 1.04, z));
  else h = lerp(0.95, 0.63, Math.pow(sat((z - 1.02) / (ZT - 1.02)), 1.25));
  return h;
}
export function halfW(z) {
  const zc = 0.02, L = 1.64; const k = Math.min(1, Math.abs((z - zc) / L));
  return Math.max(0.015, 0.69 * Math.pow(1 - Math.pow(k, 4.2), 1 / 2.3));
}
function ring(z) {
  const w = halfW(z); const e = ss(1.2, 1.64, Math.abs(z - 0.02));
  const y0 = Y0 + 0.2 * e * e; const H = Math.max(topH(z) - 0.1 * e * e, y0 + 0.05);
  const yb = Math.min(YB + 0.03 * ss(0, 1.2, z), H); const cab = sat((H - yb) / (YR - YB - 0.05));
  const pts = [[0, y0]];
  for (let k = 0; k <= 6; k++) { const f = k / 6; pts.push([w * (1 - 0.24 * Math.pow(1 - f, 2.6) - 0.035 * f * f), y0 + (yb - y0) * f]); }
  for (let k = 1; k <= 6; k++) {
    const g = k / 6; let x = w * lerp(0.965, lerp(0.8, 0.73, cab), Math.pow(g, lerp(2.2, 1, cab)));
    if (g > 0.66) x *= Math.sqrt(1 - Math.pow((g - 0.66) / 0.34, 2) * 0.4);
    pts.push([x, yb + (H - yb) * (cab > 0.02 ? g : Math.pow(g, 0.6))]);
  }
  pts.push([0, H + 0.035 * (1 - e)]);
  return { pts, cab };
}

export function fititoBody() {
  const feat = [-0.86, -0.42, -0.36, 0.03, 0.1, 0.47, 0.5, 1.03];
  let zs = []; for (let z = ZN; z <= ZT + 1e-6; z += 0.06) zs.push(+z.toFixed(4)); zs.push(ZT);
  zs = zs.filter((z) => feat.every((f) => Math.abs(z - f) > 0.025)).concat(feat).sort((a, b) => a - b);
  const pos = []; const rings = zs.map(ring); const M = 14; // puntos por media sección (0..14)
  const full = 2 * M; // anillo completo sin duplicar centros
  zs.forEach((z, i) => {
    const p = rings[i].pts;
    for (let j = 0; j <= M; j++) pos.push(p[j][0], p[j][1], z);
    for (let j = M - 1; j >= 1; j--) pos.push(-p[j][0], p[j][1], z);
  });
  const paint = [], glass = [];
  for (let i = 0; i < zs.length - 1; i++) {
    const zm = (zs[i] + zs[i + 1]) / 2; const cab = Math.min(rings[i].cab, rings[i + 1].cab);
    for (let j = 0; j < full; j++) {
      const a = i * full + j, b = i * full + (j + 1) % full, c = (i + 1) * full + j, d = (i + 1) * full + (j + 1) % full;
      const jj = j < M ? j : full - 1 - j; // índice simétrico del segmento (0..13)
      const up = jj - 7; // segmento superior: up>=0 → entre k=up+1.. (g)
      let g = false;
      const side = (zm > -0.36 && zm < 0.03) || (zm > 0.1 && zm < 0.47);
      if (side && cab > 0.9 && up >= 1 && up <= 3) g = true;
      if (zm > -0.86 && zm < -0.42 && up >= 3) g = true;
      if (zm > 0.5 && zm < 1.03 && up >= 4) g = true;
      (g ? glass : paint).push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(paint.concat(glass)); geo.addGroup(0, paint.length, 0); geo.addGroup(paint.length, glass.length, 1);
  geo.computeVertexNormals();
  return geo;
}

function plateTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 170; const x = c.getContext('2d');
  x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 512, 170); x.fillStyle = '#1d3f9a'; x.fillRect(0, 0, 512, 44);
  x.fillStyle = '#fff'; x.font = '700 26px Arial'; x.textAlign = 'center'; x.fillText('REPUBLICA ARGENTINA', 256, 32);
  x.fillStyle = '#111'; x.font = '900 104px Arial'; x.fillText('EDH 026', 256, 146);
  x.strokeStyle = '#111'; x.lineWidth = 8; x.strokeRect(4, 4, 504, 162);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

let shared = null;
function sharedParts() {
  if (shared) return shared;
  shared = {
    body: fititoBody(),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x07090d, roughness: 0.14, metalness: 0 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd9d9d9, roughness: 0.18, metalness: 1 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.92 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.8 }),
    plate: new THREE.MeshStandardMaterial({ map: plateTex(), roughness: 0.5 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xc21414, roughness: 0.3, emissive: 0xff1a0a, emissiveIntensity: 0.25 }),
    amber: new THREE.MeshStandardMaterial({ color: 0xe88a12, roughness: 0.3, emissive: 0xff7a00, emissiveIntensity: 0.15 }),
    lens: new THREE.MeshStandardMaterial({ color: 0xfff6d8, roughness: 0.15, emissive: 0xfff0c0, emissiveIntensity: 0.3 }),
    tire: new THREE.CylinderGeometry(0.275, 0.275, 0.15, 28).rotateZ(Math.PI / 2),
    hub: new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(0.35, 1, 1),
    rim: new THREE.CylinderGeometry(0.2, 0.2, 0.155, 24).rotateZ(Math.PI / 2),
    bolt: new THREE.SphereGeometry(0.014, 6, 4),
  };
  return shared;
}

// Fitito de malla densa. Devuelve {group, paint, wheels[], flames[], light}
export function makeFitito(color) {
  const S = sharedParts(); const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, metalness: 0 });
  const body = new THREE.Mesh(S.body, [paint, S.glass]); body.castShadow = body.receiveShadow = true; g.add(body);
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const wheels = [];
  for (const [x, z] of [[-0.6, -1.0], [0.6, -1.0], [-0.6, 0.98], [0.6, 0.98]]) {
    const sgn = Math.sign(x); const w = new THREE.Group(); w.position.set(x, 0.275, z);
    add(S.tire, S.rubber, 0, 0, 0, w); add(S.rim, S.chrome, 0, 0, 0, w);
    const h = add(S.hub, S.chrome, sgn * 0.075, 0, 0, w); h.scale.x = sgn;
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; add(S.bolt, S.dark, sgn * 0.08, Math.cos(a) * 0.115, Math.sin(a) * 0.115, w); }
    g.add(w); wheels.push(w);
    const arch = add(new THREE.CircleGeometry(0.345, 28), S.dark, sgn * (halfW(z) * 0.985 + 0.004), 0.3, z); arch.rotation.y = sgn * Math.PI / 2; arch.castShadow = false;
    const lip = add(new THREE.TorusGeometry(0.352, 0.022, 8, 28, Math.PI), paint, sgn * (halfW(z) * 0.985), 0.3, z); lip.rotation.y = Math.PI / 2;
  }
  // paragolpes de tubo con uñas
  for (const sgn of [1, -1]) {
    const ze = sgn > 0 ? ZT : ZN; const pts = [-0.64, -0.5, -0.25, 0, 0.25, 0.5, 0.64].map((x) => new THREE.Vector3(x, 0.4, ze + sgn * (0.06 - 0.22 * Math.pow(Math.abs(x) / 0.64, 3))));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.034, 8), S.chrome, 0, 0, 0);
    for (const x of [-0.3, 0.3]) add(new THREE.CapsuleGeometry(0.028, 0.12, 4, 8), S.chrome, x, 0.42, ze + sgn * 0.085);
  }
  // cola: luces, patente, rejillas del motor, caños de escape
  const zt = 1.44, wt = halfW(zt);
  for (const sgn of [1, -1]) {
    const t = add(new THREE.SphereGeometry(0.05, 14, 10), S.tail, sgn * wt * 0.86, 0.69, zt + 0.07); t.scale.set(1, 1.5, 0.6);
    const a = add(new THREE.SphereGeometry(0.04, 12, 8), S.amber, sgn * wt * 0.86, 0.585, zt + 0.085); a.scale.set(1, 1, 0.6);
    const hl = add(new THREE.SphereGeometry(0.1, 16, 12), S.lens, sgn * 0.42, 0.63, ZN + 0.2); hl.scale.set(1, 1, 0.5);
    add(new THREE.TorusGeometry(0.1, 0.015, 8, 20), S.chrome, sgn * 0.42, 0.63, ZN + 0.19);
    const mir = add(new THREE.SphereGeometry(0.06, 10, 8), S.chrome, sgn * 0.71, 0.93, -0.45); mir.scale.set(0.5, 0.8, 1);
    add(new THREE.BoxGeometry(0.02, 0.02, 0.1), S.chrome, sgn * (halfW(0.2) * 0.975 + 0.005), 0.8, 0.22);
    add(new THREE.BoxGeometry(0.006, 0.56, 0.012), S.dark, sgn * (halfW(0.5) * 0.97 + 0.003), 0.58, 0.5).castShadow = false;
    add(new THREE.BoxGeometry(0.006, 0.56, 0.012), S.dark, sgn * (halfW(-0.38) * 0.97 + 0.003), 0.58, -0.38).castShadow = false;
    const ex = add(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 10), S.chrome, sgn * 0.2, 0.27, ZT - 0.02); ex.rotation.x = Math.PI / 2;
    for (let k = 0; k < 6; k++) {
      const z = 1.12 + k * 0.062; const sl = Math.atan2(topH(z + 0.02) - topH(z - 0.02), 0.04);
      const lv = add(new THREE.BoxGeometry(0.2, 0.012, 0.03), S.dark, sgn * 0.16, topH(z) + 0.022, z); lv.rotation.x = -sl; lv.castShadow = false;
    }
  }
  const pl = add(new THREE.PlaneGeometry(0.38, 0.126), S.plate, 0, 0.555, ZT + 0.012); pl.castShadow = false;
  add(new THREE.BoxGeometry(0.4, 0.14, 0.03), S.dark, 0, 0.555, ZT - 0.006);
  g.scale.setScalar(1.13);
  return { group: g, paint, wheels };
}

// Auto "caja" de la escena base
export function makeBoxCar(color) {
  const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  const add = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  add(1.5, 0.6, 3.4, mat, 0, 0.62, 0); add(1.3, 0.48, 1.8, mat, 0, 1.16, 0.1);
  add(1.0, 0.3, 0.02, new THREE.MeshStandardMaterial({ color: 0xbfe6f5, roughness: 1 }), 0, 1.16, 1.011);
  const red = new THREE.MeshStandardMaterial({ color: 0xff1030, roughness: 1 });
  add(0.36, 0.16, 0.02, red, -0.5, 0.62, 1.711); add(0.36, 0.16, 0.02, red, 0.5, 0.62, 1.711);
  add(1.56, 0.16, 0.12, new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 1 }), 0, 0.34, 1.7);
  const bk = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 1 });
  for (const [x, z] of [[-0.72, -1.05], [0.72, -1.05], [-0.72, 1.05], [0.72, 1.05]]) add(0.22, 0.5, 0.5, bk, x, 0.25, z);
  g.scale.setScalar(1.13);
  return { group: g, mat };
}
