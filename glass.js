// «شیشه»: the glass dashboard skin (LEON CODER 2026-12-13, style only from a reference video: photo ground, frosted cards,
// ring and half-ring gauges, slim bars with one lit bar, KPI tile with a sparkline, a segmented «done» bar, a message list).
// Two colourways for the owner to choose: html[data-skin="gold"] (black + gold) and html[data-skin="ice"] (icy blue).
// Widgets only read state; every number comes from recorded data (a missing value shows «–», never an invented one).
import { dimScore } from "./score.js?v=61";
import { today, g2j, MONTHS } from "./jdate.js?v=61";

const SKIN_KEY = "grandleon.skin", SKINS = [["gold", "مشکی و طلایی"], ["ice", "آبی یخی"]];
export const skin = () => { try { const v = localStorage.getItem(SKIN_KEY); return SKINS.some(s => s[0] === v) ? v : "gold"; } catch { return "gold"; } };
function setSkin(v) {
  try { localStorage.setItem(SKIN_KEY, v); } catch {}
  document.documentElement.dataset.skin = v;
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = v === "ice" ? "#DCE7EF" : "#0D0D0E";
}
setSkin(skin());

export function glassModule(ctx) {
  const S = () => ctx.S, { fa, esc, cv, DIMS } = ctx, DK = Object.keys(DIMS);
  const clamp = p => Math.max(0, Math.min(100, p));

  // ---- widgets ----
  // full ring: p 0–100, label inside
  const ring = (p, inner, size = 64, sw = 6) => { const r = size / 2 - sw, L = 2 * Math.PI * r, v = p === null ? 0 : clamp(p);
    return `<svg class="g-ring" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="tr" stroke-width="${sw}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="fg" stroke-width="${sw}" style="--len:${L.toFixed(1)};--off:${(L * (1 - v / 100)).toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
      <text x="50%" y="52%" class="num">${inner}</text></svg>`; };
  // half ring (semicircle gauge), p 0–100
  const semi = (p, w = 132) => { const r = w / 2 - 9, h = w / 2 + 4, L = Math.PI * r, v = p === null ? 0 : clamp(p), c = w / 2;
    const d = `M ${9} ${h - 2} A ${r} ${r} 0 0 1 ${w - 9} ${h - 2}`;
    return `<svg class="g-semi" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" class="tr"/><path d="${d}" class="fg" style="--len:${L.toFixed(1)};--off:${(L * (1 - v / 100)).toFixed(1)}"/>
      <circle cx="${(c - r * Math.cos(Math.PI * v / 100)).toFixed(1)}" cy="${(h - 2 - r * Math.sin(Math.PI * v / 100)).toFixed(1)}" r="4.5" class="kn"/></svg>`; };
  // sparkline from numbers (nulls skipped)
  const spark = (vals, w = 120, h = 34) => { const V = vals.filter(v => v !== null && v !== undefined); if (V.length < 2) return "";
    const lo = Math.min(...V), hi = Math.max(...V), sp = hi - lo || 1, P = V.map((v, i) => [i / (V.length - 1) * (w - 4) + 2, h - 3 - (v - lo) / sp * (h - 8)]);
    const ln = P.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    return `<svg class="g-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${ln} L ${w - 2} ${h} L 2 ${h} Z" class="ar"/><path d="${ln}" class="ln"/>
      <circle cx="${P[P.length - 1][0].toFixed(1)}" cy="${P[P.length - 1][1].toFixed(1)}" r="3" class="kn"/></svg>`; };
  // segmented bar: n of total
  const segs = (n, total) => { const T = Math.min(total, 12), on = total ? Math.round(n / total * T) : 0;
    return `<div class="g-segs" style="--n:${Math.max(T, 1)}" role="img" aria-label="${fa(n)} از ${fa(total)}">${Array.from({ length: Math.max(T, 1) }, (_, i) => `<i class="${i < on ? "on" : ""}"></i>`).join("")}</div>`; };
  // slim bars, the last one lit; [label, value]
  const bars = R => { const hi = Math.max(...R.map(r => r[1]), 1);
    return `<div class="g-bars" style="--n:${R.length}">${R.map((r, i) => `<div class="b${i === R.length - 1 ? " lit" : ""}"><span class="v num">${r[1] ? short(r[1]) : ""}</span><i style="--h:${(r[1] / hi * 100).toFixed(1)}%"></i><small>${r[0]}</small></div>`).join("")}</div>`; };
  const short = n => n >= 1e9 ? fa(Math.round(n / 1e8) / 10) + "B" : n >= 1e6 ? fa(Math.round(n / 1e5) / 10) + "M" : n >= 1e3 ? fa(Math.round(n / 100) / 10) + "K" : fa(Math.round(n));
  const pills = () => `<div class="g-pills" role="group" aria-label="رنگ برنامه">${SKINS.map(([v, l]) => `<button class="g-pill${skin() === v ? " on" : ""}" data-skin="${v}" aria-pressed="${skin() === v}">${l}</button>`).join("")}</div>`;

  // ---- data ----
  const need = lv => ctx.need(lv);
  const fin = k => dimScore(S(), k).final;
  // the average of the eight scores on each recorded day (last 14 days with data)
  const lifeLine = () => { const H = S().hist || {}; return Object.keys(H).sort().slice(-14).map(d => { const x = DK.map(k => H[d][k]).filter(v => typeof v === "number"); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; }); };
  // money out per Shamsi month, the last 6 months (from «درآمد و خرج»)
  function spend() {
    const L = ((S().parts || {})["money.ledger"] || {}).tx || [], [y0, m0] = g2j(today()), R = [];
    for (let off = 5; off >= 0; off--) { let m = m0 - off, y = y0; while (m < 1) { m += 12; y--; }
      const sum = L.filter(t => t.dir === "out" && t.day && (([a, b]) => a === y && b === m)(g2j(t.day))).reduce((a, t) => a + (+t.amt || 0), 0);
      R.push([MONTHS[m - 1].slice(0, 3), sum]); }
    return { R, any: L.some(t => t.dir === "out") };
  }
  // the coach's words: today's brief, then its short replies to «بگو» notes
  function msgs() {
    const y = ctx.sys.state(), M = [];
    if (y.briefDay === today() && y.brief) M.push({ t: y.brief, when: "امروز" });
    const N = ((S().voice || {}).notes || []).filter(n => n.reply).slice(-3).reverse();
    for (const n of N) M.push({ t: n.reply, re: n.t, when: n.ts ? new Date(n.ts).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }) : "" });
    return M.slice(0, 3);
  }

  // ---- sections ----
  function kpi() {
    const s = S(), p = Math.min(100, s.xp / need(s.lv) * 100), sl = spark(lifeLine()), best = Math.max(s.best || 0, s.streak || 0);
    return `<section class="card gl g-kpi"><div class="g-row"><div><small class="eyebrow">سطح · ${esc(ctx.rank(s.lv))}</small><b class="g-big num">${fa(s.lv)}</b>
        <small class="g-sub num">${fa(s.xp)} از ${fa(need(s.lv))} امتیاز</small></div>
      <div class="g-semiw">${semi(p)}<b class="num">${fa(Math.round(p))}٪</b><small>تا سطح بعد</small></div></div>
      ${sl ? `<div class="g-sparkw">${sl}<small>میانگین هشت بُعد · ${fa(lifeLine().filter(v => v !== null).length)} روز اخیر</small></div>` : ""}
      <div class="g-chips"><span class="g-chip">زنجیره <b class="num">${fa(s.streak || 0)}</b> روز</span><span class="g-chip">رکورد <b class="num">${fa(best)}</b></span></div></section>`;
  }
  function day() {
    const D = ctx.ov.daily(), n = D.done, T = D.it.length;
    return `<section class="card gl g-day"><div class="g-row"><h2>کارهای امروز</h2><b class="g-mid num">${fa(n)}<span>/${fa(T)}</span></b></div>
      ${T ? segs(n, T) : `<p class="hint">برای امروز کاری ثبت نشده.</p>`}
      ${T ? `<small class="g-sub">${D.score === null ? "" : fa(Math.round(D.score)) + "٪ از وزن کارهای امروز انجام شد"}</small>` : ""}</section>`;
  }
  function gauges(title = true) {
    return `<section class="card gl g-dims">${title ? `<div class="g-row"><h2>هشت بُعد</h2><button class="linkb" data-tab="dims">پیشرفت ←</button></div>` : ""}
      <div class="g-grid">${DK.map(k => { const v = fin(k); return `<button class="g-dim" data-dim="${k}" style="--c:${cv(k)}" aria-label="${DIMS[k][0]}: ${v ? fa(v) : "بدون نمره"}">${ring(v ? v * 10 : null, v ? fa(v) : "–")}<small>${DIMS[k][0].split(" ")[0]}</small></button>`; }).join("")}</div></section>`;
  }
  function money() {
    const { R, any } = spend(); if (!any) return "";
    return `<section class="card gl g-spend"><div class="g-row"><div><h2>خرج ماه‌ها</h2><small class="g-sub">۶ ماه اخیر · تومان</small></div><b class="g-mid num">${short(R[R.length - 1][1])}</b></div>${bars(R)}</section>`;
  }
  function notes() {
    const M = msgs(); if (!M.length) return "";
    return `<section class="card gl g-msgs"><div class="g-row"><h2>پیام‌های مربی</h2></div>
      ${M.map(m => `<div class="g-msg"><span class="g-av" aria-hidden="true">م</span><div><div class="g-mh"><b>مربی</b><small class="num">${esc(m.when)}</small></div><p>${esc(m.t)}</p>${m.re ? `<small class="g-re">در جواب: ${esc(m.re)}</small>` : ""}</div></div>`).join("")}</section>`;
  }

  // home: the glass block goes right after the focus card, the skin switch at the very end
  function home(pg) {
    const i = pg.indexOf('<section class="card b-next"'), g = `<div class="g-wrap">${kpi()}${day()}${gauges()}${money()}${notes()}</div>`;
    const out = i < 0 ? g + pg : pg.slice(0, i) + g + pg.slice(i);
    const j = out.lastIndexOf('<p class="motto">'); return j < 0 ? out + pills() : out.slice(0, j) + pills() + out.slice(j);
  }
  // «پیشرفت»: the ring grid and the spending bars above the octagon
  const progress = () => `<div class="g-wrap">${gauges(false)}${money()}</div>`;
  // one dimension: a half-ring for its score
  const dim = k => { const v = fin(k); return `<section class="card gl g-dimhead" style="--c:${cv(k)}"><div class="g-semiw">${semi(v ? v * 10 : null, 168)}<b class="num">${v ? fa(v) : "–"}<small>/۱۰</small></b><small>نمره‌ی امروز</small></div></section>`; };

  document.addEventListener("click", e => { const b = e.target.closest("[data-skin]"); if (!b || b === document.documentElement) return; setSkin(b.dataset.skin); ctx.render(); });
  return { home, progress, dim, kpi, gauges, skin };
}
