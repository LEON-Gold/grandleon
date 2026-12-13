// «تغذیه» and «برنامه ورزشی» (owner 2026-12-13: «خود روتین من رو نیازی نیست، فقط مدلش رو می‌خوام»): Grand Leon's own two
// pages for the day's food and training. Only the model of the owner's old gym app is kept (a day timeline, meals with menu
// choices, the session's exercises in groups with a tick per item); nothing here links to it or comes from its code.
// Both read the routine program (routine.js dayOf) and write the same day log, so the home timeline, the planner and the
// reminders (routine.stepsOn) follow every tick.
//  تغذیه: the day's meals in time order (pick a menu, which ticks it), the supplements and water as items, «راهنما» behind.
//  برنامه ورزشی: the day's session, or a rest-day view. Every exercise has one pill per set (log.sets[exId] = sets done,
//    log.ex[exId] = all done); supersets are grouped. A set starts the rest timer: 90 s, 120 s after an exercise's last
//    set (2 minutes between exercises), none inside a superset until its last move; +15 s or skip.
import { today, addDays, faDay, weekday } from "./jdate.js?v=73";
import { dayMetrics } from "./metrics.js?v=73";

const fa = n => Number(n).toLocaleString("fa-IR");
const faT = t => String(t || "").replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
const en = s => String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const short = x => String(x).replace(/حداکثر توان/, "حداکثر").trim();
// "۱۲، ۱۰، ۸" → 3 sets; "۳ ست، حداکثر توان" → 3 × «حداکثر»; "۲ ست" → ۱, ۲; "۱۰ دقیقه" → one; "" → one
export function setsOf(r) {
  const s = String(r || "").trim(); if (!s) return ["انجام"];
  const m = en(s).match(/^(\d+)\s*ست(?:\s*[،,]\s*(.*))?$/);
  if (m) return Array.from({ length: Math.min(12, +m[1]) }, (_, i) => m[2] ? short(faT(m[2])) : fa(i + 1));
  const L = s.split(/\s*[،,]\s*/).filter(Boolean);
  return L.length ? L.map(short) : [short(s)];
}
export const isSupp = s => s.tag === "مکمل";

export function fitModule(api) {
  const { ctx } = api;
  let T = null, tick = 0; // the rest timer: {end, total}
  const left = () => T ? Math.max(0, Math.ceil((T.end - Date.now()) / 1000)) : 0;
  const mmss = n => faT(Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0"));
  function startTimer(sec) {
    if (!sec) return; T = { end: Date.now() + sec * 1000, total: sec }; clearInterval(tick);
    tick = setInterval(() => {
      const el = document.getElementById("ftimer"), n = left();
      if (!n) { clearInterval(tick); T = null; if (el) el.remove(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch {} ctx.toast("استراحت تمام شد؛ ست بعد"); return; }
      if (el) { el.querySelector("b").textContent = mmss(n); el.style.setProperty("--p", (n / T.total).toFixed(3)); }
    }, 250);
  }
  const timerHTML = () => T && left() ? `<div class="ftimer" id="ftimer" role="timer" aria-live="off" style="--p:${(left() / T.total).toFixed(3)}"><span>استراحت</span><b>${mmss(left())}</b>
    <button type="button" data-ftimer="add">+۱۵ ثانیه</button><button type="button" data-ftimer="stop">رد کن</button></div>` : "";

  const sessions = D => D.steps.filter(s => s.kind === "workout" && s.ex && s.ex.length);
  const setsDone = (g, e, n) => g.ex[e.id] ? n : Math.min(n, (g.sets || {})[e.id] || 0);
  const titleOf = s => s.wname || s.t;

  // ---- «تغذیه» ----
  function diet(d) {
    const r = api.R(), D = api.dayOf(d), g = api.rec(d), t = today(), m = dayMetrics(ctx.S, { meals: api.meals, exercises: api.exercises }, d);
    const items = D.steps.filter(s => api.isMeal(s) || isSupp(s) || s.kind === "water").sort((a, b) => (a.h || "99").localeCompare(b.h || "99"));
    const done = items.filter(s => api.isDone(s, g)).length, goal = r.prog && +r.prog.kcal;
    return `<div class="gymv fit">${api.head(d, "تغذیه", r.prog ? r.prog.plan.title || r.title : r.title)}
      <section class="card fsum"><div class="kcsum"><div><b class="num">${fa(m.food.kcal)}</b><small>${goal ? `از ${fa(goal)} کالری هدف` : `از ≈ ${fa(m.food.planKcal)} کالری`}</small></div><div><b class="num">${fa(Math.round(m.food.protein))}</b><small>از ≈ ${fa(Math.round(m.food.planProtein))} گرم پروتئین</small></div><div><b class="num">${fa(Math.round(m.food.carbs))}</b><small>گرم کربو</small></div><div><b class="num">${fa(Math.round(m.food.fat))}</b><small>گرم چربی</small></div></div>
        <div class="gbar"><div class="progress" aria-hidden="true"><i style="width:${items.length ? done / items.length * 100 : 0}%"></i></div><span class="count">${fa(done)} از ${fa(items.length)}</span></div>
        <p class="sub">کالری‌ها تخمینی‌اند، از متن منوی انتخاب‌شده${m.food.notCounted.length ? " · حساب نشد: " + esc(m.food.notCounted.join("، ")) : ""}</p></section>
      <div class="timeline">${items.map(s => api.stepHTML(s, g)).join("") || `<div class="step"><span></span><div class="detail">این روز وعده‌ای ندارد.</div></div>`}</div>
      <p class="sub">هر وعده: یک منو را بزن، همان تیک می‌خورد. مکمل‌ها و آب هم همین‌جا تیک می‌خورند${d === t ? "" : " (این روز)"}.</p>
      ${r.prog ? `<button class="add" data-rt="info">راهنما: توضیحات کارشناس، منوها و مکمل‌ها ›</button>` : ""}
      <div class="two"><button class="add" data-sub="routine">کل روتین روزانه ›</button><button class="add" data-rt="plans">برنامه‌ها و PDF ›</button></div></div>`;
  }

  // ---- «برنامه ورزشی» ----
  function workout(d) {
    const r = api.R(), D = api.dayOf(d), g = api.rec(d), t = today(), isT = d === t, thisDay = isT ? "امروز" : "این روز", S = sessions(D);
    g.sets = g.sets || {};
    const keys = r.prog && (r.prog.plan.dayKeys || []);
    let h = `<div class="gymv fit">${api.head(d, "برنامه ورزشی", r.prog ? r.prog.plan.title || r.title : r.title)}`;
    if (r.prog && g.skip) h += `<section class="note"><b>${thisDay} به‌جای باشگاه استراحت</b><div>دلیل: ${esc(g.skip.reason)}${g.skip.note ? "، " + esc(g.skip.note) : ""}</div>
      <div class="sub">${g.skip.to ? `جلسه رفت به ${weekday(g.skip.to)} ${faDay(g.skip.to)}.` : "جلسه به روز دیگری منتقل نشد."}</div>${d < t ? "" : `<button class="reset" data-rt="unskip" type="button">برگرداندن؛ ${thisDay} می‌روم</button>`}</section>`;
    if (r.prog && g.moved && r.log[g.moved.from]) h += `<section class="note gold"><b>جلسه‌ی ${weekday(g.moved.from)} ${faDay(g.moved.from)} به ${thisDay} منتقل شده</b><div class="sub">دلیل: ${esc(g.moved.reason)}</div></section>`;
    if (keys && keys.length) h += `<div><div class="sub" style="font-size:.8rem;margin-bottom:4px">برنامه ${thisDay}:</div><div class="gdays" role="group" aria-label="جلسه‌ی این روز">${keys.map(([dk, l]) => `<button type="button" data-rkey="${esc(dk)}" aria-pressed="${String(dk) === String(D.key)}">${esc(l)}</button>`).join("")}</div></div>`;
    if (S.length) {
      let all = 0, got = 0; for (const s of S) for (const e of s.ex) { const n = setsOf(e.r).length; all += n; got += setsDone(g, e, n); }
      const m = dayMetrics(ctx.S, { meals: api.meals, exercises: api.exercises }, d);
      h += `<section class="card fsum"><div class="fsess"><b>${S.map(s => esc(titleOf(s))).join(" + ")}</b><span class="count">${fa(got)} از ${fa(all)} ست</span></div>
        <div class="progress" aria-hidden="true"><i style="width:${all ? got / all * 100 : 0}%"></i></div>
        <div class="kcsum"><div><b class="num">${fa(m.workout.moves)}</b><small>حرکت</small></div><div><b class="num">${fa(m.workout.sets)}</b><small>ست</small></div><div><b class="num">${fa(m.workout.minutes)}</b><small>دقیقه</small></div><div><b class="num">${fa(m.workout.kcalBurned)}</b><small>کالری (تخمینی)</small></div></div>
        <p class="sub">بین ست‌ها ۹۰ تا ۱۲۰ ثانیه، بین حرکات ۲ دقیقه. هر ست را بزن تا زمان استراحت شروع شود.</p></section>`;
      if (r.prog && !g.skip && d >= t) h += `<button class="btn ghost" data-rt="skip" type="button">${thisDay} نمی‌رسم بروم باشگاه</button>`;
      for (const s of S) h += `<section class="card fses">${S.length > 1 ? `<h2>${esc(titleOf(s))}</h2>` : ""}${s.h ? `<p class="sub">ساعت ${faT(s.h)}</p>` : ""}<ul class="ex fex">${groups(s, g)}</ul></section>`;
    } else {
      const next = []; for (let i = 1; i <= 7 && next.length < 1; i++) { const x = addDays(d, i), w = sessions(api.dayOf(x))[0]; if (w) next.push([x, w]); }
      h += `<section class="card frest"><b>${thisDay} استراحت</b>${next.length ? `<p>جلسه‌ی بعد: ${weekday(next[0][0])} ${faDay(next[0][0])} · ${esc(titleOf(next[0][1]))}${next[0][1].h ? " · ساعت " + faT(next[0][1].h) : ""}</p>` : `<p>در هفته‌ی پیش رو جلسه‌ای نیست.</p>`}</section>`;
    }
    h += `<section class="card fweek"><h2>این هفته</h2><ul class="plain">${Array.from({ length: 7 }, (_, i) => { const x = addDays(d, i), w = sessions(api.dayOf(x))[0];
      return `<li class="${x === d ? "on" : ""}"><button type="button" data-rday="${x}"><span>${weekday(x)} ${faDay(x)}</span><b>${w ? esc(titleOf(w)) : "استراحت"}</b></button></li>`; }).join("")}</ul></section>`;
    if (r.prog) h += `<button class="add" data-rt="info">راهنما: توضیحات تمرین و حرکت‌های هر جلسه ›</button>`;
    return h + `<div class="two"><button class="add" data-sub="routine">کل روتین روزانه ›</button><button class="add" data-rt="plans">برنامه‌ها و PDF ›</button></div>${timerHTML()}</div>`;
  }
  // the exercises in order, a superset (same g, side by side in the list) as one block
  function groups(s, g) {
    const L = []; for (const e of s.ex) { const last = L[L.length - 1]; if (e.g && last && last.g === e.g) last.items.push(e); else L.push(e.g ? { g: e.g, items: [e] } : e); }
    return L.map(x => x.items ? `<li class="fgrp"><span class="grp">${esc(x.g)}: پشت‌سرهم، بعد استراحت</span><div class="pair">${x.items.map((e, i) => one(s, g, e, i < x.items.length - 1)).join("")}</div></li>` : `<li>${one(s, g, x, false)}</li>`).join("");
  }
  function one(s, g, e, inGroup) {
    const L = setsOf(e.r), n = L.length, k = setsDone(g, e, n), ok = k >= n, warm = /^(گرم|سرد) کردن$/.test(e.n);
    const rest = i => warm || inGroup ? 0 : i === n - 1 ? 120 : 90;
    return `<div class="fx${ok ? " exdone" : ""}"><div class="exrow"><button type="button" class="extick" data-fex="${e.id}" data-s="${s.id}" data-of="${n}" aria-pressed="${ok}" aria-label="همه‌ی ست‌ها: ${esc(e.n)}">${ok ? "✓" : ""}</button>
      <div><span class="name">${esc(e.n)}</span>${e.d ? ` <span class="drop">دراپ‌ست</span>` : ""}${e.how ? `<div class="how">${esc(e.how)}</div>` : ""}</div></div>
      <div class="sets" role="group" aria-label="ست‌های ${esc(e.n)}">${L.map((l, i) => `<button type="button" class="set${i < k ? " on" : ""}" data-fset="${e.id}" data-s="${s.id}" data-n="${i + 1}" data-of="${n}" data-rest="${rest(i)}" aria-pressed="${i < k}" aria-label="ست ${fa(i + 1)}: ${esc(l)}">${esc(faT(l))}</button>`).join("")}</div></div>`;
  }

  function click(t) {
    const a = t.closest("[data-fset],[data-fex],[data-ftimer]"); if (!a) return false;
    const D = a.dataset, d = api.view();
    if (D.ftimer) { if (D.ftimer === "add" && T) T.end += 15000, T.total += 15; else { clearInterval(tick); T = null; } ctx.render(); return true; }
    const g = api.rec(d), live = d === today(), sess = sessions(api.dayOf(d)), id = D.fset || D.fex, n = +D.of;
    g.sets = g.sets || {};
    const before = sess.every(s => s.ex.every(e => g.ex[e.id]));
    const cur = g.ex[id] ? n : g.sets[id] || 0, was = !!g.ex[id];
    const nv = D.fset ? (cur >= +D.n ? +D.n - 1 : +D.n) : (was ? 0 : n);
    if (nv) g.sets[id] = nv; else delete g.sets[id]; g.ex[id] = nv >= n; if (!g.ex[id]) delete g.ex[id];
    if (live && !!g.ex[id] !== was) ctx.gain(g.ex[id] ? 1 : -1, "body");
    const after = sess.every(s => s.ex.every(e => g.ex[e.id]));
    if (live && after && !before) { ctx.gain(20, "body"); ctx.toast("جلسه‌ی امروز کامل شد: ۲۰+ امتیاز"); clearInterval(tick); T = null; }
    else if (D.fset && nv > cur) startTimer(+D.rest || 0);
    g._t = Date.now(); api.mirror(d); ctx.save(); ctx.render();
    return true;
  }
  return { page: (kind, d) => kind === "diet" ? diet(d) : workout(d), click };
}
