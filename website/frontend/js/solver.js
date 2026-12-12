/* Nutriqo v5.0 — small exact MILP solver for the browser preview.
 *
 * LP relaxations are solved with a bounded-variable simplex method (dense tableau):
 * a two-phase primal simplex at the root, then a dual simplex to re-optimise each
 * branch-and-bound child from its parent's basis (warm start). Branching is depth-first
 * on the most fractional integer variable, with pruning by bound.
 *
 * It is written for small models (the browser shortlist of ~160 products, ~60 rows).
 * The node count, bound and gap it reports are real values from this solver, not COPT.
 */
(function (root) {
  "use strict";
  const FEAS = 1e-7, OPT = 1e-9, PIV = 1e-9, INT = 1e-6;

  /** Convert model {lb,ub,obj,rows:[name,Map,sense,rhs]} to a simplex state. */
  function initState(model) {
    const n = model.names.length, m = model.rows.length, N = n + 2 * m;
    const T = new Float64Array(m * N);
    const lb = new Float64Array(N), ub = new Float64Array(N), val = new Float64Array(N);
    const basis = new Int32Array(m), xB = new Float64Array(m);
    for (let j = 0; j < n; j++) { lb[j] = model.lb[j]; ub[j] = model.ub[j]; val[j] = lb[j]; }
    model.rows.forEach(([, row, sense, rhs], i) => {
      let res = rhs;
      for (const [j, a] of row) res -= a * lb[j];
      const g = res >= 0 ? 1 : -1;
      for (const [j, a] of row) T[i * N + j] = g * a;
      const s = n + i, art = n + m + i;
      T[i * N + s] = g * (sense === ">=" ? -1 : 1);
      lb[s] = 0; ub[s] = sense === "=" ? 0 : Infinity; val[s] = 0;
      T[i * N + art] = 1; lb[art] = 0; ub[art] = Infinity;
      basis[i] = art; xB[i] = Math.abs(res);
    });
    const isBasic = new Uint8Array(N);
    for (let i = 0; i < m; i++) isBasic[basis[i]] = 1;
    return { n, m, N, T, lb, ub, val, basis, xB, isBasic, d: new Float64Array(N), c: new Float64Array(N), iters: 0 };
  }

  function clone(S) {
    return { n: S.n, m: S.m, N: S.N, T: S.T.slice(), lb: S.lb.slice(), ub: S.ub.slice(), val: S.val.slice(),
      basis: S.basis.slice(), xB: S.xB.slice(), isBasic: S.isBasic.slice(), d: S.d.slice(), c: S.c, iters: 0 };
  }

  function setCosts(S, c) {
    S.c = c;
    const { m, N, T, basis, d } = S;
    for (let j = 0; j < N; j++) d[j] = c[j];
    for (let i = 0; i < m; i++) {
      const cb = c[basis[i]];
      if (cb === 0) continue;
      const off = i * N;
      for (let j = 0; j < N; j++) d[j] -= cb * T[off + j];
    }
  }

  function pivot(S, r, j) {
    const { m, N, T, d } = S, off = r * N, p = T[off + j];
    for (let k = 0; k < N; k++) T[off + k] /= p;
    for (let i = 0; i < m; i++) {
      if (i === r) continue;
      const f = T[i * N + j];
      if (f === 0) continue;
      const oi = i * N;
      for (let k = 0; k < N; k++) T[oi + k] -= f * T[off + k];
    }
    const fd = d[j];
    if (fd !== 0) for (let k = 0; k < N; k++) d[k] -= fd * T[off + k];
    S.isBasic[S.basis[r]] = 0; S.basis[r] = j; S.isBasic[j] = 1;
  }

  /** Primal simplex from a primal-feasible basis. Returns "optimal" | "unbounded" | "iter". */
  function primal(S, maxIter) {
    const { m, N, T, lb, ub, val, basis, xB, d, isBasic } = S;
    let bland = false, stall = 0;
    for (let it = 0; it < maxIter; it++) {
      S.iters++;
      let j = -1, best = 0, dir = 0;
      for (let k = 0; k < N; k++) {
        if (isBasic[k] || ub[k] - lb[k] < FEAS) continue;
        const atLower = val[k] <= lb[k] + FEAS;
        let score = 0, dd = 0;
        if (atLower && d[k] < -OPT) { score = -d[k]; dd = 1; }
        else if (!atLower && d[k] > OPT) { score = d[k]; dd = -1; }
        if (!dd) continue;
        if (bland) { j = k; dir = dd; break; }
        if (score > best) { best = score; j = k; dir = dd; }
      }
      if (j < 0) return "optimal";
      let t = ub[j] - lb[j], r = -1;
      for (let i = 0; i < m; i++) {
        const a = dir * T[i * N + j];
        if (Math.abs(a) < PIV) continue;
        const k = basis[i];
        let lim;
        if (a > 0) lim = (xB[i] - lb[k]) / a;
        else { if (ub[k] === Infinity) continue; lim = (ub[k] - xB[i]) / -a; }
        if (lim < 0) lim = 0;
        if (lim < t - 1e-12 || (bland && Math.abs(lim - t) <= 1e-12 && r >= 0 && basis[i] < basis[r])) { t = lim; r = i; }
      }
      if (t === Infinity) return "unbounded";
      stall = t < 1e-12 ? stall + 1 : 0;
      if (stall > 50) bland = true;
      for (let i = 0; i < m; i++) xB[i] -= dir * t * T[i * N + j];
      if (r < 0) { val[j] = dir > 0 ? ub[j] : lb[j]; continue; }       // bound flip
      const leaving = basis[r], a = dir * T[r * N + j];
      val[leaving] = a > 0 ? lb[leaving] : ub[leaving];
      const enteringVal = (dir > 0 ? val[j] : val[j]) + dir * t;
      pivot(S, r, j);
      xB[r] = enteringVal;
      val[j] = enteringVal;
    }
    return "iter";
  }

  /** Dual simplex from a dual-feasible basis. Returns "optimal" | "infeasible" | "iter". */
  function dual(S, maxIter) {
    const { m, N, T, lb, ub, val, basis, xB, d, isBasic } = S;
    for (let it = 0; it < maxIter; it++) {
      S.iters++;
      let r = -1, worst = FEAS, up = false;
      for (let i = 0; i < m; i++) {
        const k = basis[i];
        if (xB[i] < lb[k] - worst) { worst = lb[k] - xB[i]; r = i; up = true; }
        else if (xB[i] > ub[k] + worst) { worst = xB[i] - ub[k]; r = i; up = false; }
      }
      if (r < 0) return "optimal";
      const off = r * N;
      let j = -1, best = Infinity, dir = 0;
      for (let k = 0; k < N; k++) {
        if (isBasic[k] || ub[k] - lb[k] < FEAS) continue;
        const a = T[off + k];
        if (Math.abs(a) < PIV) continue;
        const atLower = val[k] <= lb[k] + FEAS;
        // basic change is -dir*a*t: need it positive when up, negative when down
        let dd = 0;
        if (atLower) { if ((up && a < 0) || (!up && a > 0)) dd = 1; }
        else { if ((up && a > 0) || (!up && a < 0)) dd = -1; }
        if (!dd) continue;
        const ratio = Math.abs(d[k]) / Math.abs(a);
        if (ratio < best - 1e-12) { best = ratio; j = k; dir = dd; }
      }
      if (j < 0) return "infeasible";
      const leaving = basis[r], target = up ? lb[leaving] : ub[leaving];
      const t = Math.abs((target - xB[r]) / T[off + j]);
      for (let i = 0; i < m; i++) xB[i] -= dir * t * T[i * N + j];
      val[leaving] = target;
      const enteringVal = val[j] + dir * t;
      pivot(S, r, j);
      xB[r] = enteringVal; val[j] = enteringVal;
    }
    return "iter";
  }

  function values(S) {
    const x = S.val.slice();
    for (let i = 0; i < S.m; i++) x[S.basis[i]] = S.xB[i];
    return x;
  }
  function objective(S, cost) {
    const x = values(S); let z = 0;
    for (let j = 0; j < cost.length; j++) if (cost[j]) z += cost[j] * x[j];
    return z;
  }

  function solveRoot(model) {
    const S = initState(model), { n, m, N } = S;
    const c1 = new Float64Array(N);
    for (let i = 0; i < m; i++) c1[n + m + i] = 1;
    setCosts(S, c1);
    const p1 = primal(S, 20000);
    if (p1 !== "optimal") return { S, status: "error" };
    if (objective(S, c1) > 1e-6) return { S, status: "infeasible" };
    for (let i = 0; i < m; i++) { const a = n + m + i; S.ub[a] = 0; if (!S.isBasic[a]) S.val[a] = 0; }
    const c2 = new Float64Array(N);
    for (let j = 0; j < n; j++) c2[j] = model.obj[j];
    setCosts(S, c2);
    const p2 = primal(S, 20000);
    return { S, status: p2 === "optimal" ? "optimal" : p2 };
  }

  function applyBound(S, j, lo, hi) {
    // Only basic (fractional) variables are branched on; nonbasic ones sit at integral bounds.
    S.lb[j] = lo; S.ub[j] = hi;
    if (!S.isBasic[j]) {
      const target = Math.min(Math.max(S.val[j], lo), hi), delta = target - S.val[j];
      if (delta) { for (let i = 0; i < S.m; i++) S.xB[i] -= delta * S.T[i * S.N + j]; S.val[j] = target; }
    }
  }

  /** Branch-and-bound over the integer variables of `model`. */
  function solveMILP(model, opts = {}) {
    const t0 = (typeof performance !== "undefined" ? performance : Date).now();
    const now = () => (typeof performance !== "undefined" ? performance : Date).now() - t0;
    const timeLimit = opts.timeLimitMs || 6000, nodeLimit = opts.nodeLimit || 50000;
    const ints = []; model.integer.forEach((b, j) => { if (b) ints.push(j); });
    const cost = new Float64Array(model.names.length); model.obj.forEach((c, j) => { cost[j] = c; });
    const prio = model.names.map((nm) => (/^(o_|z_|y$)/.test(nm) ? 1 : 0));

    const root0 = solveRoot(model);
    if (root0.status !== "optimal") {
      return { status: root0.status === "infeasible" ? "infeasible" : "error", x: null, objective: null, bestBound: null, gap: null, nodes: 1, timeMs: now(), rootBound: null };
    }
    const rootObj = objective(root0.S, cost);
    const cutoff = opts.cutoff != null ? opts.cutoff : Infinity;   // only accept solutions better than this
    let incumbent = null, incObj = cutoff, nodes = 1, limited = false;
    const stack = [{ S: root0.S, bound: rootObj, fresh: true }];
    const n = model.names.length;

    while (stack.length) {
      if (nodes >= nodeLimit || now() > timeLimit) { limited = true; break; }
      const node = stack.pop();
      if (node.bound >= incObj - 1e-9) continue;
      let S = node.S;
      if (!node.fresh) {
        S = clone(node.parent);
        applyBound(S, node.j, node.lo, node.hi);
        nodes++;
        const st = dual(S, 5000);
        if (st === "infeasible") continue;
        if (st !== "optimal") { const p = primal(S, 5000); if (p !== "optimal") continue; }
        // a few primal iterations clean up any dual infeasibility left by round-off
        if (primal(S, 2000) !== "optimal") continue;
      }
      const z = objective(S, cost);
      if (z >= incObj - 1e-9) continue;
      const x = values(S);
      // branch on structural yes/no decisions (stall, canteen order, rice gate) before product quantities
      let jf = -1, frac = 0, best = -1;
      for (const j of ints) {
        const f = Math.abs(x[j] - Math.round(x[j]));
        if (f <= INT) continue;
        const pr = prio[j];
        if (pr > best || (pr === best && f > frac)) { best = pr; frac = f; jf = j; }
      }
      if (jf < 0) {
        incObj = z; incumbent = Array.from(x.slice(0, n));
        continue;
      }
      const v = x[jf], fl = Math.floor(v), ce = Math.ceil(v);
      const down = { parent: S, j: jf, lo: S.lb[jf], hi: fl, bound: z };
      const upn = { parent: S, j: jf, lo: ce, hi: S.ub[jf], bound: z };
      // explore the child on the nearer side first (pushed last)
      if (v - fl < 0.5) { stack.push(upn, down); } else { stack.push(down, upn); }
    }

    let bestBound = incObj;
    if (limited) for (const nd of stack) if (nd.bound < bestBound) bestBound = nd.bound;
    if (!incumbent) {
      return { status: limited ? "time_limit" : cutoff < Infinity ? "cutoff" : "infeasible", x: null, objective: null, bestBound: limited ? bestBound : null, gap: null, nodes, timeMs: now(), rootBound: rootObj };
    }
    const gap = limited ? Math.max(0, (incObj - bestBound) / Math.max(Math.abs(incObj), 1e-9)) : 0;
    return { status: limited ? "feasible" : "optimal", x: incumbent, objective: incObj, bestBound, gap, nodes, timeMs: now(), rootBound: rootObj };
  }

  /** LP relaxation only: a lower bound for the MILP (null if the relaxation is infeasible). */
  function solveLP(model) {
    const r = solveRoot(model);
    if (r.status !== "optimal") return null;
    const cost = new Float64Array(model.names.length); model.obj.forEach((c, j) => { cost[j] = c; });
    return objective(r.S, cost);
  }

  const api = { solveMILP, solveLP };
  root.NutriqoSolver = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
