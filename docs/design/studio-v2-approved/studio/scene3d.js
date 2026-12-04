// FLUX Studio — spatial city scene (three.js r184, WebGL2).
// Owns terrain, water, streets, buildings, analytic overlays, sensors and camera.
// Production: port 1:1 to React Three Fiber; shaders and generation are framework-independent.
import * as THREE from 'https://unpkg.com/three@0.184.0/build/three.module.js';

export const COL = { bg: '#0B0B0D', ink: '#F4F0EB', green: '#86FF9A', amber: '#FFC857', coral: '#FF7A64', grey: '#8C877F' };

/* ---------------- terrain field ---------------- */
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; }
function ridged(x, z) { let s = 0, a = 0.55, f = 1; for (let i = 0; i < 5; i++) { let n = 1 - Math.abs(vnoise(x * f, z * f) * 2 - 1); n *= n; s += a * n; f *= 2.1; a *= 0.5; } return s; }
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RIVER = [[-680, -1900], [-620, -1150], [-565, -720], [-505, -420], [-470, -200], [-478, 60], [-520, 280], [-590, 470], [-670, 660]];
function distPoly(x, z, P) { let best = 1e9, bz = 0; for (let i = 0; i < P.length - 1; i++) { const [x1, z1] = P[i], [x2, z2] = P[i + 1]; const dx = x2 - x1, dz = z2 - z1, L = dx * dx + dz * dz; let t = ((x - x1) * dx + (z - z1) * dz) / L; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(x - x1 - t * dx, z - z1 - t * dz); if (d < best) { best = d; bz = z1 + t * dz; } } return [best, bz]; }
export const coastZ = x => 548 + 22 * Math.sin(x / 170) + 14 * Math.sin(x / 61 + 1.3) - sstep(-380, -1050, x) * 130;
export function waterAt(x, z) {
  const [d, rz] = distPoly(x, z, RIVER); const half = 36 + sstep(150, 620, rz) * 34;
  const river = sstep(half + 10, half - 10, d); const sea = sstep(coastZ(x) - 12, coastZ(x) + 12, z);
  return Math.max(river, sea);
}
export function riverBankDist(x, z) { const [d, rz] = distPoly(x, z, RIVER); return d - (36 + sstep(150, 620, rz) * 34); }
function landAt(x, z) {
  const base = 1.0 * fbm(x / 90, z / 90);
  const north = sstep(-440, -940, z) * (55 + 175 * ridged(x / 430 + 3.1, z / 430));
  const east = sstep(880, 1380, x) * (45 + 130 * ridged(x / 380, z / 380 + 7.3));
  const west = sstep(-1180, -1650, x) * (35 + 95 * ridged(x / 350 + 11.7, z / 350));
  const south = sstep(900, 1300, z) * 40;
  return base + Math.max(north, east, west) + south * 0;
}
export function heightAt(x, z) { const w = waterAt(x, z); return landAt(x, z) * (1 - w) + -14 * w; }
export const roadY = (x, z) => Math.max(heightAt(x, z), 0) + 0.35;

/* ---------------- shader chunks ---------------- */
const FOG = `
uniform vec3 uBg; uniform float uFogNear; uniform float uFogFar;
float fogAmt(vec3 w){ float d=distance(w,cameraPosition); float f=smoothstep(uFogNear,uFogFar,d); float r=length(w.xz-vec2(80.,-140.)); return max(f,smoothstep(1250.,1850.,r)); }
`;
const VS_WORLD = `varying vec3 vW; varying vec3 vN; varying vec2 vUv;
void main(){ vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vN=normalize(mat3(modelMatrix)*normal); vUv=uv; gl_Position=projectionMatrix*viewMatrix*wp; }`;

/* ---------------- geometry helpers ---------------- */
function ribbon(pts, width, out, extra) {
  // pts: [[x,y,z],...]; writes into out arrays; uv.x = metres along, uv.y = 0..1 across
  let acc = 0; const n = pts.length; const lens = [0];
  for (let i = 1; i < n; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]); lens.push(acc); }
  const base = out.pos.length / 3;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[2] - a[2]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
    const nx = -tz, nz = tx, h = width / 2;
    out.pos.push(p[0] + nx * h, p[1], p[2] + nz * h, p[0] - nx * h, p[1], p[2] - nz * h);
    out.uv.push(lens[i], 0, lens[i], 1);
    for (let k = 0; k < 2; k++) { out.len.push(acc); out.wid.push(width); out.lanes.push(extra.lanes || 1); }
  }
  for (let i = 0; i < n - 1; i++) { const q = base + i * 2; out.idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  return acc;
}
function sampleLine(x1, z1, x2, z2, step, yfn) { const L = Math.hypot(x2 - x1, z2 - z1), k = Math.max(1, Math.ceil(L / step)), out = []; for (let i = 0; i <= k; i++) { const t = i / k, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t; out.push([x, yfn(x, z), z]); } return out; }
function samplePoly(P, step, yfn, lift = 0) { const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); const L = c.getLength(), k = Math.ceil(L / step); return c.getSpacedPoints(k).map(v => [v.x, yfn(v.x, v.z) + lift, v.z]); }

/* ---------------- city layout ---------------- */
const RXP = [[-300, -340], [-330, -60], [-345, 110], [-352, 200], [-360, 290], [-372, 420]];
function RX(z) { for (let i = 0; i < RXP.length - 1; i++) { const [x1, z1] = RXP[i], [x2, z2] = RXP[i + 1]; if (z <= z2 || i === RXP.length - 2) { const t = (z - z1) / (z2 - z1); return x1 + (x2 - x1) * t; } } return RXP[0][0]; }
const XC = [null, -180, 0, 160, 320, 480, 640, 790];
const ZR = [-340, -200, -60, 110, 200, 290, 420];
const colX = (i, z) => (i === 0 ? RX(z) : XC[i]);
export const BOUNDARY = {
  N1: [[-300, -340], [-312, -520], [-365, -760], [-330, -1000], [-420, -1350], [-470, -1850]],
  N2: [[0, -340], [8, -520], [60, -760], [20, -1000], [95, -1350], [130, -1850]],
  N4: [[640, -340], [760, -405], [940, -470], [1200, -520], [1850, -560]],
  C4: [[640, -60], [790, -60], [1000, -40], [1300, -85], [1850, -60]],
  S4: [[640, 290], [640, 420], [648, 560], [652, 640]],
  W1: [[-780, -60], [-1000, -72], [-1250, -40], [-1850, -85]],
  W2: [[-760, 290], [-980, 302], [-1250, 342], [-1850, 320]]
};
const laneW = l => l * 3.5 + 3;

export function buildCity(data) {
  const { NODES, EDGES } = data; const nodeById = Object.fromEntries(NODES.map(n => [n.id, n]));
  const onEdge = (x1, z1, x2, z2) => {
    for (const e of EDGES) { const a = nodeById[e.from], b = nodeById[e.to]; const d1 = distPoly(x1, z1, [[a.x, a.z], [b.x, b.z]])[0], d2 = distPoly(x2, z2, [[a.x, a.z], [b.x, b.z]])[0]; if (d1 < 1 && d2 < 1) return e; }
    return null;
  };
  const streets = []; // {pts:[[x,z],[x,z]], width, lanes}
  // east grid
  for (let i = 0; i < XC.length; i++) for (let j = 0; j < ZR.length - 1; j++) {
    const z1 = ZR[j], z2 = ZR[j + 1], x1 = colX(i, z1), x2 = colX(i, z2); const e = onEdge(x1, z1, x2, z2);
    streets.push({ a: [x1, z1], b: [x2, z2], width: e ? laneW(e.lanes) : (i === 7 ? 10 : 8), lanes: e ? e.lanes : 2 });
  }
  for (let j = 0; j < ZR.length; j++) for (let i = 0; i < XC.length - 1; i++) {
    const z = ZR[j], x1 = colX(i, z), x2 = colX(i + 1, z); const e = onEdge(x1, z, x2, z);
    streets.push({ a: [x1, z], b: [x2, z], width: e ? laneW(e.lanes) : (j === 6 ? 12 : 8), lanes: e ? e.lanes : 2 });
  }
  // modeled bridges + boulevards not on grid (NB, SB)
  ['NB', 'SB'].forEach(id => { const e = EDGES.find(q => q.id === id), a = nodeById[e.from], b = nodeById[e.to]; streets.push({ a: [a.x, a.z], b: [b.x, b.z], width: laneW(e.lanes), lanes: e.lanes, bridge: true }); });
  // old town (west bank)
  const OC = [-1120, -1030, -945, -865, -780, -700, -625, -565], OR = [-300, -205, -125, -60, 25, 110, 200, 290, 372, 452];
  const on = [];
  for (let c = 0; c < OC.length; c++) { on[c] = []; for (let r = 0; r < OR.length; r++) {
    const fixedRow = OR[r] === -60 || OR[r] === 290; const x = OC[c] + (OC[c] === -780 ? 0 : (hash(c, r) - 0.5) * 18), z = OR[r] + (fixedRow ? 0 : (hash(r, c + 9) - 0.5) * 22);
    const ok = riverBankDist(x, z) > 26 && waterAt(x, z) < 0.01 && z < coastZ(x) - 40; on[c][r] = ok ? [x, z] : null; } }
  for (let c = 0; c < OC.length; c++) for (let r = 0; r < OR.length; r++) {
    const p = on[c][r]; if (!p) continue;
    if (c + 1 < OC.length && on[c + 1][r] && !(OR[r] === -60 || OR[r] === 290)) { const q = on[c + 1][r]; if (riverBankDist((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) > 22) streets.push({ a: p, b: q, width: 6.5, lanes: 1 }); }
    if (r + 1 < OR.length && on[c][r + 1]) { const q = on[c][r + 1]; if (riverBankDist((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) > 22) streets.push({ a: p, b: q, width: 6.5, lanes: 1 }); }
  }
  // buildings
  const B = []; const add = (x, z, w, d, h, seed, y0) => B.push({ x, z, w, d, h, seed, y0: y0 ?? Math.max(0, heightAt(x, z)) });
  const park = { x0: 160, x1: 320, z0: -200, z1: -60 };
  const trees = [];
  const wOf = (i, z1, z2) => { let w = 8; streets.forEach(s => { const xi = colX(i, z1); if (Math.abs(s.a[0] - xi) < 1 && Math.abs(s.b[0] - colX(i, z2)) < 1 && Math.abs(s.a[1] - z1) < 1) w = s.width; }); return w; };
  const hOf = (j, i) => { let w = 8; const z = ZR[j]; streets.forEach(s => { if (Math.abs(s.a[1] - z) < 0.5 && Math.abs(s.b[1] - z) < 0.5 && Math.abs(s.a[0] - colX(i, z)) < 1) w = s.width; }); return w; };
  for (let i = 0; i < XC.length - 1; i++) for (let j = 0; j < ZR.length; j++) {
    const z1 = ZR[j], z2 = j + 1 < ZR.length ? ZR[j + 1] : 640;
    const wl = wOf(i, z1, Math.min(z2, 420)), wr = wOf(i + 1, z1, Math.min(z2, 420)), wt = hOf(j, i), wb = j + 1 < ZR.length ? hOf(j + 1, i) : 8;
    let x0 = Math.max(colX(i, z1), colX(i, Math.min(z2, 420))) + wl / 2 + 6, x1 = XC[i + 1] - wr / 2 - 6, zz0 = z1 + wt / 2 + 6, zz1 = z2 - wb / 2 - 6;
    if (j + 1 >= ZR.length) zz1 = Math.min(coastZ(x0), coastZ(x1)) - 26;
    if (x1 - x0 < 14 || zz1 - zz0 < 14) continue;
    if (x0 >= park.x0 && x1 <= park.x1 && zz0 >= park.z0 && zz1 <= park.z1) {
      for (let k = 0; k < 260; k++) { const tx = x0 + hash(k, 3) * (x1 - x0), tz = zz0 + hash(k, 7) * (zz1 - zz0); if (Math.hypot(tx - (x0 + x1) / 2, tz - (zz0 + zz1) / 2) > 22) trees.push([tx, tz]); }
      continue;
    }
    const harbour = z1 >= 200, cx = (x0 + x1) / 2, cz = (zz0 + zz1) / 2;
    const tall = Math.exp(-Math.pow(Math.hypot(cx - 170, cz + 150) / 340, 2));
    const nx = Math.max(1, Math.round((x1 - x0) / (harbour ? 60 : 34 + hash(i, j) * 10))), nz = Math.max(1, Math.round((zz1 - zz0) / (harbour ? 55 : 32 + hash(j, i) * 8)));
    const lw = (x1 - x0) / nx, ld = (zz1 - zz0) / nz;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      if (nx >= 3 && nz >= 3 && a > 0 && a < nx - 1 && b > 0 && b < nz - 1) continue;
      const r = hash(i * 31 + a, j * 17 + b); if (r < 0.06) continue;
      const m = 1.5 + hash(a + 3, b + i) * 2.5; const bx = x0 + a * lw + lw / 2, bz = zz0 + b * ld + ld / 2;
      if (waterAt(bx, bz) > 0.01) continue;
      let h = harbour ? 6 + r * 10 : 8 + r * 16 + tall * (18 + Math.pow(hash(b, a + 5), 3) * 150) + (hash(a * 3, b * 5 + i) > 0.93 ? 30 + r * 40 : 0);
      add(bx, bz, lw - m * 2, ld - m * 2, h, hash(a, b + j));
    }
  }
  // landmark towers
  add(214, -128, 26, 26, 188, 0.9); add(126, -258, 22, 30, 154, 0.7); add(266, 36, 24, 24, 132, 0.8);
  // old town blocks
  for (let c = 0; c < OC.length - 1; c++) for (let r = 0; r < OR.length - 1; r++) {
    const P = [on[c][r], on[c + 1][r], on[c][r + 1], on[c + 1][r + 1]]; if (P.some(p => !p)) continue;
    const x0 = Math.max(P[0][0], P[2][0]) + 8, x1 = Math.min(P[1][0], P[3][0]) - 8, z0 = Math.max(P[0][1], P[1][1]) + (OR[r] === -60 || OR[r] === 290 ? 14 : 8), z1 = Math.min(P[2][1], P[3][1]) - (OR[r + 1] === -60 || OR[r + 1] === 290 ? 14 : 8);
    if (x1 - x0 < 10 || z1 - z0 < 10) continue;
    const nx = Math.max(1, Math.round((x1 - x0) / 20)), nz = Math.max(1, Math.round((z1 - z0) / 22)); const lw = (x1 - x0) / nx, ld = (z1 - z0) / nz;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
      if (nx >= 3 && nz >= 3 && a > 0 && a < nx - 1 && b > 0 && b < nz - 1) continue;
      const bx = x0 + a * lw + lw / 2, bz = z0 + b * ld + ld / 2; if (riverBankDist(bx, bz) < 14 || waterAt(bx, bz) > 0.01) continue;
      const r2 = hash(c * 13 + a, r * 7 + b); if (r2 < 0.05) continue;
      add(bx, bz, lw - 2.5, ld - 2.5, 6 + r2 * 14, hash(a + c, b));
    }
  }
  // port piers + containers
  [[360, 450], [500, 590], [640, 760]].forEach(([px0, px1], k) => {
    const zc = coastZ((px0 + px1) / 2) - 8, len = 150 + k * 20;
    add((px0 + px1) / 2, zc + len / 2, px1 - px0, len, 3.2, 0.25, -1.6);
    for (let row = 0; row < Math.floor((px1 - px0 - 16) / 4.2); row++) for (let s = 0; s < 8; s++) {
      if (hash(row, s + k * 9) < 0.28) continue; const stack = 1 + Math.floor(hash(s, row + k) * 3);
      add(px0 + 10 + row * 4.2, zc + 22 + s * 15, 3.2, 12.5, 2.7 * stack, 0.35 + hash(row, s) * 0.3, 1.6);
    }
  });
  // foothill houses
  for (let k = 0; k < 900; k++) {
    const x = -1500 + hash(k, 1) * 3000, z = -1100 + hash(k, 2) * 900; const h = heightAt(x, z);
    if (h < 6 || h > 70 || waterAt(x, z) > 0) continue; if (x > -420 && x < 860 && z > -400) continue;
    if (Object.values(BOUNDARY).some(P => distPoly(x, z, P)[0] < 16)) continue;
    add(x, z, 8 + hash(k, 3) * 8, 8 + hash(k, 4) * 6, 5 + hash(k, 5) * 6, hash(k, 6), h - 1.5);
  }
  return { streets, buildings: B, trees };
}

/* ---------------- scene ---------------- */
export async function createScene(canvas, data, opts = {}) {
  const rm = !!opts.reducedMotion;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setClearColor(COL.bg);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 5, 9000);
  const common = { uBg: { value: new THREE.Color(COL.bg) }, uFogNear: { value: 1900 }, uFogFar: { value: 3900 }, uTime: { value: 0 }, uLight: { value: new THREE.Vector3(-0.45, 0.62, 0.64).normalize() },
    uFocus: { value: new THREE.Vector4(0, 0, 0, 0) }, uFocusCol: { value: new THREE.Color(COL.green) }, uDim: { value: 1 } };
  const { NODES, EDGES, SENSORS } = data; const nodeById = Object.fromEntries(NODES.map(n => [n.id, n]));
  const city = buildCity(data);

  /* terrain */
  const TW = 3700, TD = 3300, tg = new THREE.PlaneGeometry(TW, TD, 340, 300); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -250);
  const GX = 341, GZ = 301, HG = new Float32Array(GX * GZ), WG = new Float32Array(GX * GZ);
  const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i), w = waterAt(x, z), h = landAt(x, z) * (1 - w) - 14 * w; tp.setY(i, h); HG[i] = h; WG[i] = w; } tg.computeVertexNormals();
  const gx0 = -TW / 2, gz0 = -250 - TD / 2, gdx = TW / (GX - 1), gdz = TD / (GZ - 1);
  const gridAt = (G, x, z) => { const fx = Math.max(0, Math.min(GX - 1.001, (x - gx0) / gdx)), fz = Math.max(0, Math.min(GZ - 1.001, (z - gz0) / gdz)); const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, i = iz * GX + ix;
    return G[i] * (1 - u) * (1 - v) + G[i + 1] * u * (1 - v) + G[i + GX] * (1 - u) * v + G[i + GX + 1] * u * v; };
  const terrainMat = new THREE.ShaderMaterial({ uniforms: { ...common, uRelief: { value: 1 } }, vertexShader: VS_WORLD, fragmentShader: FOG + `
    uniform vec3 uLight; uniform float uRelief; varying vec3 vW; varying vec3 vN;
    void main(){ vec3 n=normalize(vN); float h=vW.y; float diff=clamp(dot(n,uLight),0.,1.);
      vec3 land=mix(vec3(0.074,0.074,0.083),vec3(0.13,0.13,0.143),clamp(h/240.,0.,1.));
      vec3 col=land*(0.42+1.15*diff);
      float c=h/12.; float lc=1.-clamp(abs(fract(c-0.5)-0.5)/fwidth(c),0.,1.);
      float cm=h/60.; float lm=1.-clamp(abs(fract(cm-0.5)-0.5)/fwidth(cm),0.,1.);
      col+=vec3(0.95,0.93,0.9)*(lc*0.035+lm*0.075)*smoothstep(4.,14.,h)*uRelief;
      float shore=1.-clamp(abs(h+0.8)/fwidth(h)/1.2,0.,1.); col+=vec3(0.9)*shore*0.22;
      if(h<-1.){ col=mix(vec3(0.03,0.036,0.043),col*0.6,smoothstep(-14.,-2.,h)); }
      gl_FragColor=vec4(mix(col,uBg,fogAmt(vW)),1.); }` });
  const terrain = new THREE.Mesh(tg, terrainMat); scene.add(terrain);

  /* water */
  const wg = new THREE.PlaneGeometry(TW, TD, 1, 1); wg.rotateX(-Math.PI / 2); wg.translate(0, -1.2, -250);
  const water = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: common, transparent: true, depthWrite: false, vertexShader: VS_WORLD, fragmentShader: FOG + `
    uniform float uTime; varying vec3 vW;
    void main(){ vec3 col=vec3(0.043,0.05,0.06);
      float r=sin(vW.z*0.085+sin(vW.x*0.011)*5.+uTime*0.5); float rip=smoothstep(0.965,1.,r)*0.05;
      vec3 v=normalize(cameraPosition-vW); float fr=pow(1.-clamp(v.y,0.,1.),3.)*0.12;
      col+=vec3(0.95,0.93,0.9)*(rip+fr*0.4);
      gl_FragColor=vec4(mix(col,uBg,fogAmt(vW)),0.92); }` }));
  water.renderOrder = 1; scene.add(water);

  /* hill stipple + park trees */
  const sp = [], ss = [], sz = [];
  for (let x = -TW / 2; x < TW / 2; x += 8.5) for (let z = -1900; z < 1100; z += 8.5) {
    const jx = x + (hash(x, z) - 0.5) * 6, jz = z + (hash(z, x) - 0.5) * 6; const h = gridAt(HG, jx, jz); if (h < 9 || gridAt(WG, jx, jz) > 0) continue;
    const e = 6, nx = gridAt(HG, jx - e, jz) - gridAt(HG, jx + e, jz), nz = gridAt(HG, jx, jz - e) - gridAt(HG, jx, jz + e); const n = new THREE.Vector3(nx, 2 * e, nz).normalize();
    sp.push(jx, h + 0.8, jz); ss.push(Math.max(0, n.dot(common.uLight.value)) * sstep(9, 30, h)); sz.push(1.6);
  }
  city.trees.forEach(([x, z]) => { sp.push(x, 3, z); ss.push(0.16); sz.push(2.4); });
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sgeo.setAttribute('aShade', new THREE.Float32BufferAttribute(ss, 1)); sgeo.setAttribute('aSize', new THREE.Float32BufferAttribute(sz, 1));
  const stipple = new THREE.Points(sgeo, new THREE.ShaderMaterial({ uniforms: { ...common, uPx: { value: renderer.getPixelRatio() } }, transparent: true, depthWrite: false,
    vertexShader: `attribute float aShade; attribute float aSize; uniform float uPx; varying float vS; varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vS=aShade; gl_Position=projectionMatrix*viewMatrix*wp; gl_PointSize=aSize*uPx; }`,
    fragmentShader: FOG + `varying float vS; varying vec3 vW; void main(){ float a=(0.02+0.42*vS*vS)*(1.-fogAmt(vW)); gl_FragColor=vec4(0.95,0.93,0.9,a); }` }));
  stipple.renderOrder = 2; scene.add(stipple);

  /* streets (asphalt) */
  const R = { pos: [], uv: [], len: [], wid: [], lanes: [], idx: [] };
  city.streets.forEach(s => ribbon(sampleLine(s.a[0], s.a[1], s.b[0], s.b[1], 10, roadY), s.width, R, { lanes: s.lanes }));
  Object.values(BOUNDARY).forEach(P => ribbon(samplePoly(P, 8, roadY, 0.6), 15, R, { lanes: 4 }));
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(R.pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(R.uv, 2));
  rg.setAttribute('aLen', new THREE.Float32BufferAttribute(R.len, 1)); rg.setAttribute('aWid', new THREE.Float32BufferAttribute(R.wid, 1)); rg.setAttribute('aLanes', new THREE.Float32BufferAttribute(R.lanes, 1)); rg.setIndex(R.idx); rg.computeVertexNormals();
  const roads = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms: common, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `attribute float aLen; attribute float aWid; attribute float aLanes; varying vec2 vUv; varying float vLen; varying float vWid; varying float vLanes; varying vec3 vW;
      void main(){ vUv=uv; vLen=aLen; vWid=aWid; vLanes=aLanes; vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: FOG + `varying vec2 vUv; varying float vLen; varying float vWid; varying float vLanes; varying vec3 vW;
      void main(){ vec3 col=vec3(0.112,0.112,0.124);
        float ac=vUv.y*vWid; float e=min(ac,vWid-ac); float aa=fwidth(ac)*1.2;
        float endF=smoothstep(vWid*0.5+2.,vWid*0.5+6.,vUv.x)*smoothstep(vWid*0.5+2.,vWid*0.5+6.,vLen-vUv.x);
        float curb=1.-smoothstep(0.45,0.45+aa,e); col+=vec3(0.2)*curb*endF;
        float d=distance(vW,cameraPosition); float near=1.-smoothstep(700.,1700.,d);
        if(vLanes>1.5){ float lp=vUv.y*vLanes; float ln=1.-clamp(abs(fract(lp+0.5)-0.5)/fwidth(lp),0.,1.); ln*=step(0.6,e);
          float mid=step(abs(vUv.y-0.5),0.5/vLanes*0.2)*step(0.5,mod(vLanes,2.));
          float dash=step(0.45,fract(vUv.x/10.)); bool centre=abs(lp-vLanes*0.5)<0.5;
          col+=vec3(0.9)*ln*(centre?0.14:dash*0.11)*endF*near; }
        gl_FragColor=vec4(mix(col,uBg,fogAmt(vW)),1.); }` }));
  roads.renderOrder = 3; scene.add(roads);

  /* bridges: deck sides + piers */
  const deckMat = new THREE.MeshBasicMaterial({ color: '#141418' });
  ['NB', 'SB'].forEach(id => { const e = EDGES.find(q => q.id === id), a = nodeById[e.from], b = nodeById[e.to]; let x0 = null, x1 = null;
    for (let t = 0; t <= 1; t += 0.005) { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (waterAt(x, z) > 0.02) { if (x0 === null) x0 = x; x1 = x; } }
    if (x0 === null) return; const W = laneW(e.lanes) + 3, len = Math.abs(x1 - x0) + 40, cx = (x0 + x1) / 2;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 3, W), deckMat); deck.position.set(cx, -1.3, a.z); scene.add(deck);
    for (let x = Math.min(x0, x1) + 8; x < Math.max(x0, x1); x += 26) { const p = new THREE.Mesh(new THREE.BoxGeometry(3, 14, W - 4), deckMat); p.position.set(x, -9, a.z); scene.add(p); } });

  /* buildings */
  const bg = new THREE.BoxGeometry(1, 1, 1); bg.translate(0, 0.5, 0);
  const bl = city.buildings; const inst = new THREE.InstancedMesh(bg, null, bl.length); const seeds = new Float32Array(bl.length); const M4 = new THREE.Matrix4();
  bl.forEach((b, i) => { M4.makeScale(Math.max(1, b.w), b.h, Math.max(1, b.d)); M4.setPosition(b.x, b.y0, b.z); inst.setMatrixAt(i, M4); seeds[i] = b.seed; });
  bg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  inst.material = new THREE.ShaderMaterial({ uniforms: common,
    vertexShader: `attribute float aSeed; varying vec3 vW; varying vec3 vN; varying float vLY; varying float vH; varying float vSeed;
      void main(){ vec4 wp=modelMatrix*instanceMatrix*vec4(position,1.); vW=wp.xyz; vN=normalize(mat3(modelMatrix*instanceMatrix)*normal); vLY=position.y; vH=length(instanceMatrix[1].xyz); vSeed=aSeed; gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: FOG + `uniform vec3 uLight; uniform vec4 uFocus; uniform vec3 uFocusCol; uniform float uDim; varying vec3 vW; varying vec3 vN; varying float vLY; varying float vH; varying float vSeed;
      float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      void main(){ vec3 n=normalize(vN); float diff=clamp(dot(n,uLight),0.,1.);
        vec3 base=mix(vec3(0.078,0.078,0.09),vec3(0.125,0.125,0.14),vSeed); vec3 col; float y=vLY*vH;
        if(n.y>0.5){ col=base*1.05+0.006; }
        else { col=base*(0.38+1.15*diff);
          float fl=fract(y/3.6); col*=1.-0.2*step(0.8,fl)*step(4.,y)*step(y,vH-1.);
          col*=mix(0.5,1.,smoothstep(0.,12.,y));
          float hc=(abs(n.x)>0.5?vW.z:vW.x)/3.1; vec2 cell=vec2(floor(hc),floor(y/3.6));
          float lit=step(0.972,h1(cell+vSeed*17.))*step(4.,y)*step(y,vH-2.); float inWin=step(0.25,fract(hc))*step(fract(hc),0.75)*step(0.3,fl)*step(fl,0.7);
          col+=vec3(0.95,0.93,0.88)*lit*inWin*0.22;
          col+=vec3(0.9)*smoothstep(vH-0.7,vH,y)*0.16; }
        float fd=length((vW.xz-uFocus.xy)); float inF=uFocus.z>0.?1.-smoothstep(uFocus.z*0.55,uFocus.z,fd):0.;
        col=mix(col*uDim,col*1.05+uFocusCol*0.03,inF);
        gl_FragColor=vec4(mix(col,uBg,fogAmt(vW)),1.); }` });
  scene.add(inst);

  /* junction pads */
  const padMat = new THREE.MeshBasicMaterial({ color: '#2B2B31' }); const padEdge = new THREE.LineBasicMaterial({ color: COL.ink, transparent: true, opacity: 0.45 });
  const pads = new THREE.Group(); NODES.forEach(n => { const g = new THREE.BoxGeometry(11, 1.4, 11); const m = new THREE.Mesh(g, padMat); m.position.set(n.x, 1.2, n.z); pads.add(m); const l = new THREE.LineSegments(new THREE.EdgesGeometry(g), padEdge); l.position.copy(m.position); pads.add(l); });
  scene.add(pads);

  /* analytic overlays per modeled edge */
  const overlayVS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`;
  const overlayFS = FOG + `uniform vec3 uColor; uniform float uMode; uniform float uSel; uniform float uHover; uniform float uAlpha; uniform float uTime; uniform float uLen; uniform float uWid; uniform float uLanes; uniform float uLost;
    varying vec2 vUv; varying vec3 vW;
    void main(){ float acr=abs(vUv.y-0.5)*uWid; float inner=uWid*0.5-4.; float alpha=0.; float aa=fwidth(acr)*1.3+0.2;
      float endF=smoothstep(2.,10.,vUv.x)*smoothstep(2.,10.,uLen-vUv.x);
      float dash=1.; if(uMode>0.5&&uMode<1.5) dash=step(fract(vUv.x/22.),0.66); if(uMode>1.5&&uMode<2.5) dash=step(fract((vUv.x+uTime*7.)/11.),0.5);
      if(uSel>0.5){ float gx=vUv.x/7.; float g1=1.-clamp(abs(fract(gx-0.5)-0.5)/fwidth(gx),0.,1.); float gy=vUv.y*uLanes*2.; float g2=1.-clamp(abs(fract(gy-0.5)-0.5)/fwidth(gy),0.,1.);
        float inside=1.-smoothstep(inner,inner+aa,acr); float edge=1.-smoothstep(0.,aa*1.5,abs(acr-inner));
        alpha=inside*(0.14+0.42*max(g1,g2)*dash)+edge*0.95; }
      else { float core=1.-smoothstep(1.3+uHover*1.2,1.3+uHover*1.2+aa,acr); float glow=exp(-acr/2.6)*0.22;
        float s=mod(vUv.x,58.)-29.; float ch=(1.-smoothstep(0.7,1.7,abs(s-acr*0.85)))*step(acr,4.2)*step(abs(s),6.)*step(4.,uLen*0.5-abs(vUv.x-uLen*0.5));
        alpha=core*dash*0.95+glow+ch*0.85; }
      float lost=uLost*(0.5+0.5*sin(uTime*4.))*(1.-smoothstep(inner+1.,inner+4.,acr))*(smoothstep(inner-3.,inner,acr));
      vec3 col=mix(uColor,vec3(1.,0.478,0.392),uLost*step(0.01,lost));
      alpha=max(alpha*uAlpha*endF,lost*0.9);
      gl_FragColor=vec4(col,alpha*(1.-fogAmt(vW))); }`;
  const overlays = {}; const edgeInfo = {};
  EDGES.forEach(e => {
    const a = nodeById[e.from], b = nodeById[e.to]; const wid = laneW(e.lanes);
    const pts = sampleLine(a.x, a.z, b.x, b.z, 8, (x, z) => roadY(x, z) + 0.5); const O = { pos: [], uv: [], len: [], wid: [], lanes: [], idx: [] };
    const len = ribbon(pts, wid + 8, O, { lanes: e.lanes });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(O.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(O.uv, 2)); g.setIndex(O.idx);
    const mat = new THREE.ShaderMaterial({ uniforms: { ...common, uColor: { value: new THREE.Color(COL.grey) }, uMode: { value: 0 }, uSel: { value: 0 }, uHover: { value: 0 }, uAlpha: { value: 1 }, uLen: { value: len }, uWid: { value: wid + 8 }, uLanes: { value: e.lanes }, uLost: { value: 0 } },
      vertexShader: overlayVS, fragmentShader: overlayFS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const m = new THREE.Mesh(g, mat); m.renderOrder = 5; scene.add(m); overlays[e.id] = m;
    edgeInfo[e.id] = { a, b, len, wid, mid: new THREE.Vector3((a.x + b.x) / 2, roadY((a.x + b.x) / 2, (a.z + b.z) / 2) + 1, (a.z + b.z) / 2), dir: new THREE.Vector2(b.x - a.x, b.z - a.z).normalize() };
  });

  /* boundary arrows (overlay) */
  const bArrows = {};
  Object.entries(BOUNDARY).forEach(([nid, P]) => { const pts = samplePoly(P.slice(0, 3), 8, roadY, 1.1); const O = { pos: [], uv: [], len: [], wid: [], lanes: [], idx: [] }; const len = ribbon(pts, 12, O, { lanes: 2 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(O.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(O.uv, 2)); g.setIndex(O.idx);
    const mat = new THREE.ShaderMaterial({ uniforms: { ...common, uColor: { value: new THREE.Color(COL.ink) }, uMode: { value: 0 }, uSel: { value: 0 }, uHover: { value: 0 }, uAlpha: { value: 0.55 }, uLen: { value: len }, uWid: { value: 12 }, uLanes: { value: 2 }, uLost: { value: 0 } },
      vertexShader: overlayVS, fragmentShader: overlayFS, transparent: true, depthWrite: false });
    const m = new THREE.Mesh(g, mat); m.renderOrder = 5; scene.add(m); bArrows[nid] = { mesh: m, far: pts[pts.length - 1] }; });

  /* localized analytic grid */
  const gridMat = new THREE.ShaderMaterial({ uniforms: { ...common, uColor: { value: new THREE.Color(COL.green) }, uSize: { value: new THREE.Vector2(400, 200) }, uA: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: overlayVS, fragmentShader: FOG + `uniform vec3 uColor; uniform vec2 uSize; uniform float uA; varying vec2 vUv; varying vec3 vW;
      void main(){ vec2 m=(vUv-0.5)*uSize; vec2 g=m/12.; vec2 d=abs(fract(g-0.5)-0.5)/fwidth(g); float l=1.-clamp(min(d.x,d.y),0.,1.);
        vec2 e=vec2(1.)-abs(vUv-0.5)*2.; float fade=smoothstep(0.,0.35,e.x)*smoothstep(0.,0.35,e.y);
        vec2 c=abs(m)-uSize*0.5+vec2(1.); float corner=(step(-1.4,c.x)*step(-26.,c.y)+step(-1.4,c.y)*step(-26.,c.x))*step(max(c.x,c.y),0.6);
        float dots=1.-clamp(length(fract(m/4.)-0.5)*4./fwidth(m.x/4.*4.),0.,1.);
        float a=(l*0.24+dots*0.05)*fade+corner*0.9; gl_FragColor=vec4(uColor,a*uA*(1.-fogAmt(vW))); }` });
  const gridMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), gridMat); gridMesh.position.y = 1.6; gridMesh.renderOrder = 4; scene.add(gridMesh);
  const gridMat2 = gridMat.clone(); gridMat2.uniforms = { ...common, uColor: { value: new THREE.Color(COL.amber) }, uSize: { value: new THREE.Vector2(400, 200) }, uA: { value: 0 } };
  const regionMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), gridMat2); regionMesh.position.y = 1.5; regionMesh.renderOrder = 4; scene.add(regionMesh);

  /* sensors */
  const sensors = {}; const sensorGeo = { post: new THREE.BoxGeometry(0.9, 18, 0.9).translate(0, 9, 0), head: new THREE.BoxGeometry(6, 3.4, 6), ring: new THREE.RingGeometry(7.5, 8.6, 48).rotateX(-Math.PI / 2) };
  const sensorAt = (road, t) => { const I = edgeInfo[road]; const x = I.a.x + (I.b.x - I.a.x) * t, z = I.a.z + (I.b.z - I.a.z) * t; const off = I.wid / 2 + 5; return new THREE.Vector3(x - I.dir.y * off, roadY(x, z), z + I.dir.x * off); };
  const makeSensor = (key, pos) => { const g = new THREE.Group(); g.position.copy(pos);
    const post = new THREE.Mesh(sensorGeo.post, new THREE.MeshBasicMaterial({ color: COL.green })); const head = new THREE.Mesh(sensorGeo.head, new THREE.MeshBasicMaterial({ color: COL.green })); head.position.y = 19.5;
    const ring = new THREE.Mesh(sensorGeo.ring, new THREE.MeshBasicMaterial({ color: COL.green, transparent: true, opacity: 0.8, depthWrite: false })); ring.position.y = 1.8;
    const pulse = new THREE.Mesh(sensorGeo.ring, new THREE.MeshBasicMaterial({ color: COL.green, transparent: true, opacity: 0, depthWrite: false })); pulse.position.y = 1.8;
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(sensorGeo.head), new THREE.LineBasicMaterial({ color: COL.ink })); outline.position.y = 19.5; outline.visible = false;
    g.add(post, head, ring, pulse, outline); scene.add(g); sensors[key] = { g, post, head, ring, pulse, outline, pos, top: pos.clone().add(new THREE.Vector3(0, 22, 0)), state: 'on', phase: hash(pos.x, pos.z) }; };
  SENSORS.forEach(s => makeSensor(s.id, sensorAt(s.road, s.t)));
  const candidateSensors = {};
  EDGES.forEach(e => { makeSensor('cand:' + e.id, sensorAt(e.id, 0.5)); const c = sensors['cand:' + e.id]; c.g.visible = false; candidateSensors[e.id] = c; });

  /* traffic dots (illustrative) */
  const MAXP = 600; const pg = new THREE.BufferGeometry(); const ppos = new Float32Array(MAXP * 3); pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3)); pg.setDrawRange(0, 0);
  const dots = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { ...common, uPx: { value: renderer.getPixelRatio() } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uPx; varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vec4 mv=viewMatrix*wp; gl_Position=projectionMatrix*mv; gl_PointSize=clamp(2600./-mv.z,1.6,4.5)*uPx; }`,
    fragmentShader: FOG + `varying vec3 vW; void main(){ vec2 c=gl_PointCoord-0.5; if(length(c)>0.5) discard; gl_FragColor=vec4(0.96,0.94,0.92,0.92*(1.-fogAmt(vW))); }` }));
  dots.renderOrder = 6; scene.add(dots);

  /* ---------------- state ---------------- */
  const S = { look: {}, sel: null, hover: null, focus: null, candidates: [], layers: { buildings: true, relief: true, dots: true }, frameCbs: [], W: 1, H: 1 };
  const cam = { cur: { tx: 90, tz: 30, dist: 2350, yaw: 0.36, pitch: 0.9 }, goal: { tx: 60, tz: 150, dist: 2050, yaw: 0.34, pitch: 0.56 }, padX: 0, padY: 0 };
  const statusStyle = st => ({ measured: [COL.green, 0], inferred: [COL.green, 1], forced: [COL.green, 1], unresolved: [COL.amber, 2], conflict: [COL.coral, 0], infeasible: [COL.coral, 1], unsolved: [COL.grey, 0] }[st] || [COL.grey, 0]);

  function applyLook() {
    EDGES.forEach(e => { const L = S.look[e.id] || { status: 'unsolved' }; const m = overlays[e.id].material.uniforms; const [c, mode] = statusStyle(L.status);
      m.uColor.value.set(c); m.uMode.value = mode; m.uSel.value = S.sel === e.id ? 1 : 0; m.uHover.value = S.hover === e.id ? 1 : 0; m.uLost.value = L.lost ? 1 : 0;
      const inFocus = !S.focus || S.focus.has(e.id) || S.sel === e.id; m.uAlpha.value = (L.status === 'unsolved' ? 0.55 : 1) * (inFocus ? 1 : 0.22); });
    // selection grid
    if (S.sel && edgeInfo[S.sel]) { const I = edgeInfo[S.sel]; const L = S.look[S.sel] || {}; gridMat.uniforms.uColor.value.set(statusStyle(L.status)[0]);
      gridMesh.position.set(I.mid.x, 1.6, I.mid.z); gridMesh.rotation.y = -Math.atan2(I.dir.y, I.dir.x); gridMesh.scale.set(I.len + 150, 1, 190); gridMat.uniforms.uSize.value.set(I.len + 150, 190);
      common.uFocus.value.set(I.mid.x, I.mid.z, I.len * 0.5 + 160, 1); common.uFocusCol.value.set(statusStyle(L.status)[0]); }
    else common.uFocus.value.set(0, 0, 0, 0);
    gridTarget = S.sel ? 1 : 0;
    // region grid for focus set
    if (S.focus && S.focus.size) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; S.focus.forEach(id => { const I = edgeInfo[id]; if (!I) return; [I.a, I.b].forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }); });
      regionMesh.position.set((x0 + x1) / 2, 1.5, (z0 + z1) / 2); regionMesh.rotation.y = 0; regionMesh.scale.set(x1 - x0 + 120, 1, z1 - z0 + 120); gridMat2.uniforms.uSize.value.set(x1 - x0 + 120, z1 - z0 + 120); gridMat2.uniforms.uColor.value.set(S.focusColor || COL.amber); regionTarget = 1; }
    else regionTarget = 0;
    common.uDim.value = S.focus ? 0.62 : 1;
    // sensors
    SENSORS.forEach(s => { const o = sensors[s.id]; const st = S.sensorState ? S.sensorState[s.id] : 'on'; const c = st === 'on' ? COL.green : COL.coral;
      o.post.material.color.set(st === 'on' ? COL.green : '#5a2a24'); o.head.material.color.set(st === 'on' ? COL.green : '#2a1714'); o.outline.visible = st !== 'on'; o.outline.material.color.set(c); o.ring.material.color.set(c); o.ring.material.opacity = st === 'on' ? 0.8 : 0.5; o.pulse.material.color.set(c); o.state = st; });
    Object.entries(candidateSensors).forEach(([id, o]) => { const on = S.candidates.includes(id); o.g.visible = on; if (on) { o.post.material.color.set(COL.ink); o.head.material.color.set('#0B0B0D'); o.outline.visible = true; o.outline.material.color.set(COL.ink); o.ring.material.color.set(COL.ink); o.pulse.material.color.set(COL.ink); o.state = 'cand'; } });
  }
  let gridTarget = 0, regionTarget = 0;

  function resize() { const r = canvas.getBoundingClientRect(); S.W = Math.max(1, r.width); S.H = Math.max(1, r.height); renderer.setSize(S.W, S.H, false); camera.aspect = S.W / S.H; camera.updateProjectionMatrix(); }
  function placeCamera(c) {
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
    camera.position.set(c.tx + c.dist * Math.sin(c.yaw) * cp, c.dist * sp, c.tz + c.dist * Math.cos(c.yaw) * cp);
    camera.lookAt(c.tx, 0, c.tz);
    // screen-space offset (keeps the subject clear of docked panels)
    camera.setViewOffset(S.W, S.H, cam.padX, cam.padY, S.W, S.H);
  }
  const V = new THREE.Vector3();
  function project(x, y, z) { V.set(x, y, z).project(camera); return { x: (V.x + 1) / 2 * S.W, y: (1 - V.y) / 2 * S.H, ok: V.z < 1 && V.z > -1 }; }
  function pick(sx, sy) {
    let best = null, bd = 18;
    Object.entries(sensors).forEach(([id, o]) => { if (!o.g.visible) return; const p = project(o.top.x, o.top.y - 2, o.top.z); if (!p.ok) return; const d = Math.hypot(p.x - sx, p.y - sy); if (d < 14 && d < bd) { bd = d; best = { type: id.startsWith('cand:') ? 'edge' : 'sensor', id: id.startsWith('cand:') ? id.slice(5) : id }; } });
    if (best) return best;
    EDGES.forEach(e => { const I = edgeInfo[e.id]; for (let k = 0; k < 8; k++) { const t1 = k / 8, t2 = (k + 1) / 8; const p1 = project(I.a.x + (I.b.x - I.a.x) * t1, 1, I.a.z + (I.b.z - I.a.z) * t1), p2 = project(I.a.x + (I.b.x - I.a.x) * t2, 1, I.a.z + (I.b.z - I.a.z) * t2); if (!p1.ok || !p2.ok) continue;
      const d = distPoly(sx, sy, [[p1.x, p1.y], [p2.x, p2.y]])[0]; if (d < bd) { bd = d; best = { type: 'edge', id: e.id }; } } });
    return best;
  }
  function worldPerPx() { return 2 * cam.cur.dist * Math.tan(camera.fov * Math.PI / 360) / S.H; }

  let raf, last = performance.now(); const pdata = [];
  function frame(now) {
    try { frameInner(now); } catch (err) { window.__sceneErr = (err && err.message) + ' | ' + (err && err.stack); console.error('scene frame', err && err.message); }
    raf = requestAnimationFrame(frame);
  }
  function frameInner(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; common.uTime.value = now / 1000;
    const k = rm ? 1 : 1 - Math.pow(0.0009, dt); ['tx', 'tz', 'dist', 'yaw', 'pitch'].forEach(q => { cam.cur[q] += (cam.goal[q] - cam.cur[q]) * k; });
    placeCamera(cam.cur);
    gridMat.uniforms.uA.value += (gridTarget - gridMat.uniforms.uA.value) * (rm ? 1 : 0.12);
    gridMat2.uniforms.uA.value += (regionTarget - gridMat2.uniforms.uA.value) * (rm ? 1 : 0.12);
    inst.visible = S.layers.buildings; stipple.visible = S.layers.relief; terrainMat.uniforms.uRelief.value = S.layers.relief ? 1 : 0;
    // sensor pulses
    Object.values(sensors).forEach(o => { if (!o.g.visible) return; const t = rm ? 0 : ((now / 1000 * 0.6 + o.phase) % 1); o.pulse.scale.setScalar(1 + t * 3.2); o.pulse.material.opacity = rm ? 0 : (1 - t) * (o.state === 'on' ? 0.5 : 0.7); });
    // dots
    let n = 0;
    if (S.layers.dots && !rm) EDGES.forEach(e => { const L = S.look[e.id]; if (!L || !['measured', 'inferred', 'forced'].includes(L.status) || !(L.value > 0)) return; if (S.focus && !S.focus.has(e.id) && S.sel !== e.id) return;
      const I = edgeInfo[e.id]; const cnt = Math.min(26, Math.max(2, Math.round(L.value / 55))); const spd = 10 + L.value / 45; const gap = I.len / cnt; const lanes = Math.min(2, e.lanes);
      for (let i = 0; i < cnt && n < MAXP; i++) { const d = (now / 1000 * spd + i * gap + (i % 2) * gap * 0.37) % I.len; const t = d / I.len; const lo = ((i % lanes) - (lanes - 1) / 2) * 3.5;
        ppos[n * 3] = I.a.x + (I.b.x - I.a.x) * t - I.dir.y * lo; ppos[n * 3 + 1] = roadY(I.a.x, I.a.z) + 2.2; ppos[n * 3 + 2] = I.a.z + (I.b.z - I.a.z) * t + I.dir.x * lo; n++; } });
    pg.setDrawRange(0, n); pg.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
    S.frameCbs.forEach(cb => cb(now));
  }

  resize(); applyLook(); raf = requestAnimationFrame(frame);

  return {
    THREE, camera, cam, edgeInfo, sensors, nodeById, bArrows,
    resize, project, pick, worldPerPx,
    onFrame(cb) { S.frameCbs.push(cb); },
    setLook(look) { S.look = look; applyLook(); },
    setSelected(id) { S.sel = id; applyLook(); },
    setHover(id) { if (S.hover === id) return; S.hover = id; applyLook(); },
    setFocus(set, color) { S.focus = set; S.focusColor = color; applyLook(); },
    setSensorState(map) { S.sensorState = map; applyLook(); },
    setCandidates(list) { S.candidates = list || []; applyLook(); },
    setLayers(l) { Object.assign(S.layers, l); },
    setPad(x, y) { cam.padX = x; cam.padY = y; },
    frameEdge(id, dist) { const I = edgeInfo[id]; if (!I) return; cam.goal.tx = I.mid.x; cam.goal.tz = I.mid.z; cam.goal.dist = dist || Math.max(720, Math.min(1100, I.len * 2.4)); },
    reset() { Object.assign(cam.goal, { tx: 60, tz: 150, dist: 2050, yaw: 0.34, pitch: 0.56 }); },
    setPlan(on) { cam.goal.pitch = on ? 1.5 : 0.56; if (on) cam.goal.yaw = 0; else cam.goal.yaw = 0.34; },
    renderNow(snap) { if (snap) Object.assign(cam.cur, cam.goal); frameInner(performance.now()); },
    dispose() { cancelAnimationFrame(raf); renderer.dispose(); }
  };
}
