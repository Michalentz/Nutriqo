"""Check that the browser model (model.js) builds exactly the same MILP as the Python
backend, and that the browser solver reaches the same optimum as HiGHS (including the
spend-cap fallback and the cuts used for alternative baskets).

    python tests/test_parity.py
"""
import json, math, subprocess, sys, tempfile
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "backend"))
import nutriqo_model as nm

CASES = {
    "default": {},
    "anywhere": {"stores": 0},
    "healthy100": {"priority": "healthy", "budget": 100},
    "items30": {"priority": "items", "budget": 30},
    "protein_plant": {"priority": "protein", "diet": "plant", "budget": 30},
    "filling_veg": {"priority": "filling", "diet": "vegetarian", "budget": 25, "stores": 0},
    "cover3": {"categories": ["meat", "dairy", "snacks"], "budget": 40},
    "cover3_any": {"categories": ["fruit", "dairy", "drinks"], "budget": 40, "stores": 0},
    "qty1": {"maxQty": 1, "budget": 60},
    "qty5_lawson": {"maxQty": 5, "sources": ["L"], "budget": 80},
    "small5": {"budget": 5},
    "fallback": {"categories": ["fruit"], "maxQty": 1, "budget": 500},
    "cover4": {"categories": ["dairy", "fruit", "meat", "bakery"], "budget": 60},
    "infeasible": {"categories": ["dairy", "meat"], "sources": ["L"], "budget": 60, "diet": "vegetarian"},
    "high_conf": {"minConfidence": "high", "budget": 50},
}
# alternative-basket cuts built from real candidates
_p = nm.Params.from_dict({})
_c, _, _ = nm.filter_candidates(_p)
CASES["cuts"] = {"cuts": [[[q["id"], 2] for q in _c[:6]], [[q["id"], 1] for q in _c[3:9]]]}
CASES["must_prefer"] = {"must": [_c[40]["id"]], "prefer": [_c[90]["id"]], "budget": 40, "stores": 0}
CASES["cuts_any"] = {"stores": 0, "cuts": [[[q["id"], 2] for q in _c[10:20]]]}

with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as fh:
    json.dump(CASES, fh)
js = json.loads(subprocess.run(["node", str(HERE / "parity_js.cjs"), fh.name], capture_output=True, text=True, encoding="utf-8", check=True).stdout)


def close(a, b):
    return (a is None) == (b is None) and (a is None or abs(a - b) < 1e-6)


ok_all = True
for name, extra in CASES.items():
    p = nm.Params.from_dict(extra)
    cands, _, _ = nm.filter_candidates(p)
    lst = cands if p.stores == 1 else nm.shortlist(cands, p, 300)[0]
    m = nm.build_model(lst, p)
    j = js[name]
    same_ids = [q["id"] for q in lst] == j["ids"]
    same_vars = m.names == j["names"] and m.lb == j["lb"] and all(
        (math.isinf(a) and b == "inf") or a == b for a, b in zip(m.ub, j["ub"])) and all(abs(a - b) < 1e-12 for a, b in zip(m.obj, j["obj"]))
    py_rows = [[nmn, sorted(row.items()), s, rhs] for nmn, row, s, rhs in m.rows]
    js_rows = [[r[0], [tuple(e) for e in r[1]], r[2], r[3]] for r in j["rows"]]
    same_rows = len(py_rows) == len(js_rows) and all(
        a[0] == b[0] and a[2] == b[2] and abs(a[3] - b[3]) < 1e-9 and len(a[1]) == len(b[1]) and
        all(x[0] == y[0] and abs(x[1] - y[1]) < 1e-12 for x, y in zip(a[1], b[1])) for a, b in zip(py_rows, js_rows))
    h = nm.solve_highs(m, time_limit=120)
    def agrees(opt, val, status, bound):
        # proven optimum: must match HiGHS. Stopped early ("feasible"): the browser basket may be
        # worse but never better than the optimum, and its reported bound must not exceed it.
        if status != "feasible" or opt is None or val is None:
            return close(opt, val)
        return val >= opt - 1e-6 and (bound is None or bound <= opt + 1e-6)
    same_obj = agrees(h["objective"], j["objective"], j["status"], j["bound"])
    hb, _, _, cap = nm.solve_basket(lst, p, lambda mm: nm.solve_highs(mm, time_limit=120))
    same_basket = agrees(hb["objective"], j["basketObjective"], j["basketStatus"], None) and close(cap, j["cap"])
    gap = "" if j["objective"] is None or h["objective"] is None else f" gap={100 * (j['objective'] - h['objective']) / abs(h['objective']):.2f}%"
    ok = same_ids and same_vars and same_rows and same_obj and same_basket
    ok_all &= ok
    print(f"{'PASS' if ok else 'FAIL'} {name:14s} ids={same_ids} vars={same_vars} rows={same_rows} basket={same_basket} "
          f"obj HiGHS={h['objective']!s:.10} JS={j['objective']!s:.10}{gap} cap={cap} ({j['status']}, {j['nodes']} nodes, {j['ms']} ms, {len(lst)} cands)")
print("ALL PASS" if ok_all else "SOME FAILED")
sys.exit(0 if ok_all else 1)
