/* Nutriqo v5.0 — browser copy of the shopping-basket MILP.
 * Mirrors backend/nutriqo_model.py. tests/test_parity.py checks both builders
 * produce the same matrix, so change them together. */
(function (root) {
  "use strict";

  const PRIORITIES = ["balanced", "items", "healthy", "protein", "filling"];
  const CATEGORIES = ["meals", "meat", "dairy", "snacks", "drinks", "fruit", "staples", "bakery"];
  const DIETS = ["any", "vegetarian", "plant"];
  const C = {
    SPEND_SHARE: 0.02, SPEND_SLACK_MIN: 0.5, PREFER_BONUS: 1.0, SPEND_WEIGHT: 0.5, ITEM_BASE: 0.2, OVERLAP: 0.5, WATER_KCAL: 5.0, WATER_WEIGHT: 0.25,
    MAX_QTY_DEFAULT: 2, MAX_QTY_LIMIT: 10, ALTERNATIVES_DEFAULT: 3, ALTERNATIVES_LIMIT: 5,
    ADDON_RATIO: 3, TAKEAWAY_FEE: 1.0, SHORTLIST_BROWSER: 300,
  };
  const CONF_RANK = { low: 0, medium: 1, high: 2 };
  const SEP = "\u0001";

  const defaults = () => ({
    sources: ["T", "L", "M"], excludedNodes: [], budget: 50, categories: [], cover: true, diet: "any",
    priority: "balanced", maxQty: C.MAX_QTY_DEFAULT, stores: 1, alternatives: C.ALTERNATIVES_DEFAULT,
    must: [], exclude: [], prefer: [], minConfidence: "low",
  });

  function productPath(p) {
    if (p.src === "F") return ["F", p.b, p.s, p.sec];
    if (p.src === "T") return ["T", p.s, p.sec];
    if (p.src === "L") return ["L", p.b, p.sec];
    return ["M", p.b, p.sec, p.sub || "—"];
  }
  function pathKeys(p) {
    const parts = productPath(p), out = [];
    for (let k = 0; k < parts.length; k++) out.push(parts.slice(0, k + 1).join("|"));
    return out;
  }
  const isInt = (v) => Number.isInteger(v);

  function validate(P) {
    const e = [];
    if (!(Number.isFinite(P.budget) && P.budget >= 1 && P.budget <= 2000)) e.push("budget_range");
    if (!PRIORITIES.includes(P.priority)) e.push("priority_unknown");
    if (!DIETS.includes(P.diet)) e.push("diet_unknown");
    if ((P.categories || []).some((c) => !CATEGORIES.includes(c))) e.push("category_unknown");
    if (!(isInt(P.maxQty) && P.maxQty >= 1 && P.maxQty <= C.MAX_QTY_LIMIT)) e.push("qty_range");
    if (![0, 1].includes(P.stores)) e.push("stores_unknown");
    if (!(isInt(P.alternatives) && P.alternatives >= 0 && P.alternatives <= C.ALTERNATIVES_LIMIT)) e.push("alternatives_range");
    if (P.must.some((id) => P.exclude.includes(id))) e.push("must_and_exclude");
    return e;
  }

  // must match spend_floor / item_value / diet_ok / is_dish in backend/nutriqo_model.py
  const spendFloor = (P) => (P.spendFloor != null ? +P.spendFloor : Math.max(0, P.budget - Math.max(C.SPEND_SLACK_MIN, C.SPEND_SHARE * P.budget)));
  const capFloor = (cap) => Math.max(0, cap - Math.max(C.SPEND_SLACK_MIN, C.SPEND_SHARE * cap));
  function itemValue(q, priority) {
    const hs = q.hs || 0, w = (q.kcal || 0) < C.WATER_KCAL ? C.WATER_WEIGHT : 1.0;   // near-zero-energy items count ¼
    if (priority === "items") return w;
    if (priority === "balanced") return w * (1.0 + 0.5 * hs);
    if (priority === "healthy") return w * (hs > 0 ? 2.0 : hs < 0 ? 0.25 : 1.0);
    if (priority === "protein") return C.ITEM_BASE + Math.max(q.pro || 0, 0) / 10.0;
    return C.ITEM_BASE + Math.max(q.kcal || 0, 0) / 100.0;
  }
  const dietOk = (q, diet) => { const dt = q.dt == null ? -1 : q.dt; return diet === "any" || (diet === "vegetarian" && dt >= 1) || (diet === "plant" && dt === 2); };
  const isDish = (q) => ["meal", "staple", "dish"].includes(q.ft) && !q.ad;
  const storeKey = (q) => [q.src, q.b, q.s].join(SEP);     // SEP (U+0001) sorts like a Python tuple
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  // Python sorts tuples/strings by code point; String.prototype.localeCompare would not.
  function pySort(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  function filterCandidates(P, products) {
    const exNodes = new Set(P.excludedNodes), must = new Set(P.must), exclude = new Set(P.exclude);
    const minRank = CONF_RANK[P.minConfidence] || 0, cats = new Set(P.categories || []), srcs = new Set(P.sources);
    const funnel = { total: products.length };
    let step = products.filter((q) => q.opt);
    funnel.optimizable = step.length;
    step = step.filter((q) => srcs.has(q.src) && !pathKeys(q).some((k) => exNodes.has(k)));
    funnel.shops = step.length;
    step = step.filter((q) => !exclude.has(q.id) && (must.has(q.id) || (
      (!cats.size || (q.cg || []).some((c) => cats.has(c))) && dietOk(q, P.diet) && CONF_RANK[q.conf] >= minRank)));
    funnel.preferences = step.length;
    step = step.filter((q) => q.p <= P.budget + 1e-9);
    funnel.budget = step.length;
    const ids = new Set(step.map((q) => q.id)), problems = [];
    for (const id of P.must) if (!ids.has(id)) problems.push({ code: "must_unavailable", id });
    step.sort(byId);
    return { cands: step, funnel, problems };
  }

  function shortlist(cands, P, limit) {
    if (cands.length <= limit) return { list: cands, shortlisted: false };
    const keep = new Set(cands.filter((q) => P.must.includes(q.id) || P.prefer.includes(q.id)).map((q) => q.id));
    const ratio = (q) => -itemValue(q, P.priority) / q.p;
    const by = (f) => (a, b) => { const fa = f(a), fb = f(b); return fa !== fb ? (fa < fb ? -1 : 1) : byId(a, b); };
    const rankings = [cands.slice().sort(by(ratio)), cands.slice().sort(by((q) => q.p))];
    for (const c of (P.categories && P.categories.length ? P.categories : CATEGORIES))
      rankings.push(cands.filter((q) => (q.cg || []).includes(c)).sort(by(ratio)));
    const pos = rankings.map(() => 0);
    while (keep.size < limit && rankings.some((l, k) => pos[k] < l.length)) {
      for (let k = 0; k < rankings.length; k++) {
        const l = rankings[k];
        while (pos[k] < l.length && keep.has(l[pos[k]].id)) pos[k]++;
        if (pos[k] < l.length && keep.size < limit) { keep.add(l[pos[k]].id); pos[k]++; }
      }
    }
    return { list: cands.filter((q) => keep.has(q.id)), shortlisted: true };
  }

  function buildModel(cands, P) {
    const Q = P.maxQty, B = P.budget, F = spendFloor(P), spendObj = P.objective === "spend";
    const must = new Set(P.must), prefer = new Set(P.prefer);
    const names = [], lb = [], ub = [], integer = [], obj = [];
    const v = (n, lo, hi, isI, c = 0) => { names.push(n); lb.push(lo); ub.push(hi); integer.push(isI); obj.push(c); return names.length - 1; };

    const X = {};
    for (const q of cands) {
      const c = spendObj ? -q.p : -itemValue(q, P.priority) - (prefer.has(q.id) ? C.PREFER_BONUS : 0) - (C.SPEND_WEIGHT * q.p) / B;
      X[q.id] = v("x_" + q.id, must.has(q.id) ? 1 : 0, Q, true, c);
    }
    const stallKey = (q) => q.b + SEP + q.s;
    const stalls = [...new Set(cands.filter((q) => q.canteen).map(stallKey))].sort(pySort);
    const Z = {};
    stalls.forEach((st, k) => { Z[st] = v("z_" + k, 0, 1, true, spendObj ? -C.TAKEAWAY_FEE : 0); });
    const groups = new Map();
    for (const q of cands) { const k = storeKey(q); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
    const keys = [...groups.keys()].sort(pySort);
    const L = P.stores === 1 && keys.length > 1 ? 1 : 0;
    const O = L ? keys.map((_, k) => v("o_" + k, 0, 1, true)) : [];

    const rows = [];
    const spend = () => { const r = new Map(cands.map((q) => [X[q.id], q.p])); for (const st of stalls) r.set(Z[st], C.TAKEAWAY_FEE); return r; };
    rows.push(["spend_max", spend(), "<=", B]);
    if (!spendObj) rows.push(["spend_min", spend(), ">=", F]);
    if (P.cover && (P.categories || []).length >= 2)
      for (const c of CATEGORIES) if (P.categories.includes(c))
        rows.push([`cover_${c}`, new Map(cands.filter((q) => (q.cg || []).includes(c)).map((q) => [X[q.id], 1])), ">=", 1]);
    stalls.forEach((st, k) => {
      const mem = cands.filter((q) => q.canteen && stallKey(q) === st);
      for (const q of mem) rows.push([`fee_${k}_${q.id}`, new Map([[X[q.id], 1], [Z[st], -Q]]), "<=", 0]);   // x_i ≤ Q·z_k
      const lo = new Map(mem.map((q) => [X[q.id], -1])); lo.set(Z[st], 1);
      rows.push([`fee_${k}_used`, lo, "<=", 0]);
    });
    let k = 0;
    for (const key of keys) {
      const g = groups.get(key), adds = g.filter((q) => q.ad);
      if (!adds.length) continue;
      const row = new Map(adds.map((q) => [X[q.id], 1]));
      for (const q of g) if (isDish(q)) row.set(X[q.id], -C.ADDON_RATIO);
      rows.push([`addon_${k}`, row, "<=", 0]); k++;
    }
    if (L) {
      keys.forEach((key, i) => {
        const g = groups.get(key), row = new Map(g.map((q) => [X[q.id], 1]));
        row.set(O[i], -(Q * g.length));
        rows.push([`store_${i}`, row, "<=", 0]);
      });
      rows.push(["store_limit", new Map(O.map((o) => [o, 1])), "<=", 1]);
    }
    (P.cuts || []).forEach((cut, j) => {
      const units = cut.reduce((s, [, n]) => s + n, 0);
      const row = new Map(cut.filter(([id]) => id in X).map(([id]) => [X[id], 1]));
      if (row.size) rows.push([`alt_${j}`, row, "<=", Math.floor(C.OVERLAP * units)]);
    });
    return {
      names, lb, ub, integer, obj, rows,
      meta: { priority: P.priority, budget: B, spendFloor: F, maxQty: Q, oneStore: !!L, nStores: keys.length, canteenStalls: stalls.length,
        nProducts: cands.length, objective: P.objective || "score", index: { x: X, z: Z, o: O } },
    };
  }

  function evaluate(cands, model, x, P) {
    const idx = model.meta.index.x, Q = P.maxQty, B = P.budget, F = spendFloor(P);
    const items = [], tot = { cost: 0, kcal: 0, pro: 0, fat: 0, carb: 0, na: 0, fib: 0, sug: 0 };
    const missing = { kcal: 0, pro: 0, fat: 0, carb: 0, na: 0, fib: 0, sug: 0 };
    const health = { whole: 0, neutral: 0, treat: 0 }, cats = {}; CATEGORIES.forEach((c) => (cats[c] = 0));
    let units = 0, score = 0, maxQ = 0, dietBad = 0;
    const stalls = new Set(), shops = [], byShop = new Map(), must = new Set(P.must), prefer = new Set(P.prefer);
    for (const q of cands) {
      const n = Math.round(x[idx[q.id]]);
      if (n <= 0) continue;
      items.push({ id: q.id, qty: n }); units += n; maxQ = Math.max(maxQ, n); tot.cost += n * q.p;
      for (const k in missing) { if (q[k] == null) missing[k] += n; else tot[k] += n * q[k]; }
      const hs = q.hs || 0; health[hs > 0 ? "whole" : hs < 0 ? "treat" : "neutral"] += n;
      for (const c of q.cg || []) cats[c] += n;
      score += n * (itemValue(q, P.priority) + (prefer.has(q.id) ? C.PREFER_BONUS : 0));
      if (q.canteen) stalls.add(q.b + SEP + q.s);
      const key = storeKey(q);
      if (!byShop.has(key)) { byShop.set(key, []); shops.push([q.src, q.b, q.s]); }
      byShop.get(key).push([q, n]);
      if (!must.has(q.id) && !dietOk(q, P.diet)) dietBad += n;
    }
    const fee = C.TAKEAWAY_FEE * stalls.size;
    tot.cost += fee;
    const addonOk = [...byShop.values()].every((g) => g.filter(([q]) => q.ad).reduce((s, [, n]) => s + n, 0) <= C.ADDON_RATIO * g.filter(([q]) => isDish(q)).reduce((s, [, n]) => s + n, 0));
    const tol = 1e-6, ids = new Map(items.map((it) => [it.id, it.qty]));
    const checks = [
      { key: "budget", value: tot.cost, max: B, ok: tot.cost <= B + tol },
      { key: "spend", value: tot.cost, min: F, ok: tot.cost >= F - tol },
      { key: "qty", value: maxQ, max: Q, ok: maxQ <= Q },
    ];
    if (P.stores === 1) checks.push({ key: "stores", value: shops.length, max: 1, ok: shops.length <= 1 });
    if (P.cover && (P.categories || []).length >= 2) {
      const covered = P.categories.filter((c) => cats[c] > 0).length;
      checks.push({ key: "cover", value: covered, min: P.categories.length, ok: covered === P.categories.length });
    }
    if (P.diet !== "any") checks.push({ key: "diet", value: dietBad, max: 0, ok: dietBad === 0 });
    checks.push({ key: "addon", value: addonOk ? 1 : 0, min: 1, ok: addonOk });
    checks.push({ key: "must", value: P.must.filter((i) => ids.has(i)).length, min: P.must.length, ok: P.must.every((i) => ids.has(i)) });
    checks.push({ key: "exclude", value: [...ids.keys()].filter((i) => P.exclude.includes(i)).length, max: 0, ok: ![...ids.keys()].some((i) => P.exclude.includes(i)) });
    (P.cuts || []).forEach((cut, j) => {
      const lim = Math.floor(C.OVERLAP * cut.reduce((s, [, n]) => s + n, 0));
      const shared = cut.reduce((s, [id]) => s + (ids.get(id) || 0), 0);
      checks.push({ key: "overlap", value: shared, max: lim, ok: shared <= lim, ref: j });
    });
    return { items, takeawayFee: fee, canteenOrders: stalls.size, totals: tot, missing, units, health, categories: cats, stores: shops,
      score, spendFloor: F, checks, allOk: checks.every((c) => c.ok) };
  }

  const now = () => (typeof performance !== "undefined" ? performance : Date).now();

  /** Check a full solution vector against the model's bounds and rows. */
  function feasible(model, x) {
    for (let j = 0; j < x.length; j++) if (x[j] < model.lb[j] - 1e-9 || x[j] > model.ub[j] + 1e-9) return false;
    for (const [, row, sense, rhs] of model.rows) {
      let a = 0; for (const [j, c] of row) a += c * x[j];
      if ((sense === "<=" && a > rhs + 1e-7) || (sense === ">=" && a < rhs - 1e-7) || (sense === "=" && Math.abs(a - rhs) > 1e-7)) return false;
    }
    return true;
  }

  /**
   * Greedy starting basket for the browser branch-and-bound: must items, then one item per
   * required category, then units in order of score per yuan (counting a canteen stall's ¥1 fee
   * when it is first used), then 1-for-1 swaps that raise the score. It only gives the search a
   * good incumbent to prune against; the search still proves (or improves on) it.
   */
  function greedyBasket(cands, P, model) {
    const Q = P.maxQty, B = P.budget, F = spendFloor(P), idx = model.meta.index;
    const val = (q) => -model.obj[idx.x[q.id]];
    const qty = new Map(), stallUnits = new Map(), dish = new Map(), add = new Map();
    const cuts = (P.cuts || []).map((cut) => ({ ids: new Set(cut.map(([id]) => id)), lim: Math.floor(C.OVERLAP * cut.reduce((s, [, n]) => s + n, 0)), used: 0 }));
    let spend = 0;
    const stallOf = (q) => (q.canteen ? q.b + SEP + q.s : null);
    const feeFor = (q, d) => { const st = stallOf(q); if (!st) return 0; const u = stallUnits.get(st) || 0; return d > 0 ? (u === 0 ? C.TAKEAWAY_FEE : 0) : (u === 1 ? -C.TAKEAWAY_FEE : 0); };
    function can(q, d) {
      const n = (qty.get(q.id) || 0) + d;
      if (n < 0 || n > Q || (d < 0 && P.must.includes(q.id) && n < 1)) return false;
      if (spend + d * q.p + feeFor(q, d) > B + 1e-9) return false;
      const k = storeKey(q);
      if (q.ad && d > 0 && (add.get(k) || 0) + 1 > C.ADDON_RATIO * (dish.get(k) || 0)) return false;
      if (isDish(q) && !q.ad && d < 0 && (add.get(k) || 0) > C.ADDON_RATIO * ((dish.get(k) || 0) - 1)) return false;
      for (const c of cuts) if (d > 0 && c.ids.has(q.id) && c.used + 1 > c.lim) return false;
      return true;
    }
    function apply(q, d) {
      spend += d * q.p + feeFor(q, d);
      qty.set(q.id, (qty.get(q.id) || 0) + d);
      const st = stallOf(q); if (st) stallUnits.set(st, (stallUnits.get(st) || 0) + d);
      const k = storeKey(q);
      if (q.ad) add.set(k, (add.get(k) || 0) + d); else if (isDish(q)) dish.set(k, (dish.get(k) || 0) + d);
      for (const c of cuts) if (c.ids.has(q.id)) c.used += d;
    }
    for (const q of cands) if (P.must.includes(q.id)) { if (!can(q, 1)) return null; apply(q, 1); }
    const ratio = (q) => val(q) / (q.p + feeFor(q, 1));
    if (P.cover && (P.categories || []).length >= 2) {
      for (const c of P.categories) {
        if (cands.some((q) => (qty.get(q.id) || 0) > 0 && (q.cg || []).includes(c))) continue;
        let best = null;
        for (const q of cands) if ((q.cg || []).includes(c) && can(q, 1) && (!best || ratio(q) > ratio(best))) best = q;
        if (!best) return null;
        apply(best, 1);
      }
    }
    for (;;) {
      let best = null, br = -Infinity;
      for (const q of cands) { if (!can(q, 1)) continue; const r = ratio(q); if (r > br) { br = r; best = q; } }
      if (!best || br <= 0) break;
      apply(best, 1);
    }
    // 1-for-1 swaps: drop one unit, add one unit, if the score rises and every rule still holds
    const coverOk = () => !(P.cover && (P.categories || []).length >= 2) || P.categories.every((c) => cands.some((q) => (qty.get(q.id) || 0) > 0 && (q.cg || []).includes(c)));
    for (let pass = 0; pass < 6; pass++) {
      let improved = false;
      for (const out of cands) {
        if (!(qty.get(out.id) > 0) || !can(out, -1)) continue;
        apply(out, -1);
        let best = null, gain = 1e-9;
        for (const q of cands) { if (q === out || !can(q, 1)) continue; const g = val(q) - val(out); if (g > gain && spend + q.p + feeFor(q, 1) >= F - 1e-9) { gain = g; best = q; } }
        if (best) { apply(best, 1); if (coverOk()) { improved = true; continue; } apply(best, -1); }
        apply(out, 1);
      }
      if (!improved) break;
    }
    if (spend < F - 1e-9) {           // try to reach the spend band with any affordable unit
      for (const q of cands.slice().sort((a, b) => b.p - a.p)) while (spend < F - 1e-9 && can(q, 1)) apply(q, 1);
      if (spend < F - 1e-9) return null;
    }
    const x = new Array(model.names.length).fill(0);
    for (const q of cands) x[idx.x[q.id]] = qty.get(q.id) || 0;
    for (const st in idx.z) x[idx.z[st]] = (stallUnits.get(st) || 0) > 0 ? 1 : 0;
    if (idx.o.length) {
      const keys = [...new Set(cands.map(storeKey))].sort(pySort);
      keys.forEach((k, i) => { x[idx.o[i]] = cands.some((q) => storeKey(q) === k && (qty.get(q.id) || 0) > 0) ? 1 : 0; });
    }
    if (!feasible(model, x)) return null;
    let z = 0; for (let j = 0; j < x.length; j++) z += model.obj[j] * x[j];
    return { x, objective: z };
  }

  /** Branch-and-bound started from the greedy basket (which it must beat or prove optimal). */
  function solveSeeded(model, cands, P, timeLimitMs, cutoff) {
    const S = root.NutriqoSolver;
    const g = P.objective === "spend" ? null : greedyBasket(cands, P, model);
    const seed = g && g.objective < (cutoff == null ? Infinity : cutoff) ? g : null;
    const r = S.solveMILP(model, { timeLimitMs, cutoff: seed ? seed.objective : cutoff });
    if (r.x || !seed) return r;
    // nothing better than the greedy basket: proven optimal unless the search was cut short
    const limited = r.status === "time_limit";
    const bound = limited && r.bestBound != null ? Math.min(seed.objective, r.bestBound) : seed.objective;
    return Object.assign({}, r, { status: limited ? "feasible" : "optimal", x: seed.x, objective: seed.objective, bestBound: bound,
      gap: limited ? Math.max(0, (seed.objective - bound) / Math.max(Math.abs(seed.objective), 1e-9)) : 0 });
  }

  /**
   * "One store" mode: every basket comes from a single store, so the optimum is the best of
   * the per-store problems. Each store first gets an LP bound; stores are then solved in order
   * of bound by branch-and-bound, stopping once no remaining bound can beat the best basket.
   * The result equals the optimum of the full one-store model over `list`.
   */
  function solveByStores(list, P, timeLimitMs) {
    const S = root.NutriqoSolver, t0 = now();
    const groups = new Map();
    for (const q of list) { const k = storeKey(q); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); }
    const mustKeys = new Set(list.filter((q) => P.must.includes(q.id)).map(storeKey));
    const keys = [...groups.keys()].sort(pySort).filter((k) => [...mustKeys].every((m) => m === k));
    const bounded = [];
    for (const key of keys) {
      const lb = S.solveLP(buildModel(groups.get(key), P));
      if (lb != null) bounded.push([lb, key]);
    }
    bounded.sort((a, b) => a[0] - b[0] || pySort(a[1], b[1]));
    let best = null, inc = Infinity, nodes = bounded.length, limited = false, openBound = Infinity;
    for (const [lb, key] of bounded) {
      if (lb >= inc - 1e-9) break;
      const left = timeLimitMs - (now() - t0);
      if (left <= 0) { limited = true; openBound = Math.min(openBound, lb); break; }
      const cands = groups.get(key), model = buildModel(cands, P);
      const r = solveSeeded(model, cands, P, left, inc);
      nodes += r.nodes;
      if (r.x && r.objective < inc) { inc = r.objective; best = { cands, model, x: r.x }; }
      if (r.status === "feasible" || r.status === "time_limit") { limited = true; openBound = Math.min(openBound, r.bestBound != null ? r.bestBound : lb); }
    }
    const timeMs = now() - t0;
    if (!best) return { status: limited ? "time_limit" : "infeasible", x: null, objective: null, bestBound: null, gap: null, nodes, timeMs, subproblems: bounded.length };
    const bound = limited ? Math.min(inc, openBound) : inc;
    return { status: limited ? "feasible" : "optimal", x: best.x, objective: inc, bestBound: bound,
      gap: limited ? Math.max(0, (inc - bound) / Math.max(Math.abs(inc), 1e-9)) : 0, nodes, timeMs, cands: best.cands, model: best.model, subproblems: bounded.length };
  }

  /** One solve of the current settings over `list` (decomposed by store in one-store mode). */
  function solveOnce(list, P, timeLimitMs) {
    if (P.stores === 1) return solveByStores(list, P, timeLimitMs);
    const model = buildModel(list, P), r = solveSeeded(model, list, P, timeLimitMs, null);
    return Object.assign({}, r, { cands: list, model, subproblems: 1 });
  }

  /** Mirrors solve_basket(): spend band first; if unreachable, find the most that can be spent. */
  function solveBasket(list, P, timeLimitMs) {
    const r = solveOnce(list, P, timeLimitMs);
    if (r.x || r.status !== "infeasible") return { r, P, cap: null };
    const rs = solveOnce(list, Object.assign({}, P, { objective: "spend", spendFloor: 0 }), timeLimitMs);
    if (!rs.x) return { r, P, cap: null };
    const cap = Math.floor(-rs.objective * 100 + 1e-6) / 100;
    const P2 = Object.assign({}, P, { spendFloor: capFloor(cap) });
    return { r: solveOnce(list, P2, timeLimitMs), P: P2, cap };
  }

  /** Full browser pipeline: filter → (shortlist) → solve → verify → alternatives. */
  function optimizeInBrowser(P0, data, opts = {}) {
    const P = Object.assign({}, P0, { cuts: [], spendFloor: null, objective: "score" });
    const errors = validate(P);
    if (errors.length) return { ok: false, errors };
    const { cands, funnel, problems } = filterCandidates(P, data.products);
    if (problems.length) return { ok: false, errors: ["must_unavailable"], problems, funnel };
    if (!cands.length) return { ok: false, errors: ["no_candidates"], funnel };
    const t0 = now(), budgetMs = opts.timeLimitMs || 12000;
    // "anywhere" baskets are usually found within a second, but proving optimality can take minutes,
    // so each solve stops after a few seconds and reports its bound and gap
    const perSolve = opts.perSolveMs || (P.stores === 1 ? 4000 : 2500);
    // one-store mode is decomposed per store and solved over the full candidate set;
    // "anywhere" needs one joint model, which the browser solver can only take as a shortlist
    const { list, shortlisted } = P.stores === 1 ? { list: cands, shortlisted: false } : shortlist(cands, P, opts.limit || C.SHORTLIST_BROWSER);
    const { r, P: Pu, cap } = solveBasket(list, P, perSolve);
    const model = buildModel(list, Pu);           // full model: its size is shown in the Lab
    funnel.candidates = list.length;
    const out = {
      ok: true, browser: true, funnel, shortlisted, nCandidates: list.length, spendCap: cap, alternatives: [],
      solver: { solver: "Nutriqo-BB", solverDetail: P.stores === 1 ? "Nutriqo built-in solver: store-by-store branch-and-bound" : "Nutriqo built-in solver: branch-and-bound",
        algorithm: "LP-based Branch-and-Bound", status: r.status, objective: r.objective, bestBound: r.bestBound, gap: r.gap, nodes: r.nodes, time: r.timeMs / 1000, subproblems: r.subproblems },
      modelSize: { variables: model.names.length, constraints: model.rows.length, integer: model.integer.filter(Boolean).length },
      meta: Object.assign({}, model.meta, { index: undefined }),
    };
    if (!r.x) {
      out.result = null;
      if (r.status === "infeasible" && !opts.noDiagnose) out.diagnosis = diagnose(P, data);
      return out;
    }
    const ev = evaluate(r.cands, r.model, r.x, Pu);
    if (!ev.allOk) { out.result = null; out.errors = ["verification_failed"]; out.failedChecks = ev.checks.filter((c) => !c.ok); return out; }
    out.result = ev;
    let Pa = Object.assign({}, Pu), last = ev, tAlt = 0;
    for (let k = 0; k < (P.alternatives || 0); k++) {
      const left = budgetMs - (now() - t0);
      if (left <= 200) { out.altStopped = true; break; }
      Pa = Object.assign({}, Pa, { cuts: Pa.cuts.concat([last.items.map((it) => [it.id, it.qty])]) });
      const ra = solveOnce(list, Pa, Math.min(left, perSolve));
      tAlt += ra.timeMs || 0;
      if (!ra.x) break;
      const ea = evaluate(ra.cands, ra.model, ra.x, Pa);
      if (!ea.allOk) break;
      ea.solverStatus = ra.status;
      out.alternatives.push(ea); last = ea;
    }
    out.solver.altTime = tAlt / 1000;
    return out;
  }

  function diagnose(P, data) {
    const relax = [];
    if (P.cover && (P.categories || []).length >= 2) relax.push(["cover", { cover: false }]);
    if (P.stores === 1) relax.push(["stores", { stores: 0 }]);
    if (P.diet !== "any") relax.push(["diet", { diet: "any" }]);
    if ((P.categories || []).length) relax.push(["categories", { categories: [] }]);
    if (P.must.length) relax.push(["must", { must: [] }]);
    return relax.map(([key, kw]) => {
      const q = Object.assign({}, P, kw, { objective: "spend", spendFloor: 0, cuts: [] });
      const { cands, problems } = filterCandidates(q, data.products);
      if (problems.length || !cands.length) return { relax: key, feasible: false };
      const list = q.stores === 1 ? cands : shortlist(cands, q, C.SHORTLIST_BROWSER).list;
      const r = solveOnce(list, q, 3000);
      return { relax: key, feasible: !!r.x };
    });
  }

  const api = { PRIORITIES, CATEGORIES, DIETS, C, CONF_RANK, defaults, productPath, pathKeys, validate, spendFloor, itemValue, dietOk,
    filterCandidates, shortlist, buildModel, evaluate, solveByStores, solveOnce, solveBasket, greedyBasket, optimizeInBrowser };
  root.NutriqoModel = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
