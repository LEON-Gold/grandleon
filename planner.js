// «برنامه‌ی فردا» (owner 2026-12-05: «مربی با توجه به چیزایی که ازم می‌دونه بهم میگه خوب فردا این کارو چه ساعتی انجام بدی
// بهتره و به همش میرسی»). One agenda per date: the owner's own tasks, today's System quests and the routine's steps.
// The planner puts every task that has no time into the free time between waking and bedtime, around what is fixed
// (timed tasks, the gym, meals): deep work in the owner's best hours (learned from when points were earned), light things
// later, with short gaps between. Accepting it keeps the times per date (S.dayPlan) for the home timeline and the reminders;
// «برو پیش مربی» sends the draft to Claude, whose answer («plan») comes back through «وارد کن».
import { today, addDays, faDay, weekday, qOn } from "./jdate.js?v=72";

const uid = () => Math.random().toString(36).slice(2, 10);
const en = s => String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
const faT = t => String(t || "").replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
const fa = n => Number(n).toLocaleString("fa-IR");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const toM = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };
export const toT = m => String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const DEEP = new Set(["work", "mind", "money", "meaning"]);
// how long a task takes, from its own words («۱ ساعت کار عمیق»، «۳۰ دقیقه پیاده‌روی»، «۲۰ صفحه کتاب»)
export function durOf(t, k) {
  const s = en(t), h = s.match(/(\d+(?:\.\d+)?)\s*ساعت/), m = s.match(/(\d+)\s*دقیقه/), p = s.match(/(\d+)\s*صفحه/);
  if (h) return Math.round(+h[1] * 60); if (m) return Math.max(5, +m[1]); if (p) return Math.max(15, Math.round(+p[1] * 1.5));
  return k === "work" || k === "mind" ? 45 : k === "money" ? 15 : 20;
}

// what a task is about, for spotting the same thing twice (sleep, waking, meals and the coach talks are never merged)
export function topicOf(x) {
  if (["m", "e", "c", "v"].includes(x.src) || x.kind === "meal" || /خواب|بیدار/.test(x.t)) return "";
  const t = String(x.t || "");
  if (x.kind === "workout" || /باشگاه|ورزش|تمرین(?! تنفس)/.test(t)) return "workout";
  if (x.kind === "water" || /(^|[\s«])آب([\s»]|$)|لیوان/.test(t)) return "water";
  if (/خرج|هزینه/.test(t)) return "spend";
  if (/کتاب|صفحه|مطالعه/.test(t)) return "read";
  if (/کار عمیق|مهم‌ترین کار|مهمترین کار/.test(t)) return "deep";
  if (/مدیتیشن|تنفس/.test(t)) return "calm";
  return "";
}

export function plannerModule(ctx) {
  const S = () => ctx.S;
  const DP = () => (S().dayPlan = S().dayPlan || {});
  const planned = (d, id) => (DP()[d] || {})[id] || "";

  // ---- the day's agenda: everything with its time (own time, else the accepted plan's) ----
  function agenda(d) {
    const s = S(), t = today(), y = ctx.sys.state(), L = [];
    for (const q of s.quests) if (qOn(q, d)) L.push({ id: q.id, t: q.t, k: q.s, time: planned(d, q.id) || q.time || "", own: !!q.time, ok: d === t && s.done.includes(q.id), src: "q" });
    if (d === t) for (const q of y.q) if (!q.pen) L.push({ id: "s:" + q.id, t: q.t, k: q.k, time: planned(d, "s:" + q.id) || q.time || "", own: !!q.time, ok: !!q.done, sys: true, src: "s" });
    for (const r of ctx.routine.stepsOn(d)) { const tm = planned(d, r.id) || r.time; L.push({ ...r, time: tm, own: !!tm, src: "r" }); }
    // the phone's own calendar (the iPhone app, native.js): fixed, never moved by the planner
    for (const e of ((s.phoneCal || {}).ev || [])) if (e.d === d) L.push({ id: "p:" + e.id, t: e.t, k: "work", time: e.time, own: !!e.time, dur: e.dur || 60, ok: false, src: "p", fixed: true });
    // courses: every class day between start and end, and the start day itself (parts.js schedule)
    const C = ((s.parts || {})["mind.courses"] || {}).items || [];
    for (const c of C) if (c.start && c.status !== "تمام شد" && d >= c.start && (!c.end || d <= c.end)) {
      const wd = new Date(d + "T12:00").getDay(), cls = (c.days || []).includes(wd);
      if (cls || d === c.start) L.push({ id: "c:" + c.id, t: (cls ? "کلاس «" : "شروع دوره‌ی «") + c.t + "»", k: "mind", time: planned(d, "c:" + c.id) || c.time || "", own: !!(planned(d, "c:" + c.id) || c.time), dur: c.dur || 90, ok: false, src: "c" });
    }
    // the day's two talks with the coach (owner 2026-12-05: «هر روز باید بعد از بیداری با مربی ارتباط داشته باشم» and
    // «شب قبل از این‌که بخوابم برنامه‌ی کاری فردا و بیرون رفتن‌هامو وارد می‌کنم»): after waking, and 45 minutes before bed
    { const sl = s.body.sleep, st = ctx.routine.stepsOn(d), ov = DP()[d] || {};
      const wk = ov.wake || (st.find(x => /بیدار/.test(x.t) && x.time) || {}).time || sl.wake || "07:00";
      let bm = toM(ov.sleep || (st.find(x => /^(?!.*بیدار).*خواب/.test(x.t) && x.time) || {}).time || sl.bed || "23:30"); if (bm < 720) bm += 1440;
      L.push({ id: "m:coach", t: "گفت‌وگوی صبح با مربی", k: "meaning", time: planned(d, "m:coach") || toT(toM(wk) + 15), own: true, dur: 10, ok: (s.coachDay || "") === d || (d === t && y.ai === t), src: "m" });
      L.push({ id: "e:plan", t: "برنامه‌ی کاری و بیرون رفتن‌های فردا", k: "work", time: planned(d, "e:plan") || toT(Math.min(1439, bm - 45)), own: true, dur: 10, ok: !!(s.eve || {})[addDays(d, 1)], src: "e" }); }
    // «پیش رو» (vision.js): the monthly InBody, a plan's last day and «برنامه‌ی تازه بگیر» 5 days before it
    if (ctx.vision) for (const v of ctx.vision.itemsOn(d)) L.push({ ...v, time: planned(d, v.id) || "" });
    // lengths set on «تقویم» (calendar.js): this date's first, then the item's own
    const cal = s.cal || {}, dd = (cal.day || {})[d] || {}, cd = cal.dur || {};
    for (const x of L) { const m = dd[x.id] || cd[x.id]; if (m) x.dur = m; }
    return dedupe(L);
  }
  // one thing, one block (owner 2026-12-05: «تقویم… خیلی چیزهایی که ثبت شده تکراریه»): the routine, the System and the
  // owner's own list often ask the same thing (gym / «ورزش ۳۰ دقیقه», water, «ثبت خرج‌ها», reading, deep work). Per topic
  // only one stays: the one with a time, else the routine's, else the System's; it counts as done if any of them is.
  function dedupe(L) {
    const rank = x => (x.time ? 0 : 10) + ({ r: 0, s: 1, q: 2 }[x.src] ?? 3), keep = new Map(), out = [];
    for (const x of L) {
      const k = topicOf(x); if (!k) { out.push(x); continue; }
      const o = keep.get(k);
      if (!o) { keep.set(k, x); out.push(x); continue; }
      const ok = o.ok || x.ok, same = [...(o.same || [o.id]), x.id];
      if (rank(x) < rank(o)) { out[out.indexOf(o)] = x; keep.set(k, x); x.ok = ok; x.same = same; } else { o.ok = ok; o.same = same; }
    }
    return out;
  }

  // «اگه عقب افتاد مربی با صلاحدیدش زمان براش تعیین کنه»: today's steps that were missed (20 minutes past their start, not
  // done) get a new time in the next free slot before bed, around everything still ahead. The owner's own timed tasks
  // (appointments, outings) and classes stay where they are. Returns what moved.
  function reflow() {
    const s = S(), d = today(), now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
    if (!s.reflow || s.reflow.d !== d) s.reflow = { d, ids: [] };
    const A = agenda(d), sl = s.body.sleep; let bed = toM(sl.bed || "23:30"); if (bed < 720) bed += 1440;
    const movable = x => !x.ok && x.time && x.kind !== "water" && !/بیدار|^(?!.*بیدار).*خواب/.test(x.t) && (x.src === "r" || x.src === "s" || x.src === "m" || (x.src === "q" && !x.own));
    const late = A.filter(x => movable(x) && toM(x.time) + 20 < nowM);
    if (!late.length) return [];
    const busy = A.filter(x => x.time && !late.includes(x) && toM(x.time) + (x.dur || 20) > nowM && x.kind !== "water").map(x => [toM(x.time), toM(x.time) + (x.dur || durOf(x.t, x.k)) + 10]);
    const end = Math.min(1439, bed - 30), out = [];
    const free = (from, len) => { let t = Math.ceil(from / 15) * 15; for (let n = 0; n < 200 && t + len <= end; n++) { const hit = busy.find(([a, b]) => t < b && t + len > a); if (!hit) return t; t = Math.ceil(hit[1] / 15) * 15; } return -1; };
    for (const x of late.sort((a, b) => (b.kind === "workout") - (a.kind === "workout") || (b.dur || 0) - (a.dur || 0))) {
      const len = x.dur || durOf(x.t, x.k), at = free(nowM + 10, len); if (at < 0) continue;
      (DP()[d] = DP()[d] || {})[x.id] = toT(at); busy.push([at, at + len + 10]); if (!s.reflow.ids.includes(x.id)) s.reflow.ids.push(x.id); out.push({ t: x.t, time: toT(at) });
    }
    return out;
  }

  // the owner's best hours: when points were earned over the last 30 days (3-hour window with the most)
  function peak(w0, w1) {
    const A = (S().acts || []).filter(a => a.ts > Date.now() - 30 * 864e5), H = new Array(24).fill(0);
    for (const a of A) H[new Date(a.ts).getHours()]++;
    let best = 9, bv = -1; const lo = Math.ceil(w0 / 60) + 1, hi = Math.floor(w1 / 60) - 3;
    for (let h = lo; h <= hi; h++) { const v = H[h] + H[h + 1] + H[h + 2]; if (v > bv) { bv = v; best = h; } }
    return A.length >= 10 ? best * 60 : Math.max(lo * 60, Math.min(9 * 60, hi * 60));
  }

  // ---- the planner ----
  function build(d) {
    const sl = S().body.sleep, wake = toM(sl.wake || "07:00"); let bed = toM(sl.bed || "23:30"); if (bed <= wake) bed += 24 * 60;
    const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
    const w0 = d === today() ? Math.max(wake + 30, Math.ceil((nowM + 10) / 15) * 15) : wake + 30, w1 = Math.min(bed - 30, 24 * 60 - 15);
    const A = agenda(d).filter(x => !x.ok && x.kind !== "water"); // water runs all day
    const fixed = A.filter(x => x.own && x.time).map(x => ({ ...x, at: toM(x.time), dur: x.dur || durOf(x.t, x.k), fixed: true }));
    // goals: the next open step of the two goals with the least done (one-day tasks if accepted)
    const G = (S().goals || []).filter(g => g.steps && g.steps.some(z => !z.ok)).sort((a, b) => a.steps.filter(z => z.ok).length / a.steps.length - b.steps.filter(z => z.ok).length / b.steps.length).slice(0, 2)
      .map(g => ({ id: "g:" + g.id, t: g.steps.find(z => !z.ok).t, goal: g.t, k: g.s || "work", src: "g" })).filter(x => !A.some(a => a.t === x.t));
    const flex = [...A.filter(x => !x.own), ...G].map(x => ({ ...x, dur: x.dur || durOf(x.t, x.k) }));
    // busy minutes: the fixed blocks with a 10-minute gap after each
    const busy = fixed.map(x => [x.at, x.at + x.dur + 10]).sort((a, b) => a[0] - b[0]);
    const free = (from, len) => { let t = Math.ceil(from / 15) * 15;
      for (let n = 0; n < 200 && t + len <= w1; n++) { const hit = busy.find(([a, b]) => t < b && t + len > a); if (!hit) return t; t = Math.ceil(hit[1] / 15) * 15; }
      return -1; };
    const pk = peak(w0, w1), out = [], miss = [];
    // deep and long first, into the best hours; then the rest from the start of the day; light ones lean to the afternoon
    const order = flex.sort((a, b) => (DEEP.has(b.k) - DEEP.has(a.k)) || b.dur - a.dur);
    for (const x of order) {
      const start = DEEP.has(x.k) || x.dur >= 45 ? Math.max(w0, pk) : Math.max(w0, x.k === "people" || x.k === "life" ? 16 * 60 : w0);
      let at = free(start, x.dur); if (at < 0) at = free(w0, x.dur);
      if (at < 0) { miss.push(x); continue; }
      busy.push([at, at + x.dur + 10]); busy.sort((a, b) => a[0] - b[0]); out.push({ ...x, at });
    }
    const all = [...fixed, ...out].sort((a, b) => a.at - b.at), load = all.reduce((a, x) => a + x.dur, 0);
    return { d, items: all, miss, wake, bed, load, room: Math.max(0, w1 - w0) };
  }

  let draft = null;
  function sheetFor(d) {
    draft = build(d); const P = draft, t = today();
    const row = x => `<li class="${x.fixed ? "fx" : ""}"><span class="num">${faT(toT(x.at))}</span><div><b>${esc(x.t)}</b><small>${fa(x.dur)} دقیقه${x.fixed ? " · ساعتش ثابت است" : x.src === "g" ? " · قدم هدف «" + esc(x.goal) + "»" : x.src === "r" ? " · روتین" : x.sys ? " · سیستم" : ""}</small></div></li>`;
    ctx.sheet(`<h3>برنامه‌ی ${d === t ? "امروز" : "فردا"} <small>${weekday(d)} ${faDay(d)}</small></h3>
      <p class="hint">بیداری ${faT(toT(P.wake))}، خواب ${faT(toT(P.bed % 1440))}. کارهای عمیق در بهترین ساعت‌هایت، بقیه دورشان، با فاصله‌ی کوتاه بین هر دو کار. جمعاً ${fa(Math.round(P.load / 6) / 10)} ساعت کار.</p>
      ${P.items.length ? `<ol class="plan-list">${P.items.map(row).join("")}</ol>` : `<p class="empty">کاری برای چیدن نیست.</p>`}
      ${P.miss.length ? `<p class="warn">جا نشد: ${P.miss.map(x => esc(x.t)).join("، ")}. یکی را به روز دیگر ببر یا کوتاهش کن.</p>` : `<p class="good">به همه‌اش می‌رسی.</p>`}
      <div class="two"><button type="button" class="add" data-pl="coach">برو پیش مربی</button><button type="button" class="add" data-pl="${d === t ? "tomorrow" : "today"}">${d === t ? "فردا را بچین" : "امروز را بچین"}</button></div>
      <p class="hint">«ثبت» یعنی همین ساعت‌ها روی خانه می‌نشیند و سر هر کدام یادآور گوشی می‌آید.</p>`, () => { accept(P); });
  }
  function accept(P) {
    const m = DP()[P.d] = {};
    for (const x of P.items) if (!x.fixed) {
      if (x.src === "g") { const q = { id: uid(), t: x.t, s: x.k, xp: 20, date: P.d, time: toT(x.at) }; S().quests.push(q); }
      else if (x.src !== "r") m[x.id] = toT(x.at);
    }
    for (const k of Object.keys(DP())) if (k < addDays(today(), -7)) delete DP()[k];
    ctx.save(); ctx.render(); ctx.push.soon(); ctx.toast("برنامه‌ی " + (P.d === today() ? "امروز" : "فردا") + " ثبت شد");
  }
  // Claude's plan: [{t, time}] matched to the agenda by text; a new line becomes a one-day task
  function applyCoach(list, d) {
    d = d || (draft && draft.d) || addDays(today(), 1);
    const A = agenda(d), m = DP()[d] = DP()[d] || {}; let n = 0;
    for (const p of list || []) { const tm = /^\d{1,2}:\d{2}$/.test(p.time || "") ? p.time.padStart(5, "0") : ""; if (!tm || !p.t) continue;
      const a = A.find(x => x.t === p.t) || A.find(x => x.t.includes(p.t) || p.t.includes(x.t));
      if (a && a.src === "r" && d !== today()) continue; if (a && a.own && a.src !== "m") continue;
      if (a) m[a.id] = tm; else S().quests.push({ id: uid(), t: String(p.t), s: "work", xp: 20, date: d, time: tm }); n++; }
    ctx.save(); ctx.render(); ctx.push.soon(); return n;
  }
  function click(el) {
    const b = el.closest("[data-pl]"); if (!b) return false;
    const v = b.dataset.pl;
    if (v === "tomorrow") sheetFor(addDays(today(), 1)); else if (v === "today") sheetFor(today());
    else if (v === "coach") { ctx.closeSheet(); ctx.coach.goPlan(draft); }
    return true;
  }
  return { agenda, build, sheetFor, click, applyCoach, planned, reflow };
}
