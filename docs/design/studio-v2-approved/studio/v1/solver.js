// FLUX Studio — prototype solver (framework-independent).
// Production replaces this with the tested FLUX engine; the output shape is the contract the UI reads.
// Convention per junction v:  Σ out(v) − Σ in(v) = inflow(v) − outflow(v).  Measurements add rows x_e = value.
export const EPS = 1e-9;
const TOL = 1e-6;
const clean = v => (Math.abs(v) < TOL ? 0 : Math.round(v * 1e6) / 1e6);
const fmtN = v => { const c = clean(v); return Number.isInteger(c) ? String(c) : c.toFixed(2); };

export function buildSystem(net) {
  const E = net.edges, V = net.nodes;
  const col = Object.fromEntries(E.map((e, i) => [e.id, i]));
  const rows = [];
  V.forEach(v => {
    const c = new Array(E.length).fill(0); let touched = false;
    E.forEach((e, i) => { if (e.from === v.id) { c[i] += 1; touched = true; } if (e.to === v.id) { c[i] -= 1; touched = true; } });
    const ext = (+v.inflow || 0) - (+v.outflow || 0);
    if (touched || ext) rows.push({ kind: 'junction', id: v.id, coef: c, rhs: ext });
  });
  Object.entries(net.measurements || {}).forEach(([id, m]) => {
    if (!m || !m.active || col[id] === undefined || !Number.isFinite(+m.value)) return;
    const c = new Array(E.length).fill(0); c[col[id]] = 1;
    rows.push({ kind: 'measure', id, coef: c, rhs: +m.value, synthetic: !!m.synthetic });
  });
  return { E, V, col, rows };
}

export function rref(rows, n, names) {
  const m = rows.length;
  const M = rows.map((r, i) => { const t = new Array(m).fill(0); t[i] = 1; return { a: r.coef.slice(), b: r.rhs, t }; });
  const piv = [], steps = []; let r = 0;
  const comb = (dst, src, g) => { for (let k = 0; k < n; k++) dst.a[k] += g * src.a[k]; dst.b += g * src.b; for (let k = 0; k < m; k++) dst.t[k] += g * src.t[k]; };
  for (let c = 0; c < n && r < m; c++) {
    let p = -1, best = EPS;
    for (let i = r; i < m; i++) if (Math.abs(M[i].a[c]) > best) { best = Math.abs(M[i].a[c]); p = i; }
    if (p < 0) continue;
    if (p !== r) { [M[p], M[r]] = [M[r], M[p]]; steps.push(`Swap R${r + 1} ↔ R${p + 1}`); }
    const f = M[r].a[c];
    if (Math.abs(f - 1) > EPS) { const s = 1 / f; M[r].a = M[r].a.map(v => v * s); M[r].b *= s; M[r].t = M[r].t.map(v => v * s); steps.push(`R${r + 1} ← R${r + 1} ÷ ${fmtN(f)}`); }
    for (let i = 0; i < m; i++) {
      if (i === r) continue; const g = M[i].a[c];
      if (Math.abs(g) > EPS) { comb(M[i], M[r], -g); steps.push(`R${i + 1} ← R${i + 1} ${g > 0 ? '−' : '+'} ${Math.abs(g) === 1 ? '' : fmtN(Math.abs(g)) + '·'}R${r + 1}   (eliminate ${names[c]})`); }
    }
    piv.push(c); r++;
  }
  M.forEach(row => { row.a = row.a.map(clean); row.b = clean(row.b); row.t = row.t.map(clean); });
  return { M, piv, rank: r, steps };
}

/* Fourier–Motzkin on constraints a·t ≤ c */
function fmEliminate(cons, j) {
  const pos = [], neg = [], out = [];
  for (const q of cons) { const v = q.a[j]; if (v > EPS) pos.push(q); else if (v < -EPS) neg.push(q); else out.push(q); }
  for (const p of pos) for (const q of neg) {
    const lp = p.a[j], lq = -q.a[j];
    const a = p.a.map((v, i) => v * lq + q.a[i] * lp); a[j] = 0;
    out.push({ a, c: p.c * lq + q.c * lp });
  }
  const seen = new Set();
  return out.filter(q => { const k = q.a.map(v => v.toFixed(6)).join(',') + '|' + q.c.toFixed(6); if (seen.has(k)) return false; seen.add(k); return true; });
}
function fmFeasible(cons, k) {
  let C = cons;
  for (let j = 0; j < k; j++) { C = fmEliminate(C, j); if (C.length > 4000) return null; }
  return C.every(q => q.c >= -TOL);
}
function fmRange(cons, k, p, q) {
  // y = p + q·t  →  y − q·t ≤ p ,  −y + q·t ≤ −p   (y is index k)
  let C = cons.map(c => ({ a: [...c.a, 0], c: c.c }));
  C.push({ a: [...q.map(v => -v), 1], c: p });
  C.push({ a: [...q, -1], c: -p });
  for (let j = 0; j < k; j++) { C = fmEliminate(C, j); if (C.length > 4000) return null; }
  let lo = -Infinity, hi = Infinity;
  for (const c of C) { const a = c.a[k]; if (a > EPS) hi = Math.min(hi, c.c / a); else if (a < -EPS) lo = Math.max(lo, c.c / a); }
  return [clean(lo), clean(hi)];
}

function core(net) {
  const S = buildSystem(net); const n = S.E.length; const names = S.E.map(e => e.id);
  const { M, piv, rank, steps } = rref(S.rows, n, names);
  const conflicts = [];
  for (let i = rank; i < M.length; i++) if (Math.abs(M[i].b) > TOL) conflicts.push({ residual: M[i].b, rows: M[i].t.map((v, j) => (Math.abs(v) > EPS ? j : -1)).filter(j => j >= 0) });
  const free = [...Array(n).keys()].filter(c => !piv.includes(c));
  const pivRow = {}; piv.forEach((c, i) => { pivRow[c] = i; });
  const kind = new Array(n), value = new Array(n).fill(null), deps = new Array(n).fill(null);
  for (let c = 0; c < n; c++) {
    if (pivRow[c] === undefined) { kind[c] = 'free'; continue; }
    const row = M[pivRow[c]]; const d = free.filter(f => Math.abs(row.a[f]) > EPS);
    if (!d.length) { kind[c] = 'determined'; value[c] = row.b; } else { kind[c] = 'dependent'; deps[c] = d; }
  }
  return { S, n, names, M, piv, rank, steps, conflicts, free, pivRow, kind, value, deps };
}

export function solve(net) {
  const C = core(net); const { S, n, names, M, piv, rank, steps, conflicts, free, pivRow, kind, value } = C;
  const consistent = conflicts.length === 0;
  const measured = new Set(S.rows.filter(r => r.kind === 'measure').map(r => r.id));
  const k = free.length;
  // nonnegativity: x = p + Q t ,  t = free vars
  const p = new Array(n).fill(0), Q = Array.from({ length: n }, () => new Array(k).fill(0));
  for (let c = 0; c < n; c++) {
    if (pivRow[c] !== undefined) { const row = M[pivRow[c]]; p[c] = row.b; free.forEach((f, j) => { Q[c][j] = -row.a[f]; }); }
    else { Q[c][free.indexOf(c)] = 1; }
  }
  let feasible = null; const range = new Array(n).fill(null); let rangesEvaluated = true;
  if (consistent) {
    if (k === 0) feasible = p.every(v => v >= -TOL);
    else {
      const cons = p.map((pv, c) => ({ a: Q[c].map(v => -v), c: pv }));
      const f = fmFeasible(cons, k);
      if (f === null) { rangesEvaluated = false; }
      else {
        feasible = f;
        if (f) for (let c = 0; c < n; c++) if (kind[c] !== 'determined') { const r = fmRange(cons, k, p[c], Q[c]); if (!r) rangesEvaluated = false; range[c] = r; }
      }
    }
  }
  const status = new Array(n), val = new Array(n).fill(null);
  const conflictMeasures = new Set();
  conflicts.forEach(cf => cf.rows.forEach(ri => { const r = S.rows[ri]; if (r.kind === 'measure') conflictMeasures.add(r.id); }));
  for (let c = 0; c < n; c++) {
    const id = names[c];
    if (!consistent) { status[c] = conflictMeasures.has(id) ? 'conflict' : (measured.has(id) ? 'measured' : 'unsolved'); if (measured.has(id)) val[c] = S.rows.find(r => r.kind === 'measure' && r.id === id).rhs; continue; }
    if (kind[c] === 'determined') {
      val[c] = clean(value[c]);
      status[c] = val[c] < -TOL ? 'infeasible' : (measured.has(id) ? 'measured' : 'inferred');
    } else {
      const r = range[c];
      if (feasible && r && Math.abs(r[1] - r[0]) < TOL) { status[c] = 'forced'; val[c] = r[0]; }
      else status[c] = 'unresolved';
    }
  }
  // relations for unresolved
  const relation = new Array(n).fill(null);
  const termStr = (coef, id, first) => { const s = coef < 0 ? '−' : '+'; const a = Math.abs(coef); const body = (a === 1 ? '' : fmtN(a) + '·') + id; return first ? (coef < 0 ? '−' + body : body) : ` ${s} ${body}`; };
  for (let c = 0; c < n; c++) {
    if (status[c] !== 'unresolved') continue;
    let rowIdx = pivRow[c];
    if (rowIdx === undefined) rowIdx = piv.findIndex((pc, i) => Math.abs(M[i].a[c]) > EPS);
    if (rowIdx === undefined || rowIdx < 0) continue;
    const row = M[rowIdx]; let s = ''; let first = true;
    row.a.forEach((v, j) => { if (Math.abs(v) > EPS) { s += termStr(v, names[j], first); first = false; } });
    relation[c] = `${s} = ${fmtN(row.b)}`;
  }
  // provenance: which original rows determine a value
  const source = new Array(n).fill(null);
  for (let c = 0; c < n; c++) if (kind[c] === 'determined' && pivRow[c] !== undefined) source[c] = M[pivRow[c]].t.map((v, j) => (Math.abs(v) > EPS ? j : -1)).filter(j => j >= 0);
  const determinedSet = new Set(names.filter((id, c) => ['measured', 'inferred', 'forced'].includes(status[c])));
  // recommendations: measuring an unresolved road (value-independent structure)
  const recommendations = [];
  if (consistent) {
    names.forEach((id, c) => {
      if (status[c] !== 'unresolved' || measured.has(id)) return;
      const trial = JSON.parse(JSON.stringify(net)); trial.measurements = trial.measurements || {}; trial.measurements[id] = { value: 0, active: true };
      const T = core(trial);
      const gainIds = names.filter((nm, j) => T.kind[j] === 'determined' && !determinedSet.has(nm));
      recommendations.push({ id, gain: gainIds.length, gainIds, rankAfter: T.rank });
    });
    recommendations.sort((a, b) => b.gain - a.gain || a.id.localeCompare(b.id));
  }
  // influence: roads that lose determinacy if one measurement is removed
  const influence = {};
  Object.entries(net.measurements || {}).forEach(([id, m]) => {
    if (!m || !m.active) return;
    const trial = JSON.parse(JSON.stringify(net)); trial.measurements[id].active = false;
    const T = core(trial);
    influence[id] = names.filter((nm, j) => determinedSet.has(nm) && T.kind[j] !== 'determined' && !(T.conflicts.length));
  });
  const rowLabel = r => (r.kind === 'junction' ? `Junction ${r.id}` : `Sensor ${r.id}${r.synthetic ? ' (synthetic)' : ''}`);
  const eqStr = r => {
    if (r.kind === 'measure') return `${r.id} = ${fmtN(r.rhs)}`;
    const outs = [], ins = [];
    r.coef.forEach((v, j) => { if (v > 0) outs.push(names[j]); if (v < 0) ins.push(names[j]); });
    const v = S.V.find(x => x.id === r.id) || {};
    const L = [...ins]; if (+v.inflow) L.push(fmtN(+v.inflow));
    const R = [...outs]; if (+v.outflow) R.push(fmtN(+v.outflow));
    return `${L.join(' + ') || '0'} = ${R.join(' + ') || '0'}`;
  };
  const equations = S.rows.map((r, i) => ({ i, kind: r.kind, id: r.id, label: rowLabel(r), eq: eqStr(r), coef: r.coef, rhs: r.rhs, synthetic: !!r.synthetic }));
  const cnt = s => status.filter(x => x === s).length;
  return {
    n, names, rank, nullity: n - rank, free: free.map(f => names[f]), steps,
    consistent, conflicts: conflicts.map(cf => ({ residual: clean(cf.residual), rows: cf.rows, labels: cf.rows.map(ri => rowLabel(S.rows[ri])) })),
    feasible, rangesEvaluated, status, value: val, range, relation, source, equations,
    sourceLabels: source.map(s => (s ? s.map(ri => rowLabel(S.rows[ri])) : null)),
    counts: { junctions: net.nodes.length, roads: n, measurements: S.rows.filter(r => r.kind === 'measure').length,
      measured: cnt('measured'), inferred: cnt('inferred'), forced: cnt('forced'), unresolved: cnt('unresolved'),
      determined: cnt('measured') + cnt('inferred') + cnt('forced'), infeasible: cnt('infeasible') },
    recommendations, influence, fmtN
  };
}
export { fmtN };
