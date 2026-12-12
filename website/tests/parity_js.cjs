// Reads cases from argv[2] (JSON), builds + solves each with the browser model/solver,
// and prints a JSON summary for tests/test_parity.py.
const fs = require("fs"), path = require("path");
const M = require(path.join(__dirname, "..", "frontend", "js", "model.js"));
const S = require(path.join(__dirname, "..", "frontend", "js", "solver.js"));
globalThis.NutriqoSolver = S;
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "frontend", "data", "products.json"), "utf8"));
const cases = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const out = {};
for (const [name, extra] of Object.entries(cases)) {
  const P = Object.assign(M.defaults(), { cuts: [], spendFloor: null, objective: "score" }, extra);
  const { cands } = M.filterCandidates(P, data.products);
  const list = P.stores === 1 ? cands : M.shortlist(cands, P, M.C.SHORTLIST_BROWSER).list;
  const model = M.buildModel(list, P);
  const t = Date.now();
  const r = M.solveOnce(list, P, 15000);
  const b = M.solveBasket(list, P, 15000);
  out[name] = {
    ids: list.map((q) => q.id), names: model.names, lb: model.lb, ub: model.ub.map((u) => (u === Infinity ? "inf" : u)), obj: model.obj,
    rows: model.rows.map(([nm, row, s, rhs]) => [nm, [...row.entries()].sort((a, b) => a[0] - b[0]), s, rhs]),
    status: r.status, objective: r.objective, bound: r.bestBound, basketStatus: b.r.status, nodes: r.nodes, ms: Date.now() - t,
    basketObjective: b.r.objective, cap: b.cap,
  };
}
console.log(JSON.stringify(out));
