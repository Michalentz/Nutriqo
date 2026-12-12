/* Nutriqo v5.0 — motion: inertial smooth scrolling, reveals, scroll-linked effects. */
(function (root) {
  "use strict";
  const reduce = root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = root.matchMedia("(pointer: fine)").matches;
  const doc = document.documentElement;

  /* ---------------------------------------------------------- smooth scroll (Lenis-style) */
  const smooth = { enabled: !reduce && finePointer, current: 0, target: 0, raf: 0, animating: false, ease: 0.11 };
  const maxScroll = () => Math.max(0, doc.scrollHeight - root.innerHeight);

  function canScrollInside(el, dy) {
    while (el && el !== document.body && el !== doc) {
      const st = getComputedStyle(el);
      if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
        if (dy < 0 && el.scrollTop > 0) return true;
      }
      if (el.tagName === "SELECT" || el.tagName === "TEXTAREA") return true;
      el = el.parentElement;
    }
    return false;
  }

  function onWheel(e) {
    if (!smooth.enabled || e.ctrlKey || e.defaultPrevented) return;
    if (document.body.classList.contains("lock")) return;
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 32; else if (e.deltaMode === 2) dy *= root.innerHeight;
    if (Math.abs(e.deltaX) > Math.abs(dy)) return;
    if (canScrollInside(e.target, dy)) return;
    e.preventDefault();
    if (!smooth.animating) smooth.current = smooth.target = root.scrollY;
    smooth.target = Math.min(maxScroll(), Math.max(0, smooth.target + dy));
    start();
  }
  function start() {
    if (smooth.animating) return;
    smooth.animating = true;
    smooth.raf = requestAnimationFrame(step);
  }
  function step() {
    const d = smooth.target - smooth.current;
    if (Math.abs(d) < 0.4) {
      smooth.current = smooth.target; root.scrollTo(0, smooth.current); smooth.animating = false; return;
    }
    smooth.current += d * smooth.ease;
    root.scrollTo(0, smooth.current);
    smooth.raf = requestAnimationFrame(step);
  }
  function stop() { cancelAnimationFrame(smooth.raf); smooth.animating = false; smooth.current = smooth.target = root.scrollY; }

  /** Scroll to a y position or element with an eased tween (works with or without smooth wheel). */
  function scrollTo(target, offset = 0, duration = 1100) {
    let y = typeof target === "number" ? target : target.getBoundingClientRect().top + root.scrollY - offset;
    y = Math.min(maxScroll(), Math.max(0, y));
    if (reduce) { root.scrollTo(0, y); return; }
    stop();
    const y0 = root.scrollY, dy = y - y0, t0 = performance.now();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    smooth.animating = true;
    (function tick(now) {
      const p = Math.min(1, (now - t0) / duration);
      root.scrollTo(0, y0 + dy * ease(p));
      if (p < 1) smooth.raf = requestAnimationFrame(tick);
      else { smooth.animating = false; smooth.current = smooth.target = root.scrollY; }
    })(t0);
  }

  // keyboard / scrollbar / touch scrolling: keep the tween in sync
  root.addEventListener("scroll", () => { if (!smooth.animating) smooth.current = smooth.target = root.scrollY; onScroll(); }, { passive: true });
  root.addEventListener("wheel", onWheel, { passive: false });
  root.addEventListener("keydown", (e) => { if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key)) stop(); });

  /* ---------------------------------------------------------- reveals */
  const io = "IntersectionObserver" in root ? new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      el.classList.add("in");
      if (el.dataset.countTo != null) countUp(el, +el.dataset.countTo);
      io.unobserve(el);
    }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }) : null;

  function observe(scope) {
    const els = (scope || document).querySelectorAll(".reveal:not(.in), .line:not(.in), .count:not(.in), .confbar:not(.in), [data-observe]:not(.in)");
    els.forEach((el) => { if (io) io.observe(el); else el.classList.add("in"); });
  }
  /** Re-run line/reveal animations for a freshly shown page. */
  function replay(scope) {
    scope.querySelectorAll(".reveal.in, .line.in, .confbar.in").forEach((el) => el.classList.remove("in"));
    requestAnimationFrame(() => requestAnimationFrame(() => observe(scope)));
  }

  /* ---------------------------------------------------------- counters */
  function countUp(el, to, dur = 1600) {
    const fmt = (v) => Math.round(v).toLocaleString("en-US");
    if (reduce) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    (function tick(now) {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(to * e);
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }

  /* ---------------------------------------------------------- scroll-linked effects */
  let ticking = false;
  const bar = document.getElementById("progressBar");
  const nav = document.getElementById("nav");
  let lastY = 0;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = root.scrollY, h = maxScroll();
      if (bar) bar.style.transform = `scaleX(${h ? y / h : 0})`;
      if (nav && !document.body.classList.contains("menu-open")) {
        if (y > 260 && y > lastY + 4) nav.classList.add("hide");
        else if (y < lastY - 4 || y < 200) nav.classList.remove("hide");
      }
      lastY = y;
      for (const fn of scrollHooks) fn(y);
    });
  }
  const scrollHooks = new Set();
  function onScrollHook(fn) { scrollHooks.add(fn); return () => scrollHooks.delete(fn); }

  // parallax
  onScrollHook(() => {
    if (reduce) return;
    document.querySelectorAll(".page.active .parallax").forEach((el) => {
      const r = el.getBoundingClientRect(), mid = r.top + r.height / 2 - root.innerHeight / 2;
      el.style.transform = `translate3d(0, ${(mid * +(el.dataset.speed || 0)).toFixed(1)}px, 0)`;
    });
  });

  /** Split text into words that light up as the element scrolls through the viewport. */
  function wordHighlight(el) {
    const text = el.textContent.trim();
    const zh = /[一-鿿]/.test(text);
    const parts = zh ? Array.from(text) : text.split(/(\s+)/);
    el.innerHTML = parts.map((w) => (/^\s+$/.test(w) ? w : `<span class="w">${escapeHTML(w)}</span>`)).join("");
    const words = el.querySelectorAll(".w");
    const update = () => {
      if (!el.offsetParent) return;
      const r = el.getBoundingClientRect(), vh = root.innerHeight;
      const p = reduce ? 1 : Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("on", i < n));
    };
    el._unhook && el._unhook();
    el._unhook = onScrollHook(update);
    update();
  }

  /** Sticky "how it works" steps: activate the step nearest the viewport centre. */
  function stepper(steps, onChange) {
    let cur = -1;
    return onScrollHook(() => {
      if (!steps[0] || !steps[0].offsetParent) return;
      const mid = root.innerHeight * 0.55;
      let best = 0, bd = Infinity;
      steps.forEach((s, i) => { const r = s.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - mid); if (d < bd) { bd = d; best = i; } });
      if (best !== cur) { cur = best; steps.forEach((s, i) => s.classList.toggle("on", i === best)); onChange && onChange(best); }
    });
  }

  /* ---------------------------------------------------------- magnetic buttons */
  function magnetic(scope) {
    if (reduce || !finePointer) return;
    (scope || document).querySelectorAll(".magnetic:not([data-mag])").forEach((el) => {
      el.dataset.mag = "1";
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.28}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  function escapeHTML(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  root.NutriqoMotion = { observe, replay, countUp, scrollTo, stop, onScrollHook, wordHighlight, stepper, magnetic, reduce, refresh: onScroll, escapeHTML };
})(window);
