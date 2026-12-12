"""Nutriqo v5.0 smoke test: solve a few basket scenarios with COPT and HiGHS and compare the best baskets."""
import sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
import nutriqo_model as nm

cases = {
    "default": {},
    "anywhere": {"stores": 0},
    "healthy_100": {"priority": "healthy", "budget": 100},
    "protein_plant": {"priority": "protein", "diet": "plant", "budget": 30},
    "cover3": {"categories": ["snacks", "drinks", "fruit"], "budget": 40},
    "fallback": {"categories": ["fruit"], "maxQty": 1, "budget": 500},
    "infeasible": {"categories": ["meat", "dairy"], "diet": "plant"},
}
for name, extra in cases.items():
    for solver in ("highs", "copt"):
        t = time.perf_counter()
        out = nm.optimize(dict(extra, alternatives=1), prefer_solver=solver)
        s = out.get("solver", {})
        r = out.get("result")
        line = f"{name:14s} {s.get('solver', '-'):6s} {s.get('status', '-'):10s} obj={s.get('objective')!s:.9} cands={out.get('nCandidates')} t={time.perf_counter() - t:.2f}s"
        if r:
            T = r["totals"]
            line += f" | ¥{T['cost']:.2f} units={r['units']} cap={out.get('spendCap')} alts={len(out['alternatives'])} ok={r['allOk']}"
        else:
            line += f" | errors={out.get('errors')} diag={out.get('diagnosis')}"
        print(line)
