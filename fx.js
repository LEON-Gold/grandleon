// Motion for GRAND LEON (owner 2026-12-05: «ترنزیشن بین صفحه که جلوه بده، اعداد اول از پایین بیان بالا و بعد از ۰ عدد به عدد
// برن، رفرش با انیمیشن اختصاصی»). Everything here is skipped when the phone asks for reduced motion.
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const FA = "۰۱۲۳۴۵۶۷۸۹", toEn = s => s.replace(/[۰-۹]/g, d => FA.indexOf(d));
const RX = /[۰-۹][۰-۹٬]*(?:٫[۰-۹]+)?/;

// page change: the new page's blocks come in one after another (rise + unblur), from the side of the tab that was tapped
export function enter(root, dir = 0) {
  root.style.setProperty("--dx", dir * 22 + "px");
  [...root.children].forEach((el, i) => el.style.setProperty("--i", Math.min(i, 10)));
  root.classList.remove("enter"); void root.offsetWidth; root.classList.add("enter");
  const sw = document.getElementById("sweep"); if (sw) { sw.classList.remove("go"); void sw.offsetWidth; sw.classList.add("go"); }
  if (!still()) countUp(root);
}

// numbers: rise from below, then count from 0 to the value step by step
const SEL = ".big, .metric b, .lifebig, .ring text, .cat5 b, .wk span, .drow .sc, .stat .v, .goal .pct, .plan .pct, .kpis b, .lv b.num, .sys .sh .num, .ares .lv b";
export function countUp(root) {
  root.querySelectorAll(SEL).forEach((el, n) => {
    const svg = el instanceof SVGElement;
    const tn = [...walk(el)].find(t => RX.test(t.nodeValue)); if (!tn) return;
    const m = tn.nodeValue.match(RX), raw = m[0], grp = raw.includes("٬"), dec = (raw.split("٫")[1] || "").length;
    const to = parseFloat(toEn(raw).replace(/٬/g, "").replace("٫", ".")); if (!isFinite(to) || to === 0) return;
    const fmt = v => v.toLocaleString("fa-IR", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: grp });
    let out;
    if (svg) out = tn, tn.nodeValue = tn.nodeValue.replace(RX, fmt(0)), out._pre = tn.nodeValue.slice(0, m.index), out._post = tn.nodeValue.slice(m.index + fmt(0).length);
    else {
      const after = tn.splitText(m.index); after.nodeValue = after.nodeValue.slice(raw.length);
      const w = document.createElement("span"); w.className = "cu"; w.innerHTML = `<span class="cu-in" style="--d:${Math.min(n, 14) * 40}ms">${fmt(0)}</span>`;
      tn.parentNode.insertBefore(w, after); out = w.firstChild;
    }
    const delay = 160 + Math.min(n, 14) * 40, dur = to >= 100 ? 1000 : to >= 20 ? 850 : 650, t0 = performance.now() + delay;
    const step = now => {
      const p = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - p, 3), v = p >= 1 ? to : dec ? Math.round(to * e * 10 ** dec) / 10 ** dec : Math.floor(to * e);
      if (svg) out.nodeValue = out._pre + fmt(v) + out._post; else out.textContent = fmt(v);
      if (p < 1 && out.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => { if (out.isConnected) { if (svg) out.nodeValue = out._pre + fmt(to) + out._post; else out.textContent = fmt(to); } }, delay + dur + 120); // the end value even if frames were paused
  });
}

// iOS 26 home-screen apps sometimes shrink the layout viewport (a WebKit bug), so things pinned to the bottom float high
// above it. The real height is measured here and the shell, the bottom bar and the sheets are placed from the top with it.
export function fitViewport() {
  const sa = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  // --app-h: the drawn height (the page itself scrolls now, like the ledger; only the desktop sidebar and sheets read it)
  const set = () => {
    const vv = window.visualViewport ? visualViewport.height : 0, h = Math.round(Math.max(innerHeight, vv));
    const scrH = innerHeight < innerWidth ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
    document.documentElement.style.setProperty("--app-h", h + "px");
    // the page is always taller than the whole screen (screen.height is right even when iOS reports the short viewport)
    document.documentElement.style.setProperty("--min-h", Math.max(h, scrH) + 2 + "px");
    const i = document.getElementById("vpinfo"); if (i) i.textContent = `${Math.round(innerHeight)} · ${Math.round(vv)} · ${scrH} · ${document.documentElement.scrollHeight} · ${sa ? "app" : "web"}`;
  };
  // iOS 26/27 home-screen apps sometimes come back in the short viewport after a page change; a 1px scroll and back makes
  // WebKit lay the page out against the full screen again (seen: a long page scrolled once is always right)
  window.nudgeViewport = () => { if (!sa || innerWidth >= 1024) return; set(); requestAnimationFrame(() => { scrollTo(0, 1); requestAnimationFrame(() => { scrollTo(0, 0); set(); }); }); };
  set(); addEventListener("resize", set); window.visualViewport?.addEventListener("resize", set); addEventListener("orientationchange", () => setTimeout(set, 300)); addEventListener("pageshow", set); document.addEventListener("visibilitychange", () => document.hidden || setTimeout(set, 50));
  document.addEventListener("focusout", () => setTimeout(set, 60)); // after the keyboard closes
}
function* walk(el) { for (const c of el.childNodes) { if (c.nodeType === 3) yield c; else if (c.nodeType === 1 && !c.classList.contains("cu")) yield* walk(c); } }

// pull to refresh: the Leon leaf in a gold ring that fills as you pull, then the leaf shines while the data comes in
export function pullToRefresh(scr, page, onRefresh) {
  const ind = document.createElement("div"); ind.className = "ptr"; ind.setAttribute("aria-hidden", "true");
  ind.innerHTML = `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" class="tr"/><circle cx="24" cy="24" r="21" class="pg" transform="rotate(-90 24 24)"/></svg><i class="leaf"></i><b class="ok">✓</b>`;
  document.body.appendChild(ind);
  const C = 2 * Math.PI * 21, MAX = 120, GO = 72; let y0 = null, d = 0, busy = false, armed = false;
  const set = v => { d = v; const p = Math.min(1, v / GO);
    ind.style.setProperty("--y", Math.min(v, MAX) * .8 + "px"); ind.style.setProperty("--p", p); ind.querySelector(".pg").style.strokeDashoffset = (C * (1 - p)).toFixed(1);
    page.style.transform = v ? `translateY(${Math.min(v, MAX) * .55}px)` : ""; };
  ind.querySelector(".pg").style.strokeDasharray = C.toFixed(1);
  scr.addEventListener("touchstart", e => { if (busy || scr.scrollTop > 0 || document.querySelector(".sheet:not([hidden])")) return; y0 = e.touches[0].clientY; armed = false; ind.classList.remove("rel"); page.classList.remove("rel"); }, { passive: true });
  scr.addEventListener("touchmove", e => {
    if (y0 === null) return; const dy = e.touches[0].clientY - y0;
    if (dy <= 0 || scr.scrollTop > 0) { if (d) set(0); return; }
    e.preventDefault(); set(dy * .6);
    if (d >= GO && !armed) { armed = true; ind.classList.add("armed"); navigator.vibrate?.(8); } else if (d < GO && armed) { armed = false; ind.classList.remove("armed"); }
  }, { passive: false });
  const end = async () => {
    if (y0 === null) return; y0 = null; ind.classList.add("rel"); page.classList.add("rel");
    if (d < GO) { set(0); ind.classList.remove("armed"); return; }
    busy = true; ind.classList.add("spin"); set(GO * .85);
    const t = Date.now(); try { await onRefresh(); } catch {}
    await new Promise(r => setTimeout(r, Math.max(0, 1100 - (Date.now() - t))));
    ind.classList.remove("spin"); ind.classList.add("done");
    await new Promise(r => setTimeout(r, 450));
    set(0); ind.classList.remove("armed", "done"); busy = false;
  };
  scr.addEventListener("touchend", end); scr.addEventListener("touchcancel", end);
}
