// «روتین روزانه» (owner 2026-12-05: «لئون جیم … می‌خوام اون هم داخل این سیستم باشه ولی گسترده‌تر»): the day's timed steps
// (waking, meals with their menus, the gym session with every exercise, water, sleep) inside «بدن». It can be brought in once
// from «روتین من» (the owner's gym app on api.leongold.net: sign in, read the active plan, sign out; the password is never
// kept) or built here by hand; every step's time and text stays editable. The week is seven templates, one per weekday.
// Data: S.routine = { title, src, at, days: [7 × {label, steps:[step]}] (index = Date.getDay()), log: {date: {done, ex, menu, water}} }
// step: { id, h: "HH:MM" | "", t, detail, kind: step|meal|workout|water, ex: [{n, r, d, g}], menus: [[name, text]], water }
import { today, addDays, faDay, faFull, weekday } from "./jdate.js?v=68";
import { estimate } from "./food.js?v=68";
import { dayMetrics } from "./metrics.js?v=68";
import { gymDay, futureDay, SKIP_REASONS, SUPP_WHEN, SUPP_DAYS, clean, exList, menusFor, labelOf } from "./gymcore.js?v=68";

const GYM = "https://api.leongold.net/api/gym/", TK = "grandleon.gymtok";
const tok = () => { try { return localStorage.getItem(TK) || ""; } catch { return ""; } };
const uid = () => Math.random().toString(36).slice(2, 10);
const fa = n => Number(n).toLocaleString("fa-IR");
const faT = t => String(t || "").replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
const en = s => String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const WDN = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
const ORD = ["", "اول", "دوم", "سوم", "چهارم", "پنجم", "ششم"];
const wdOf = d => new Date(d + "T12:00").getDay();
// "۱۷:۳۰", "17.30", "ساعت ۷" → "17:30" / "07:00"; anything else → ""
export function hhmm(x) {
  const s = en(x), m = s.match(/(\d{1,2})\s*[:٫.]\s*(\d{2})/) || s.match(/(?:^|\D)(\d{1,2})(?:\D|$)/);
  if (!m) return ""; const h = +m[1], mi = m[2] ? +m[2] : 0; return h < 24 && mi < 60 ? String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0") : "";
}
const blankDay = wd => ({ label: WDN[wd], steps: [] });

// «روتین من»'s plan → seven weekday templates (same rules as the gym page: byDay, or steps filtered by training/rest days)
export function fromGym(data) {
  const p = data && data.plans && (data.plans[data.active] || data.plans.custom || data.plans.generated);
  if (!p) return null;
  const D = data.diet || {}, T = data.train || {};
  const G = { plan: p, menus: D.menus || {}, dietText: String(D.text || ""), kcal: +D.kcal || 0, trainText: String(T.text || ""), supps: Array.isArray(data.supps) ? data.supps : [] };
  const t0 = today(), days = [0, 1, 2, 3, 4, 5, 6].map(wd => { const x = gymDay(G, addDays(t0, (wd - wdOf(t0) + 7) % 7), null); return { label: x.label || WDN[wd], steps: x.steps }; });
  return { title: String(p.title || "روتین من"), sub: String(p.subtitle || ""), days, gym: G };
}
// «روتین من»'s own ticks: each date's record comes over when it is newer than the one here
function mergeDays(log, days) {
  for (const [d, r] of Object.entries(days || {})) { if (!r || typeof r !== "object") continue; const o = log[d];
    if (!o || (+r._t || 0) > (+o._t || 0)) log[d] = JSON.parse(JSON.stringify({ done: {}, menu: {}, ex: {}, water: 0, ...r })); }
  return log;
}

// the rest of «روتین من» into the other parts (owner 2026-12-05: «وقتی برنامه رو از روتین من می‌گیره باید هر بخش رو تنظیم کنه:
// رژیم، ورزش، آب، بادی»): the meals (+ supplements) become the «رژیم» plan, each workout a day of the «ورزش» plan, the water
// step the daily water goal, the wake/sleep steps the sleep targets, the profile (height, age, goal weight) and every body
// measurement «آنالیز بدن» tests and «وزن» entries. Plans brought in before are updated in place (ticks are kept).
const WEEK = [6, 0, 1, 2, 3, 4, 5];
export function spreadGym(S, data, x) {
  const B = S.body, out = [], t0 = today();
  const keep = (old, groups) => { const ids = new Map((old ? old.groups : []).flatMap(g => g.items.map(i => [g.name + "|" + i.t, i.id])));
    return groups.map(g => ({ name: g.name, items: g.items.map(t => ({ id: ids.get(g.name + "|" + t) || uid(), t })) })).filter(g => g.items.length); };
  const put = (kind, title, groups) => { const K = B[kind], old = K.plans.find(p => p.src === "gym"); const gs = keep(old, groups); if (!gs.length) return 0;
    if (old) Object.assign(old, { title, groups: gs, end: "" }); else K.plans.push({ id: uid(), title, coach: "روتین من", start: t0, end: "", groups: gs, src: "gym" }); return gs; };
  const steps = WEEK.flatMap(wd => x.days[wd].steps);
  // رژیم: one group per meal (its menu options as one line), then the supplements
  const meals = new Map(); for (const st of steps) if ((st.kind === "meal" || /صبحانه|ناهار|نهار|شام|میان[‌ ]?وعده|عصرانه|وعده/.test(st.t)) && !meals.has(st.t)) meals.set(st.t, st);
  const mg = [...meals.values()].sort((a, b) => (a.h || "99").localeCompare(b.h || "99")).map(st => ({ name: st.t + (st.h ? " · " + faT(st.h) : ""),
    items: [st.menus && st.menus.length ? st.menus.map(m => m[0] + (m[1] ? " (" + m[1] + ")" : "")).join(" یا ") : st.detail || st.t] }));
  const sp = (data.supps || []).filter(z => z && z.name).map(z => [z.name, z.dose].filter(Boolean).join(" ") + " · " + (SUPP_WHEN[z.when] || z.when || "") + (SUPP_DAYS[z.days] ? " · " + SUPP_DAYS[z.days] : ""));
  if (sp.length) mg.push({ name: "مکمل‌ها", items: sp });
  const kcal = data.diet && +data.diet.kcal;
  const d = put("diet", "رژیم «روتین من»" + (kcal ? " · " + fa(kcal) + " کالری" : ""), mg); if (d) out.push("رژیم " + fa(meals.size) + " وعده" + (sp.length ? " + " + fa(sp.length) + " مکمل" : ""));
  // ورزش: one day per workout, in the week's order
  const wk = new Map(); for (const st of steps) if (st.kind === "workout" && st.ex && !wk.has(st.t)) wk.set(st.t, st);
  const w = put("workout", x.title || "تمرین «روتین من»", [...wk.values()].map(st => ({ name: st.t, items: st.ex.filter(e => e.r || !/گرم کردن|سرد کردن/.test(e.n)).map(e => [e.g ? e.g + ": " : "", e.n, e.r ? " " + e.r : "", e.d ? " · " + e.d : ""].join("")) })));
  if (w) out.push("ورزش " + fa(w.length) + " جلسه");
  // آب
  const wat = Math.max(0, ...steps.filter(st => st.kind === "water").map(st => st.water || 0)); if (wat) { B.waterGoal = wat; out.push("آب " + fa(wat) + " لیوان"); }
  // خواب: the commonest wake / bed time of the week
  const most = re => { const c = {}; for (const st of steps) if (st.h && re.test(st.t)) c[st.h] = (c[st.h] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const wake = most(/بیدار/), bed = most(/^(?!.*بیدار).*خواب/);
  if (!B.sleep.mine) { if (wake) B.sleep.wake = wake; if (bed) B.sleep.bed = bed; } if (wake || bed) out.push("خواب " + faT(B.sleep.bed) + " تا " + faT(B.sleep.wake));
  // بدن: the profile and every measurement
  const P = data.profile || {}, n = v => { const z = parseFloat(String(v ?? "").replace(/[۰-۹]/g, c => "۰۱۲۳۴۵۶۷۸۹".indexOf(c))); return isNaN(z) ? null : z; };
  const prof = { height: n(P.height), age: n(P.age), sex: P.sex || "", goalWeight: n(P.goalWeight) };
  if (prof.height || prof.age || prof.goalWeight) { B.profile = { ...(B.profile || {}), ...Object.fromEntries(Object.entries(prof).filter(([, v]) => v !== null && v !== "")) }; out.push("مشخصات بدن"); }
  const scans = B.scans || (B.scans = []), PW = S.parts || (S.parts = {}), WL = PW["body.weight"] || (PW["body.weight"] = { days: {} }); WL.days = WL.days || {};
  let m = 0;
  for (const r of (data.body || [])) { if (!r || !/^\d{4}-\d\d-\d\d$/.test(r.date) || r.weight == null) continue;
    if (WL.days[r.date] === undefined) WL.days[r.date] = r.weight;
    if (scans.some(z => z.day === r.date)) continue;
    const h = prof.height, y = { id: uid(), day: r.date, place: "روتین من", weight: r.weight };
    if (r.fat != null) y.pbf = r.fat; if (r.smm != null) y.smm = r.smm; if (r.visceral != null) y.visceral = r.visceral; if (r.bmr != null) y.bmr = r.bmr;
    if (r.waist && r.hip) y.whr = Math.round(r.waist / r.hip * 100) / 100; if (h) { y.h = h; y.bmi = Math.round(r.weight / (h / 100) ** 2 * 10) / 10; }
    if (y.pbf != null) y.fat = Math.round(r.weight * y.pbf) / 100; if (prof.goalWeight) y.tg = { weight: prof.goalWeight };
    scans.push(y); m++; }
  if (m) out.push(fa(m) + " اندازه‌گیری بدن");
  return out;
}

export function routineModule(ctx) {
  const R = () => ctx.S.routine;
  let view = null; // the date open on the routine page
  // a date: «روتین من»'s rules for a plan from there (with this app's own changes on top), else the weekday's template
  function dayOf(d) {
    const r = R(); if (!r) return null;
    if (!r.gym) return mySleep(fromFiles(r, d, r.days ? r.days[wdOf(d)] : null));
    const D = gymDay(r.gym, d, r.log[d]), O = r.over || {};
    D.steps = D.steps.filter(s => !(O[s.id] && O[s.id].hidden)).map(s => O[s.id] ? { ...s, ...O[s.id] } : s).concat(((r.extra || {})[wdOf(d)] || []).map(s => ({ ...s })));
    return mySleep(fromFiles(r, d, D));
  }
  // a diet / workout plan read from a file (files.js → fromFile): between its start and end its meals / training replace
  // that kind of step on each weekday (the «روتین من» or hand-made ones come back after the end date)
  function fromFiles(r, d, D) {
    const F = r.file; if (!D || !F) return D; let steps = D.steps;
    for (const k of ["diet", "workout"]) { const f = F[k]; if (!f || d < f.from || (f.until && d > f.until)) continue;
      steps = steps.filter(s => !pick(k)(s)).concat((f.days[wdOf(d)] || []).map(s => ({ ...s }))); }
    return steps === D.steps ? D : { ...D, steps };
  }
  const MEAL_AT = [[/ناشتا/, "07:30"], [/صبحانه/, "08:00"], [/میان[‌ ]?وعده.*(صبح|اول)|^میان[‌ ]?وعده$/, "10:30"], [/ناهار|نهار/, "13:30"], [/عصرانه|میان[‌ ]?وعده/, "17:00"], [/قبل از تمرین/, "17:30"], [/بعد از تمرین/, "19:30"], [/شام/, "20:30"], [/قبل( از)? خواب/, "22:30"]];
  const SPREAD = { 1: [6], 2: [6, 2], 3: [6, 1, 3], 4: [6, 0, 2, 4], 5: [6, 0, 1, 3, 4], 6: [6, 0, 1, 2, 3, 4], 7: [6, 0, 1, 2, 3, 4, 5] };
  const WDRE = [[/یک ?شنبه/, 0], [/دو ?شنبه/, 1], [/سه[‌ ]?شنبه/, 2], [/چهار ?شنبه/, 3], [/پنج[‌ ]?شنبه/, 4], [/جمعه/, 5], [/(^|[^ا-ی])شنبه/, 6]];
  // plan (body.js shape: {title, start, end, groups:[{name, items:[{t}]}]}) → the weekday steps; makes a routine if none
  function fromFile(kind, plan) {
    if (!R()) ctx.S.routine = { title: "روتین روزانه", src: "own", at: Date.now(), log: {}, days: [0, 1, 2, 3, 4, 5, 6].map(wd => ({ label: WDN[wd], steps: [] })) };
    const r = R(), days = [0, 1, 2, 3, 4, 5, 6].map(() => []), mk = (t, h, k, extra = {}) => ({ id: uid(), h, t, detail: "", kind: k, ex: null, menus: null, water: 0, file: kind, ...extra });
    if (kind === "diet") {
      for (const g of plan.groups) { const own = hhmm((g.name.match(/\d{1,2}[:٫.]\d{2}|[۰-۹]{1,2}[:٫.][۰-۹]{2}/) || [""])[0]), at = own || (MEAL_AT.find(([re]) => re.test(g.name)) || [, ""])[1];
        const supp = /مکمل/.test(g.name), st = mk(g.name.replace(/[·\-–]\s*[\d۰-۹:٫.]+\s*$/, "").trim(), at, supp ? "step" : "meal", { detail: g.items.map(i => i.t).join("، ") });
        for (const wd of [0, 1, 2, 3, 4, 5, 6]) days[wd].push({ ...st }); }
    } else {
      // training days: a weekday named in the day's title, else spread over the week; the hour of the routine's own session
      const own = (r.days || []).flatMap(D => D.steps).find(s => s.kind === "workout" && s.h), at = own ? own.h : "18:00";
      const named = plan.groups.map(g => (WDRE.find(([re]) => re.test(g.name)) || [, null])[1]), spread = SPREAD[Math.min(7, plan.groups.length)] || SPREAD[7];
      plan.groups.slice(0, 7).forEach((g, i) => { const wd = named[i] != null ? named[i] : spread[i];
        days[wd].push(mk(g.name, at, "workout", { ex: g.items.map(it => ({ id: uid(), n: it.t, r: "", d: "", g: "" })) })); });
    }
    r.file = r.file || {}; r.file[kind] = { from: plan.start, until: plan.end || "", title: plan.title, plan: plan.id, days };
    return kind === "diet" ? `روتین: ${fa(plan.groups.length)} وعده هر روز` : `روتین: ${fa(Math.min(7, plan.groups.length))} جلسه در هفته ساعت ${faT(at0(r))}`;
  }
  const at0 = r => { const s = (r.file.workout.days.flat()[0]); return s ? s.h : ""; };
  // the owner's own sleep times (S.body.sleep.mine, set in «تقویم» or the defaults) replace the routine's «خواب» / «بیدار»
  function mySleep(D) {
    const sl = ctx.S.body.sleep || {}; if (!D || !sl.mine) return D;
    return { ...D, steps: D.steps.map(s => !s.h ? s : /بیدار/.test(s.t) && sl.wake ? { ...s, h: sl.wake } : /^(?!.*بیدار).*خواب/.test(s.t) && sl.bed ? { ...s, h: sl.bed } : s) };
  }
  const rec = d => (R().log[d] = R().log[d] || { done: {}, ex: {}, menu: {}, water: 0 });
  const isDone = (s, r) => !r ? false : s.kind === "water" ? r.water >= s.water : s.kind === "workout" && s.ex && s.ex.length ? s.ex.every(e => r.ex[e.id]) : !!r.done[s.id];
  // a date's steps, for the home timeline, the reminders and the planner
  function stepsOn(d) {
    const D = dayOf(d); if (!D) return [];
    const r = R().log[d];
    return D.steps.map(s => ({ id: "r:" + s.id, rid: s.id, t: s.t, time: s.h, k: "body", kind: s.kind, ok: isDone(s, r), dur: s.kind === "workout" ? Math.max(45, Math.min(120, (s.ex || []).length * 6)) : s.kind === "meal" || isMeal(s) ? 30 : 15 }));
  }

  // what the day's meals and training were (for the estimates in metrics.js): a meal = the chosen menu, else its first one
  // (marked «guess»), else its note; done = ticked
  function meals(d) {
    const D = dayOf(d); if (!D) return [];
    const g = R().log[d] || { done: {}, menu: {} };
    return D.steps.filter(isMeal).map(s => { const sel = (g.menu || {})[s.id], m = s.menus && s.menus.length ? s.menus[sel != null && s.menus[sel] ? sel : 0] : null;
      return { meal: s.t, text: m ? m[0] + ": " + m[1] : s.detail || s.t, guess: !!(m && sel == null), ok: isDone(s, g) }; });
  }
  function exercises(d) {
    const D = dayOf(d); if (!D) return [];
    const g = R().log[d] || { ex: {} };
    return D.steps.filter(s => s.kind === "workout" && s.ex).flatMap(s => s.ex.map(e => ({ t: e.n + " " + (e.r || ""), ok: !!(g.ex || {})[e.id] })));
  }
  const kc = e => e.kcal ? `≈ ${fa(e.kcal)} کالری · پروتئین ${fa(Math.round(e.p))} گرم` : "";

  // ---- the card on «بدن» ----
  function card() {
    classic = false; info = false;
    const r = R(), t = today(), L = r ? stepsOn(t) : [];
    const n = L.filter(x => x.ok).length, nxt = L.filter(x => !x.ok && x.time).sort((a, b) => a.time.localeCompare(b.time))[0];
    return `<div class="subs"><button class="sub" data-sub="routine" style="--c:var(--d-body)"><b>روتین روزانه</b><small>${r ? `${esc(r.title)} · امروز ${fa(n)} از ${fa(L.length)}${nxt ? " · بعدی " + faT(nxt.time) + " " + esc(nxt.t) : ""}` : "باشگاه، وعده‌ها، آب و خواب با ساعت"}</small><i>›</i></button></div>`;
  }

  // ---- the page ----
  // ---- the page: laid out exactly like «روتین من»'s «امروز» (owner 2026-12-05: «می‌خوام دقیقاً مثل روتین من نشونش بده»):
  // title and date, the week strip with arrows, the day's plan, the progress line, then one timeline of steps with a tick,
  // the hour, menu chips (pick one to see its amounts), the exercises (supersets grouped) and the water glasses.
  // kind "diet" / "workout" shows only the meals / the gym session (the «رژیم» and «ورزش» pages of a plan from «روتین من»).
  const isMeal = s => s.kind === "meal" || /صبحانه|ناهار|نهار|شام|میان[‌ ]?وعده|عصرانه|وعده/.test(s.t);
  const pick = kind => s => !kind || (kind === "diet" ? isMeal(s) : s.kind === "workout");
  const has = kind => !!(R() && R().src === "gym" && R().days.some(D => D.steps.some(pick(kind))));
  const ARR = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  let pageKind = "", classic = false, info = false;
  function page(kind = "") {
    const r = R(), t = today();
    if (!r) return `<button class="back" data-act="back-body">→ بدن</button><h2>روتین روزانه</h2>
      <section class="card"><p>همه‌ی کارهای ثابت روزت با ساعت: بیدار شدن، وعده‌ها و منوی هر کدام، باشگاه با تک‌تک حرکت‌ها، آب و خواب. هر روز تیک می‌خورند، روی خانه سر ساعتشان می‌نشینند و یادآور گوشی برایشان می‌آید.</p>
        <button class="btn wide" data-rt="gym">آوردن از «روتین من»</button><button class="add" data-rt="blank">خودم از صفر می‌سازم</button></section>`;
    pageKind = kind;
    if (info && r.gym) return infoPage(kind);
    if (!view || view < addDays(t, -60)) view = t;
    const d = view, D = dayOf(d), g = rec(d), wd = wdOf(d), sat = addDays(d, -((wd + 1) % 7)), wk = Array.from({ length: 7 }, (_, i) => addDays(sat, i));
    const steps = D.steps.filter(pick(kind)).slice().sort((a, b) => (a.h || "99").localeCompare(b.h || "99")), done = steps.filter(s => isDone(s, g)).length;
    const isT = d === t, thisDay = isT ? "امروز" : "این روز";
    const ticked = x => { const q = R().log[x]; return !!q && (Object.values(q.done || {}).some(Boolean) || Object.values(q.ex || {}).some(Boolean) || Object.keys(q.menu || {}).length > 0 || q.water > 0); };
    const title = kind === "diet" ? "رژیم" : kind === "workout" ? "ورزش" : r.title;
    const supp = kind === "diet" ? suppHTML(d) : "";
    return `<div class="gymv"><button class="back" data-act="back-body">→ بدن</button>
      <header><h1>${esc(title)}</h1>${kind ? `<p class="sub">${esc(r.title)}</p>` : r.sub ? `<p class="sub">${esc(r.sub)}</p>` : ""}
        <p class="sub">${faFull(d)}، ${weekday(d)}${isT ? "، امروز" : ` · <button class="reset" data-rday="${t}" type="button">برگشت به امروز</button>`}</p></header>
      <div class="wk"><button class="iconbtn" data-rday="${addDays(d, -7)}" type="button" aria-label="هفته قبل">${ARR("m9 6 6 6-6 6")}</button>
        <div class="wkdays" role="group" aria-label="روزهای هفته">${wk.map(x => `<button type="button" data-rday="${x}" aria-pressed="${x === d}" class="${x === t ? "today" : ""}" aria-label="${weekday(x)} ${faDay(x)}"><small>${"یدسچپجش"[wdOf(x)]}</small><b>${faDay(x).split(" ")[0]}</b><i class="dot${ticked(x) ? "" : " none"}"></i></button>`).join("")}</div>
        <button class="iconbtn" data-rday="${addDays(d, 7)}" type="button" aria-label="هفته بعد">${ARR("m15 6-6 6 6 6")}</button></div>
      ${r.gym && g.skip ? `<section class="note"><b>${thisDay} به‌جای باشگاه استراحت</b><div>دلیل: ${esc(g.skip.reason)}${g.skip.note ? "، " + esc(g.skip.note) : ""}</div>
        <div class="sub">${g.skip.to ? `جلسه رفت به ${weekday(g.skip.to)} ${faDay(g.skip.to)}.` : "جلسه به روز دیگری منتقل نشد."}</div>${d < t ? "" : `<button class="reset" data-rt="unskip" type="button">برگرداندن؛ ${thisDay} می‌روم</button>`}</section>` : ""}
      ${r.gym && g.moved && R().log[g.moved.from] ? `<section class="note gold"><b>جلسه‌ی باشگاه ${weekday(g.moved.from)} ${faDay(g.moved.from)} به ${thisDay} منتقل شده</b><div class="sub">دلیل: ${esc(g.moved.reason)}</div></section>` : ""}
      <div><div class="sub" style="font-size:.8rem;margin-bottom:4px">برنامه ${thisDay}:</div><div class="gdays" role="group" aria-label="برنامه‌ی این روز">${r.gym && (r.gym.plan.dayKeys || []).length
        ? r.gym.plan.dayKeys.map(([dk, l, sub]) => `<button type="button" data-rkey="${esc(dk)}" aria-pressed="${String(dk) === String(D.key)}">${esc(l)}${sub ? ` <small>${esc(sub)}</small>` : ""}</button>`).join("")
        : `<button type="button" aria-pressed="true">${esc(D.label)}</button>`}</div></div>
      <div class="gbar"><div class="progress" aria-hidden="true"><i style="width:${steps.length ? done / steps.length * 100 : 0}%"></i></div><span class="count">${fa(done)} از ${fa(steps.length)} انجام شد</span><button class="reset" data-rt="reset" type="button">شروع دوباره ${thisDay}</button></div>
      ${kind ? (() => { const m = dayMetrics(ctx.S, { meals, exercises }, d);
        return kind === "diet" ? `<div class="kcsum"><div><b class="num">${fa(m.food.kcal)}</b><small>${R().gym && +R().gym.kcal ? `از ${fa(+R().gym.kcal)} کالری هدف` : `از ≈ ${fa(m.food.planKcal)} کالری`}</small></div><div><b class="num">${fa(Math.round(m.food.protein))}</b><small>از ≈ ${fa(Math.round(m.food.planProtein))} گرم پروتئین</small></div><div><b class="num">${fa(Math.round(m.food.carbs))}</b><small>گرم کربو</small></div><div><b class="num">${fa(Math.round(m.food.fat))}</b><small>گرم چربی</small></div><p>خورده‌شده‌ها، تخمینی از متن وعده‌ها${m.food.notCounted.length ? " · حساب نشد: " + esc(m.food.notCounted.join("، ")) : ""}</p></div>`
          : `<div class="kcsum"><div><b class="num">${fa(m.workout.moves)}</b><small>حرکت</small></div><div><b class="num">${fa(m.workout.sets)}</b><small>ست</small></div><div><b class="num">${fa(m.workout.minutes)}</b><small>دقیقه</small></div><div><b class="num">${fa(m.workout.kcalBurned)}</b><small>کالری سوزانده</small></div><p>تخمینی، از حرکت‌های تیک‌خورده و وزنت</p></div>`; })() : ""}
      ${r.gym && D.train && !g.skip && d >= t && kind !== "diet" ? `<button class="btn ghost" data-rt="skip" type="button">${thisDay} نمی‌رسم بروم باشگاه</button>` : ""}
      <div class="timeline">${steps.map(s => stepHTML(s, g)).join("") || `<div class="step"><span></span><div class="detail">${kind === "workout" ? thisDay + " روز استراحت است." : "این روز قدمی ندارد."}</div></div>`}</div>
      ${supp}
      <p class="sub">تیک‌های هر روز جدا ذخیره می‌شوند${kind ? " و با «روتین روزانه» یکی‌اند" : ""}. روزهای قبل و بعد را از نوار تاریخ بالا ببین.</p>
      ${r.gym ? `<button class="add" data-rt="info">${kind === "diet" ? "توضیحات رژیم، منوها و مکمل‌ها" : kind === "workout" ? "توضیحات تمرین و حرکت‌های هفته" : "برنامه، توضیحات و قانون‌ها"} ›</button>` : ""}
      ${kind ? `<div class="two"><button class="add" data-sub="routine">کل روتین روزانه ›</button><button class="add" data-rt="plans">برنامه‌ها و PDF ›</button></div>` : `<button class="add" data-rt="add">+ قدم تازه برای ${esc(WDN[wd])}</button>
      ${r.gym ? "" : `<button class="add" data-rt="copy">کپی این روز به روزهای دیگر</button>`}
      <p class="sub">برنامه مال همین اپ است: هر قدم را بزن تا ساعت، متن یا توضیحش را عوض کنی.</p>
      <button class="add danger" data-rt="drop">پاک کردن روتین</button>`}</div>`;
  }
  // the supplements of the «رژیم» plan from «روتین من», ticked like the rest of the diet
  function suppHTML(d) {
    const p = ctx.S.body.diet.plans.find(x => x.src === "gym"), G = p && p.groups.find(x => x.name === "مکمل‌ها"); if (!G) return "";
    const D = ((ctx.S.body.diet.days[d] || {}).done) || [];
    return `<h2 style="margin-top:6px">مکمل‌ها</h2><div class="timeline">${G.items.map(i => { const ok = D.includes(i.id);
      return `<div class="step${ok ? " done" : ""}"><button type="button" class="tick" data-rsupp="${i.id}" aria-pressed="${ok}" aria-label="خوردم: ${esc(i.t)}">${ok ? "✓" : ""}</button><div style="min-width:0"><div class="title">${esc(i.t.split(" · ")[0])}</div><div class="detail">${esc(i.t.split(" · ").slice(1).join(" · "))}</div></div></div>`; }).join("")}</div>`;
  }
  function stepHTML(s, g) {
    const ok = isDone(s, g);
    let h = `<div class="step${ok ? " done" : ""}"><button type="button" class="tick" data-rtick="${s.id}" aria-label="انجام شد: ${esc(s.t)}" aria-pressed="${ok}">${ok ? "✓" : ""}</button><div style="min-width:0">
      <div class="title">${s.h ? `<span class="hour">${faT(s.h)}</span>` : ""}${esc(s.t)}${s.tag ? `<span class="tag">${esc(s.tag)}</span>` : ""}${s.warn ? `<span class="tag warn">${esc(s.warn)}</span>` : ""}<button class="qe" data-redit="${s.id}" aria-label="ویرایش" type="button">⋯</button></div>${s.detail ? `<div class="detail">${esc(s.detail)}</div>` : ""}`;
    if (s.menus && s.menus.length) { const sel = g.menu[s.id];
      h += `<div class="chips">${s.menus.map((m, i) => `<button type="button" class="chip" data-rmenu="${s.id}" data-i="${i}" aria-pressed="${sel === i}">${esc(m[0])}</button>`).join("")}</div>`
        + (sel != null && s.menus[sel] ? `<div class="menu-detail">${esc(s.menus[sel][1])}</div><div class="kc">${kc(estimate(s.menus[sel][0] + ": " + s.menus[sel][1]))} <small>تخمینی</small></div>` : `<div class="detail">یک منو را انتخاب کن تا مقدارهایش را ببینی.</div>`); }
    else if (isMeal(s) && s.detail) { const e = estimate(s.detail); if (e.kcal) h += `<div class="kc">${kc(e)} <small>تخمینی</small></div>`; }
    if (s.cheat && R().gym && R().gym.plan.cheatHtml) h += `<div class="cheat">${clean(R().gym.plan.cheatHtml)}</div>`;
    if (s.kind === "workout" && s.ex) {
      const n = s.ex.filter(e => g.ex[e.id]).length, one = e => `<div class="exrow${g.ex[e.id] ? " exdone" : ""}"><button type="button" class="extick" data-rex="${s.id}" data-e="${e.id}" aria-label="انجام شد: ${esc(e.n)}">${g.ex[e.id] ? "✓" : ""}</button><div><span class="name">${esc(e.n)}</span> <span class="reps">${esc(faT(e.r))}</span>${e.d ? ` <span class="drop">دراپ‌ست</span>` : ""}${e.how ? `<div class="how">${esc(e.how)}</div>` : ""}</div></div>`;
      const L = []; for (const e of s.ex) { const last = L[L.length - 1]; if (e.g && last && last.g === e.g) last.items.push(e); else L.push(e.g ? { g: e.g, items: [e] } : e); }
      h += `<div class="detail">${fa(n)} از ${fa(s.ex.length)} حرکت انجام شد</div><ul class="ex">${L.map(e => e.items ? `<li><span class="grp">${esc(e.g)}</span><div class="pair">${e.items.map(one).join("")}</div></li>` : `<li>${one(e)}</li>`).join("")}</ul>`;
    }
    if (s.kind === "water") h += `<div class="water">${Array.from({ length: s.water }, (_, i) => `<button type="button" class="${i < g.water ? "full" : ""}" data-rwater="${i + 1}" aria-label="لیوان ${fa(i + 1)}"></button>`).join("")}</div>`;
    return h + `</div></div>`;
  }

  // «برنامه، توضیحات و قانون‌ها» — what «روتین من» shows on its «برنامه» and «پرونده» pages
  function infoPage(kind) {
    const r = R(), G = r.gym, p = G.plan, I = p.info, N = I && I.n;
    const back = `<button class="back" data-rt="infoback">→ ${kind === "diet" ? "رژیم" : kind === "workout" ? "ورزش" : "روتین روزانه"}</button>`;
    const box = (t, b, open) => `<details class="card gdet"${open ? " open" : ""}><summary>${t}</summary>${b}</details>`;
    const pre = x => `<p class="gpre">${esc(x)}</p>`;
    let h = `<div class="gymv">${back}<header><h1>${kind === "diet" ? "توضیحات رژیم" : kind === "workout" ? "توضیحات تمرین" : esc(r.title)}</h1>${r.sub ? `<p class="sub">${esc(r.sub)}</p>` : ""}</header>`;
    if (N && kind !== "workout") h += `<section class="card"><h2>عددهای تو</h2><div class="gstats">
      ${N.bmi ? `<div${N.bmi >= 25 || N.bmi < 18.5 ? ' class="flag"' : ""}><span>BMI</span><b>${fa(N.bmi)}</b><em>نرمال ۱۸٫۵ تا ۲۵</em></div>` : ""}
      ${N.bmr ? `<div><span>متابولیسم پایه</span><b>${fa(Math.round(N.bmr))}</b><em>کالری در روز</em></div>` : ""}${N.tdee ? `<div><span>مصرف روزانه</span><b>${fa(Math.round(N.tdee))}</b><em>کالری با فعالیتت</em></div>` : ""}
      ${N.kcal ? `<div><span>کالری هدف</span><b>${fa(Math.round(N.kcal))}</b><em>${esc(N.kcalNote || "")}</em></div>` : ""}${N.protein ? `<div><span>پروتئین</span><b>${fa(Math.round(N.protein))} گرم</b><em>در روز</em></div>` : ""}
      ${N.carb ? `<div><span>کربوهیدرات</span><b>${fa(Math.round(N.carb))} گرم</b><em>در روز</em></div>` : ""}${N.fat ? `<div><span>چربی</span><b>${fa(Math.round(N.fat))} گرم</b><em>در روز</em></div>` : ""}
      ${N.water ? `<div><span>آب</span><b>${fa(N.water)} لیتر</b><em>${fa(Math.round(N.glasses || 0))} لیوان</em></div>` : ""}${N.sleepH ? `<div${N.sleepH < 7 ? ' class="flag"' : ""}><span>خواب</span><b>${fa(N.sleepH)} ساعت</b><em>هدف ${fa(N.sleepGoal || 8)} ساعت</em></div>` : ""}
    </div></section>`;
    if (I && (I.warns || []).length && kind !== "diet") h += `<section class="note"><b>حواست باشد</b><ul class="plain">${I.warns.map(w => `<li>${esc(w)}</li>`).join("")}</ul></section>`;
    if (kind !== "diet") {
      if (I && (I.week || []).length) h += `<section class="card"><h2>هفته</h2><table class="gtbl"><tr><th>روز</th><th>باشگاه</th><th>ساعت</th></tr>${I.week.map(x => `<tr><td>${esc(x.d)}</td><td>${esc(x.w || "استراحت")}</td><td>${esc(faT(x.t || ""))}</td></tr>`).join("")}</table></section>`;
      if (G.trainText) h += box("متن برنامه‌ی تمرینی", pre(G.trainText), kind === "workout");
      h += `<section class="card"><h2>تمرین‌های هفته</h2>${Object.entries(p.workouts || {}).map(([wk, w]) => `<details class="gdet2"><summary>${esc(w.label || w.name || wk)}</summary><ul class="ex">${exList(p, wk, w).map(e => `<li><div class="exrow"><div>${e.g ? `<span class="grp">${esc(e.g)}</span>` : ""}<span class="name">${esc(e.n)}</span> <span class="reps">${esc(faT(e.r))}</span>${e.d ? ` <span class="drop">دراپ‌ست</span>` : ""}${e.how ? `<div class="how">${esc(e.how)}</div>` : ""}</div></div></li>`).join("")}</ul></details>`).join("") || `<p class="sub">تمرینی ثبت نشده.</p>`}</section>`;
    }
    if (kind !== "workout") {
      if (G.kcal) h += `<section class="card"><div class="lv"><span>کالری روزانه‌ی رژیم</span><b class="num">${fa(G.kcal)}</b></div></section>`;
      if (G.dietText) h += box("متن رژیم غذایی", pre(G.dietText), kind === "diet");
      const cats = [...new Set(Object.values(r.days).flatMap(D => D.steps.filter(x => x.kind === "meal").map(x => x.t)))];
      const meals = []; for (const D of [...Array(7).keys()].map(i => gymDay(G, addDays(today(), i), null))) for (const st of D.steps) if (st.kind === "meal" && !meals.some(m => m.t === st.t)) meals.push(st);
      if (meals.length) h += `<section class="card"><h2>منوهای هر وعده</h2>${meals.map(m => `<details class="gdet2"><summary>${m.h ? faT(m.h) + " · " : ""}${esc(m.t)} <small>${fa(m.menus.length)} منو</small></summary><ul class="plain gmenu">${m.menus.map(x => `<li><b>${esc(x[0])}</b><span>${esc(x[1])}</span></li>`).join("")}</ul></details>`).join("")}</section>`;
      if (G.supps.length) h += `<section class="card"><h2>مکمل‌ها</h2><ul class="plain gmenu">${G.supps.filter(z => z && z.name).map(z => `<li><b>${esc(z.name)}${z.dose ? " · " + esc(z.dose) : ""}</b><span>${esc(SUPP_WHEN[z.when] || z.when || "")} · ${esc(SUPP_DAYS[z.days] || "هر روز")}${z.note ? " · " + esc(z.note) : ""}</span></li>`).join("")}</ul></section>`;
    }
    if (I && (I.rules || []).length) h += `<section class="card"><h2>قانون‌ها</h2>${I.rules.map(([tt, items], i) => `<details class="gdet2"${i ? "" : " open"}><summary>${esc(tt)}</summary><ul class="plain">${(items || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>`).join("")}</section>`;
    if (p.infoHtml && !kind) h += `<section class="card ghtml">${clean(p.infoHtml)}</section>`;
    return h + `</div>`;
  }
  // «امروز نمی‌رسم بروم باشگاه»: the day becomes rest (with the reason) and the session goes to another date
  function skip() {
    const d = view, g = rec(d), D = dayOf(d), G = R().gym, p = G.plan, ws = D.steps.find(x => x.kind === "workout");
    const days = [1, 2, 3, 4, 5, 6, 7].map(i => { const iso = addDays(d, i); return { iso, ...futureDay(G, iso, R().log[iso]) }; }), first = days.find(x => !x.train && !x.taken);
    ctx.sheet(`<h3>${d === today() ? "امروز" : "این روز"} باشگاه نمی‌روم</h3><p class="hint">جلسه${ws && ws.wname ? ` («${esc(ws.wname)}»)` : ""} می‌رود برای یک روز دیگر و این روز استراحت می‌شود.</p>
      <label>چرا؟</label><div class="seg rep gsk">${SKIP_REASONS.map((x, i) => `<label><input type="radio" name="r" value="${x}"${i ? "" : " checked"}><span>${x}</span></label>`).join("")}</div>
      <label>شرح (اختیاری)</label><textarea name="note" rows="2" placeholder="مثلاً سرما خوردم، جلسه‌ی کاری تا دیروقت…"></textarea>
      <label>جلسه برود برای</label><select name="to">${days.map(x => `<option value="${x.iso}"${x.taken ? " disabled" : ""}${first && x.iso === first.iso ? " selected" : ""}>${weekday(x.iso)} ${faDay(x.iso)}${x.taken ? "، یک جلسه‌ی دیگر قبلاً آمده" : x.train ? "، روز تمرین (دو جلسه می‌شود)" : "، روز استراحت"}</option>`).join("")}<option value=""${first ? "" : " selected"}>جابه‌جا نکن؛ این جلسه را رد کن</option></select>`, f => {
      const to = f.get("to") || null, reason = String(f.get("r") || "دیگر"), now = Date.now();
      g.skip = { reason, note: String(f.get("note") || "").slice(0, 500), to, prevDay: g.day ?? null, at: now };
      if (!p.byDay && (p.dayKeys || []).some(x => x[0] === "rest")) g.day = "rest";
      if (to) { const t2 = rec(to); t2.moved = { from: d, reason, prevDay: t2.day ?? null }; t2.day = D.key; t2._t = now; }
      g._t = now; ctx.toast(to ? "ثبت شد؛ جلسه رفت به " + weekday(to) + " " + faDay(to) : "ثبت شد؛ استراحت");
    });
  }
  function unskip() {
    const d = view, g = rec(d); if (!g.skip) return; const t2 = g.skip.to && R().log[g.skip.to];
    if (t2 && t2.moved && t2.moved.from === d) { if (t2.moved.prevDay == null) delete t2.day; else t2.day = t2.moved.prevDay; delete t2.moved; t2._t = Date.now(); }
    if (g.skip.prevDay == null) delete g.day; else g.day = g.skip.prevDay; delete g.skip; g._t = Date.now(); ctx.save(); ctx.render(); ctx.toast("برگشت؛ روز باشگاه است");
  }

  // «دیروز همه را انجام دادم» (owner 2026-12-07): every step of a day ticked at once, then mirrored like hand ticks
  function tickAll(d) {
    const D = dayOf(d); if (!D) return 0; const g = rec(d); let n = 0;
    for (const s of D.steps) { if (isDone(s, g)) continue; n++;
      if (s.kind === "water") g.water = Math.max(g.water || 0, s.water || 0);
      else if (s.kind === "workout" && s.ex && s.ex.length) s.ex.forEach(e => { g.ex[e.id] = true; });
      else g.done[s.id] = true; }
    g._t = Date.now(); mirror(d); return n;
  }
  // the routine's ticks also fill «رژیم», «ورزش» and «آب» of the same day (plans from «روتین من»)
  function mirror(d) {
    const S = ctx.S, B = S.body, D = dayOf(d), g = R().log[d]; if (!D || !g) return;
    const dp = B.diet.plans.find(x => x.src === "gym");
    if (dp) { const r = B.diet.days[d] || { done: [] }, supp = (dp.groups.find(x => x.name === "مکمل‌ها") || { items: [] }).items.map(i => i.id);
      const meals = D.steps.filter(isMeal).filter(s => isDone(s, g)).map(s => s.t);
      r.done = [...r.done.filter(id => supp.includes(id)), ...dp.groups.filter(x => meals.some(m => x.name === m || x.name.startsWith(m + " · "))).flatMap(x => x.items.map(i => i.id))];
      if (r.done.length) B.diet.days[d] = r; else delete B.diet.days[d]; }
    const wp = B.workout.plans.find(x => x.src === "gym"), ws = D.steps.find(s => s.kind === "workout" && s.ex);
    if (wp && ws) { const gi = wp.groups.findIndex(x => x.name === ws.t);
      if (gi >= 0) { const txt = e => [e.g ? e.g + ": " : "", e.n, e.r ? " " + e.r : "", e.d ? " · " + e.d : ""].join(""), on = ws.ex.filter(e => g.ex[e.id]).map(txt);
        const done = wp.groups[gi].items.filter(i => on.includes(i.t)).map(i => i.id);
        if (done.length) B.workout.days[d] = { plan: wp.id, day: gi, done }; else if (B.workout.days[d] && B.workout.days[d].plan === wp.id) delete B.workout.days[d]; } }
    if (D.steps.some(s => s.kind === "water")) { const P = S.parts || (S.parts = {}), W = P["body.water"] || (P["body.water"] = { days: {} }); W.days = W.days || {}; if (g.water) W.days[d] = g.water; else delete W.days[d]; }
  }

  // ---- editing ----
  const stepForm = s => `<h3>${s ? "ویرایش قدم" : "قدم تازه"}</h3><label>چه کاری؟</label><input name="t" required autocomplete="off" value="${s ? esc(s.t) : ""}">
    <label>ساعت</label><input name="h" type="time" value="${s ? s.h : ""}"><label>توضیح (اختیاری)</label><input name="detail" autocomplete="off" value="${s ? esc(s.detail) : ""}">
    ${s ? "" : `<label>نوع</label><select name="kind"><option value="step">کار</option><option value="meal">وعده‌ی غذا</option><option value="workout">تمرین</option><option value="water">آب</option></select>`}
    ${s && s.kind === "workout" || !s ? `<label>حرکت‌ها (هر خط یکی: نام، بعد تعداد مثل ۴×۱۲)</label><textarea name="ex" rows="5">${s && s.ex ? esc(s.ex.map(e => e.n + (e.r ? " " + e.r : "")).join("\n")) : ""}</textarea>` : ""}
    ${s && s.kind === "meal" || !s ? `<label>منوها (هر خط یکی؛ «نام: مقدارها»)</label><textarea name="menus" rows="4">${s && s.menus ? esc(s.menus.map(m => m[0] + (m[1] ? ": " + m[1] : "")).join("\n")) : ""}</textarea>` : ""}
    <label class="ckl"><input type="checkbox" name="all"> برای همه‌ی روزهای هفته</label>
    ${s ? `<button type="button" class="add danger" data-rdel="${s.id}">حذف این قدم</button>` : ""}`;
  const readEx = (txt, old = []) => String(txt || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => { const m = en(l).match(/^(.*?)\s+(\d+\s*[×xX*]\s*[\d\-–]+.*|\d+\s*(?:دقیقه|ثانیه|ست).*)$/); const n = (m ? m[1] : l).trim(), r = m ? m[2].trim() : "";
    const o = old.find(e => e.n === n); return { id: o ? o.id : uid(), n, r, d: o ? o.d : "", g: o ? o.g : "" }; });
  const readMenus = txt => String(txt || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => { const i = l.search(/[:：]/); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, ""]; });
  function edit(id) {
    if (R().gym) { // a step of «روتین من»: this app keeps its own time / text / note on top (they survive every refresh)
      const st = dayOf(view).steps.find(x => x.id === id); if (!st) return;
      const ext = Object.values(R().extra || {}).some(L => L.some(x => x.id === id));
      ctx.sheet(`<h3>ویرایش قدم</h3><label>چه کاری؟</label><input name="t" required value="${esc(st.t)}"><label>ساعت</label><input name="h" type="time" value="${st.h || ""}"><label>توضیح</label><input name="detail" value="${esc(st.detail)}">
        <p class="hint">برای همه‌ی روزهایی که این قدم را دارند.</p><button type="button" class="add danger" data-rdel="${st.id}">حذف این قدم</button>`, f => {
        const ch = { h: f.get("h") || "", t: String(f.get("t")).trim(), detail: String(f.get("detail") || "").trim() };
        if (ext) for (const L of Object.values(R().extra)) for (const x of L) { if (x.id === id) Object.assign(x, ch); }
        else (R().over = R().over || {})[id] = { ...(R().over[id] || {}), ...ch };
        ctx.save(); ctx.render(); });
      return;
    }
    const wd = wdOf(view), s = R().days[wd].steps.find(x => x.id === id); if (!s) return;
    ctx.sheet(stepForm(s), f => {
      const ch = { h: f.get("h") || "", t: String(f.get("t")).trim(), detail: String(f.get("detail") || "").trim() };
      const targets = f.get("all") ? R().days.flatMap(D => D.steps.filter(x => x.id === id || (x.t === s.t && x.kind === s.kind))) : [s];
      for (const x of targets) { Object.assign(x, ch); if (x.kind === "workout" && f.has("ex")) x.ex = readEx(f.get("ex"), x.ex || []); if (x.kind === "meal" && f.has("menus")) x.menus = readMenus(f.get("menus")); }
      ctx.save(); ctx.render(); });
  }
  function add() {
    const wd = wdOf(view);
    if (R().gym) { ctx.sheet(stepForm(null), f => {
      const kind = f.get("kind") || "step", st = { id: uid(), h: f.get("h") || "", t: String(f.get("t")).trim(), detail: String(f.get("detail") || "").trim(), kind,
        ex: kind === "workout" ? readEx(f.get("ex")) : null, menus: kind === "meal" ? readMenus(f.get("menus")) : null, water: kind === "water" ? 8 : 0 };
      const E = R().extra = R().extra || {}; for (const i of f.get("all") ? [0, 1, 2, 3, 4, 5, 6] : [wd]) (E[i] = E[i] || []).push({ ...st, ex: st.ex && st.ex.map(e => ({ ...e })) });
      ctx.save(); ctx.render(); }); return; }
    ctx.sheet(stepForm(null), f => {
      const kind = f.get("kind") || "step", base = { h: f.get("h") || "", t: String(f.get("t")).trim(), detail: String(f.get("detail") || "").trim(), kind,
        ex: kind === "workout" ? readEx(f.get("ex")) : null, menus: kind === "meal" ? readMenus(f.get("menus")) : null, water: kind === "water" ? 8 : 0 };
      const id = uid(); for (const i of f.get("all") ? [0, 1, 2, 3, 4, 5, 6] : [wd]) R().days[i].steps.push({ ...base, id, ex: base.ex && base.ex.map(e => ({ ...e })) });
      ctx.save(); ctx.render(); });
  }
  function copy() {
    const wd = wdOf(view);
    ctx.sheet(`<h3>کپی «${esc(WDN[wd])}» به:</h3>${[6, 0, 1, 2, 3, 4, 5].filter(i => i !== wd).map(i => `<label class="ckl"><input type="checkbox" name="d${i}"> ${WDN[i]}</label>`).join("")}<p class="hint">قدم‌های آن روزها با این روز عوض می‌شود.</p>`, f => {
      const src = R().days[wd]; for (let i = 0; i < 7; i++) if (f.get("d" + i)) R().days[i] = { label: src.label, steps: JSON.parse(JSON.stringify(src.steps)) };
      ctx.save(); ctx.render(); ctx.toast("کپی شد"); });
  }
  function gym() {
    ctx.sheet(`<h3>آوردن از «روتین من»</h3><p class="hint">با همان نام کاربری و رمز «روتین من» وارد شو. فقط برنامه‌ی فعالت یک بار خوانده می‌شود؛ رمز جایی نگه داشته نمی‌شود.${R() ? " روتین فعلی این‌جا با آن عوض می‌شود (تیک‌های روزها می‌مانند)." : ""}</p>
      <label>نام کاربری</label><input name="u" dir="ltr" autocomplete="username" autocapitalize="off" required><label>رمز</label><input name="p" type="password" dir="ltr" autocomplete="current-password" required>`, f => { load(String(f.get("u")), String(f.get("p"))); });
  }
  async function load(u, p) {
    ctx.toast("در حال خواندن «روتین من»…");
    try {
      const r = await fetch(GYM + "login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ u, p }) });
      if (r.status === 401) return ctx.toast("نام کاربری یا رمز درست نیست"); if (r.status === 429) return ctx.toast("چند بار اشتباه شد؛ ربع ساعت دیگر"); if (!r.ok) throw 0;
      const { token } = await r.json(), H = { Authorization: "Bearer " + token };
      const d = await (await fetch(GYM + "data", { headers: H })).json();
      // read once and sign out (owner 2026-12-05: «به این برنامه میدم نه به روتین من»): from here the program is this app's own
      fetch(GYM + "logout", { method: "POST", headers: H }).catch(() => {});
      const x = fromGym(d.data); if (!x) return ctx.toast("در «روتین من» هنوز برنامه‌ای نیست");
      const o = R() || {};
      ctx.S.routine = { ...x, src: "gym", at: Date.now(), log: mergeDays(o.log || {}, d.data.days), over: o.over || {}, extra: o.extra || {} }; view = today();
      const more = spreadGym(ctx.S, d.data, x);
      own(); ctx.save(); ctx.render(); ctx.toast("روتین آمد" + (more.length ? "؛ تنظیم شد: " + more.join("، ") : ": " + x.title));
    } catch { ctx.toast("به سرور «روتین من» وصل نشد؛ دوباره امتحان کن"); }
  }
  // the program belongs to this app now (owner 2026-12-05: «حتماً نیاز نیست همه چی تو روتین من باشه… به این برنامه میدم نه
  // به روتین من»): «روتین من» is not read again; an old link is closed once, and the names lose «روتین من»
  function own() {
    const k = tok(); if (k) { fetch(GYM + "logout", { method: "POST", headers: { Authorization: "Bearer " + k } }).catch(() => {}); try { localStorage.removeItem(TK); } catch {} }
    const r = R(); if (!r || r.own) return false;
    r.own = true; if (r.title === "روتین من") r.title = "روتین روزانه";
    for (const K of [ctx.S.body.diet, ctx.S.body.workout]) for (const p of (K && K.plans) || []) if (p.src === "gym") {
      p.title = String(p.title).replace(/رژیم «روتین من»/, "رژیم من").replace(/تمرین «روتین من»/, "تمرین من"); if (p.coach === "روتین من") p.coach = ""; }
    ctx.save(); return true;
  }
  function refresh() { own(); return false; }
  // (old) read «روتین من» again; no longer called
  let busy = false;
  async function pull(force) {
    const r = R(), k = tok(); if (!k || !r || r.src !== "gym" || busy || (!force && Date.now() - (r.at || 0) < 15 * 60e3)) return false;
    busy = true;
    try {
      const res = await fetch(GYM + "data", { headers: { Authorization: "Bearer " + k } });
      if (res.status === 401) { try { localStorage.removeItem(TK); } catch {} ctx.toast("اتصال به «روتین من» تمام شد؛ یک بار دوباره وارد شو"); ctx.render(); return false; }
      if (!res.ok) return false;
      const d = await res.json(), x = fromGym(d.data); if (!x) return false;
      const before = JSON.stringify(R().gym || R().days) + JSON.stringify(d.data.days || {}).length, o = R();
      ctx.S.routine = { ...x, src: "gym", at: Date.now(), log: mergeDays(o.log || {}, d.data.days), over: o.over || {}, extra: o.extra || {} };
      spreadGym(ctx.S, d.data, x); ctx.save();
      if (JSON.stringify(x.gym) + JSON.stringify(d.data.days || {}).length !== before) { ctx.render(); if (force) ctx.toast("«روتین من» به‌روز شد"); } else if (force) ctx.toast("«روتین من» تغییری نداشت");
      return true;
    } catch { return false; } finally { busy = false; }
  }
  function unlink() { const k = tok(); if (k) fetch(GYM + "logout", { method: "POST", headers: { Authorization: "Bearer " + k } }).catch(() => {}); try { localStorage.removeItem(TK); } catch {} ctx.toast("اتصال به «روتین من» قطع شد"); ctx.render(); }
  function blank() {
    const sl = ctx.S.body.sleep, b = (t, h, kind = "step", extra = {}) => ({ id: uid(), h, t, detail: "", kind, ex: null, menus: null, water: 0, ...extra });
    ctx.S.routine = { title: "روتین روزانه", src: "own", at: Date.now(), log: {}, days: [0, 1, 2, 3, 4, 5, 6].map(wd => ({ label: WDN[wd], steps: [
      b("بیدار شدن", sl.wake || "07:00"), b("صبحانه", "08:00", "meal"), b("ناهار", "13:30", "meal"), b("آب", "", "water", { water: 8 }), b("شام", "20:00", "meal"), b("خواب", sl.bed || "23:30")] })) };
    view = today(); ctx.save(); ctx.render(); ctx.toast("یک روتین ساده ساخته شد؛ هر قدم را با ⋯ عوض کن");
  }

  function click(t) {
    const a = t.closest("[data-rt],[data-rday],[data-rkey],[data-rsupp],[data-rtick],[data-rex],[data-rmenu],[data-rwater],[data-redit],[data-rdel]"); if (!a) return false;
    const D = a.dataset;
    if (D.rt === "gym") gym(); else if (D.rt === "blank") blank(); else if (D.rt === "add") add(); else if (D.rt === "copy") copy();
    else if (D.rt === "drop") { if (confirm("روتین پاک شود؟")) { ctx.S.routine = null; ctx.save(); ctx.render(); } }
    else if (D.rday) { view = D.rday; ctx.render(); }
    else if (D.rt === "sync") refresh(true);
    else if (D.rt === "info") { info = true; ctx.render(); scrollTo(0, 0); }
    else if (D.rt === "infoback") { info = false; ctx.render(); scrollTo(0, 0); }
    else if (D.rt === "skip") skip();
    else if (D.rt === "unskip") unskip();
    else if (D.rkey != null && D.rkey !== undefined && a.dataset.rkey !== undefined) { const g = rec(view); g.day = a.dataset.rkey; g._t = Date.now(); mirror(view); ctx.save(); ctx.render(); }
    else if (D.rt === "unlink") unlink();
    else if (D.rt === "plans") { classic = true; ctx.render(); scrollTo(0, 0); }
    else if (D.rt === "reset") { const g = rec(view); g.done = {}; g.menu = {}; g.ex = {}; g.water = 0; g._t = Date.now(); mirror(view); ctx.save(); ctx.render(); }
    else if (D.rsupp) { const B = ctx.S.body, r = B.diet.days[view] || (B.diet.days[view] = { done: [] }); r.done = r.done.includes(D.rsupp) ? r.done.filter(x => x !== D.rsupp) : [...r.done, D.rsupp]; ctx.save(); ctx.render(); }
    else if (D.redit) edit(D.redit);
    else if (D.rdel && R().gym) { if (confirm("این قدم حذف شود؟")) { const id = D.rdel; let ext = false; for (const k of Object.keys(R().extra || {})) { const L = R().extra[k], n = L.length; R().extra[k] = L.filter(x => x.id !== id); ext ||= n !== R().extra[k].length; }
      if (!ext) (R().over = R().over || {})[id] = { ...(R().over[id] || {}), hidden: true }; ctx.closeSheet(); ctx.save(); ctx.render(); } }
    else if (D.rdel) { if (confirm("این قدم حذف شود؟")) { const D2 = R().days[wdOf(view)]; D2.steps = D2.steps.filter(x => x.id !== D.rdel); ctx.closeSheet(); ctx.save(); ctx.render(); } }
    else {
      const g = rec(view), steps = dayOf(view).steps, live = view === today(), before = steps.filter(s => isDone(s, g)).length;
      if (D.rtick) { const s = steps.find(x => x.id === D.rtick), was = isDone(s, g);
        if (s.kind === "water") g.water = was ? 0 : s.water; else if (s.kind === "workout" && s.ex && s.ex.length) s.ex.forEach(e => g.ex[e.id] = !was); else g.done[s.id] = !was;
        if (live) ctx.gain(was ? -(s.kind === "workout" ? 20 : 3) : s.kind === "workout" ? 20 : 3, "body"); }
      else if (D.rex) { g.ex[D.e] = !g.ex[D.e]; if (live) ctx.gain(g.ex[D.e] ? 1 : -1, "body"); }
      else if (D.rmenu) { const i = +D.i; if (g.menu[D.rmenu] === i) { delete g.menu[D.rmenu]; g.done[D.rmenu] = false; } else { g.menu[D.rmenu] = i; g.done[D.rmenu] = true; } }
      else if (D.rwater) { const n = +D.rwater; g.water = g.water === n ? n - 1 : n; }
      const after = steps.filter(s => isDone(s, g)).length;
      if (live && after === steps.length && before < steps.length) { ctx.gain(30, "body"); ctx.toast("روتین امروز کامل شد: ۳۰+ امتیاز"); }
      g._t = Date.now(); mirror(view); ctx.save(); ctx.render();
    }
    return true;
  }
  return { fromFile, card, page, has, meals, exercises, plans: () => { classic = true; }, refresh, linked: () => !!tok(), classic: () => classic, click, stepsOn, tickAll, open: d => { view = d || today(); } };
}
