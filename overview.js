// «خانه»: the Overview dashboard of the GRAND LEON design system (owner 2026-12-05, «Official Visual Identity & Design System v1.0»).
// Three separate indicators, all from recorded data only (a missing day is never a done day):
//  - Daily Score: today's quests (the System's + the owner's own), weighted by their XP (= the owner's importance), 0–100.
//  - Consistency Index: the last 30 days' completion, from the day logs; a day with no log inside the period counts as 0.
//  - Growth Index: the weighted life score now against 30 days ago (or the first snapshot), in points.
// The life score folds the eight dimensions into five categories with weights the owner can change (S.catW).
import { dimScore, histAt, histFirst } from "./score.js";
import { today, addDays, daysBetween } from "./jdate.js";

export const CATS = [
  ["health", "سلامت و تناسب", ["body", "psyche"], 25],
  ["career", "کار و حرفه", ["work"], 25],
  ["growth", "رشد فردی", ["mind", "meaning"], 20],
  ["money", "مدیریت مالی", ["money"], 15],
  ["life", "روابط و سبک زندگی", ["people", "life"], 15],
];

const MI = { assess: `<svg viewBox="0 0 24 24"><path d="M9 4h6M9 4a2 2 0 0 0-2 2v0h10v0a2 2 0 0 0-2-2M7 6H6a1.5 1.5 0 0 0-1.5 1.5v11A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-11A1.5 1.5 0 0 0 18 6h-1M8.5 13l2.2 2.2L15.5 10.5"/></svg>`,
  goal: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8"/></svg>`,
  level: `<svg viewBox="0 0 24 24"><path d="M12 4l7 7h-4v8H9v-8H5z"/></svg>`,
  streak: `<svg viewBox="0 0 24 24"><path d="M12 20.5c-3.3 0-5.5-2.3-5.5-5.3 0-3.6 3.2-5 3.7-9.2 2.6 1.6 4 4 3.7 6.6 1-.5 1.7-1.5 1.9-2.6 1.2 1.3 1.7 3 1.7 5.2 0 3-2.2 5.3-5.5 5.3z"/></svg>`,
  day: `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg>` };
export function overviewModule(ctx) {
  const S = () => ctx.S, { fa, esc, cv, DIMS } = ctx;
  const W = () => Object.fromEntries(CATS.map(c => [c[0], (S().catW || {})[c[0]] ?? c[3]]));

  // life score 0–100 from a map {dim: 0..10}; categories without any data are left out and the rest re-weighted
  function life(v) {
    if (!v) return null; const w = W(); let a = 0, n = 0;
    for (const [id, , ks] of CATS) { const x = ks.filter(k => v[k] !== undefined && v[k] !== null).map(k => v[k]); if (!x.length || !w[id]) continue;
      a += w[id] * x.reduce((p, q) => p + q, 0) / x.length; n += w[id]; }
    return n ? a / n * 10 : null;
  }
  const nowMap = () => Object.fromEntries(Object.keys(DIMS).map(k => [k, dimScore(S(), k).final]).filter(x => x[1] !== null));
  const catScore = ks => { const x = ks.map(k => dimScore(S(), k).final).filter(v => v !== null); return x.length ? x.reduce((a, b) => a + b, 0) / x.length * 10 : null; };

  // today's items, both lists, weighted by XP
  function daily() {
    const y = ctx.sys.state(), s = S();
    const it = [...y.q.map(q => ({ t: q.t, k: q.k, w: q.xp || 10, ok: !!q.done, pen: q.pen })), ...s.quests.filter(q => !q.date || q.date === today()).map(q => ({ t: q.t, k: q.s, w: q.xp || 10, ok: s.done.includes(q.id) }))];
    const tot = it.reduce((a, x) => a + x.w, 0);
    return { it, score: tot ? it.filter(x => x.ok).reduce((a, x) => a + x.w, 0) / tot * 100 : null, done: it.filter(x => x.ok).length };
  }
  // past days: both logs merged by day → {day: [done, of]}
  function days() {
    const m = {}, add = L => (L || []).forEach(d => { if (!d.of) return; const v = m[d.day] || (m[d.day] = [0, 0]); v[0] += d.done; v[1] += d.of; });
    add(ctx.sys.state().log); add(S().log); return m;
  }
  function consistency(n = 30) {
    const m = days(), K = Object.keys(m).sort(); if (!K.length) return null;
    const t = today(), from = K[0] > addDays(t, -n) ? K[0] : addDays(t, -n), len = daysBetween(from, t); if (len < 1) return null;
    let a = 0; for (let i = 0; i < len; i++) { const d = m[addDays(from, i)]; if (d) a += d[0] / d[1]; }
    return { v: a / len * 100, len };
  }
  function growth() {
    const now = life(nowMap()); if (now === null) return null;
    const t = today(), h0 = histFirst(S()); if (!h0 || h0[0] === t) return { now, d: null };
    const back = histAt(S(), addDays(t, -30)) || h0[1], was = life(back);
    return { now, d: was === null ? null : now - was, since: back === h0[1] ? h0[0] : addDays(t, -30) };
  }
  function week() {
    const m = days(), t = today(), D = daily();
    return Array.from({ length: 7 }, (_, i) => { const d = addDays(t, i - 6), v = d === t ? D.score : m[d] ? m[d][0] / m[d][1] * 100 : null;
      return { d, v, wd: new Intl.DateTimeFormat("fa-IR", { weekday: "narrow" }).format(new Date(d + "T12:00")) }; });
  }
  // achievements: only things that happened
  function wins() {
    const s = S(), y = ctx.sys.state(), A = [];
    if (s.assess && s.assess.cur) A.push([MI.assess, "ارزیابی تخصصی انجام شد", ctx.faDay(s.assess.cur.day)]);
    const g = s.goals.filter(x => x.steps.length && x.steps.every(z => z.ok)); if (g.length) A.push([MI.goal, `${fa(g.length)} هدف کامل شد`, esc(g[g.length - 1].t)]);
    if (s.lv > 1) A.push([MI.level, `سطح ${fa(s.lv)}`, `رتبه ${ctx.rank(s.lv)}`]);
    const best = Math.max(y.best || 0, s.best || 0); if (best >= 3) A.push([MI.streak, `رکورد زنجیره: ${fa(best)} روز`, ""]);
    const full = Object.values(days()).filter(d => d[0] === d[1]).length; if (full) A.push([MI.day, `${fa(full)} روز کامل`, "همه‌ی مأموریت‌ها انجام شد"]);
    return A;
  }

  const ring = (v, size = 132) => { const r = size / 2 - 7, c = 2 * Math.PI * r, p = v === null ? 0 : Math.max(0, Math.min(100, v));
    return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${v === null ? "بدون داده" : fa(Math.round(p)) + " درصد"}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="tr"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="fg" style="--len:${c.toFixed(1)};--off:${(c * (1 - p / 100)).toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
      <text x="50%" y="50%" class="num">${v === null ? "–" : fa(Math.round(p)) + "٪"}</text></svg>`; };
  const metric = (icon, k, v, sub) => `<div class="metric"><span class="ic" aria-hidden="true">${icon}</span><small>${k}</small><b class="num">${v}</b><em>${sub}</em></div>`;
  const I = {
    target: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/></svg>`,
    pulse: `<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M7 14l3-3 3 3 4-5"/></svg>`,
    flame: `<svg viewBox="0 0 24 24"><path d="M12 20.5c-3.3 0-5.5-2.3-5.5-5.3 0-3.6 3.2-5 3.7-9.2 2.6 1.6 4 4 3.7 6.6 1-.5 1.7-1.5 1.9-2.6 1.2 1.3 1.7 3 1.7 5.2 0 3-2.2 5.3-5.5 5.3z"/></svg>`,
    growth: `<svg viewBox="0 0 24 24"><path d="M4 19.5h16M6.5 15l4-4 3 3 5-6"/><path d="M15 8h3.5v3.5"/></svg>`,
  };

  function page() {
    const s = S(), y = ctx.sys.state(), D = daily(), C = consistency(), G = growth(), wk = week(), h = new Date().getHours();
    const hi = h < 5 ? "شب بخیر" : h < 12 ? "صبح بخیر" : h < 17 ? "روز بخیر" : "عصر بخیر";
    const active = s.goals.filter(g => !g.steps.length || g.steps.some(z => !z.ok)), near = active.filter(g => g.steps.length && g.steps.filter(z => z.ok).length / g.steps.length >= .66).length;
    const streak = y.streak || 0, best = Math.max(y.best || 0, s.best || 0);
    const pr = D.it.filter(x => !x.pen).sort((a, b) => b.w - a.w).slice(0, 4);
    const lifeNow = G ? G.now : null, w = W();
    const A = wins();
    return `<section class="card ov-hero">
      <div class="ov-top"><div><small class="eyebrow">${ctx.faDate(new Date())}</small><h1>${hi}، ${esc(s.name)}</h1></div></div>
      <div class="ov-score">
        <div><small class="eyebrow gold">عملکرد امروز</small><div class="big num">${D.score === null ? "–" : fa(Math.round(D.score * 10) / 10)}<span>از ۱۰۰</span></div>
          <p class="ovsub">${D.it.length ? `${fa(D.done)} از ${fa(D.it.length)} مأموریت انجام شد` : "امروز هنوز مأموریتی نیست؛ از «روزانه» شروع کن."}</p></div>
        ${ring(D.score)}
      </div>
    </section>
    <div class="metrics">
      ${metric(I.pulse, "پیوستگی", C ? fa(Math.round(C.v)) + "٪" : "–", C ? `${fa(C.len)} روز اخیر` : "از فردا حساب می‌شود")}
      ${metric(I.growth, "رشد", G && G.d !== null ? (G.d >= 0 ? "+" : "−") + fa(Math.abs(Math.round(G.d * 10) / 10)) : "–", G && G.d !== null ? "امتیاز نسبت به " + ctx.faDay(G.since) : "به چند روز داده نیاز دارد")}
      ${metric(I.target, "اهداف فعال", fa(active.length), near ? `${fa(near)} هدف نزدیک پایان` : active.length ? "در جریان" : "هنوز هدفی نیست")}
      ${metric(I.flame, "زنجیره", fa(streak) + " روز", best ? `رکورد: ${fa(best)}` : "روز کامل = یک حلقه")}
    </div>
    <section class="card">
      <div class="ch"><h2>اولویت‌های امروز</h2><button class="linkb" data-tab="today">همه ←</button></div>
      ${pr.length ? pr.map(x => `<div class="prio" style="--c:${cv(x.k)}"><div class="pt"><b>${esc(x.t)}</b><span class="badge ${x.ok ? "ok" : ""}">${x.ok ? "✓ انجام شد" : "مانده"}</span></div><div class="bar"><i style="width:${x.ok ? 100 : 0}%"></i></div></div>`).join("")
        : `<div class="empty">برای امروز کاری ثبت نشده.<button class="add" data-act="newq">+ کار تازه</button></div>`}
    </section>
    <section class="card">
      <div class="ch"><h2>هفته‌ی اخیر</h2><small class="eyebrow">درصد انجام هر روز</small></div>
      <div class="wk" role="img" aria-label="نمودار انجام مأموریت‌ها در هفت روز اخیر">${wk.map(d => `<div class="${d.d === today() ? "now" : ""}"><span class="num">${d.v === null ? "–" : fa(Math.round(d.v))}</span><i><em style="height:${d.v === null ? 0 : (d.v > 0 ? Math.max(3, d.v) : 0)}%"></em></i><small>${d.wd}</small></div>`).join("")}</div>
    </section>
    <section class="card">
      <div class="ch"><h2>امتیاز زندگی</h2><button class="linkb" data-act="catw">وزن‌ها</button></div>
      <div class="lifebig num">${lifeNow === null ? "–" : fa(Math.round(lifeNow))}<span>از ۱۰۰</span></div>
      ${CATS.map(([id, name, ks]) => { const v = catScore(ks); return `<div class="cat5"><span>${name}<small class="num">${fa(w[id])}٪</small></span><div class="bar"><i style="width:${v === null ? 0 : v}%"></i></div><b class="num">${v === null ? "–" : fa(Math.round(v))}</b></div>`; }).join("")}
      ${lifeNow === null ? `<p class="hint">نمره‌ها از ارزیابی و داده‌های روزانه ساخته می‌شوند؛ بدون داده چیزی حساب نمی‌شود.</p>` : ""}
    </section>
    <section class="card">
      <div class="ch"><h2>دستاوردها</h2></div>
      ${A.length ? `<div class="wins">${A.map(a => `<div class="win"><span class="medal" aria-hidden="true">${a[0]}</span><div><b>${a[1]}</b>${a[2] ? `<small>${a[2]}</small>` : ""}</div></div>`).join("")}</div>`
        : `<div class="empty">اولین دستاورد با اولین روز کامل می‌آید.</div>`}
    </section>
    <p class="motto">DISCIPLINE IS BUILT DAILY</p>`;
  }

  function weights() {
    const w = W();
    ctx.sheet(`<h3>وزن حوزه‌ها</h3><p class="hint">جمع باید ۱۰۰ باشد. ۰ یعنی این حوزه در امتیاز زندگی حساب نشود.</p>
      ${CATS.map(([id, name, ks]) => `<label>${name} <small>(${ks.map(k => DIMS[k][0].split(" ")[0]).join("، ")})</small></label><input name="${id}" type="number" inputmode="numeric" min="0" max="100" value="${w[id]}">`).join("")}`,
      f => { const v = Object.fromEntries(CATS.map(c => [c[0], Math.max(0, Math.min(100, Math.round(+f.get(c[0]) || 0)))])), sum = Object.values(v).reduce((a, b) => a + b, 0);
        if (sum !== 100) { ctx.toast(`جمع وزن‌ها ${fa(sum)} است؛ باید ۱۰۰ باشد`); return false; }
        S().catW = v; ctx.toast("وزن‌ها ذخیره شد"); });
  }
  const brand = () => `<header class="brandbar"><img src="leaf.png" alt="" width="26" height="48"><div><b>GRAND LEON</b><small>PERSONAL PERFORMANCE SYSTEM</small></div></header>`;
  return { brand, page, weights, daily, consistency, growth, life };
}
