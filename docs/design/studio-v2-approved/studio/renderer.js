// FLUX Studio — prototype spatial renderer (Canvas 2D, axonometric camera).
// Production: React Three Fiber scene with the same camera parameters; this file is the WebGL-free fallback.
export const C = { bg: '#0B0B0D', ground: '#111115', ink: '#F4F0EB', ink2: '#B8B2AA', ink3: '#8C877F', green: '#86FF9A', amber: '#FFC857', coral: '#FF7A64' };
const D2R = Math.PI / 180;

export function projector(cam, W, H) {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), p = cam.pitch * D2R, sp = Math.sin(p), cp = Math.cos(p), z = cam.zoom, ox = W / 2 + (cam.ox || 0), oy = H / 2 + (cam.oy || 0);
  const P = (x, y, h = 0) => { const dx = x - cam.tx, dy = y - cam.ty; const xr = dx * cy - dy * sy, yr = dx * sy + dy * cy; return [ox + xr * z, oy + (yr * sp - h * cp) * z, yr]; };
  const U = (sx, sy2) => { const xr = (sx - ox) / z, yr = (sy2 - oy) / (z * sp); return [xr * cy + yr * sy + cam.tx, -xr * sy + yr * cy + cam.ty]; };
  return { P, U, sp, cp };
}
const node = (net, id) => net.nodes.find(n => n.id === id);
function distSeg(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1; let t = ((px - x1) * dx + (py - y1) * dy) / L; t = Math.max(0, Math.min(1, t)); return [Math.hypot(px - x1 - t * dx, py - y1 - t * dy), t]; }

export function genCity(net) {
  const segs = net.edges.map(e => { const a = node(net, e.from), b = node(net, e.to); return a && b ? [a.x, a.y, b.x, b.y] : null; }).filter(Boolean);
  const out = []; let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let gx = -640; gx <= 640; gx += 62) for (let gy = -420; gy <= 420; gy += 62) {
    const w = 30 + rnd() * 20, d = 30 + rnd() * 20, tall = rnd(), h = 6 + Math.pow(tall, 2.2) * 84;
    const cx = gx + (rnd() - 0.5) * 10, cy = gy + (rnd() - 0.5) * 10, r = Math.hypot(w, d) / 2 + 22;
    const edge = Math.max(Math.abs(cx) / 640, Math.abs(cy) / 420); if (edge > 0.98 || rnd() < 0.07) continue;
    let ok = true;
    for (const s of segs) if (distSeg(cx, cy, ...s)[0] < r) { ok = false; break; }
    if (ok) for (const n of net.nodes) if (Math.hypot(n.x - cx, n.y - cy) < r + 16) { ok = false; break; }
    if (ok) out.push({ x: cx - w / 2, y: cy - d / 2, w, d, h, fade: Math.max(0, 1 - Math.pow(edge, 3)) });
  }
  return out;
}

const LOOK = {
  unsolved: { c: '#6E6A64', w: 2.2, dash: [] },
  measured: { c: C.green, w: 3.4, dash: [] },
  inferred: { c: C.green, w: 2.6, dash: [16, 6] },
  forced: { c: C.green, w: 2.6, dash: [2, 6] },
  unresolved: { c: C.amber, w: 2.6, dash: [6, 7] },
  conflict: { c: C.coral, w: 3, dash: [] },
  infeasible: { c: C.coral, w: 2.8, dash: [10, 6] }
};
export const GLYPH = { unsolved: '·', measured: '■', inferred: '=', forced: '≥0', unresolved: '?', conflict: '!', infeasible: '!' };

export function roadGeom(S, e) {
  const a = node(S.net, e.from), b = node(S.net, e.to); if (!a || !b) return null;
  return { a, b, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
}

export function hitTest(S, sx, sy) {
  const { P } = S.proj;
  for (const n of S.net.nodes) { const [x, y] = P(n.x, n.y, 10); if (Math.hypot(x - sx, y - sy) < 16) return { type: 'node', id: n.id }; }
  let best = null, bd = 12;
  for (const e of S.net.edges) { const g = roadGeom(S, e); if (!g) continue; const [x1, y1] = P(g.a.x, g.a.y), [x2, y2] = P(g.b.x, g.b.y); const [d] = distSeg(sx, sy, x1, y1, x2, y2); if (d < bd) { bd = d; best = { type: 'edge', id: e.id }; } }
  return best;
}

function poly(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); }
function tag(ctx, x, y, text, color, opts = {}) {
  ctx.font = `${opts.weight || 500} ${opts.size || 11}px "IBM Plex Mono", ui-monospace, monospace`;
  const w = ctx.measureText(text).width + 14, h = (opts.size || 11) + 10;
  const bx = opts.align === 'left' ? x : x - w / 2, by = y - h;
  ctx.fillStyle = opts.bg || 'rgba(11,11,13,0.92)'; ctx.fillRect(bx, by, w, h);
  ctx.strokeStyle = opts.border || color; ctx.globalAlpha *= opts.borderAlpha ?? 0.55; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1); ctx.globalAlpha /= opts.borderAlpha ?? 0.55;
  ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(text, bx + 7, by + h / 2 + 0.5);
  return { x: bx, y: by, w, h };
}

export function draw(ctx, S) {
  const { W, H, cam, net, look, time, alpha } = S; const { P, U, sp } = S.proj;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const schem = cam.pitch > 80;
  // ground plate
  ctx.globalAlpha = 1;
  poly(ctx, [P(-680, -460), P(680, -460), P(680, 460), P(-680, 460)]); ctx.fillStyle = C.ground; ctx.fill();
  // grid
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(244,240,235,0.045)'; ctx.beginPath();
  for (let x = -680; x <= 680; x += 40) { const a = P(x, -460), b = P(x, 460); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  for (let y = -460; y <= 460; y += 40) { const a = P(-680, y), b = P(680, y); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  ctx.stroke();
  // localized grid around focus
  if (S.focus) {
    const [fx, fy] = S.focus, R = 150; ctx.save();
    ctx.beginPath(); for (let i = 0; i <= 48; i++) { const t = i / 48 * Math.PI * 2; const p = P(fx + Math.cos(t) * R, fy + Math.sin(t) * R); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.closePath(); ctx.clip();
    ctx.strokeStyle = 'rgba(244,240,235,0.16)'; ctx.beginPath();
    for (let x = Math.floor((fx - R) / 20) * 20; x <= fx + R; x += 20) { const a = P(x, fy - R), b = P(x, fy + R); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    for (let y = Math.floor((fy - R) / 20) * 20; y <= fy + R; y += 20) { const a = P(fx - R, y), b = P(fx + R, y); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke(); ctx.restore();
  }
  // city context (not modelled)
  if (alpha.city > 0.01) {
    const yaw = cam.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const blocks = S.city.map(b => ({ b, depth: (b.x + b.w / 2 - cam.tx) * sy + (b.y + b.d / 2 - cam.ty) * cy })).sort((a, b) => a.depth - b.depth);
    for (const { b } of blocks) {
      const hh = b.h * (schem ? 0 : 1) * S.cityRise;
      const c = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.d], [b.x, b.y + b.d]];
      ctx.globalAlpha = alpha.city * b.fade * (S.lensDim || 1);
      if (hh > 0.5) {
        for (let i = 0; i < 4; i++) {
          const p1 = c[i], p2 = c[(i + 1) % 4];
          const nx = p2[1] - p1[1], ny = -(p2[0] - p1[0]); const nyr = nx * sy + ny * cy; if (nyr <= 0) continue;
          poly(ctx, [P(p1[0], p1[1]), P(p2[0], p2[1]), P(p2[0], p2[1], hh), P(p1[0], p1[1], hh)]);
          ctx.fillStyle = i % 2 ? '#18181D' : '#1C1C22'; ctx.fill();
        }
      }
      poly(ctx, c.map(q => P(q[0], q[1], hh))); ctx.fillStyle = hh > 40 ? '#2A2A31' : '#24242A'; ctx.fill();
      ctx.strokeStyle = 'rgba(244,240,235,0.07)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  drawNetwork(ctx, S, false);
  if (S.lens && S.lens.on && S.lens.x != null) drawLens(ctx, S);
}

function extStub(S, n) {
  const nb = S.net.edges.filter(e => e.from === n.id || e.to === n.id).map(e => node(S.net, e.from === n.id ? e.to : e.from)).filter(Boolean);
  let dx = 0, dy = 0; nb.forEach(m => { dx += m.x - n.x; dy += m.y - n.y; });
  const L = Math.hypot(dx, dy) || 1; return [-dx / L, -dy / L];
}

function drawNetwork(ctx, S, inLens) {
  const { net, look, time, alpha, cam } = S; const { P } = S.proj; const z = cam.zoom; const schem = cam.pitch > 80;
  const na = alpha.net;
  if (na < 0.01) return;
  ctx.save(); ctx.globalAlpha = na; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // external flows
  net.nodes.forEach(n => {
    const inf = +n.inflow || 0, out = +n.outflow || 0; if (!inf && !out) return;
    const [ux, uy] = extStub(S, n); const far = [n.x + ux * 90, n.y + uy * 90];
    const a = P(...far), b = P(n.x, n.y);
    ctx.strokeStyle = 'rgba(244,240,235,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    const [hx, hy] = inf ? b : a, [tx, ty] = inf ? a : b; arrow(ctx, tx + (hx - tx) * 0.62, ty + (hy - ty) * 0.62, hx - tx, hy - ty, 'rgba(244,240,235,0.8)', 6);
    if (alpha.labels > 0.01) { ctx.globalAlpha = na * alpha.labels; tag(ctx, a[0], a[1] - 6, (inf ? '+' + inf + ' in' : '−' + out + ' out'), C.ink2, { borderAlpha: 0.25 }); ctx.globalAlpha = na; }
  });
  // roads
  const order = [...net.edges];
  for (const e of order) {
    const g = roadGeom(S, e); if (!g) continue;
    const st = look(e.id); const L = LOOK[st.status] || LOOK.unsolved;
    const a = P(g.a.x, g.a.y), b = P(g.b.x, g.b.y);
    const sel = S.sel && S.sel.type === 'edge' && S.sel.id === e.id, hov = S.hover && S.hover.type === 'edge' && S.hover.id === e.id;
    const rel = S.related && S.related.has(e.id);
    const dim = S.sel && !sel && !rel && S.dimOthers ? 0.38 : 1;
    ctx.globalAlpha = na * dim * (st.reveal ?? 1);
    ctx.setLineDash([]); ctx.strokeStyle = '#1D1D23'; ctx.lineWidth = Math.max(7, 15 * z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    if (sel || hov) { ctx.strokeStyle = 'rgba(244,240,235,0.85)'; ctx.lineWidth = Math.max(9, 15 * z) + 3; ctx.globalAlpha *= sel ? 0.55 : 0.25; ctx.stroke(); ctx.globalAlpha = na * dim * (st.reveal ?? 1); }
    if (st.lost) { ctx.strokeStyle = C.coral; ctx.lineWidth = Math.max(9, 15 * z) + 2; ctx.globalAlpha *= 0.25 + 0.2 * Math.sin(time * 4); ctx.stroke(); ctx.globalAlpha = na * dim * (st.reveal ?? 1); }
    if (st.ghost) { ctx.strokeStyle = C.green; ctx.lineWidth = Math.max(8, 13 * z); ctx.globalAlpha *= 0.18; ctx.stroke(); ctx.globalAlpha = na * dim * (st.reveal ?? 1); }
    ctx.strokeStyle = L.c; ctx.lineWidth = L.w; ctx.setLineDash(L.dash); ctx.lineDashOffset = st.status === 'unresolved' && !S.rm ? -time * 6 : 0;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
    arrow(ctx, a[0] + (b[0] - a[0]) * 0.56, a[1] + (b[1] - a[1]) * 0.56, b[0] - a[0], b[1] - a[1], L.c, 5.5);
    // illustrative particles (never tracked vehicles)
    if (!S.rm && st.value > 0 && ['measured', 'inferred'].includes(st.status)) {
      const len = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y), gap = 34, speed = 18 + st.value / 900 * 70, off = (time * speed) % gap;
      ctx.fillStyle = 'rgba(244,240,235,0.85)';
      for (let d = off; d < len; d += gap) { const t = d / len; const p = P(g.a.x + (g.b.x - g.a.x) * t, g.a.y + (g.b.y - g.a.y) * t); ctx.beginPath(); ctx.arc(p[0], p[1], 1.8, 0, Math.PI * 2); ctx.fill(); }
    }
    // sensor post
    const m = (net.measurements || {})[e.id];
    const cand = S.candidates && S.candidates.has(e.id);
    if (m || cand) {
      const t = 0.3, gx = g.a.x + (g.b.x - g.a.x) * t, gy = g.a.y + (g.b.y - g.a.y) * t;
      const base = P(gx, gy), top = P(gx, gy, schem ? 0 : 26);
      const on = m && m.active, colr = cand && !m ? C.ink : on ? (st.status === 'conflict' ? C.coral : C.green) : C.coral;
      ctx.globalAlpha = na * dim;
      ctx.strokeStyle = colr; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
      const s = 9;
      if (cand && !m) {
        ctx.setLineDash([3, 3]); ctx.strokeRect(top[0] - s / 2, top[1] - s, s, s); ctx.setLineDash([]);
        if (!S.rm) { const k = (time * 0.8) % 1; ctx.globalAlpha = na * (1 - k); ctx.beginPath(); ctx.arc(base[0], base[1], 6 + k * 18, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = na * dim; }
      } else if (on) { ctx.fillStyle = colr; ctx.fillRect(top[0] - s / 2, top[1] - s, s, s); }
      else { ctx.fillStyle = C.bg; ctx.fillRect(top[0] - s / 2, top[1] - s, s, s); ctx.strokeRect(top[0] - s / 2 + 0.5, top[1] - s + 0.5, s - 1, s - 1); ctx.beginPath(); ctx.moveTo(top[0] - 3, top[1] - s + 2); ctx.lineTo(top[0] + 3, top[1] - 2); ctx.moveTo(top[0] + 3, top[1] - s + 2); ctx.lineTo(top[0] - 3, top[1] - 2); ctx.stroke(); }
    }
  }
  // junctions
  for (const n of net.nodes) {
    const sel = S.sel && S.sel.type === 'node' && S.sel.id === n.id, hov = S.hover && S.hover.type === 'node' && S.hover.id === n.id, pend = S.pending === n.id;
    const h = schem ? 0 : 10, r = 9;
    const c4 = [[n.x - r, n.y - r], [n.x + r, n.y - r], [n.x + r, n.y + r], [n.x - r, n.y + r]];
    ctx.globalAlpha = na * (S.sel && !sel && S.dimOthers && !(S.relatedNodes && S.relatedNodes.has(n.id)) ? 0.45 : 1);
    if (h) { poly(ctx, [P(...c4[3]), P(...c4[2]), P(c4[2][0], c4[2][1], h), P(c4[3][0], c4[3][1], h)]); ctx.fillStyle = '#2B2B32'; ctx.fill(); poly(ctx, [P(...c4[1]), P(...c4[2]), P(c4[2][0], c4[2][1], h), P(c4[1][0], c4[1][1], h)]); ctx.fillStyle = '#25252B'; ctx.fill(); }
    poly(ctx, c4.map(q => P(q[0], q[1], h))); ctx.fillStyle = sel || pend ? C.ink : '#3A3A42'; ctx.fill();
    ctx.strokeStyle = sel || hov || pend ? C.ink : 'rgba(244,240,235,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    if (alpha.labels > 0.01) { const p = P(n.x, n.y, h); ctx.globalAlpha *= alpha.labels; ctx.font = '600 12px "IBM Plex Mono", monospace'; ctx.fillStyle = sel ? C.ink : C.ink2; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(n.id, p[0], p[1] - 10); }
  }
  // road tags (anchored)
  if (alpha.labels > 0.01) {
    for (const e of net.edges) {
      const g = roadGeom(S, e); if (!g) continue; const st = look(e.id);
      const sel = S.sel && S.sel.type === 'edge' && S.sel.id === e.id;
      if (S.sel && !sel && S.dimOthers && !(S.related && S.related.has(e.id))) ctx.globalAlpha = na * alpha.labels * 0.35; else ctx.globalAlpha = na * alpha.labels * (st.reveal ?? 1);
      const base = P(g.mx, g.my), lift = schem ? 14 : 34;
      const L = LOOK[st.status] || LOOK.unsolved;
      ctx.strokeStyle = L.c; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(base[0], base[1] - lift); ctx.stroke();
      ctx.fillStyle = L.c; ctx.fillRect(base[0] - 2.5, base[1] - 2.5, 5, 5);
      const v = st.value != null ? S.fmt(st.value) : '';
      const txt = `${GLYPH[st.status] || '·'} ${e.id}${v !== '' ? '  ' + v : st.status === 'unresolved' ? '  ?' : ''}`;
      tag(ctx, base[0], base[1] - lift, txt, st.status === 'unsolved' ? C.ink2 : L.c, { bg: sel ? '#17171B' : undefined, borderAlpha: sel ? 0.9 : 0.45 });
    }
  }
  // road preview (builder)
  if (S.preview) { const a = P(S.preview.x1, S.preview.y1, 10), b = P(S.preview.x2, S.preview.y2); ctx.globalAlpha = 0.9; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]); arrow(ctx, b[0], b[1], b[0] - a[0], b[1] - a[1], C.ink, 6); }
  if (S.ghostNode) { const p = P(S.ghostNode.x, S.ghostNode.y); ctx.globalAlpha = 0.7; ctx.strokeStyle = C.ink; ctx.setLineDash([3, 3]); ctx.strokeRect(p[0] - 9, p[1] - 9 * S.proj.sp, 18, 18 * S.proj.sp); ctx.setLineDash([]); }
  // leader line to anchored inspector
  if (S.leader) { ctx.globalAlpha = 0.75; ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(S.leader[0], S.leader[1]); ctx.lineTo(S.leader[2], S.leader[3]); ctx.stroke(); ctx.fillStyle = C.ink; ctx.fillRect(S.leader[0] - 3, S.leader[1] - 3, 6, 6); }
  ctx.restore();
}

function arrow(ctx, x, y, dx, dy, color, s) {
  const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + ux * s, y + uy * s); ctx.lineTo(x - ux * s - uy * s * 0.8, y - uy * s + ux * s * 0.8); ctx.lineTo(x - ux * s + uy * s * 0.8, y - uy * s - ux * s * 0.8); ctx.closePath(); ctx.fill();
}

function drawLens(ctx, S) {
  const { x, y, r } = S.lens; const { U, P } = S.proj;
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#09090B'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(244,240,235,0.09)'; ctx.lineWidth = 1; ctx.beginPath();
  const [wx, wy] = U(x, y);
  for (let gx = Math.floor((wx - 400) / 20) * 20; gx <= wx + 400; gx += 20) { const a = P(gx, wy - 400), b = P(gx, wy + 400); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  for (let gy = Math.floor((wy - 400) / 20) * 20; gy <= wy + 400; gy += 20) { const a = P(wx - 400, gy), b = P(wx + 400, gy); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  ctx.stroke();
  drawNetwork(ctx, { ...S, alpha: { ...S.alpha, city: 0, labels: 0 }, leader: null }, true);
  // lens annotations: relations + conservation
  S.net.nodes.forEach(n => { const p = P(n.x, n.y, 10); if (Math.hypot(p[0] - x, p[1] - y) > r + 10) return; const info = S.nodeInfo(n.id); if (info) tag(ctx, p[0] + 12, p[1] + 26, info, C.ink, { align: 'left', borderAlpha: 0.3 }); });
  S.net.edges.forEach(e => { const g = roadGeom(S, e); if (!g) return; const p = P(g.mx, g.my); if (Math.hypot(p[0] - x, p[1] - y) > r) return; const info = S.edgeInfo(e.id); if (info) tag(ctx, p[0], p[1] - 10, info.t, info.c, { borderAlpha: 0.6 }); });
  ctx.restore();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5;
  [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(x + a * (r - 8), y + b * (r - 8)); ctx.lineTo(x + a * (r + 8), y + b * (r + 8)); ctx.stroke(); });
  ctx.font = '500 10px "IBM Plex Mono", monospace'; ctx.fillStyle = C.ink2; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('FLUX LENS', x, y + r + 14);
}
