// «خانه»: the Overview dashboard of the GRAND LEON design system (owner 2026-12-05, «Official Visual Identity & Design System v1.0»).
// Three separate indicators, all from recorded data only (a missing day is never a done day):
//  - Daily Score: today's quests (the System's + the owner's own), weighted by their XP (= the owner's importance), 0–100.
//  - Consistency Index: the last 30 days' completion, from the day logs; a day with no log inside the period counts as 0.
//  - Growth Index: the weighted life score now against 30 days ago (or the first snapshot), in points.
// The life score folds the eight dimensions into five categories with weights the owner can change (S.catW).
import { dimScore, histAt, histFirst } from "./score.js?v=38";
import { today, addDays, daysBetween } from "./jdate.js?v=38";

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

  // ---- the focus timer («زمان تمرکز»): S.focus = {run: {at, t, k} | null, log: [{day, t, k, sec}]} (synced) ----
  const F = () => (S().focus = S().focus || { run: null, log: [] });
  const hms = sec => [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(v => String(v).padStart(2, "0")).join(":").replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const dur = sec => sec >= 3600 ? fa(Math.floor(sec / 3600)) + " ساعت " + (Math.floor(sec / 60) % 60 ? fa(Math.floor(sec / 60) % 60) + " دقیقه" : "") : fa(Math.max(1, Math.round(sec / 60))) + " دقیقه";
  const runSec = () => { const r = F().run; return r ? Math.floor((Date.now() - r.at) / 1000) : 0; };
  const todayFocus = () => F().log.filter(x => x.day === today()).reduce((a, x) => a + x.sec, 0) + runSec();
  setInterval(() => { const el = document.getElementById("ftime"); if (el && F().run) el.textContent = hms(runSec()); }, 1000);
  function startFocus(t, k) { F().run = { at: Date.now(), t: t || "کار عمیق", k: k || "work" }; ctx.save(); ctx.render(); }
  function stopFocus() {
    const f = F(), r = f.run; if (!r) return; const sec = runSec(); f.run = null;
    if (sec >= 60) { f.log.push({ day: today(), t: r.t, k: r.k, sec }); f.log = f.log.slice(-300); const xp = Math.floor(sec / 1500) * 10; if (xp) ctx.gain(xp, r.k); else ctx.act(r.k);
      ctx.toast(`${dur(sec)} تمرکز ثبت شد${xp ? ` · ${fa(xp)}+ امتیاز` : ""}`); } else ctx.toast("کمتر از یک دقیقه بود؛ ثبت نشد");
    ctx.save(); ctx.render();
  }

  // ---- the week («برنامه‌ی هفته»): Saturday to Friday, one day open with its timed tasks on an hour line ----
  let openDay = null;
  const weekOf = d => { const x = new Date(d + "T12:00"), back = (x.getDay() + 1) % 7; return Array.from({ length: 7 }, (_, i) => addDays(d, i - back)); };
  const tasksOn = d => ctx.agenda(d); // own tasks + today's System quests + the routine's steps, with planned times (planner.js)
  function timeline(d) {
    const L = tasksOn(d), T = L.filter(x => x.time).sort((a, b) => a.time.localeCompare(b.time)), U = L.filter(x => !x.time);
    const hs = T.map(x => +x.time.slice(0, 2)), h0 = Math.min(8, ...hs), h1 = Math.max(21, ...hs.map(h => h + 1)), now = new Date(), nowH = now.getHours() + now.getMinutes() / 60;
    const next = d === today() ? T.find(x => !x.ok && x.time >= String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0")) : null;
    const rows = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i);
    return `${U.length ? `<div class="untimed">${U.map(x => `<span class="pill${x.ok ? " ok" : ""}" style="--c:${cv(x.k)}">${x.ok ? "✓ " : ""}${esc(x.t)}</span>`).join("")}</div>` : ""}
      <div class="tl" style="--rows:${rows.length}">${rows.map(h => `<div class="hr"><span class="num">${fa(h)}:۰۰</span></div>`).join("")}
        ${T.map(x => { const [hh, mm] = x.time.split(":").map(Number), top = (hh + mm / 60 - h0); return `<div class="blk${x === next ? " inv" : ""}${x.ok ? " ok" : ""}" style="--top:${top.toFixed(2)};--c:${cv(x.k)}"><b>${esc(x.t)}</b><small class="num">${x.time.replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c])}${x.ok ? " · انجام شد" : x.sys ? " · سیستم" : x.src === "r" ? " · روتین" : x.own === false && x.src === "q" ? " · چیده‌شده" : ""}</small></div>`; }).join("")}
        ${d === today() && nowH >= h0 && nowH <= h1 + 1 ? `<i class="nowline" style="--top:${(nowH - h0).toFixed(2)}"></i>` : ""}
      </div>${!T.length && !U.length ? `<div class="empty">برای این روز کاری نیست.<button class="add" data-act="newq">+ کار تازه</button></div>` : !T.length ? `<p class="hint">به کارها ساعت بده تا اینجا سر جایشان بنشینند.</p>` : ""}`;
  }

  // ---- activity map («نقشه‌ی فعالیت»): the last 7 days × parts of the day, from S.acts (each earned point is a time stamp) ----
  const BK = [[6, "۶"], [9, "۹"], [12, "۱۲"], [15, "۱۵"], [18, "۱۸"], [21, "۲۱"]];
  function heat() {
    const t = today(), D = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)), A = S().acts || [], m = {};
    for (const a of A) { const x = new Date(a.ts), d = x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"), h = x.getHours();
      const b = BK.findLastIndex(z => h >= z[0]); if (b < 0) continue; m[d + b] = (m[d + b] || 0) + 1; }
    const lv = n => !n ? 0 : n === 1 ? 1 : n <= 3 ? 2 : 3, loc = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"), first = A.length ? loc(new Date(A[0].ts)) : null;
    return `<div class="legend2"><span><i class="l0"></i>هیچ</span><span><i class="l1"></i>۱</span><span><i class="l2"></i>۲–۳</span><span><i class="l3"></i>۴+</span></div>
      <div class="heat" role="img" aria-label="نقشه‌ی فعالیت هفت روز اخیر">${BK.slice().reverse().map(([h, l], ri) => { const b = BK.length - 1 - ri;
        return `<span class="hl num">${l}</span>${D.map(d => { const n = m[d + b] || 0, before = !first || d < first; return `<i class="l${lv(n)}${before && !n ? " na" : ""}" title="${n}"></i>`; }).join("")}`; }).join("")}
        <span></span>${D.map(d => `<small class="${d === t ? "now" : ""}">${new Intl.DateTimeFormat("fa-IR", { weekday: "narrow" }).format(new Date(d + "T12:00"))}</small>`).join("")}</div>
      ${A.length ? "" : `<p class="hint">از امروز هر کاری که انجام بدهی با ساعتش اینجا می‌نشیند.</p>`}`;
  }

  // nested rings: today, 7 days, 30 days
  function rings(vals) {
    const R = [64, 50, 36], size = 150, c = size / 2;
    return `<svg class="rings" viewBox="0 0 ${size} ${size}" role="img" aria-label="امروز، هفته و ماه">${vals.map((v, i) => { const r = R[i], L = 2 * Math.PI * r, p = v === null ? 0 : Math.max(0, Math.min(100, v));
      return `<circle cx="${c}" cy="${c}" r="${r}" class="tr"/><circle cx="${c}" cy="${c}" r="${r}" class="fg f${i}" style="--len:${L.toFixed(1)};--off:${(L * (1 - p / 100)).toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>`; }).join("")}
      <text x="50%" y="47%" class="num big">${vals[0] === null ? "–" : fa(Math.round(vals[0])) + "٪"}</text><text x="50%" y="62%" class="sm">امروز</text></svg>`;
  }
  const mini = (p, lab) => { const r = 16, L = 2 * Math.PI * r; return `<svg class="mini" viewBox="0 0 40 40" role="img" aria-label="${lab}"><circle cx="20" cy="20" r="${r}" class="tr"/><circle cx="20" cy="20" r="${r}" class="fg" style="--len:${L.toFixed(1)};--off:${(L * (1 - p / 100)).toFixed(1)}" transform="rotate(-90 20 20)"/><text x="50%" y="52%" class="num">${fa(Math.round(p))}</text></svg>`; };
  const dots = `<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>`;

  function page() {
    const s = S(), y = ctx.sys.state(), D = daily(), C7 = consistency(7), C30 = consistency(30), G = growth(), h = new Date().getHours();
    const hi = h < 5 ? "شب بخیر" : h < 12 ? "صبح بخیر" : h < 17 ? "روز بخیر" : "عصر بخیر";
    const active = s.goals.filter(g => !g.steps.length || g.steps.some(z => !z.ok)), doneG = s.goals.filter(g => g.steps.length && g.steps.every(z => z.ok)).length;
    const streak = y.streak || 0, best = Math.max(y.best || 0, s.best || 0), lifeNow = G ? G.now : null, w = W(), A = wins(), t = today();
    const nowS = String(h).padStart(2, "0") + ":" + String(new Date().getMinutes()).padStart(2, "0");
    const nextT = tasksOn(t).filter(x => !x.ok).sort((a, b) => (a.time && a.time >= nowS ? a.time : "99") .localeCompare(b.time && b.time >= nowS ? b.time : "99"))[0];
    const focusT = y.briefDay === t && y.focus ? y.focus : nextT ? nextT.t : "";
    const f = F(), run = f.run, ft = todayFocus(), sess = f.log.filter(x => x.day === t).slice(-3).reverse();
    const d0 = openDay && weekOf(t).includes(openDay) ? openDay : t, wk = weekOf(t);
    return `<header class="ov-head"><div><small class="eyebrow">${ctx.faDate(new Date())}</small><h1>${hi}، ${esc(s.name)}</h1></div>
      <div class="ibtns"><button class="ib" data-tab="me" aria-label="یادآورها و تنظیمات"><svg viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg></button></div></header>
    <div class="bento">
      <section class="card inv b-focus"><small class="eyebrow">${y.briefDay === t && y.focus ? "تمرکز امروز · از مربی" : "کار بعدی"}</small>
        <b class="ft">${focusT ? esc(focusT) : "امروز کاری ثبت نشده"}</b>
        ${nextT && nextT.time ? `<span class="when num">ساعت ${nextT.time.replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c])}</span>` : ""}
        ${focusT ? `<button class="pbtn" data-focus="go" data-t="${esc(focusT)}" data-k="${nextT ? nextT.k : "work"}"${run ? " disabled" : ""}>شروع تمرکز <svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z"/></svg></button>` : `<button class="pbtn" data-act="newq">+ کار تازه</button>`}</section>

      <section class="card b-timer"><div class="ch"><h2>زمان تمرکز</h2>${dots}</div>
        <div class="timer${run ? " on" : ""}"><div><small>${run ? esc(run.t) : "امروز"}</small><b id="ftime" class="num">${hms(run ? runSec() : ft)}</b></div>
          <button class="play" data-focus="${run ? "stop" : "go"}" aria-label="${run ? "توقف" : "شروع"}">${run ? `<svg viewBox="0 0 24 24"><rect x="7" y="6" width="3.5" height="12" rx="1"/><rect x="13.5" y="6" width="3.5" height="12" rx="1"/></svg>` : `<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10-6.5z"/></svg>`}</button></div>
        ${sess.length ? sess.map(x => `<div class="sess" style="--c:${cv(x.k)}"><span class="si"><svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7"/><path d="M12 9.5V13l2.5 1.5M10 3.5h4"/></svg></span><div><b>${esc(x.t)}</b><small class="num">${dur(x.sec)}</small></div></div>`).join("")
          : `<p class="hint">هر ۲۵ دقیقه تمرکز = ۱۰ امتیاز در همان بُعد.</p>`}
        ${run ? "" : `<button class="add" data-focus="pick">انتخاب کار برای تمرکز</button>`}</section>

      <section class="card b-rings"><div class="ch"><h2>عملکرد</h2>${dots}</div>
        ${rings([D.score, C7 ? C7.v : null, C30 ? C30.v : null])}
        <div class="rl"><span><i class="f0"></i><b class="num">${D.score === null ? "–" : fa(Math.round(D.score)) + "٪"}</b>امروز</span><span><i class="f1"></i><b class="num">${C7 ? fa(Math.round(C7.v)) + "٪" : "–"}</b>هفته</span><span><i class="f2"></i><b class="num">${C30 ? fa(Math.round(C30.v)) + "٪" : "–"}</b>ماه</span></div></section>

      <div class="b-tiles">
        <div class="tile"><b class="num">${fa(streak)}</b><small>روز زنجیره${best ? ` · رکورد ${fa(best)}` : ""}</small></div>
        <div class="tile"><b class="num">${fa(doneG)}</b><small>هدف تمام‌شده · ${fa(active.length)} فعال</small></div>
        <div class="tile wide"><b class="num">${ft >= 60 ? (ft >= 3600 ? fa(Math.floor(ft / 3600)) + ":" + String(Math.floor(ft / 60) % 60).padStart(2, "0").replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]) : fa(Math.floor(ft / 60))) : "۰"}</b><small>${ft >= 3600 ? "ساعت" : "دقیقه"} تمرکز امروز</small></div>
      </div>

      <section class="card b-week"><div class="ch"><h2>برنامه‌ی هفته</h2><button class="linkb" data-tab="today">همه ←</button></div>
        <div class="days">${wk.map(d => { const n = tasksOn(d).length, [, , dd] = ctx.g2j(d); return `<button class="day${d === d0 ? " on" : ""}${d === t ? " today" : ""}" data-ovday="${d}"><small>${"یدسچپجش"[new Date(d + "T12:00").getDay()]}</small><b class="num">${fa(dd)}</b>${n ? `<i></i>` : ""}</button>`; }).join("")}</div>
        ${timeline(d0)}
        <div class="two"><button class="add" data-pl="today">امروز را بچین</button><button class="add" data-pl="tomorrow">فردا را بچین</button></div></section>

      <section class="card b-heat"><div class="ch"><h2>نقشه‌ی فعالیت</h2><small class="eyebrow">۷ روز اخیر</small></div>${heat()}</section>

      <section class="card b-goals"><div class="ch"><h2>اهداف</h2><span class="cnt num">${fa(active.length)}</span><button class="linkb" data-tab="goals">همه ←</button></div>
        ${active.length ? active.slice(0, 5).map(g => { const ok = g.steps.filter(z => z.ok).length, p = g.steps.length ? ok / g.steps.length * 100 : 0;
          return `<div class="grow" style="--c:${cv(g.s)}"><span class="gi" aria-hidden="true">${MI.goal}</span><div><b>${esc(g.t)}</b><small class="num">${fa(ok)} از ${fa(g.steps.length)} قدم${g.when ? " · تا " + esc(g.when) : ""}</small></div>${mini(p, fa(Math.round(p)) + " درصد")}</div>`; }).join("")
          : `<div class="empty">هدف بزرگت را بنویس و به قدم‌های کوچک بشکن.<button class="add" data-tab="goals">+ هدف تازه</button></div>`}</section>

      <section class="card b-life"><div class="ch"><h2>امتیاز زندگی</h2><button class="linkb" data-act="catw">وزن‌ها</button></div>
        <div class="lifebig num">${lifeNow === null ? "–" : fa(Math.round(lifeNow))}<span>از ۱۰۰</span>${G && G.d !== null ? `<em class="${G.d >= 0 ? "up" : "down"}">${G.d >= 0 ? "▲" : "▼"} ${fa(Math.abs(Math.round(G.d * 10) / 10))}</em>` : ""}</div>
        ${CATS.map(([id, name, ks]) => { const v = catScore(ks); return `<div class="cat5"><span>${name}<small class="num">${fa(w[id])}٪</small></span><div class="bar"><i style="width:${v === null ? 0 : v}%"></i></div><b class="num">${v === null ? "–" : fa(Math.round(v))}</b></div>`; }).join("")}
        ${lifeNow === null ? `<p class="hint">نمره‌ها از ارزیابی و داده‌های روزانه ساخته می‌شوند؛ بدون داده چیزی حساب نمی‌شود.</p>` : ""}</section>

      <section class="card b-wins"><div class="ch"><h2>دستاوردها</h2></div>
        ${A.length ? `<div class="wins">${A.map(a => `<div class="win"><span class="medal" aria-hidden="true">${a[0]}</span><div><b>${a[1]}</b>${a[2] ? `<small>${a[2]}</small>` : ""}</div></div>`).join("")}</div>`
          : `<div class="empty">اولین دستاورد با اولین روز کامل می‌آید.</div>`}</section>
    </div>
    <p class="motto">DISCIPLINE IS BUILT DAILY</p>`;
  }

  function pick() {
    const L = tasksOn(today()).filter(x => !x.ok);
    ctx.sheet(`<h3>تمرکز روی چه کاری؟</h3>${L.length ? `<div class="picks">${L.map((x, i) => `<label class="ckl"><input type="radio" name="p" value="${i}"${i ? "" : " checked"}> ${esc(x.t)}</label>`).join("")}</div>` : ""}
      <label>یا کار دیگری</label><input name="o" placeholder="مثلاً طراحی صفحه‌ی ویترین" autocomplete="off">`,
      f => { const o = String(f.get("o") || "").trim(), x = L[+f.get("p")]; startFocus(o || (x ? x.t : ""), o ? "work" : x ? x.k : "work"); });
  }
  function click(el) {
    const d = el.closest("[data-ovday]"); if (d) { openDay = d.dataset.ovday; ctx.render(); return true; }
    const b = el.closest("[data-focus]"); if (!b) return false;
    const a = b.dataset.focus; if (a === "stop") stopFocus(); else if (a === "pick") pick(); else if (!F().run) startFocus(b.dataset.t, b.dataset.k);
    return true;
  }

  function weights() {
    const w = W();
    ctx.sheet(`<h3>وزن حوزه‌ها</h3><p class="hint">جمع باید ۱۰۰ باشد. ۰ یعنی این حوزه در امتیاز زندگی حساب نشود.</p>
      ${CATS.map(([id, name, ks]) => `<label>${name} <small>(${ks.map(k => DIMS[k][0].split(" ")[0]).join("، ")})</small></label><input name="${id}" type="number" inputmode="numeric" min="0" max="100" value="${w[id]}">`).join("")}`,
      f => { const v = Object.fromEntries(CATS.map(c => [c[0], Math.max(0, Math.min(100, Math.round(+f.get(c[0]) || 0)))])), sum = Object.values(v).reduce((a, b) => a + b, 0);
        if (sum !== 100) { ctx.toast(`جمع وزن‌ها ${fa(sum)} است؛ باید ۱۰۰ باشد`); return false; }
        S().catW = v; ctx.toast("وزن‌ها ذخیره شد"); });
  }
  const brand = () => `<header class="brandbar"><img src="leaf.png" alt="" width="26" height="48"><div><b>گرند لئون</b><small>GRAND LEON · PERSONAL SYSTEM</small></div></header>`;
  return { brand, page, weights, daily, consistency, growth, life, click, focusMin: () => Math.round(todayFocus() / 60) };
}
