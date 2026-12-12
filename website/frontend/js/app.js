/* Nutriqo v5.0 — application. */
(function () {
  "use strict";
  const I = window.NutriqoI18n, M = window.NutriqoModel, FX = window.NutriqoMotion;
  const t = I.t, esc = FX.escapeHTML;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  let DATA = null, BY_ID = {};
  const SRC = ["T", "L", "M"];      // v5.0: Fanfou is not included
  const SRC_COLOR = { F: "var(--src-F)", T: "var(--src-T)", L: "var(--src-L)", M: "var(--src-M)" };
  const SRC_HEX = { F: "#2f6a43", T: "#e2703a", L: "#3a77c4", M: "#13a07a" };
  const FT = ["meal", "staple", "dish", "bakery", "snack", "dessert", "dairy", "coffee_tea", "drink", "fruit"];
  const PRIOS = [["balanced", "⚖"], ["items", "#"], ["healthy", "❀"], ["protein", "◆"], ["filling", "◎"]];
  const CATS = [["meals", "🍱"], ["meat", "🍗"], ["dairy", "🥛"], ["snacks", "🍪"], ["drinks", "🥤"], ["fruit", "🍎"], ["staples", "🍚"], ["bakery", "🥐"]];

  /* ============================================================ state */
  const STORE = "nutriqo.v5.state";
  let P = M.defaults();
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || "null"), d = M.defaults();
    if (s && typeof s === "object") for (const k in d) if (k in s && typeof s[k] === typeof d[k] && (typeof d[k] !== "number" || Number.isFinite(s[k]))) P[k] = s[k];
  } catch (e) { /* ignore */ }
  // Presentation preset: nutriqo.html?preset=<JSON of builder settings>, used by the slide deck's live demo.
  // The preset replaces the settings for this visit only; the visitor's saved settings are left untouched.
  // It can also arrive by postMessage({ type: "nutriqo-preset", preset }) from the page embedding this one,
  // for hosts that drop query strings.
  let PRESET = null, booted = false;
  function presetFrom(s) {
    if (!s || typeof s !== "object") return null;
    const d = M.defaults(), out = M.defaults();
    for (const k in d) if (k in s && (Array.isArray(d[k]) ? Array.isArray(s[k]) : typeof s[k] === typeof d[k])) out[k] = s[k];
    return M.validate(out).length ? null : out;
  }
  try { const q = new URLSearchParams(location.search).get("preset"); if (q) PRESET = presetFrom(JSON.parse(q)); } catch (e) { PRESET = null; }
  if (PRESET) P = PRESET;
  addEventListener("message", (e) => {
    const d = e.data;
    if (!d || d.type !== "nutriqo-preset" || PRESET) return;
    const pp = presetFrom(d.preset); if (!pp) return;
    PRESET = pp; P = pp; quietFocus = window.parent !== window;
    if (booted) { P.must = P.must.filter((id) => BY_ID[id]); rerenderAll(); syncBudget(); syncStores(); syncQty(); showValidation(); enterPreset(); }
  });
  // Inside the deck the page loads in the background: it must not take keyboard focus until someone uses it.
  let quietFocus = window.parent !== window;   // embedded (the deck): stay out of the keyboard until used
  if (quietFocus) ["pointerdown", "keydown"].forEach((ev) => addEventListener(ev, () => { quietFocus = false; }, { once: true, capture: true }));
  let saveTimer = 0;
  function save() { if (PRESET) return; clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(STORE, JSON.stringify(P)); } catch (e) { /* ignore */ } }, 250); }
  let backend = { checked: false, ok: false, base: "", primary: null, solvers: null };
  let lastRun = null;           // { P, res }
  let worker = null, workerSeq = 0; const workerWaits = new Map();

  /* ============================================================ helpers */
  const zh = () => I.getLang() === "zh";
  const lbl = (s) => (!s ? "" : zh() ? s : (DATA.labels[s] || s));
  const srcName = (k) => (zh() ? DATA.sources[k].zh : DATA.sources[k].en);
  const pname = (p) => (zh() ? p.zh : (p.en || p.zh));
  const money = (v) => "¥" + (Math.round(v * 100) / 100).toFixed(2);
  const n0 = (v) => (v == null ? "—" : Math.round(v).toLocaleString("en-US"));
  const n1 = (v) => (v == null ? "—" : (Math.round(v * 10) / 10).toLocaleString("en-US", { maximumFractionDigits: 1 }));
  const where = (p) => {
    const parts = p.src === "F" ? [p.b, p.s] : p.src === "T" ? [p.s] : [p.b];
    return [srcName(p.src)].concat(parts.filter((x, i, a) => x && a.indexOf(x) === i).map(lbl)).join(" · ");
  };
  function badgeHTML(p, withVer = true) {
    const ver = withVer ? `<span class="badge ${p.ver ? "ver" : "est"}">${t(p.ver ? "badge.verified" : "badge.estimated")}</span>` : "";
    return `<span class="badges">${ver}<span class="badge c-${p.conf}" title="${esc(t("conf." + p.conf))}"><span class="bar"><i></i><i></i><i></i></span>${t("conf.short." + p.conf)}</span></span>`;
  }
  function toast(msg, ms = 3800) {
    const el = $("#toast"); el.textContent = msg; el.hidden = false;
    requestAnimationFrame(() => el.classList.add("show"));
    clearTimeout(el._t); el._t = setTimeout(() => { el.classList.remove("show"); setTimeout(() => (el.hidden = true), 400); }, ms);
  }
  const searchKey = (p) => p._k || (p._k = [p.zh, p.en, p.b, p.s, p.sec, p.sub, lbl(p.b), DATA.labels[p.s], DATA.labels[p.sec], DATA.labels[p.sub], DATA.sources[p.src].en, DATA.sources[p.src].zh].filter(Boolean).join(" ").toLowerCase());

  /* ============================================================ i18n application */
  function applyI18n() {
    document.documentElement.lang = zh() ? "zh-CN" : "en";
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$(".lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === I.getLang())));
    $("#bSearch").placeholder = t("b.search");
    $("#lSearch").placeholder = t("b.search");
    document.title = `Nutriqo v5.0 · ${t("nav." + (route || "overview"))}`;
  }
  function rerenderAll() {
    applyI18n();
    renderOverview(); renderShops(); renderCats(); renderDiet(); foldSummaries(); renderPrio(); renderConf(); renderAlts(); renderBudgetChips(); bandNote(); renderSorts();
    renderBuilderList(true); renderPins(); updateSummary(); renderLibChips(); renderLibrary(true); renderLab();
    if (lastRun) renderResults(lastRun.res, lastRun.P, false, true);
    renderSolverPill(); positionPill();
    FX.observe();
  }

  /* ============================================================ routing */
  const ROUTES = ["overview", "builder", "library", "lab"];
  let route = null;
  function go(r, opts = {}) {
    if (!ROUTES.includes(r)) r = "overview";
    const changed = r !== route;
    route = r;
    $$(".page").forEach((pg) => pg.classList.toggle("active", pg.dataset.page === r));
    $$("[data-route]").forEach((a) => a.classList.toggle("active", a.dataset.route === r));
    closeMenu();
    if (changed) {
      FX.stop(); window.scrollTo(0, 0);
      FX.replay($(`.page[data-page="${r}"]`));
      if (r === "lab") renderLab();
      if (r === "library") renderLibrary(false);
      if (r === "overview") { animateRings(); setTimeout(() => FX.refresh(), 50); }
    }
    document.title = `Nutriqo v5.0 · ${t("nav." + r)}`;
    positionPill();
    if (opts.focus !== false && changed && !quietFocus) $("#main").focus({ preventScroll: true });
  }
  function onHash() { const h = location.hash.replace(/^#\/?/, ""); if (ROUTES.includes(h) || !h) go(h || "overview"); }
  function positionPill() {
    const a = $(`.nav-links a[data-route="${route}"]`), pill = $(".nav-pill");
    if (!a || !pill || !a.offsetParent) return;
    pill.style.width = a.offsetWidth + "px"; pill.style.transform = `translateX(${a.offsetLeft}px)`;
  }
  function closeMenu() {
    const m = $("#mobileMenu"); if (m.hidden) return;
    m.classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded", "false"); $("#menuBtn span").textContent = t("nav.menu"); document.body.classList.remove("menu-open", "lock");
    setTimeout(() => (m.hidden = true), 350);
  }

  /* ============================================================ overview */
  function renderOverview() {
    const counts = {}; SRC.forEach((k) => (counts[k] = 0));
    const ready = {}; SRC.forEach((k) => (ready[k] = 0));
    for (const p of DATA.products) { counts[p.src]++; if (p.opt) ready[p.src]++; }
    const total = DATA.products.length;
    $("#ringTotal").textContent = total.toLocaleString("en-US");
    $("#heroRings").setAttribute("aria-label", SRC.map((k) => `${srcName(k)} ${counts[k]}`).join(", "));
    $("#ringLegend").innerHTML = SRC.map((k) => `<li><i style="background:${SRC_HEX[k]}"></i>${esc(srcName(k))} <b>${counts[k].toLocaleString("en-US")}</b></li>`).join("");
    // rings
    const radii = [176, 146, 116, 86], svg = $("#heroRings");
    svg.innerHTML = `<g class="spin"><circle cx="200" cy="200" r="196" fill="none" stroke="rgba(20,35,25,.18)" stroke-width="1" stroke-dasharray="2 9"/></g>` +
      SRC.map((k, i) => {
        const r = radii[i], c = 2 * Math.PI * r, frac = counts[k] / total;
        return `<circle class="track" cx="200" cy="200" r="${r}" stroke-width="20"/>` +
          `<circle class="arc" data-c="${c}" data-f="${frac}" cx="200" cy="200" r="${r}" stroke="${SRC_HEX[k]}" stroke-width="20" stroke-dasharray="${c}" stroke-dashoffset="${c}" transform="rotate(-90 200 200)"/>`;
      }).join("");
    animateRings();
    // marquee
    const words = ["天猫校园 <em>Tmall Campus</em>", "罗森 <em>Lawson</em>", "全家 <em>FamilyMart</em>", "MILP", "COPT", "<em>Branch-and-Cut</em>", "¥ " + t("b.budget"), t("r.protein"), t("r.kcal")];
    const run = words.map((w) => `<span>${w}</span>`).join("");
    $("#marquee").innerHTML = run + run;
    // stats
    const halls = new Set(DATA.products.map((p) => p.src + "|" + (p.src === "T" ? p.s : p.b))).size;   // stores & branches
    const stat = { listings: total, sources: SRC.length, halls, opt: DATA.products.filter((p) => p.opt).length };
    $$(".count").forEach((el) => { el.dataset.countTo = stat[el.dataset.count]; if (el.classList.contains("in")) el.textContent = stat[el.dataset.count].toLocaleString("en-US"); });
    // statement
    FX.wordHighlight($("#statementText"));
    // sources
    $("#sourceGrid").innerHTML = SRC.map((k, i) => {
      const other = zh() ? DATA.sources[k].en : DATA.sources[k].zh;
      return `<article class="src-card reveal" data-d="${i}" style="--c:${SRC_HEX[k]}"><span class="tag">0${i + 1}</span><h3>${esc(srcName(k))}<small>${esc(other)}</small></h3><p>${esc(t("ov.src." + k))}</p>
      <div class="nums"><div><b>${counts[k].toLocaleString("en-US")}</b><span>${t("ov.src.listings")}</span></div><div><b>${ready[k].toLocaleString("en-US")}</b><span>${t("ov.src.ready")}</span></div></div></article>`;
    }).join("");
    // confidence bar
    const groups = [["ver", "high"], ["ver", "medium"], ["est", "high"], ["est", "medium"], ["est", "low"]];
    const colors = ["#1f6a36", "#4d9a5e", "#b2e04f", "#d9e8b0", "#f0c9bb"];
    const cnt = groups.map(([v, c]) => DATA.products.filter((p) => (v === "ver") === p.ver && p.conf === c).length);
    $("#confBar").innerHTML = groups.map((g, i) => `<span style="flex:${cnt[i]};background:${colors[i]};transition-delay:${i * 0.08}s" title="${cnt[i]}"></span>`).join("");
    $("#confLegend").innerHTML = groups.map(([v, c], i) => `<li><i style="background:${colors[i]}"></i>${t(v === "ver" ? "badge.verified" : "badge.estimated")} · ${t("conf.short." + c)}<b>${cnt[i]}</b></li>`).join("");
    $("#removedList").innerHTML = Object.entries(DATA.excluded).map(([k, v]) => `<li><span>${esc(I.has("ov.data.ex." + k) ? t("ov.data.ex." + k) : k)}</span><b>${v}</b></li>`).join("");
    $("#footGenerated").textContent = DATA.generated;
    FX.observe($('[data-page="overview"]'));
    FX.magnetic();
  }
  function animateRings() {
    const arcs = $$("#heroRings .arc");
    arcs.forEach((a) => { a.style.transition = "none"; a.style.strokeDashoffset = a.dataset.c; });
    requestAnimationFrame(() => requestAnimationFrame(() => arcs.forEach((a, i) => {
      a.style.transition = ""; a.style.transitionDelay = 0.25 + i * 0.12 + "s";
      a.style.strokeDashoffset = (+a.dataset.c * (1 - Math.max(0.012, +a.dataset.f))).toFixed(1);
    })));
  }
  function setupHow() {
    const dots = $("#hvDots"); let h = "";
    for (let i = 0; i < 192; i++) h += "<i></i>";
    dots.innerHTML = h;
    const ds = $$("i", dots), keep = (i) => ((i * 37) % 11 === 0 || (i * 13) % 17 === 0);
    FX.stepper($$(".how-step"), (i) => {
      $$(".hv").forEach((el, j) => el.classList.toggle("on", j === i));
      ds.forEach((d, j) => d.classList.toggle("keep", i >= 0 && keep(j)));
    });
  }

  /* ============================================================ builder: shop tree */
  let TREE = null;
  function buildTree() {
    const root = {};
    for (const p of DATA.products) {
      const parts = M.productPath(p); let node = root, key = "";
      parts.forEach((part, d) => {
        key = d ? key + "|" + part : part;
        node.kids = node.kids || new Map();
        if (!node.kids.has(part)) node.kids.set(part, { key, label: part, depth: d, count: 0, parent: node });
        node = node.kids.get(part); node.count++;
      });
    }
    TREE = root;
  }
  const exSet = () => new Set(P.excludedNodes);
  function nodeByKey(key) {
    const parts = key.split("|"); let n = TREE;
    for (const part of parts) { n = n.kids && n.kids.get(part); if (!n) return null; }
    return n;
  }
  function descendants(n, out = []) { if (n.kids) for (const c of n.kids.values()) { out.push(c.key); descendants(c, out); } return out; }
  function nodeState(n, ex) {
    for (let a = n; a && a.key; a = a.parent) if (ex.has(a.key)) return "off";
    return descendants(n).some((k) => ex.has(k)) ? "mixed" : "on";
  }
  function setNode(key, on) {
    const ex = exSet(), n = nodeByKey(key); if (!n) return;
    descendants(n).forEach((k) => ex.delete(k));
    if (on) {
      ex.delete(key);
      // if an ancestor was excluded, re-include it but exclude this node's siblings along the way
      const chain = []; for (let a = n.parent; a && a.key; a = a.parent) chain.unshift(a);
      chain.forEach((a, i) => {
        if (!ex.has(a.key)) return;
        ex.delete(a.key);
        const next = chain[i + 1] || n;
        for (const c of a.kids.values()) if (c !== next) ex.add(c.key);
        for (let j = i + 1; j < chain.length; j++) { const b = chain[j]; ex.delete(b.key); const nn = chain[j + 1] || n; for (const c of b.kids.values()) if (c !== nn) ex.add(c.key); }
      });
    } else {
      ex.add(key);
      // collapse: if every child of a parent is excluded, exclude the parent instead
      for (let a = n.parent; a && a.key && a.depth > 0; a = a.parent) {
        if ([...a.kids.values()].every((c) => ex.has(c.key))) { [...a.kids.values()].forEach((c) => ex.delete(c.key)); ex.add(a.key); } else break;
      }
    }
    P.excludedNodes = [...ex].sort();
    afterParamChange();
  }
  const openShops = new Set(), openNodes = new Set();
  function renderShops() {
    const ex = exSet(), box = $("#shopList");
    box.innerHTML = SRC.map((k) => {
      const node = TREE.kids.get(k), on = P.sources.includes(k), open = openShops.has(k);
      const st = on ? nodeState(node, ex) : "off";
      return `<div class="shop ${on ? "on" : ""} ${open ? "open" : ""}" data-src="${k}" style="--c:${SRC_HEX[k]}">
        <div class="shop-row"><input class="cb lg" type="checkbox" data-src-cb="${k}" ${on ? "checked" : ""} aria-label="${esc(srcName(k))}" ${st === "mixed" && on ? 'data-mixed="1"' : ""}/>
        <span class="badge-c"></span><span class="name"><b>${esc(srcName(k))}</b><small>${esc(zh() ? DATA.sources[k].en : DATA.sources[k].zh)} · ${t("b.nodeCount", { n: node.count })}</small></span>
        <button class="refine" type="button" data-refine="${k}" aria-expanded="${open}" ${on ? "" : "disabled"}>${t("b.refine")}<i aria-hidden="true"></i></button></div>
        <div class="tree-wrap"><div class="tree-inner">${open ? treeHTML(node, ex, k) : ""}</div></div></div>`;
    }).join("");
    $$("[data-mixed]", box).forEach((el) => (el.indeterminate = true));
    $$('input[data-node][data-st="mixed"]', box).forEach((el) => (el.indeterminate = true));
  }
  function treeHTML(node, ex, src) {
    const lvl = (n) => [...n.kids.values()].sort((a, b) => b.count - a.count).map((c) => {
      const st = nodeState(c, ex), hasKids = c.kids && c.kids.size > 1 || (c.kids && c.kids.size === 1 && [...c.kids.values()][0].kids);
      const isOpen = openNodes.has(c.key) || n.kids.size === 1;   // single-branch levels open automatically
      const label = c.label === "—" ? "—" : lbl(c.label);
      return `<li><div class="tnode ${isOpen ? "exp" : ""}"><button type="button" class="tg ${hasKids ? "" : "leaf"}" data-exp="${esc(c.key)}" aria-label="expand" ${hasKids ? "" : 'tabindex="-1" disabled'}></button>
        <label><input class="cb" type="checkbox" data-node="${esc(c.key)}" data-st="${st}" ${st !== "off" ? "checked" : ""}/><span title="${esc(c.label)}">${esc(label)}</span></label><em>${c.count}</em></div>
        ${hasKids ? `<ul ${isOpen ? "" : "hidden"}>${isOpen ? lvl(c) : ""}</ul>` : ""}</li>`;
    }).join("");
    return `<div class="tree-tools"><button class="link-btn" type="button" data-all="${src}">${t("b.selectAll")}</button><button class="link-btn" type="button" data-none="${src}">${t("b.selectNone")}</button></div><ul class="ftree">${lvl(node)}</ul>`;
  }
  function bindShops() {
    $("#shopList").addEventListener("click", (e) => {
      const r = e.target.closest("[data-refine]");
      if (r) { const k = r.dataset.refine; openShops.has(k) ? openShops.delete(k) : openShops.add(k); renderShops(); return; }
      const x = e.target.closest("[data-exp]");
      if (x && !x.disabled) { const k = x.dataset.exp; openNodes.has(k) ? openNodes.delete(k) : openNodes.add(k); renderShops(); return; }
      const all = e.target.closest("[data-all]");
      if (all) { const k = all.dataset.all; P.excludedNodes = P.excludedNodes.filter((n) => n !== k && !n.startsWith(k + "|")); afterParamChange(); renderShops(); return; }
      const none = e.target.closest("[data-none]");
      if (none) { const k = none.dataset.none; P.sources = P.sources.filter((s) => s !== k); afterParamChange(); renderShops(); }
    });
    $("#shopList").addEventListener("change", (e) => {
      const s = e.target.closest("[data-src-cb]");
      if (s) {
        const k = s.dataset.srcCb;
        if (s.checked) { if (!P.sources.includes(k)) P.sources.push(k); P.sources.sort((a, b) => SRC.indexOf(a) - SRC.indexOf(b)); P.excludedNodes = P.excludedNodes.filter((n) => n !== k && !n.startsWith(k + "|")); }
        else P.sources = P.sources.filter((x) => x !== k);
        afterParamChange(); renderShops(); return;
      }
      const n = e.target.closest("[data-node]");
      if (n) { setNode(n.dataset.node, n.checked); renderShops(); }
    });
  }

  /* ============================================================ builder: controls */
  // budget slider: 0–700 → ¥1–¥100 linear, 700–1000 → ¥100–¥2000 exponential
  const s2b = (s) => (s <= 700 ? 1 + (s / 700) * 99 : 100 * Math.pow(20, (s - 700) / 300));
  const b2s = (b) => (b <= 100 ? ((b - 1) / 99) * 700 : 700 + (300 * Math.log(b / 100)) / Math.log(20));
  function syncBudget(from) {
    const inp = $("#budgetInput"), sl = $("#budgetSlider");
    if (from !== "input") inp.value = (Math.round(P.budget * 100) / 100).toString();
    if (from !== "slider") sl.value = Math.round(b2s(Math.min(2000, Math.max(1, P.budget || 1))));
    sl.style.setProperty("--p", (sl.value / 10) + "%");
    $$("#budgetChips .chip").forEach((c) => c.setAttribute("aria-pressed", String(+c.dataset.v === P.budget)));
    bandNote();
  }
  function bandNote() {
    const ok = Number.isFinite(P.budget) && P.budget >= 1 && P.budget <= 2000;
    $("#budgetBand").innerHTML = ok ? t("b.band", { lo: `<b>${money(M.spendFloor(P))}</b>`, hi: `<b>${money(P.budget)}</b>` }) : "";
  }
  function renderBudgetChips() {
    $("#budgetChips").innerHTML = [20, 50, 100, 200, 500].map((v) => `<button type="button" class="chip" data-v="${v}" aria-pressed="${P.budget === v}">¥${v}</button>`).join("");
    $(".range-scale").innerHTML = [1, 25, 50, 100, 2000].map((v) => `<span style="left:${(b2s(v) / 10).toFixed(2)}%">¥${v.toLocaleString("en-US")}</span>`).join("");
  }
  function bindBudget() {
    $("#budgetSlider").addEventListener("input", (e) => {
      let b = s2b(+e.target.value); b = b < 100 ? Math.round(b * 2) / 2 : Math.round(b / 5) * 5;
      P.budget = Math.max(1, Math.min(2000, b)); syncBudget("slider"); afterParamChange(true);
    });
    $("#budgetInput").addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      P.budget = Number.isFinite(v) ? Math.round(v * 100) / 100 : NaN;
      syncBudget("input"); afterParamChange(true);
    });
    $("#budgetInput").addEventListener("blur", () => { if (Number.isFinite(P.budget)) { P.budget = Math.min(2000, Math.max(1, P.budget)); syncBudget(); afterParamChange(); } });
    $("#budgetChips").addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (!c) return; P.budget = +c.dataset.v; syncBudget(); afterParamChange(); });
  }
  function validation() {
    const errs = M.validate(P);
    if (!P.sources.length) errs.push("no_sources");
    return errs;
  }
  const errMsg = (e) => t(I.has("err." + e) ? "err." + e : "err.generic");
  function showValidation() {
    const errs = validation();
    $("#budgetErr").textContent = errs.includes("budget_range") ? t("err.budget_range") : "";
    $(".budget-input").classList.toggle("bad", errs.includes("budget_range"));
    $("#qtyErr").textContent = errs.includes("qty_range") ? t("err.qty_range") : "";
    $(".stepper").classList.toggle("bad", errs.includes("qty_range"));
    return errs;
  }
  function catCounts() {   // products per category in the chosen shops, diet and confidence (before the category filter)
    const n = {}; M.CATEGORIES.forEach((c) => (n[c] = 0));
    const q = Object.assign({}, P, { categories: [], must: [], exclude: [], budget: Number.isFinite(P.budget) ? P.budget : 2000 });
    for (const p of M.filterCandidates(q, DATA.products).cands) for (const c of p.cg || []) n[c]++;
    return n;
  }
  function renderCats() {
    const n = catCounts();
    $("#catGroup").innerHTML = CATS.map(([k, ico]) => `<label class="meal-opt cat-opt ${n[k] ? "" : "empty"}"><input type="checkbox" value="${k}" ${P.categories.includes(k) ? "checked" : ""}/><span>
      <span class="meal-ico" aria-hidden="true">${ico}</span><b>${t("cat." + k)}</b><small>${t("cat." + k + "D")}</small>
      <span class="meal-meta"><span>${t("b.nodeCount", { n: n[k].toLocaleString("en-US") })}</span></span></span></label>`).join("");
    coverHint();
  }
  function coverHint() {
    const k = P.categories.length;
    $("#coverHint").textContent = t(k >= 2 ? "b.coverD" : k === 1 ? "b.coverOne" : "b.coverAll");
    $("#coverCb").checked = !!P.cover; $("#coverCb").disabled = k < 2;
    $("#coverCb").closest(".switch").classList.toggle("off", k < 2);
  }
  function renderDiet() {
    $("#dietGroup").innerHTML = M.DIETS.map((k) => `<label class="seg-opt"><input type="radio" name="diet" value="${k}" ${P.diet === k ? "checked" : ""}/><span><b>${t("diet." + k)}</b></span></label>`).join("");
  }
  function renderPrio() {
    $("#prioGroup").innerHTML = PRIOS.map(([k, ico]) => `<label class="seg-opt"><input type="radio" name="prio" value="${k}" ${P.priority === k ? "checked" : ""}/><span><span class="ico" aria-hidden="true">${ico}</span><span class="ptxt"><b>${t("p." + k)}</b><small>${t("p." + k + "D")}</small></span></span></label>`).join("");
  }
  function renderAlts() {
    $("#altChips").innerHTML = [0, 1, 2, 3, 4, 5].map((v) => `<button type="button" class="chip num" data-alt="${v}" aria-pressed="${P.alternatives === v}">${v}</button>`).join("");
  }
  function renderConf() {
    $("#confGroup").innerHTML = ["low", "medium", "high"].map((k) => `<label class="seg-opt"><input type="radio" name="conf" value="${k}" ${P.minConfidence === k ? "checked" : ""}/><span><b>${t("b.conf." + k)}</b></span></label>`).join("");
  }
  function syncStores() { $$('input[name="stores"]').forEach((r) => (r.checked = +r.value === P.stores)); }
  function syncQty() { const el = $("#maxQty"); if (document.activeElement !== el) el.value = Number.isFinite(P.maxQty) ? P.maxQty : ""; }
  function foldSummaries() {
    $("#fineSum").textContent = t("b.fineSum", { q: Number.isFinite(P.maxQty) ? P.maxQty : "—", a: P.alternatives, c: t("b.conf." + P.minConfidence) });
    const n = P.must.length + P.prefer.length + P.exclude.length;
    $("#foodsSum").textContent = n ? t("b.foodsSome", { m: P.must.length, p: P.prefer.length, e: P.exclude.length }) : t("b.foodsNone");
  }
  function bindControls() {
    $("#catGroup").addEventListener("change", (e) => {
      const k = e.target.value; if (!k) return;
      P.categories = e.target.checked ? M.CATEGORIES.filter((c) => c === k || P.categories.includes(c)) : P.categories.filter((c) => c !== k);
      coverHint(); afterParamChange();
    });
    $("#dietGroup").addEventListener("change", (e) => { if (e.target.name === "diet") { P.diet = e.target.value; renderCats(); afterParamChange(); } });
    $("#coverCb").addEventListener("change", (e) => { P.cover = e.target.checked; afterParamChange(); });
    $("#storesGroup").addEventListener("change", (e) => { if (e.target.name === "stores") { P.stores = +e.target.value; afterParamChange(); } });
    $("#prioGroup").addEventListener("change", (e) => { if (e.target.name === "prio") { P.priority = e.target.value; afterParamChange(); } });
    $("#confGroup").addEventListener("change", (e) => { if (e.target.name === "conf") { P.minConfidence = e.target.value; renderCats(); afterParamChange(); } });
    $("#altChips").addEventListener("click", (e) => { const c = e.target.closest("[data-alt]"); if (!c) return; P.alternatives = +c.dataset.alt; renderAlts(); afterParamChange(); });
    const cur = () => (Number.isFinite(P.maxQty) ? P.maxQty : M.C.MAX_QTY_DEFAULT);
    const setQ = (v) => { P.maxQty = v; syncQty(); afterParamChange(); };
    $("#qtyMinus").addEventListener("click", () => setQ(Math.max(1, cur() - 1)));
    $("#qtyPlus").addEventListener("click", () => setQ(Math.min(M.C.MAX_QTY_LIMIT, cur() + 1)));
    $("#maxQty").addEventListener("input", (e) => { P.maxQty = e.target.value === "" ? NaN : Number(e.target.value); afterParamChange(true); });
    $("#maxQty").addEventListener("blur", () => { if (Number.isFinite(P.maxQty)) { P.maxQty = Math.min(M.C.MAX_QTY_LIMIT, Math.max(1, Math.round(P.maxQty))); syncQty(); afterParamChange(); } });
  }

  /* ============================================================ builder: product list */
  let bPage = 1; const PAGE = 30;
  function renderSorts() {
    const opts = ["relevance", "price", "protein", "kcal", "value"];
    $("#bSort").innerHTML = opts.map((k) => `<option value="${k}">${t("sort." + k)}</option>`).join("");
    $("#lSort").innerHTML = ["relevance", "price", "priceDesc", "protein", "kcal", "kcalDesc", "value"].map((k) => `<option value="${k}">${t("sort." + k)}</option>`).join("");
    $("#bSort").value = bSort; $("#lSort").value = L.sort;
  }
  let bSort = "relevance";
  function inShops(p) {
    if (!P.sources.includes(p.src)) return false;
    const ex = P.excludedNodes; if (!ex.length) return true;
    const ks = M.pathKeys(p); return !ks.some((k) => ex.includes(k));
  }
  function queryFilter(list, q) {
    q = q.trim().toLowerCase(); if (!q) return list.map((p) => [p, 0]);
    const terms = q.split(/\s+/);
    const out = [];
    for (const p of list) {
      const k = searchKey(p);
      if (!terms.every((tm) => k.includes(tm))) continue;
      const nm = (p.zh + " " + (p.en || "")).toLowerCase();
      let s = 1; if (nm.includes(q)) s += 3; if (nm.startsWith(q) || (p.en || "").toLowerCase().startsWith(q)) s += 2;
      out.push([p, s]);
    }
    return out;
  }
  function sortList(scored, how) {
    const v = (x) => (x == null ? -1 : x);
    const cmp = {
      relevance: (a, b) => b[1] - a[1] || (b[0].opt - a[0].opt) || a[0].p - b[0].p,
      price: (a, b) => a[0].p - b[0].p, priceDesc: (a, b) => b[0].p - a[0].p,
      protein: (a, b) => v(b[0].pro) - v(a[0].pro), kcal: (a, b) => (a[0].kcal ?? 1e9) - (b[0].kcal ?? 1e9), kcalDesc: (a, b) => v(b[0].kcal) - v(a[0].kcal),
      value: (a, b) => v(b[0].pro) / b[0].p - v(a[0].pro) / a[0].p,
    }[how] || (() => 0);
    return scored.sort(cmp).map((x) => x[0]);
  }
  function pinState(id) { return P.must.includes(id) ? "must" : P.prefer.includes(id) ? "prefer" : P.exclude.includes(id) ? "exclude" : ""; }
  function itemHTML(p) {
    const st = pinState(p.id), per100 = p.basis !== "item";
    const nums = p.kcal == null ? "" : `<span class="pnums"><span class="m"><b>${n0(p.kcal)}</b> ${t("pr.kcal")}</span><span class="m">${t("pr.protein")} <b>${n1(p.pro)}</b> g</span><span class="m">${t("pr.fat")} <b>${n1(p.fat)}</b> g</span><span class="m">${t("pr.carb")} <b>${n1(p.carb)}</b> g</span>${per100 ? `<span class="m warn">${t("pr.per100")}</span>` : ""}</span>`;
    const dis = p.opt ? "" : "disabled";
    return `<li class="pitem ${p.opt ? "" : "dim"}" data-id="${p.id}">
      <div class="pname"><b><button type="button" class="linkish" data-open="${p.id}">${esc(pname(p))}</button></b>${zh() ? "" : `<span class="zh">${esc(p.zh)}</span>`}
        <div class="pmeta"><span class="srcdot" style="--c:${SRC_HEX[p.src]}">${esc(where(p))}</span>${p.sec ? `<span>${esc(lbl(p.sec))}</span>` : ""}<span>${esc(t("ft." + p.ft))}</span>${badgeHTML(p)}${p.opt ? "" : `<span class="badge no">${t("b.notOpt")}</span>`}</div>${nums}</div>
      <div class="pprice">${money(p.p)}${p.ps === "external" ? `<small>${t("qa.external_price")}</small>` : ""}</div>
      <div class="pact">${["must", "prefer", "exclude"].map((k) => `<button type="button" class="tog ${k}" data-pin="${k}" aria-pressed="${st === k}" ${dis}>${t("b." + k)}</button>`).join("")}</div></li>`;
  }
  function builderMatches() {
    const list = DATA.products.filter(inShops);
    return sortList(queryFilter(list, $("#bSearch").value), bSort);
  }
  function renderBuilderList(reset) {
    if (reset) bPage = 1;
    const all = builderMatches(), shown = all.slice(0, bPage * PAGE);
    $("#bList").innerHTML = shown.map(itemHTML).join("");
    $("#bMore").hidden = shown.length >= all.length;
    $("#bMatchCount").textContent = t("b.matching", { n: all.length.toLocaleString("en-US") });
  }
  function togglePin(id, kind) {
    const lists = { must: "must", prefer: "prefer", exclude: "exclude" };
    const was = pinState(id);
    for (const k in lists) P[k] = P[k].filter((x) => x !== id);
    if (was !== kind) P[kind] = P[kind].concat(id);
    afterParamChange();
    $$(`[data-id="${id}"] .tog, .drawer [data-pin-id="${id}"]`).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pin === pinState(id))));
    renderPins(); foldSummaries();
  }
  function renderPins() {
    const ids = [...P.must.map((i) => [i, "must"]), ...P.prefer.map((i) => [i, "prefer"]), ...P.exclude.map((i) => [i, "exclude"])].filter(([i]) => BY_ID[i]);
    $("#pinBox").hidden = !ids.length;
    $("#pinList").innerHTML = ids.map(([i, k]) => `<li class="pin ${k}"><em>${t("b." + k)}</em><span>${esc(pname(BY_ID[i]))}</span><button type="button" data-unpin="${i}" aria-label="remove">×</button></li>`).join("");
  }
  function bindList() {
    let tm = 0;
    $("#bSearch").addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => renderBuilderList(true), 120); });
    $("#bSort").addEventListener("change", (e) => { bSort = e.target.value; renderBuilderList(true); });
    $("#bMore").addEventListener("click", () => { bPage++; renderBuilderList(false); });
    $("#bList").addEventListener("click", (e) => {
      const b = e.target.closest("[data-pin]"); if (b) { togglePin(b.closest("[data-id]").dataset.id, b.dataset.pin); return; }
      const o = e.target.closest("[data-open]"); if (o) openDrawer(o.dataset.open);
    });
    $("#pinList").addEventListener("click", (e) => { const b = e.target.closest("[data-unpin]"); if (!b) return; const id = b.dataset.unpin; ["must", "prefer", "exclude"].forEach((k) => (P[k] = P[k].filter((x) => x !== id))); afterParamChange(); renderPins(); renderBuilderList(false); });
    $("#clearPins").addEventListener("click", () => { P.must = []; P.prefer = []; P.exclude = []; afterParamChange(); renderPins(); renderBuilderList(false); });
  }

  /* ============================================================ param change */
  let listTimer = 0;
  function afterParamChange(light) {
    save(); updateSummary(); showValidation(); foldSummaries();
    clearTimeout(listTimer);
    listTimer = setTimeout(() => { if (!light) renderBuilderList(true); renderCats(); if (route === "lab") renderLab(); }, light ? 220 : 60);
  }
  function updateSummary() {
    const errs = validation();
    let html;
    if (errs.length) html = `<span class="err">${esc(errMsg(errs[0]))}</span>`;
    else {
      const { cands } = M.filterCandidates(P, DATA.products);
      html = `<span>${t("b.eligible", { n: `<b>${cands.length.toLocaleString("en-US")}</b>` })}</span><span><b>${money(P.budget)}</b></span><span>${t("p." + P.priority)}</span><span>${t(P.stores === 1 ? "b.store1" : "b.store0")}</span>`;
    }
    $("#optSummary").innerHTML = html;
    $("#optBar").classList.add("opt-summary-on");
  }

  /* ============================================================ solving */
  async function detectBackend() {
    const bases = location.protocol.startsWith("http") ? [""] : ["http://localhost:8000", "http://127.0.0.1:8000"];
    for (const base of bases) {
      try {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 1500);
        const r = await fetch(base + "/api/health", { signal: ctl.signal }); clearTimeout(tm);
        if (!r.ok) continue;
        const j = await r.json();
        if (j && j.ok && j.primary) { backend = { checked: true, ok: true, base, primary: j.primary, solvers: j.solvers }; renderSolverPill(); return; }
      } catch (e) { /* not running */ }
    }
    backend = { checked: true, ok: false, base: "", primary: null };
    renderSolverPill();
  }
  function renderSolverPill() {
    const el = $("#solverPill"); if (!el) return;
    el.classList.toggle("ok", backend.ok); el.classList.toggle("browser", backend.checked && !backend.ok);
    const txt = !backend.checked ? t("solver.checking") : backend.ok ? t("solver.backend", { s: backend.primary }) : t("solver.browser");
    el.querySelector("span").textContent = txt; el.title = txt;
  }
  async function scriptText(id) {
    const el = document.getElementById(id);
    if (el.src) { const r = await fetch(el.src); return r.text(); }
    return el.textContent;
  }
  async function getWorker() {
    if (worker) return worker;
    try {
      const code = (await scriptText("src-model")) + "\n" + (await scriptText("src-solver")) + `
        let DATA = null;
        self.onmessage = (e) => { const m = e.data;
          if (m.type === "data") { DATA = m.data; return; }
          try { const r = self.NutriqoModel.optimizeInBrowser(m.P, DATA, m.opts || {}); self.postMessage({ id: m.id, r }); }
          catch (err) { self.postMessage({ id: m.id, error: String(err && err.message || err) }); } };`;
      const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = (e) => { const w = workerWaits.get(e.data.id); if (w) { workerWaits.delete(e.data.id); e.data.error ? w.reject(new Error(e.data.error)) : w.resolve(e.data.r); } };
      worker.postMessage({ type: "data", data: { products: DATA.products.map(stripKey), rice: DATA.rice } });
    } catch (e) { worker = null; }
    return worker;
  }
  const stripKey = (p) => { const o = Object.assign({}, p); delete o._k; return o; };
  async function solveBrowser(Pq) {
    const w = await getWorker();
    if (!w) { await new Promise((r) => setTimeout(r, 30)); return M.optimizeInBrowser(Pq, DATA); }
    const id = ++workerSeq;
    return new Promise((resolve, reject) => { workerWaits.set(id, { resolve, reject }); w.postMessage({ id, P: Pq }); });
  }
  async function solve(Pq) {
    if (backend.ok) {
      try {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 60000);
        const r = await fetch(backend.base + "/api/optimize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Pq), signal: ctl.signal });
        clearTimeout(tm);
        if (r.ok) return await r.json();
      } catch (e) { /* fall through */ }
    }
    return solveBrowser(Pq);
  }
  async function runOptimize() {
    const errs = showValidation();
    if (errs.length) {
      toast(errMsg(errs[0]));
      if (errs.includes("qty_range")) { $("#fineTune").open = true; FX.scrollTo($("#fineTune"), 100); }
      else if (errs.includes("budget_range")) FX.scrollTo($("#stepBudget"), 100);
      return;
    }
    const btn = $("#optimizeBtn");
    if (btn.classList.contains("busy")) return;
    btn.classList.add("busy"); btn.querySelector(".btn-label").textContent = t("b.optimizing"); btn.disabled = true;
    const Pq = JSON.parse(JSON.stringify(P));
    try {
      const res = await solve(Pq);
      lastRun = { P: Pq, res };
      renderResults(res, Pq, true);
    } catch (e) { toast(t("err.generic")); console.error(e); }
    finally { btn.classList.remove("busy"); btn.querySelector(".btn-label").textContent = t("b.optimize"); btn.disabled = false; }
  }

  /* ============================================================ results */
  let view = 0;      // which basket is shown: 0 = best, k = alternative k
  function statusKey(res) {
    const s = res.solver && res.solver.status;
    if (s === "optimal") return res.shortlisted ? "optimal_short" : "optimal";
    return s || "error";
  }
  const baskets = (res) => (res && res.result ? [res.result].concat(res.alternatives || []) : []);
  function storeName(s) {
    const parts = s[0] === "F" ? [s[1], s[2]] : s[0] === "T" ? [s[2]] : [s[1]];
    return [srcName(s[0])].concat(parts.filter((x, i, a) => x && a.indexOf(x) === i).map(lbl)).join(" · ");
  }
  const shortStore = (s) => (s[0] === "F" ? lbl(s[2]) : srcName(s[0]));
  const basketLabel = (i) => (i === 0 ? t("r.best") : t("r.alt", { n: i }));
  const basketWhere = (b) => (b.stores.length === 1 ? storeName(b.stores[0]) : t("r.nStores", { n: b.stores.length }));
  const pct = (a, b) => (b ? (100 * a) / b : 0);
  function itemRow(it) {
    const p = BY_ID[it.id], hs = p.hs || 0;
    return `<li class="ritem"><span class="qty">×${it.qty}</span><div class="pname"><b><button type="button" class="linkish" data-open="${p.id}">${esc(pname(p))}</button></b>${zh() ? "" : `<span class="zh">${esc(p.zh)}</span>`}
      <div class="pmeta"><span class="hdot h${hs}">${t("pr.hs." + hs)}</span>${(p.cg || []).slice(0, 2).map((c) => `<span>${t("cat." + c)}</span>`).join("")}${p.kcal != null ? `<span>${n0(p.kcal)} ${t("pr.kcal")} · ${n1(p.pro)} g ${t("pr.protein").toLowerCase()}</span>` : ""}${badgeHTML(p)}</div></div>
      <div class="rprice">${money(p.p * it.qty)}${it.qty > 1 ? `<small>${money(p.p)} × ${it.qty}</small>` : ""}</div></li>`;
  }
  function renderResults(res, Pq, scroll, keepView) {
    const box = $("#results"); box.hidden = false;
    if (!keepView) view = 0;
    const head = (title, chip) => `<div class="res-head"><div><p class="label">${t("r.eyebrow")}</p><h2 class="display-3"><span class="line"><span class="split">${title}</span></span></h2></div>${chip || ""}</div>`;
    if (!res.ok) {
      let msg = errMsg((res.errors && res.errors[0]) || "generic");
      if (res.errors && res.errors[0] === "must_unavailable") msg = t("err.must_unavailable", { names: (res.problems || []).map((p) => BY_ID[p.id] ? pname(BY_ID[p.id]) : p.id).join(", ") });
      box.innerHTML = head(t("r.infTitle")) + `<div class="card"><p class="why">${esc(msg)}</p></div>`;
    } else if (!res.result) {
      const chip = `<span class="status-chip bad"><i></i>${t("st." + statusKey(res))}</span>`;
      const diag = (res.diagnosis || []).map((d) => `<li class="${d.feasible ? "yes" : ""}"><b>${t("r.relax." + d.relax)}</b><i>${d.feasible ? t("r.relaxYes") : t("r.relaxNo")}</i></li>`).join("");
      const vf = res.errors && res.errors.includes("verification_failed");
      box.innerHTML = head(vf ? t("r.verifyFail") : t("r.infTitle"), chip) +
        `<div class="card">${vf ? "" : `<p class="why">${t("r.infSub")}</p><ul class="inf-list">${diag}</ul>`}${solverMini(res)}</div>`;
    } else {
      const all = baskets(res); if (view >= all.length) view = 0;
      const B = all[view], T = B.totals, H = B.health;
      const chip = `<span class="status-chip ${res.solver.status === "optimal" ? "" : "warn"}"><i></i>${t("st." + statusKey(res))}</span>`;
      const tabs = all.length > 1 ? `<div class="btabs" role="tablist">${all.map((b, i) => `<button type="button" role="tab" class="btab ${i === view ? "on" : ""}" data-view="${i}" aria-selected="${i === view}">
          <span class="btab-k">${basketLabel(i)}</span><b>${money(b.totals.cost)}</b><span class="btab-m">${t("r.unitsShort", { n: b.units })} · ${esc(b.stores.length === 1 ? shortStore(b.stores[0]) : t("r.nStores", { n: b.stores.length }))}</span></button>`).join("")}</div>` : "";
      const groups = new Map();
      for (const it of B.items) { const p = BY_ID[it.id], k = [p.src, p.b, p.s].join("|"); if (!groups.has(k)) groups.set(k, { s: [p.src, p.b, p.s], items: [] }); groups.get(k).items.push(it); }
      const list = [...groups.values()].map((g) => `<div class="rgroup"><div class="rgroup-head"><span class="srcdot" style="--c:${SRC_HEX[g.s[0]]}">${esc(storeName(g.s))}</span><em>${money(g.items.reduce((s, it) => s + BY_ID[it.id].p * it.qty, 0))}</em></div>
        <ul class="res-items">${g.items.map(itemRow).join("")}</ul></div>`).join("");
      const fee = B.takeawayFee > 0 ? `<ul class="res-items"><li class="ritem extra"><span class="qty">+</span><div class="pname"><b>${t("r.fee")}</b><span class="zh">${t("r.feeD", { n: B.canteenOrders })}</span></div><div class="rprice">${money(B.takeawayFee)}</div></li></ul>` : "";
      const share = pct(T.cost, Pq.budget);
      const gauge = `<div class="spend">
          <div class="spend-top"><div class="spend-money"><span>${t("r.spent")}</span><b data-money="${T.cost}">${money(T.cost)}</b><small>${t("r.ofBudget", { b: money(Pq.budget), p: share.toFixed(1) })}</small></div>
          <div class="spend-units"><b>${B.units}</b><span>${t("r.units")}</span><small>${t("r.products", { n: B.items.length })}</small></div></div>
          <div class="spend-bar" aria-hidden="true"><i data-w="${Math.min(100, share).toFixed(2)}%"></i><span class="floor" style="left:${pct(B.spendFloor, Pq.budget).toFixed(2)}%"></span></div>
          <div class="spend-scale"><span>¥0</span><span>${t("r.floor", { f: money(B.spendFloor) })}</span><span>${money(Pq.budget)}</span></div></div>`;
      const hot = B.items.some((it) => { const p = BY_ID[it.id]; return p.canteen && ["meal", "dish", "staple"].includes(p.ft); });
      const cap = (hot ? `<div class="note-box info">${t("r.hotNote")}</div>` : "") + (res.spendCap != null ? `<div class="note-box">${t("r.capNote", { cap: money(res.spendCap), b: money(Pq.budget) })}</div>` : "");
      const hsum = Math.max(1, H.whole + H.neutral + H.treat);
      const hmix = `<div class="hmix" aria-hidden="true"><span class="w" style="flex:${H.whole}"></span><span class="n" style="flex:${H.neutral}"></span><span class="t" style="flex:${H.treat}"></span></div>
        <ul class="hmix-legend"><li><i class="w"></i>${t("pr.hs.1")} <b>${H.whole}</b> <em>${pct(H.whole, hsum).toFixed(0)}%</em></li><li><i class="n"></i>${t("pr.hs.0")} <b>${H.neutral}</b></li><li><i class="t"></i>${t("pr.hs.-1")} <b>${H.treat}</b></li></ul>`;
      const partial = (k) => (B.missing[k] ? `<em>${t("r.partial", { n: B.missing[k] })}</em>` : "");
      const nut = `<div class="nutri">
        <div class="nut"><span>${t("r.kcal")}</span><b>${n0(T.kcal)}<small>${t("unit.kcal")}</small></b><em class="ok">${t("r.days", { d: n1(T.kcal / 2000) })}</em></div>
        <div class="nut"><span>${t("r.protein")}</span><b>${n0(T.pro)}<small>g</small></b>${partial("pro")}</div>
        <div class="nut"><span>${t("r.fat")}</span><b>${n0(T.fat)}<small>g</small></b>${partial("fat")}</div>
        <div class="nut"><span>${t("r.carb")}</span><b>${n0(T.carb)}<small>g</small></b>${partial("carb")}</div>
        <div class="nut wide"><div><span>${t("r.sodium")}</span><b>${n0(T.na)} mg</b>${partial("na")}</div><div><span>${t("r.perYuan")}</span><b>${n0(T.kcal / Math.max(T.cost, 0.01))} kcal · ${n1(T.pro / Math.max(T.cost, 0.01))} g</b></div></div></div>`;
      const cmp = all.length > 1 ? `<div class="card reveal cmp-card"><h3 class="mini-title" style="margin-top:0">${t("r.compare")}</h3><div class="cmp-wrap"><table class="cmp"><thead><tr><th></th>${all.map((b, i) => `<th><button type="button" class="linkish ${i === view ? "on" : ""}" data-view="${i}">${basketLabel(i)}</button></th>`).join("")}</tr></thead><tbody>
        ${[["r.where", (b) => esc(basketWhere(b))], ["r.spent", (b) => money(b.totals.cost)], ["r.units", (b) => b.units], ["r.productsH", (b) => b.items.length], ["r.kcal", (b) => n0(b.totals.kcal)],
           ["r.protein", (b) => n0(b.totals.pro) + " g"], ["pr.hs.1", (b) => pct(b.health.whole, Math.max(1, b.units)).toFixed(0) + "%"], ["pr.hs.-1", (b) => pct(b.health.treat, Math.max(1, b.units)).toFixed(0) + "%"], ["r.score", (b) => n1(b.score)]]
          .map(([k, f]) => `<tr><th>${t(k)}</th>${all.map((b, i) => `<td class="${i === view ? "on" : ""}">${f(b)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
        <p class="hint">${t("r.compareD")}</p></div>` : "";
      box.innerHTML = head(view === 0 ? t("r.title") : t("r.altTitle", { n: view }), chip) + tabs + `
        <div class="res-grid">
          <div class="card reveal">${gauge}${cap}
            <h3 class="mini-title">${t("r.items")}</h3><div class="rgroups">${list}${fee}</div>
            <div class="why"><h3 class="mini-title">${t("r.why")}</h3>${whyHTML(res, Pq, B, view)}</div>
            <div class="res-actions"><a class="btn btn-primary" href="#/lab"><span>${t("r.toLab")}</span><i class="arrow">→</i></a><button class="btn btn-ghost" type="button" data-again>${t("r.again")}</button></div>
            <p class="disclaimer">${t("r.disclaimer")}</p></div>
          <div class="card reveal" data-d="1"><h3 class="mini-title" style="margin-top:0">${t("r.healthMix")}</h3>${hmix}
            <h3 class="mini-title">${t("r.nutrition")}</h3>${nut}
            <h3 class="mini-title">${t("r.checks")}</h3><ul class="checks">${B.checks.filter((c) => !((c.key === "must" && !Pq.must.length) || (c.key === "exclude" && !Pq.exclude.length))).map(checkHTML).join("")}</ul>${solverMini(res)}</div>
        </div>${cmp}`;
    }
    FX.observe(box);
    const bars = () => $$(".spend-bar i, .meter .mark", box).forEach((m) => { if (m.dataset.w) m.style.width = m.dataset.w; if (m.dataset.left) m.style.left = m.dataset.left; });
    if (scroll) {
      requestAnimationFrame(() => FX.scrollTo(box, 90));
      const tot = $("[data-money]", box);
      if (tot && !FX.reduce) { const to = +tot.dataset.money, t0 = performance.now(); (function tick(n) { const p = Math.min(1, (n - t0) / 1200), e = 1 - Math.pow(1 - p, 4); tot.textContent = money(to * e); if (p < 1) requestAnimationFrame(tick); })(t0); setTimeout(() => { tot.textContent = money(to); }, 1400); }
      setTimeout(bars, 300);
    } else requestAnimationFrame(bars);
  }
  function checkHTML(c) {
    const isMoney = c.key === "budget" || c.key === "spend";
    const fmt = (v) => (isMoney ? money(v) : String(v));
    let range = "";
    if (c.key === "addon") range = "";
    else if (c.max != null) range = `${fmt(c.value)} / ≤ ${fmt(c.max)}`;
    else range = `${fmt(c.value)} / ≥ ${fmt(c.min)}`;
    const label = c.key === "overlap" ? t("chk.overlap", { b: basketLabel(c.ref) }) : t("chk." + c.key);
    let meter = "";
    if (isMoney) {
      const top = (c.max != null ? c.max : c.value) * 1.04 || 1, lo = c.min != null ? (c.min / top) * 100 : 0, hi = c.max != null ? (c.max / top) * 100 : 100;
      meter = `<div class="meter"><span class="zone" style="left:${lo}%;width:${Math.max(0, hi - lo)}%"></span><span class="mark" style="left:0%" data-left="${Math.min(100, (c.value / top) * 100)}%"></span></div>`;
    }
    return `<li class="check"><span class="lbl">${label}</span><span class="val">${range} <span class="ok ${c.ok ? "" : "no"}"><i>${c.ok ? "✓" : "!"}</i>${t(c.ok ? "r.ok" : "r.fail")}</span></span>${meter}</li>`;
  }
  function whyHTML(res, Pq, B, i) {
    const T = B.totals, out = [];
    out.push(t("r.why.base", { cost: money(T.cost), budget: money(Pq.budget), p: pct(T.cost, Pq.budget).toFixed(1), units: B.units, n: B.items.length, where: basketWhere(B) }));
    out.push(t("r.why." + Pq.priority));
    if (i > 0) out.push(t("r.why.alt", { n: i }));
    else if ((res.alternatives || []).length) out.push(t("r.why.alts", { n: res.alternatives.length }));
    if (Pq.categories.length >= 2 && Pq.cover) out.push(t("r.why.cover"));
    if (B.takeawayFee > 0) out.push(t("r.why.fee", { f: money(B.takeawayFee) }));
    const est = B.items.filter((it) => !BY_ID[it.id].ver).length;
    if (est) out.push(t("r.why.conf", { n: est }));
    return out.map((s) => `<p>${esc(s)}</p>`).join("");
  }
  function solverMini(res) {
    const s = res.solver || {};
    const tm = (v) => (v == null ? "—" : v < 1 ? Math.round(v * 1000) + " ms" : v.toFixed(2) + " s");
    return `<div class="solver-mini"><span>${t("si.solver")}: <b>${esc(s.solver || "—")}</b></span><span>${t("si.time")}: <b>${tm(s.time)}</b></span>${s.altTime ? `<span>${t("si.altTime")}: <b>${tm(s.altTime)}</b></span>` : ""}<span>${t("si.cands")}: <b>${(res.nCandidates || 0).toLocaleString("en-US")}</b></span></div>`;
  }

  /* ============================================================ drawer */
  let lastFocus = null;
  function openDrawer(id) {
    const p = BY_ID[id]; if (!p) return;
    const per100 = p.basis !== "item";
    const st = pinState(id);
    const row = (k, v) => (v ? `<dt>${t(k)}</dt><dd>${v}</dd>` : "");
    const macro = (lab, v, u) => `<div><b>${v == null ? "—" : (u === "kcal" ? n0(v) : n1(v))}${v == null ? "" : `<small> ${u}</small>`}</b><span>${lab}</span></div>`;
    $("#drawerBody").innerHTML = `<button class="d-close" type="button" data-close aria-label="${t("pr.close")}">×</button>
      <p class="label">${esc(srcName(p.src))} · ${esc(t("ft." + p.ft))}</p>
      <h2 id="drawerTitle">${esc(pname(p))}</h2>${zh() ? `<div class="zh">${esc(p.en || "")}</div>` : `<div class="zh">${esc(p.zh)}</div>`}
      <div style="margin-top:14px">${badgeHTML(p)} ${p.cm ? `<span class="badge cm">${t("pr.canteen")}</span>` : ""} ${p.ad ? `<span class="badge no">${t("pr.addon")}</span>` : ""}</div>
      <div class="dmacros">${macro(t("r.kcal"), p.kcal, "kcal")}${macro(t("pr.protein"), p.pro, "g")}${macro(t("pr.fat"), p.fat, "g")}${macro(t("pr.carb"), p.carb, "g")}${macro(t("r.sodium"), p.na, "mg")}${macro(t("r.fiber"), p.fib, "g")}</div>
      ${per100 ? `<p class="note-box">${t("pr.per100")}</p>` : ""}
      <dl class="dl">
        ${row("pr.price", `<b>${money(p.p)}</b>${p.ps === "external" ? `<br><small class="muted">${t("pr.priceExt")}</small>` : ""}`)}
        ${row("pr.source", esc(srcName(p.src)))}${row("pr.branch", esc(lbl(p.b)) + (zh() ? "" : ` <span class="muted">${esc(p.b)}</span>`))}
        ${p.s && p.s !== p.b ? row("pr.stall", esc(lbl(p.s)) + (zh() ? "" : ` <span class="muted">${esc(p.s)}</span>`)) : ""}
        ${row("pr.section", esc(lbl(p.sec)))}${row("pr.sub", esc(lbl(p.sub)))}${row("pr.serving", esc(p.sv))}
        ${row("pr.basis", `${esc(p.ns)}${p.nsurl ? `<br><a class="link-btn" href="${esc(p.nsurl)}" target="_blank" rel="noopener">${esc(p.nsurl)}</a>` : ""}${p.chk ? "" : `<br><small class="muted">${t("pr.check")}</small>`}`)}
        ${row("pr.hs", t("pr.hs." + (p.hs || 0)))}
        ${row("pr.cats", (p.cg || []).map((c) => t("cat." + c)).join(" · "))}
        ${row("pr.diet", t("diet.tag." + (p.dt == null ? -1 : p.dt)))}
        ${row("pr.translation", `${esc(p.en || "—")}<br><small class="muted">${t("pr.ts." + p.ts)}</small>`)}
        ${row("pr.inOpt", p.opt ? t("pr.optYes") : t("pr.optNo", { r: I.has("pr.ox." + p.ox) ? t("pr.ox." + p.ox) : p.ox }))}
      </dl>
      ${p.qa && p.qa.length || p.bo ? `<h3 class="mini-title">${t("pr.qa")}</h3><ul class="qa-list">${(p.qa || []).map((f) => `<li class="${DATA.qaFlags[f] && DATA.qaFlags[f].blocking ? "block" : ""}">${esc(t("qa." + f))}</li>`).join("")}${p.bo ? `<li>${t("pr.bo")}</li>` : ""}</ul>` : ""}
      ${p.note ? `<h3 class="mini-title">${t("pr.note")}</h3><p class="dnote" lang="${/[一-鿿]/.test(p.note.slice(0, 20)) ? "zh-CN" : "en"}">${esc(p.note)}</p>` : ""}
      ${p.opt ? `<div class="pact" style="margin-top:22px">${["must", "prefer", "exclude"].map((k) => `<button type="button" class="tog ${k}" data-pin="${k}" data-pin-id="${p.id}" aria-pressed="${st === k}">${t("b." + k)}</button>`).join("")}</div>` : ""}`;
    const d = $("#drawer"); lastFocus = document.activeElement;
    d.hidden = false; document.body.classList.add("lock");
    requestAnimationFrame(() => { d.classList.add("open"); $(".drawer-panel").focus(); });
  }
  function closeDrawer() {
    const d = $("#drawer"); if (d.hidden) return;
    d.classList.remove("open"); document.body.classList.remove("lock");
    setTimeout(() => { d.hidden = true; }, 500);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  /* ============================================================ library */
  const L = { q: "", src: [], ft: [], conf: [], optOnly: false, sort: "relevance", page: 1 };
  function renderLibChips() {
    $("#lSrcChips").innerHTML = `<button type="button" class="chip" data-lsrc="" aria-pressed="${!L.src.length}">${t("l.all")}</button>` +
      SRC.map((k) => `<button type="button" class="chip" style="--c:${SRC_HEX[k]}" data-lsrc="${k}" aria-pressed="${L.src.includes(k)}"><i></i>${esc(srcName(k))}</button>`).join("");
    $("#lFtChips").innerHTML = FT.concat("pantry").map((k) => `<button type="button" class="chip" data-lft="${k}" aria-pressed="${L.ft.includes(k)}">${t("ft." + k)}</button>`).join("");
    $("#lConfChips").innerHTML = ["high", "medium", "low"].map((k) => `<button type="button" class="chip" data-lconf="${k}" aria-pressed="${L.conf.includes(k)}">${t("conf." + k)}</button>`).join("") +
      `<button type="button" class="chip" data-lver="1" aria-pressed="${!!L.ver}">${t("badge.verified")}</button>`;
  }
  function libMatches() {
    let list = DATA.products.filter((p) => (!L.src.length || L.src.includes(p.src)) && (!L.ft.length || L.ft.includes(p.ft)) && (!L.conf.length || L.conf.includes(p.conf)) && (!L.optOnly || p.opt) && (!L.ver || p.ver));
    return sortList(queryFilter(list, L.q), L.sort);
  }
  let libCache = null;
  function renderLibrary(reset) {
    if (!DATA) return;
    if (reset !== false || !libCache) { L.page = 1; libCache = libMatches(); }
    const shown = libCache.slice(0, L.page * 36);
    $("#lCount").textContent = t("l.count", { n: libCache.length.toLocaleString("en-US"), t: DATA.products.length.toLocaleString("en-US") });
    $("#lGrid").innerHTML = shown.length ? shown.map(cardHTML).join("") : `<p class="muted">${t("l.empty")}</p>`;
  }
  function appendLibrary() {
    if (!libCache || L.page * 36 >= libCache.length) return;
    const from = L.page * 36; L.page++;
    $("#lGrid").insertAdjacentHTML("beforeend", libCache.slice(from, L.page * 36).map(cardHTML).join(""));
  }
  function cardHTML(p, i) {
    const per100 = p.basis !== "item";
    const m = (v, lab, f) => `<span><b>${v == null ? "—" : f(v)}</b><span>${lab}</span></span>`;
    return `<button type="button" class="lcard" data-open="${p.id}" style="animation-delay:${(i % 36) * 0.02}s">
      <span class="top"><span class="ft">${esc(t("ft." + p.ft))}</span><span class="price">${money(p.p)}</span></span>
      <span><span class="ttl">${esc(pname(p))}</span>${zh() ? "" : `<span class="zh">${esc(p.zh)}</span>`}</span>
      <span class="where"><span class="srcdot" style="--c:${SRC_HEX[p.src]}">${esc(where(p))}</span>${p.sec ? `<span>· ${esc(lbl(p.sec))}</span>` : ""}</span>
      <span>${badgeHTML(p)} ${p.opt ? "" : `<span class="badge no">${t("b.notOpt")}</span>`}</span>
      <span class="macros ${per100 ? "per100" : ""}" ${per100 ? `title="${esc(t("pr.per100"))}"` : ""}>${m(p.kcal, t("pr.kcal"), n0)}${m(p.pro, t("pr.protein"), n1)}${m(p.fat, t("pr.fat"), n1)}${m(p.carb, t("pr.carb"), n1)}</span></button>`;
  }
  function bindLibrary() {
    let tm = 0;
    $("#lSearch").addEventListener("input", (e) => { clearTimeout(tm); tm = setTimeout(() => { L.q = e.target.value; renderLibrary(true); }, 140); });
    $("#lSort").addEventListener("change", (e) => { L.sort = e.target.value; renderLibrary(true); });
    $("#lOptOnly").addEventListener("change", (e) => { L.optOnly = e.target.checked; renderLibrary(true); });
    $(".lib-tools").addEventListener("click", (e) => {
      const s = e.target.closest("[data-lsrc]"), f = e.target.closest("[data-lft]"), c = e.target.closest("[data-lconf]"), v = e.target.closest("[data-lver]");
      const tg = (arr, k) => (arr.includes(k) ? arr.filter((x) => x !== k) : arr.concat(k));
      if (s) L.src = s.dataset.lsrc ? tg(L.src, s.dataset.lsrc) : [];
      else if (f) L.ft = tg(L.ft, f.dataset.lft);
      else if (c) L.conf = tg(L.conf, c.dataset.lconf);
      else if (v) L.ver = !L.ver;
      else return;
      renderLibChips(); renderLibrary(true);
    });
    $("#lGrid").addEventListener("click", (e) => { const c = e.target.closest("[data-open]"); if (c) openDrawer(c.dataset.open); });
    if ("IntersectionObserver" in window) new IntersectionObserver((en) => { if (en[0].isIntersecting && route === "library") appendLibrary(); }, { rootMargin: "600px" }).observe($("#lSentinel"));
  }

  /* ============================================================ lab */
  const WI_DEFAULTS = { budget: "20, 50, 100", priority: "balanced, items, healthy, protein, filling", maxQty: "1, 2, 3", stores: "1, 0" };
  function renderLab() {
    if (!DATA) return;
    const errs = validation();
    const { cands, funnel } = M.filterCandidates(P, DATA.products);
    const isShort = !backend.ok && P.stores !== 1 && cands.length > M.C.SHORTLIST_BROWSER;
    funnel.candidates = lastRun && JSON.stringify(lastRun.P) === JSON.stringify(P) ? lastRun.res.nCandidates || cands.length : (isShort ? M.C.SHORTLIST_BROWSER : cands.length);
    const keys = ["total", "optimizable", "shops", "preferences", "budget", "candidates"];
    $("#labFunnel").innerHTML = keys.map((k) => `<div class="fstep"><span>${t("lab.f." + k)}</span><span class="bar"><i data-w="${((funnel[k] || 0) / funnel.total) * 100}"></i></span><b>${(funnel[k] || 0).toLocaleString("en-US")}</b></div>`).join("");
    requestAnimationFrame(() => $$("#labFunnel .bar i").forEach((i) => (i.style.width = i.dataset.w + "%")));

    // model
    const okB = Number.isFinite(P.budget) && P.budget >= 1, Q = Number.isFinite(P.maxQty) ? P.maxQty : "Q";
    const stalls = new Set(cands.filter((q) => q.canteen).map((q) => q.b + "|" + q.s)).size;
    const stores = new Set(cands.map((q) => [q.src, q.b, q.s].join("|"))).size;
    const nm = (v) => `<span class="n">${v}</span>`;
    const VAL = { balanced: "1 + 0.5·hᵢ", items: "1", healthy: "2 · 1 · 0.25", protein: "0.2 + proteinᵢ / 10 g", filling: "0.2 + energyᵢ / 100 kcal" };
    $("#labModel").innerHTML = `<h3 class="mini-title">${t("lab.vars")}</h3><ul class="vars">
        <li><code>xᵢ ∈ {0, …, ${Q}}</code><span>${t("lab.v.x", { n: funnel.candidates.toLocaleString("en-US") })}</span></li>
        ${stalls ? `<li><code>zₖ ∈ {0, 1}</code><span>${t("lab.v.z", { n: stalls })}</span></li>` : ""}
        ${P.stores === 1 ? `<li><code>oₖ ∈ {0, 1}</code><span>${t("lab.v.o", { n: stores })}</span></li>` : ""}</ul>
      <h3 class="mini-title">${t("lab.obj")}</h3>
      <div class="math">max&nbsp; Σ <span class="v">vᵢ</span>·xᵢ + ${nm(M.C.PREFER_BONUS)}·Σ<sub>preferred</sub> xᵢ + ${nm(M.C.SPEND_WEIGHT)}·Σ pᵢxᵢ / ${nm(okB ? money(P.budget) : "B")}</div>
      <p class="hint">${t("lab.objNote")}</p>
      <h3 class="mini-title">${t("lab.valuesTable")}</h3>
      <table class="wtable"><thead><tr><th></th><th>vᵢ</th></tr></thead><tbody>
      ${PRIOS.map(([k]) => `<tr class="${k === P.priority ? "on" : ""}"><td>${t("p." + k)}</td><td>${k === "healthy" ? t("lab.valHealthy") : VAL[k]}</td></tr>`).join("")}</tbody></table>
      <p class="hint">${t("lab.valNote")}</p>`;

    // constraints
    const con = (k, m) => `<div class="con"><b>${t("lab.c." + k)}</b><div class="math">${m}</div></div>`;
    const cover = P.cover && P.categories.length >= 2;
    $("#labCons").innerHTML = (errs.length ? `<p class="field-err">${esc(errMsg(errs[0]))}</p>` : "") +
      con("spend", okB ? `${nm(money(M.spendFloor(P)))} ≤ Σ pᵢxᵢ + ¥1·Σ zₖ ≤ ${nm(money(P.budget))}` : "F ≤ Σ pᵢxᵢ + ¥1·Σ zₖ ≤ B") +
      con("qty", `0 ≤ xᵢ ≤ ${nm(Q)}${P.must.length ? `, &nbsp;xᵢ ≥ 1 ${t("lab.c.mustN", { n: P.must.length })}` : ""}`) +
      con("cover", cover ? t("lab.c.coverD", { list: P.categories.map((c) => t("cat." + c)).join(", ") }) : t("lab.c.coverOff")) +
      con("diet", t("lab.c.dietD", { d: t("diet." + P.diet) })) +
      (stalls ? con("fee", t("lab.c.feeD", { q: Q })) : "") +
      (cands.some((q) => q.ad) ? con("addon", t("lab.c.addonD")) : "") +
      (P.stores === 1 ? con("stores", t("lab.c.storesD", { q: Q })) : "") +
      (P.alternatives ? con("alts", t("lab.c.altsD", { n: P.alternatives })) : "");
    $$("#labCons .n, #labModel .n").forEach((el) => { el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 500); });

    // solver info + verification
    if (!lastRun || !lastRun.res.ok) { $("#labSolver").innerHTML = `<p class="muted">${t("lab.noRun")}</p>`; $("#labVerify").innerHTML = `<p class="muted">${t("lab.noRun")}</p>`; }
    else {
      const r = lastRun.res, s = r.solver || {};
      const fx = (v, d = 6) => (v == null || !Number.isFinite(+v) ? t("si.na") : (+v).toFixed(d));
      const cell = (k, v) => `<div><span>${t(k)}</span><b>${v}</b></div>`;
      $("#labSolver").innerHTML = `<div class="sinfo">${cell("si.solver", esc(s.solverDetail || s.solver))}${cell("si.status", t("st." + statusKey(r)))}${cell("si.time", s.time != null ? (s.time < 1 ? Math.round(s.time * 1000) + " ms" : s.time.toFixed(2) + " s") : t("si.na"))}
        ${cell("si.obj", fx(s.objective))}${cell("si.bound", fx(s.bestBound))}${cell("si.gap", s.gap == null ? t("si.na") : (100 * s.gap).toFixed(4) + "%")}${cell("si.nodes", s.nodes == null ? t("si.na") : Math.round(s.nodes).toLocaleString("en-US"))}
        ${cell("si.cands", (r.nCandidates || 0).toLocaleString("en-US"))}${r.modelSize ? cell("si.size", t("si.sizeV", { v: r.modelSize.variables.toLocaleString("en-US"), c: r.modelSize.constraints.toLocaleString("en-US") })) : ""}${cell("si.alts", String((r.alternatives || []).length))}</div>
        <p class="hint">${t("lab.objSign")}</p>`;
      $("#labVerify").innerHTML = r.result ? baskets(r).map((b, i) => `<h3 class="mini-title">${basketLabel(i)} · ${money(b.totals.cost)}</h3><ul class="checks">${b.checks.map(checkHTML).join("")}</ul>`).join("") : `<p class="muted">${t(r.diagnosis ? "r.infTitle" : "lab.noRun")}</p>`;
      $$("#labVerify .meter .mark").forEach((m) => (m.style.left = m.dataset.left));
    }
    // what-if param list
    const wp = $("#wiParam"), cur = WI_DEFAULTS[wp.value] ? wp.value : "budget";
    wp.innerHTML = Object.keys(WI_DEFAULTS).map((k) => `<option value="${k}">${t("lab.wi." + k)}</option>`).join("");
    wp.value = cur;
    // notes
    $("#labNotes").innerHTML = [t("lab.n3"), t("lab.n4"), t("lab.n5"), t("lab.n6"), t("lab.n7"), t("lab.n8")].map((s) => `<li>${esc(s)}</li>`).join("");
  }
  function bindLab() {
    $("#wiParam").addEventListener("change", (e) => { $("#wiValues").value = WI_DEFAULTS[e.target.value]; });
    $("#wiRun").addEventListener("click", runWhatIf);
    $$(".lab-nav a").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); const el = $(a.getAttribute("href")); if (el) FX.scrollTo(el, 100); }));
    FX.onScrollHook(() => {
      if (route !== "lab") return;
      const stages = $$(".lab-stage[id]"); let cur = 0;
      stages.forEach((s, i) => { if (s.getBoundingClientRect().top < window.innerHeight * 0.4) cur = i; });
      $$(".lab-nav a").forEach((a, i) => a.classList.toggle("on", i === cur));
    });
    // conceptual branch-and-cut stepper (illustration only)
    let k = 0; setInterval(() => { if (route !== "lab" || FX.reduce) return; $$("#bncSteps li").forEach((li, i) => li.classList.toggle("on", i === k)); k = (k + 1) % 4; }, 1600);
  }
  function wiValues(param) {
    let vals = $("#wiValues").value.split(/[,，\s]+/).filter(Boolean).slice(0, 5);
    if (param === "priority") return vals.filter((v) => M.PRIORITIES.includes(v));
    vals = vals.map(Number).filter(Number.isFinite);
    if (param === "stores") return vals.filter((v) => v === 0 || v === 1);
    if (param === "maxQty") return vals.map(Math.round).filter((v) => v >= 1 && v <= M.C.MAX_QTY_LIMIT);
    return vals.filter((v) => v >= 1 && v <= 2000);
  }
  async function runWhatIf() {
    const errs = validation(); if (errs.length) { toast(errMsg(errs[0])); return; }
    const param = $("#wiParam").value, vals = wiValues(param);
    if (!vals.length) return;
    const btn = $("#wiRun"); btn.classList.add("busy"); btn.disabled = true; btn.querySelector(".btn-label").textContent = t("lab.wiRunning");
    const runs = [], base = Object.assign({}, P, { alternatives: 0 });
    try {
      if (backend.ok) {
        try {
          const r = await fetch(backend.base + "/api/whatif", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ base, scenarios: vals.map((v) => ({ [param]: v })) }) });
          const j = await r.json(); j.runs.forEach((x, i) => runs.push([vals[i], x.response]));
        } catch (e) { runs.length = 0; }
      }
      if (!runs.length) for (const v of vals) runs.push([v, await solveBrowser(Object.assign({}, base, { [param]: v }))]);
      renderWhatIf(param, runs);
    } catch (e) { toast(t("err.generic")); console.error(e); }
    finally { btn.classList.remove("busy"); btn.disabled = false; btn.querySelector(".btn-label").textContent = t("lab.wiRun"); }
  }
  function renderWhatIf(param, runs) {
    const ok = runs.filter(([, r]) => r.ok && r.result);
    const mx = (f) => Math.max(1, ...ok.map(([, r]) => f(r.result)));
    const maxU = mx((b) => b.units), maxK = mx((b) => b.totals.kcal), maxP = mx((b) => b.totals.pro);
    const lab = (v) => (param === "priority" ? t("p." + v) : param === "stores" ? t(v === 1 ? "b.store1" : "b.store0") : t("lab.wi." + param).replace(/\s*\(.*\)/, "") + " = " + (param === "budget" ? money(v) : v));
    $("#wiOut").innerHTML = `<div class="wi-grid">${runs.map(([v, r], i) => {
      const head = `<h4>${t("lab.wi.scenario")} ${i + 1} · ${esc(lab(v))}</h4>`;
      if (!r.ok || !r.result) return `<div class="wi-col" style="animation-delay:${i * 0.08}s">${head}<div class="big">—</div><p class="muted">${t("lab.wi.infeasible")}</p></div>`;
      const b = r.result, T = b.totals;
      const bars = [[t("r.units"), b.units / maxU, String(b.units)], [t("r.kcal"), T.kcal / maxK, n0(T.kcal)], [t("r.protein"), T.pro / maxP, n0(T.pro) + " g"]];
      return `<div class="wi-col" style="animation-delay:${i * 0.08}s">${head}<div class="big">${money(T.cost)}</div><small class="muted">${esc(basketWhere(b))}</small>
        <div class="wi-bars">${bars.map(([l, f, s]) => `<div><span>${l}</span><i style="--w:${(f * 100).toFixed(1)}%"></i><b>${s}</b></div>`).join("")}</div>
        <ul>${b.items.slice(0, 8).map((it) => `<li><em>×${it.qty}</em><span>${esc(pname(BY_ID[it.id]))}</span></li>`).join("")}${b.items.length > 8 ? `<li><em>+</em><span>${t("lab.wi.more", { n: b.items.length - 8 })}</span></li>` : ""}</ul>
        <small class="muted">${esc(r.solver.solver)} · ${t("st." + statusKey(r))}</small></div>`;
    }).join("")}</div>`;
  }

  /* ============================================================ boot */
  async function loadData() {
    const inline = document.getElementById("nutriqo-data");
    if (inline) return JSON.parse(inline.textContent);
    const r = await fetch("data/products.json"); return r.json();
  }
  async function boot() {
    try { DATA = await loadData(); } catch (e) { $("#loader").textContent = "Could not load data/products.json"; return; }
    DATA.products.forEach((p) => (BY_ID[p.id] = p));
    // drop pins that no longer exist in the dataset
    ["must", "prefer", "exclude"].forEach((k) => (P[k] = P[k].filter((id) => BY_ID[id])));
    buildTree();
    applyI18n();
    renderOverview(); setupHow();
    renderShops(); bindShops();
    renderBudgetChips(); bindBudget(); syncBudget();
    renderCats(); renderDiet(); renderPrio(); renderConf(); renderAlts(); bindControls(); syncStores(); syncQty(); foldSummaries();
    $("#results").addEventListener("click", (e) => {
      const v = e.target.closest("[data-view]"); if (!v || !lastRun) return;
      view = +v.dataset.view; renderResults(lastRun.res, lastRun.P, false, true);
      FX.scrollTo($("#results"), 90);
    });
    renderSorts(); bindList(); renderBuilderList(true); renderPins();
    renderLibChips(); bindLibrary();
    bindLab();
    showValidation(); updateSummary();

    // global events
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", (e) => {
      const st = e.target.closest("[data-scrollto]");
      if (st) { e.preventDefault(); const el = document.getElementById(st.dataset.scrollto); if (el) FX.scrollTo(el, 20); return; }
      if (e.target.closest("[data-close]")) { closeDrawer(); return; }
      const op = e.target.closest("#results [data-open], .drawer [data-open]"); if (op) { openDrawer(op.dataset.open); return; }
      const pin = e.target.closest(".drawer [data-pin]"); if (pin) { togglePin(pin.dataset.pinId, pin.dataset.pin); renderBuilderList(false); return; }
      if (e.target.closest("[data-again]")) { FX.scrollTo($("#stepBudget"), 100); }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeDrawer(); closeMenu(); } });
    $$(".lang button").forEach((b) => b.addEventListener("click", () => { if (b.dataset.lang === I.getLang()) return; I.setLang(b.dataset.lang); rerenderAll(); }));
    $("#menuBtn").addEventListener("click", () => {
      const m = $("#mobileMenu"), open = m.hidden;
      if (open) { m.hidden = false; requestAnimationFrame(() => m.classList.add("open")); document.body.classList.add("menu-open", "lock"); $("#menuBtn").setAttribute("aria-expanded", "true"); $("#menuBtn span").textContent = t("nav.close"); }
      else closeMenu();
    });
    $("#optimizeBtn").addEventListener("click", runOptimize);
    window.addEventListener("resize", () => positionPill());
    $("#main").setAttribute("tabindex", "-1");

    onHash(); if (!route) go("overview");
    booted = true;
    if (PRESET) enterPreset();
    FX.observe(); FX.magnetic(); FX.refresh();
    setTimeout(() => $("#loader").classList.add("done"), 150);
    detectBackend().then(() => { if (route === "lab") renderLab(); });
  }
  // open the builder with the preset filled in, then point at the Build button
  function enterPreset() {
    document.body.classList.add("preset-mode");
    if (route !== "builder") go("builder");
    setTimeout(() => {
      const btn = $("#optimizeBtn"); btn.classList.add("preset-ready");
      if (P.must.length || P.prefer.length || P.exclude.length) $("#foodsFold").open = true;   // show the chosen foods
      FX.refresh();
      btn.addEventListener("click", () => btn.classList.remove("preset-ready"), { once: true });
      toast(zh() ? "已载入演示设置：点击「生成购物篮」" : "Presentation settings loaded: press Build My Basket");
    }, 900);
  }
  boot();
})();
