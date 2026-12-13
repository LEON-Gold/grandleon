// «چشم‌انداز مربی» (owner 2026-12-05: «با توجه به داده‌ها و سرعت پیشرفت مربی می‌گه که چند وقت دیگه اهداف کامل می‌شه… InBody باید
// ماهانه انجام بشه… روی برنامه‌ها نوشته کی شروع شده و کی تموم می‌شه، روزی که تموم می‌شه یا روزی که باید برنامه بگیرم رو جلوتر تو
// تقویم بیاره… تهیه‌ی برنامه‌ی غذایی و ورزشی ۵ روز زمان می‌بره»).
//  1. each goal: from its start to today, how fast each measured step moved → the day it will be reached at that pace,
//     against the goal's own end date (the app's arithmetic; the coach's own words come back through «وارد کن»: S.outlook)
//  2. what is ahead: the monthly InBody (30 days after the last), each diet / workout plan's last day, and 5 days before it
//     «برنامه‌ی تازه بگیر» (making a plan takes 5 days). planner.agenda() puts them on their dates; a missed one stays on today.
import { CHECKS, measure } from "./autogoal.js?v=71";
import { lastDays } from "./metrics.js?v=71";
import { today, addDays, daysBetween, faFull, faDay, weekday } from "./jdate.js?v=71";

const PREP = 5, INBODY = 30;
const fa = n => Number(n).toLocaleString("fa-IR", { maximumFractionDigits: 1 });
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const KIND = { diet: "رژیم", workout: "ورزش" };

export function visionModule(ctx) {
  const S = () => ctx.S;

  // a value's path over time (for «last» checks like weight): [[date, value]…]
  function series(c) {
    const s = S(), P = s.parts || {};
    if (c.m === "weight") return Object.entries((P["body.weight"] || {}).days || {}).sort();
    if (["pbf", "fat", "smm", "visceral", "bmi"].includes(c.m)) return (s.body.scans || []).filter(x => x[c.m] != null).map(x => [x.day, +x[c.m]]).sort();
    return [];
  }
  // one step at the current pace → { pct, eta (date) | null, why }
  function stepPace(g, st) {
    const c = st.check, t = today(); if (!c || !CHECKS[c.m]) return null;
    if (st.ok) return { done: true, pct: 100 };
    const from = g.start || t, kind = CHECKS[c.m][2], el = Math.max(1, daysBetween(from, t) + 1);
    if (kind === "count") {
      const v = measure(S(), c, from, t, { routine: ctx.routine, sys: ctx.sys }) || 0, rate = v / el, rem = c.v - v;
      return { v, pct: Math.min(100, Math.round(v / c.v * 100)), eta: rate > 0 ? addDays(t, Math.ceil(rem / rate)) : null, why: rate > 0 ? `روزی ${fa(Math.round(rate * 10) / 10)}` : "هنوز شروع نشده" };
    }
    const L = series(c);
    if (L.length >= 2) {
      const [d0, v0] = L.find(x => x[0] >= addDays(t, -60)) || L[0], [d1, v1] = L[L.length - 1], days = Math.max(1, daysBetween(d0, d1)), slope = (v1 - v0) / days;
      const gap = c.v - v1, good = c.op === "<=" ? v1 <= c.v : v1 >= c.v;
      if (good) return { v: v1, pct: 100, eta: t };
      const ok = c.op === "<=" ? slope < 0 : slope > 0;
      return { v: v1, pct: null, eta: ok ? addDays(d1, Math.ceil(gap / slope)) : null, why: ok ? `هفته‌ای ${fa(Math.abs(Math.round(slope * 7 * 10) / 10))} ${CHECKS[c.m][1]}` : "روندش هنوز به این سمت نیست" };
    }
    const v = measure(S(), c, from, t, { routine: ctx.routine, sys: ctx.sys });
    return { v, pct: null, eta: null, why: L.length ? "برای سرعت، حداقل دو اندازه لازم است" : "هنوز اندازه‌ای ثبت نشده" };
  }
  // every goal still open → its forecast
  function goals() {
    const t = today();
    return (S().goals || []).filter(g => g.steps.length && g.steps.some(z => !z.ok)).map(g => {
      const P = g.steps.map(z => ({ z, p: stepPace(g, z) })), open = P.filter(x => !x.z.ok), byHand = open.filter(x => !x.p).length;
      const etas = open.filter(x => x.p).map(x => x.p.eta), unknown = etas.some(e => !e);
      const eta = !unknown && etas.length ? etas.sort().pop() : null, late = eta && g.end ? daysBetween(g.end, eta) : null;
      return { g, eta, late, byHand, unknown, steps: P, pct: Math.round(g.steps.filter(z => z.ok).length / g.steps.length * 100), left: g.end ? daysBetween(t, g.end) : null };
    });
  }

  // what is ahead, by date: { d, id, t, kind, ok, hint }
  function ahead() {
    const s = S(), B = s.body, t = today(), out = [];
    const scans = (B.scans || []).map(x => x.day).sort(), last = scans[scans.length - 1];
    const due = last ? addDays(last, INBODY) : t;
    out.push({ d: due, id: "v:inbody", t: last ? "آنالیز بدن ماهانه (InBody)" : "اولین آنالیز بدن (InBody)", kind: "inbody", ok: false, hint: last ? `آخرین: ${faFull(last)}` : "" });
    for (const k of ["diet", "workout"]) {
      const plans = (B[k].plans || []).slice().sort((a, b) => a.start.localeCompare(b.start));
      for (const p of plans) {
        if (!p.end || p.end < addDays(t, -14)) continue;
        const next = plans.some(x => x !== p && x.start > p.start);
        out.push({ d: addDays(p.end, -PREP), id: "v:req:" + p.id, t: `برنامه‌ی تازه‌ی ${KIND[k]} را از مربی بخواه`, kind: "req", ok: next, hint: `برنامه‌ی «${p.title}» ${faFull(p.end)} تمام می‌شود؛ آماده شدن برنامه‌ی تازه ${fa(PREP)} روز طول می‌کشد` });
        out.push({ d: p.end, id: "v:end:" + p.id, t: `آخرین روز برنامه‌ی ${KIND[k]} «${p.title}»`, kind: "end", ok: next || p.end < t, hint: next ? "برنامه‌ی بعدی آمده" : "از فردا برنامه‌ی تازه لازم است" });
      }
    }
    return out.sort((a, b) => a.d.localeCompare(b.d));
  }
  // for the calendar: the items of date d; on today also the missed ones (date passed, not done)
  function itemsOn(d) {
    const t = today();
    return ahead().filter(x => !x.ok && (x.d === d || (d === t && x.d < t && x.kind !== "end"))).map(x => ({ id: x.id, t: x.t + (x.d < t ? " · عقب افتاده" : ""), k: "body", time: "", own: false, dur: x.kind === "inbody" ? 30 : 15, ok: false, src: "v", hint: x.hint }));
  }
  // plans with no last day: the calendar cannot warn about them
  const noEnd = () => ["diet", "workout"].flatMap(k => (S().body[k].plans || []).filter(p => !p.end && (p.start <= today())).map(p => ({ k, p })));

  // ---- the section on «اهداف» ----
  // more = true: only what is not on the goal cards (glass.js «اهداف» folds this behind «بیشتر»)
  function card(more = false) {
    const s = S(), t = today(), G = goals(), A = ahead().filter(x => !x.ok && x.d <= addDays(t, 45)), W = lastDays(s, ctx.routine, 7).avg, NE = noEnd(), o = s.outlook;
    const when = d => { const n = daysBetween(t, d); return n < 0 ? `${fa(-n)} روز گذشته` : n === 0 ? "امروز" : n === 1 ? "فردا" : `${fa(n)} روز دیگر`; };
    return `<section class="card vis">${more ? "" : `<div class="ch"><h2>چشم‌انداز مربی</h2><small class="eyebrow">با سرعت فعلی</small></div>`}
      ${more ? "" : G.length ? G.map(x => `<div class="vg"><div class="vh"><b>${esc(x.g.t)}</b><span class="num">${fa(x.pct)}٪</span></div>
        <small class="${x.late > 0 ? "bad" : x.eta ? "good" : ""}">${x.eta ? `با این سرعت ${faFull(x.eta)} کامل می‌شود (${when(x.eta)})${x.late > 0 ? ` · ${fa(x.late)} روز دیرتر از موعد` : x.late !== null ? " · سر موعد" : ""}` : x.unknown ? "برای پیش‌بینی هنوز داده کم است" : "قدم‌های باقی‌مانده دستی‌اند"}${x.byHand && x.eta ? ` · ${fa(x.byHand)} قدم دستی` : ""}</small>
        ${x.steps.filter(y => !y.z.ok && y.p).map(y => `<div class="vs"><span>${esc(y.z.t)}</span><small>${y.p.eta ? faDay(y.p.eta) : "–"}${y.p.why ? " · " + esc(y.p.why) : ""}</small></div>`).join("")}</div>`).join("")
        : `<p class="hint">هنوز هدف بازی نداری. از «مربی هدف‌ها را بچیند» شروع کن.</p>`}
      <h3>پیش رو</h3>
      ${A.map(x => `<div class="va${x.d < t ? " late" : ""}"><b class="num">${x.d < t ? "عقب" : faDay(x.d)}</b><span>${esc(x.t)}<small>${when(x.d)}${x.hint ? " · " + esc(x.hint) : ""}</small></span></div>`).join("") || `<p class="hint">تا ۴۵ روز آینده چیزی نیست.</p>`}
      ${NE.map(({ k, p }) => `<button class="add" data-go="body:${k}">برنامه‌ی ${KIND[k]} «${esc(p.title)}» تاریخ پایان ندارد؛ وارد کن تا تقویم یادت بیندازد ›</button>`).join("")}
      <h3>هفته‌ی اخیر <small>تخمینی</small></h3>
      <div class="vw"><div><b class="num">${W.kcal ? fa(Math.round(W.kcal)) : "–"}</b><small>کالری در روز${(s.routine && s.routine.prog && +s.routine.prog.kcal) ? ` از ${fa(+s.routine.prog.kcal)} هدف` : W.planKcal ? ` از ≈ ${fa(Math.round(W.planKcal))}` : ""}</small></div><div><b class="num">${W.protein ? fa(Math.round(W.protein)) : "–"}</b><small>گرم پروتئین</small></div>
        <div><b class="num">${W.workoutMin ? fa(Math.round(W.workoutMin)) : "–"}</b><small>دقیقه تمرین${W.kcalBurned ? ` · ${fa(Math.round(W.kcalBurned))} کالری` : ""}</small></div><div><b class="num">${W.sleepH ? fa(W.sleepH) : "–"}</b><small>ساعت خواب</small></div></div>
      ${o && o.text && !more ? `<div class="vo"><small>حرف مربی · ${faFull(o.day)}</small><p>${esc(o.text)}</p></div>` : ""}
      <div class="two vbtn"><button class="btn" data-coach="goVision">از مربی چشم‌انداز بگیر</button><button class="btn ghost" data-coach="paste">وارد کردن جواب مربی</button></div></section>`;
  }
  // for the coach
  function forCoach() {
    const t = today();
    return {
      goals: goals().map(x => ({ id: x.g.id, t: x.g.t, end: x.g.end || "", donePct: x.pct, etaAtCurrentPace: x.eta || "نامعلوم", lateDays: x.late, steps: x.steps.map(y => ({ t: y.z.t, done: !!y.z.ok, due: y.z.due || "", now: y.p ? y.p.v ?? "" : "", eta: y.p && y.p.eta || "", pace: y.p && y.p.why || "" })) })),
      ahead: ahead().filter(x => !x.ok && x.d <= addDays(t, 60)).map(x => ({ date: x.d, t: x.t, note: x.hint || "" })),
      plansWithoutEnd: noEnd().map(({ k, p }) => KIND[k] + " «" + p.title + "»"), planPrepDays: PREP, inbodyEveryDays: INBODY,
    };
  }
  return { goals, ahead, itemsOn, card, forCoach };
}
