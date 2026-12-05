// «روتین روزانه» (owner 2026-12-05: «لئون جیم … می‌خوام اون هم داخل این سیستم باشه ولی گسترده‌تر»): the day's timed steps
// (waking, meals with their menus, the gym session with every exercise, water, sleep) inside «بدن». It can be brought in once
// from «روتین من» (the owner's gym app on api.leongold.net: sign in, read the active plan, sign out; the password is never
// kept) or built here by hand; every step's time and text stays editable. The week is seven templates, one per weekday.
// Data: S.routine = { title, src, at, days: [7 × {label, steps:[step]}] (index = Date.getDay()), log: {date: {done, ex, menu, water}} }
// step: { id, h: "HH:MM" | "", t, detail, kind: step|meal|workout|water, ex: [{n, r, d, g}], menus: [[name, text]], water }
import { today, addDays, faDay, faFull, weekday } from "./jdate.js?v=45";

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
  const isTrain = k => p.byDay ? (p.byDay[k] || []).some(s => s.workout) : k !== "rest";
  const stepsOf = (k, wd) => { if (p.byDay) return p.byDay[k] || []; const tr = isTrain(k), friRest = wd === 5 && !tr;
    return (p.steps || []).filter(s => (!s.on || (s.on === "train") === tr) && (!s.when || (s.when === "friRest") === friRest)); };
  const menus = cat => { const m = data.diet && data.diet.menus && data.diet.menus[cat]; return (m && m.length ? m : (p.menus && p.menus[cat])) || []; };
  const label = k => { const d = (p.dayKeys || []).find(x => String(x[0]) === String(k)); return d ? d[1] + (d[2] ? " · " + d[2] : "") : ""; };
  const days = [0, 1, 2, 3, 4, 5, 6].map(wd => {
    const k = String((p.week || [])[wd] ?? "rest");
    return { label: label(k) || WDN[wd], steps: stepsOf(k, wd).map(s => {
      const w = s.workout ? (p.workouts || {})[s.workout === true ? k : s.workout] : null;
      const t = w ? String(s.t || "").replace("{name}", w.name || "").replace("{ord}", ORD[+k] || k) : String(s.t || "");
      const ex = w ? [{ n: "گرم کردن", r: w.warm || "" }, ...(w.ex || []), { n: "سرد کردن", r: w.cool || "" }]
        .flatMap(e => e.g ? (e.items || []).map(x => ({ n: x.n, r: x.r || "", d: x.d || "", g: e.g })) : [{ n: e.n, r: e.r || "", d: e.d || "" }]).map(e => ({ id: uid(), ...e })) : null;
      return { id: String(s.id || uid()), h: hhmm(s.h), t: t.trim(), detail: String(s.detail || ""), kind: w ? "workout" : s.menu ? "meal" : s.water ? "water" : "step",
        ex, menus: s.menu ? menus(s.menu).map(m => [String(m[0]), String(m[1] || "")]) : null, water: s.water ? (typeof s.water === "number" ? s.water : p.water || 8) : 0 };
    }) };
  });
  return { title: String(p.title || "روتین من"), sub: String(p.subtitle || ""), days };
}

// the rest of «روتین من» into the other parts (owner 2026-12-05: «وقتی برنامه رو از روتین من می‌گیره باید هر بخش رو تنظیم کنه:
// رژیم، ورزش، آب، بادی»): the meals (+ supplements) become the «رژیم» plan, each workout a day of the «ورزش» plan, the water
// step the daily water goal, the wake/sleep steps the sleep targets, the profile (height, age, goal weight) and every body
// measurement «آنالیز بدن» tests and «وزن» entries. Plans brought in before are updated in place (ticks are kept).
const SUPP_WHEN = { wake: "ناشتا بعد از بیدار شدن", breakfast: "با صبحانه", pre: "قبل از تمرین", post: "بعد از تمرین", lunch: "با ناهار", snack: "با میان‌وعده‌ی عصر", dinner: "با شام", bed: "قبل از خواب" };
const SUPP_DAYS = { train: "روزهای تمرین", rest: "روزهای استراحت" };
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
  if (wake) B.sleep.wake = wake; if (bed) B.sleep.bed = bed; if (wake || bed) out.push("خواب " + faT(B.sleep.bed) + " تا " + faT(B.sleep.wake));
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
  const dayOf = d => R() && R().days ? R().days[wdOf(d)] : null;
  const rec = d => (R().log[d] = R().log[d] || { done: {}, ex: {}, menu: {}, water: 0 });
  const isDone = (s, r) => !r ? false : s.kind === "water" ? r.water >= s.water : s.kind === "workout" && s.ex && s.ex.length ? s.ex.every(e => r.ex[e.id]) : !!r.done[s.id];
  // a date's steps, for the home timeline, the reminders and the planner
  function stepsOn(d) {
    const D = dayOf(d); if (!D) return [];
    const r = R().log[d];
    return D.steps.map(s => ({ id: "r:" + s.id, rid: s.id, t: s.t, time: s.h, k: "body", kind: s.kind, ok: isDone(s, r), dur: s.kind === "workout" ? Math.max(45, Math.min(120, (s.ex || []).length * 6)) : s.kind === "meal" || isMeal(s) ? 30 : 15 }));
  }

  // ---- the card on «بدن» ----
  function card() {
    classic = false;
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
  let pageKind = "", classic = false;
  function page(kind = "") {
    const r = R(), t = today();
    if (!r) return `<button class="back" data-act="back-body">→ بدن</button><h2>روتین روزانه</h2>
      <section class="card"><p>همه‌ی کارهای ثابت روزت با ساعت: بیدار شدن، وعده‌ها و منوی هر کدام، باشگاه با تک‌تک حرکت‌ها، آب و خواب. هر روز تیک می‌خورند، روی خانه سر ساعتشان می‌نشینند و یادآور گوشی برایشان می‌آید.</p>
        <button class="btn wide" data-rt="gym">آوردن از «روتین من»</button><button class="add" data-rt="blank">خودم از صفر می‌سازم</button></section>`;
    pageKind = kind;
    if (!view || view < addDays(t, -60)) view = t;
    const d = view, D = dayOf(d), g = rec(d), wd = wdOf(d), sat = addDays(d, -((wd + 1) % 7)), wk = Array.from({ length: 7 }, (_, i) => addDays(sat, i));
    const steps = D.steps.filter(pick(kind)).slice().sort((a, b) => (a.h || "99").localeCompare(b.h || "99")), done = steps.filter(s => isDone(s, g)).length;
    const isT = d === t, thisDay = isT ? "امروز" : "این روز";
    const ticked = x => { const q = R().log[x]; return !!q && (Object.values(q.done || {}).some(Boolean) || Object.values(q.ex || {}).some(Boolean) || Object.keys(q.menu || {}).length > 0 || q.water > 0); };
    const title = kind === "diet" ? "رژیم" : kind === "workout" ? "ورزش" : r.title;
    const supp = kind === "diet" ? suppHTML(d) : "";
    return `<div class="gymv"><button class="back" data-act="back-body">→ بدن</button>
      <header><h1>${esc(title)}</h1>${kind ? `<p class="sub">${esc(r.title)} · از «روتین من»</p>` : r.sub ? `<p class="sub">${esc(r.sub)}</p>` : ""}
        <p class="sub">${faFull(d)}، ${weekday(d)}${isT ? "، امروز" : ` · <button class="reset" data-rday="${t}" type="button">برگشت به امروز</button>`}</p></header>
      <div class="wk"><button class="iconbtn" data-rday="${addDays(d, -7)}" type="button" aria-label="هفته قبل">${ARR("m9 6 6 6-6 6")}</button>
        <div class="wkdays" role="group" aria-label="روزهای هفته">${wk.map(x => `<button type="button" data-rday="${x}" aria-pressed="${x === d}" class="${x === t ? "today" : ""}" aria-label="${weekday(x)} ${faDay(x)}"><small>${"یدسچپجش"[wdOf(x)]}</small><b>${faDay(x).split(" ")[0]}</b><i class="dot${ticked(x) ? "" : " none"}"></i></button>`).join("")}</div>
        <button class="iconbtn" data-rday="${addDays(d, 7)}" type="button" aria-label="هفته بعد">${ARR("m15 6-6 6 6 6")}</button></div>
      <div><div class="sub" style="font-size:.8rem;margin-bottom:4px">برنامه ${thisDay}:</div><div class="gdays"><button type="button" aria-pressed="true">${esc(D.label)}</button></div></div>
      <div class="gbar"><div class="progress" aria-hidden="true"><i style="width:${steps.length ? done / steps.length * 100 : 0}%"></i></div><span class="count">${fa(done)} از ${fa(steps.length)} انجام شد</span><button class="reset" data-rt="reset" type="button">شروع دوباره ${thisDay}</button></div>
      <div class="timeline">${steps.map(s => stepHTML(s, g)).join("") || `<div class="step"><span></span><div class="detail">${kind === "workout" ? thisDay + " روز استراحت است." : "این روز قدمی ندارد."}</div></div>`}</div>
      ${supp}
      <p class="sub">تیک‌های هر روز جدا ذخیره می‌شوند${kind ? " و با «روتین روزانه» یکی‌اند" : ""}. روزهای قبل و بعد را از نوار تاریخ بالا ببین.</p>
      ${kind ? `<div class="two"><button class="add" data-sub="routine">کل روتین روزانه ›</button><button class="add" data-rt="plans">برنامه‌ها و PDF ›</button></div>` : `<button class="add" data-rt="add">+ قدم تازه برای ${esc(WDN[wd])}</button>
      <div class="two"><button class="add" data-rt="copy">کپی این روز به روزهای دیگر</button><button class="add" data-rt="gym">${r.src === "gym" ? "دوباره آوردن از «روتین من»" : "آوردن از «روتین من»"}</button></div>
      ${r.src === "gym" ? tok() ? `<p class="sub">وصل به «روتین من» · هر بار که اپ باز شود خودش به‌روز می‌شود.</p><div class="two"><button class="add" data-rt="sync">الان به‌روز کن</button><button class="add" data-rt="unlink">قطع اتصال</button></div>` : `<p class="sub">به «روتین من» وصل نیست؛ با «دوباره آوردن» وصل شو تا خودش به‌روز شود.</p>` : ""}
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
      <div class="title">${s.h ? `<span class="hour">${faT(s.h)}</span>` : ""}${esc(s.t)}<button class="qe" data-redit="${s.id}" aria-label="ویرایش" type="button">⋯</button></div>${s.detail ? `<div class="detail">${esc(s.detail)}</div>` : ""}`;
    if (s.menus && s.menus.length) { const sel = g.menu[s.id];
      h += `<div class="chips">${s.menus.map((m, i) => `<button type="button" class="chip" data-rmenu="${s.id}" data-i="${i}" aria-pressed="${sel === i}">${esc(m[0])}</button>`).join("")}</div>`
        + (sel != null && s.menus[sel] ? `<div class="menu-detail">${esc(s.menus[sel][1])}</div>` : `<div class="detail">یک منو را انتخاب کن تا مقدارهایش را ببینی.</div>`); }
    if (s.kind === "workout" && s.ex) {
      const n = s.ex.filter(e => g.ex[e.id]).length, one = e => `<div class="exrow${g.ex[e.id] ? " exdone" : ""}"><button type="button" class="extick" data-rex="${s.id}" data-e="${e.id}" aria-label="انجام شد: ${esc(e.n)}">${g.ex[e.id] ? "✓" : ""}</button><div><span class="name">${esc(e.n)}</span> <span class="reps">${esc(faT(e.r))}</span>${e.d ? ` <span class="drop">دراپ‌ست</span>` : ""}</div></div>`;
      const L = []; for (const e of s.ex) { const last = L[L.length - 1]; if (e.g && last && last.g === e.g) last.items.push(e); else L.push(e.g ? { g: e.g, items: [e] } : e); }
      h += `<div class="detail">${fa(n)} از ${fa(s.ex.length)} حرکت انجام شد</div><ul class="ex">${L.map(e => e.items ? `<li><span class="grp">${esc(e.g)}</span><div class="pair">${e.items.map(one).join("")}</div></li>` : `<li>${one(e)}</li>`).join("")}</ul>`;
    }
    if (s.kind === "water") h += `<div class="water">${Array.from({ length: s.water }, (_, i) => `<button type="button" class="${i < g.water ? "full" : ""}" data-rwater="${i + 1}" aria-label="لیوان ${fa(i + 1)}"></button>`).join("")}</div>`;
    return h + `</div></div>`;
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
    const wd = wdOf(view), s = R().days[wd].steps.find(x => x.id === id); if (!s) return;
    ctx.sheet(stepForm(s), f => {
      const ch = { h: f.get("h") || "", t: String(f.get("t")).trim(), detail: String(f.get("detail") || "").trim() };
      const targets = f.get("all") ? R().days.flatMap(D => D.steps.filter(x => x.id === id || (x.t === s.t && x.kind === s.kind))) : [s];
      for (const x of targets) { Object.assign(x, ch); if (x.kind === "workout" && f.has("ex")) x.ex = readEx(f.get("ex"), x.ex || []); if (x.kind === "meal" && f.has("menus")) x.menus = readMenus(f.get("menus")); }
      ctx.save(); ctx.render(); });
  }
  function add() {
    const wd = wdOf(view);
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
      // stay linked (owner 2026-12-05: «زمان باشگاه و این‌ها رو هم تو تقویم باید بیاد از همون روتین من»): the session token
      // (not the password) stays on this device only, and the plan is read again whenever the app opens
      try { localStorage.setItem(TK, token); } catch {}
      const x = fromGym(d.data); if (!x) return ctx.toast("در «روتین من» هنوز برنامه‌ای نیست");
      const log = R() ? R().log : {};
      ctx.S.routine = { ...x, src: "gym", at: Date.now(), log }; view = today();
      const more = spreadGym(ctx.S, d.data, x);
      ctx.save(); ctx.render(); ctx.toast("روتین آمد" + (more.length ? "؛ تنظیم شد: " + more.join("، ") : ": " + x.title));
    } catch { ctx.toast("به سرور «روتین من» وصل نشد؛ دوباره امتحان کن"); }
  }
  // read «روتین من» again (at most every 15 minutes) and apply it everywhere; silent unless it changed
  let busy = false;
  async function refresh(force) {
    const r = R(), k = tok(); if (!k || !r || r.src !== "gym" || busy || (!force && Date.now() - (r.at || 0) < 15 * 60e3)) return false;
    busy = true;
    try {
      const res = await fetch(GYM + "data", { headers: { Authorization: "Bearer " + k } });
      if (res.status === 401) { try { localStorage.removeItem(TK); } catch {} ctx.toast("اتصال به «روتین من» تمام شد؛ یک بار دوباره وارد شو"); ctx.render(); return false; }
      if (!res.ok) return false;
      const d = await res.json(), x = fromGym(d.data); if (!x) return false;
      const before = JSON.stringify(R().days);
      ctx.S.routine = { ...x, src: "gym", at: Date.now(), log: R().log };
      spreadGym(ctx.S, d.data, x); ctx.save();
      if (JSON.stringify(x.days) !== before) { ctx.render(); if (force) ctx.toast("«روتین من» به‌روز شد"); } else if (force) ctx.toast("«روتین من» تغییری نداشت");
      return true;
    } catch { return false; } finally { busy = false; }
  }
  function unlink() { const k = tok(); if (k) fetch(GYM + "logout", { method: "POST", headers: { Authorization: "Bearer " + k } }).catch(() => {}); try { localStorage.removeItem(TK); } catch {} ctx.toast("اتصال به «روتین من» قطع شد"); ctx.render(); }
  function blank() {
    const sl = ctx.S.body.sleep, b = (t, h, kind = "step", extra = {}) => ({ id: uid(), h, t, detail: "", kind, ex: null, menus: null, water: 0, ...extra });
    ctx.S.routine = { title: "روتین من", src: "own", at: Date.now(), log: {}, days: [0, 1, 2, 3, 4, 5, 6].map(wd => ({ label: WDN[wd], steps: [
      b("بیدار شدن", sl.wake || "07:00"), b("صبحانه", "08:00", "meal"), b("ناهار", "13:30", "meal"), b("آب", "", "water", { water: 8 }), b("شام", "20:00", "meal"), b("خواب", sl.bed || "23:30")] })) };
    view = today(); ctx.save(); ctx.render(); ctx.toast("یک روتین ساده ساخته شد؛ هر قدم را با ⋯ عوض کن");
  }

  function click(t) {
    const a = t.closest("[data-rt],[data-rday],[data-rsupp],[data-rtick],[data-rex],[data-rmenu],[data-rwater],[data-redit],[data-rdel]"); if (!a) return false;
    const D = a.dataset;
    if (D.rt === "gym") gym(); else if (D.rt === "blank") blank(); else if (D.rt === "add") add(); else if (D.rt === "copy") copy();
    else if (D.rt === "drop") { if (confirm("روتین پاک شود؟")) { ctx.S.routine = null; ctx.save(); ctx.render(); } }
    else if (D.rday) { view = D.rday; ctx.render(); }
    else if (D.rt === "sync") refresh(true);
    else if (D.rt === "unlink") unlink();
    else if (D.rt === "plans") { classic = true; ctx.render(); scrollTo(0, 0); }
    else if (D.rt === "reset") { const g = rec(view); g.done = {}; g.menu = {}; g.ex = {}; g.water = 0; mirror(view); ctx.save(); ctx.render(); }
    else if (D.rsupp) { const B = ctx.S.body, r = B.diet.days[view] || (B.diet.days[view] = { done: [] }); r.done = r.done.includes(D.rsupp) ? r.done.filter(x => x !== D.rsupp) : [...r.done, D.rsupp]; ctx.save(); ctx.render(); }
    else if (D.redit) edit(D.redit);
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
      mirror(view); ctx.save(); ctx.render();
    }
    return true;
  }
  return { card, page, has, refresh, linked: () => !!tok(), classic: () => classic, click, stepsOn, open: d => { view = d || today(); } };
}
