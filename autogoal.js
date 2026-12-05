// Goal steps that tick themselves (owner 2026-12-05: «بخش اهداف هم باید طوری باشه که با داده‌هایی که من هر روز وارد می‌کنم وقتی
// تایمش رسید خودش تیکشون بزنه»). A step may carry a check: which daily data counts, the comparison and the number, e.g.
// { m: "workouts", op: ">=", v: 12 } or { m: "weight", op: "<=", v: 84 }. It is measured from the goal's start to the
// step's due date: it ticks itself as soon as the number is reached; at
// its due date an unreached step is marked «نرسید». Steps without a check stay ticked by hand.
import { today, addDays } from "./jdate.js?v=45";

const fa = n => Number(n).toLocaleString("fa-IR", { maximumFractionDigits: 1 });
// m → [name, unit, kind] (kind "count" = sum over the window, "last" = the latest value in the window)
export const CHECKS = {
  weight: ["وزن", "کیلو", "last"], pbf: ["درصد چربی", "٪", "last"], fat: ["چربی بدن", "کیلو", "last"], smm: ["عضله‌ی اسکلتی", "کیلو", "last"],
  visceral: ["چربی احشایی", "سطح", "last"], bmi: ["BMI", "", "last"], inbody: ["آزمایش بدن", "بار", "count"],
  workouts: ["جلسه‌ی تمرین", "جلسه", "count"], dietDays: ["روز رژیم کامل", "روز", "count"], waterDays: ["روز آب کامل", "روز", "count"],
  sleepDays: ["شب خواب ۷ ساعت+", "شب", "count"], routineDays: ["روز روتین کامل", "روز", "count"], focusMin: ["دقیقه تمرکز", "دقیقه", "count"],
  metric: ["", "", "count"], track: ["", "", "last"], streak: ["روز زنجیره", "روز", "last"], quests: ["مأموریت انجام‌شده", "مأموریت", "count"],
};
const days = (a, b) => { const L = []; for (let d = a; d <= b && L.length < 400; d = addDays(d, 1)) L.push(d); return L; };
const hrs = n => { const m = t => { const [h, x] = String(t).split(":").map(Number); return h * 60 + (x || 0); }; let d = m(n.wake) - m(n.bed); if (d <= 0) d += 1440; return d / 60; };

// the measured value of a check between two dates (inclusive)
export function measure(S, c, from, to, ctx) {
  const P = S.parts || {}, B = S.body || {}, in_ = d => d >= from && d <= to, D = days(from, to);
  const scans = (B.scans || []).filter(s => in_(s.day)).sort((a, b) => a.day.localeCompare(b.day));
  switch (c.m) {
    case "weight": { const W = (P["body.weight"] || {}).days || {}; const k = Object.keys(W).filter(in_).sort().pop(); return k ? W[k] : null; }
    case "pbf": case "fat": case "smm": case "visceral": case "bmi": { const s = scans.filter(x => x[c.m] != null).pop(); return s ? s[c.m] : null; }
    case "inbody": return scans.length;
    case "workouts": { const W = (B.workout || {}).days || {}, L = (S.routine || {}).log || {};
      return D.filter(d => (W[d] && W[d].done && W[d].done.length) || Object.values((L[d] || {}).ex || {}).some(Boolean)).length; }
    case "dietDays": { const W = (B.diet || {}).days || {}, plans = (B.diet || {}).plans || [];
      return D.filter(d => { const p = plans.filter(x => x.start <= d && (!x.end || d <= x.end)).sort((a, b) => b.start.localeCompare(a.start))[0]; const r = W[d];
        const n = p ? p.groups.filter(g => g.name !== "مکمل‌ها").reduce((a, g) => a + g.items.length, 0) : 0; return p && r && n && r.done.length >= n * 0.8; }).length; }
    case "waterDays": { const W = (P["body.water"] || {}).days || {}, g = B.waterGoal || 8; return D.filter(d => (W[d] || 0) >= g).length; }
    case "sleepDays": { const N = (B.sleep || {}).nights || {}; return D.filter(d => N[d] && hrs(N[d]) >= 7).length; }
    case "routineDays": { return ctx && ctx.routine ? D.filter(d => { const st = ctx.routine.stepsOn(d); return st.length && st.every(x => x.ok); }).length : 0; }
    case "focusMin": return Math.round(((S.focus || {}).log || []).filter(x => in_(x.day)).reduce((a, x) => a + x.sec, 0) / 60);
    case "metric": { const W = (P[c.part] || {}).days || {}; return D.reduce((a, d) => a + (+W[d] || 0), 0); }
    case "track": { const it = ((P[c.part] || {}).items || []).find(i => c.item && (i.t.includes(c.item) || c.item.includes(i.t))); return it ? +it.have || 0 : null; }
    case "streak": return ctx && ctx.sys ? ctx.sys.state().streak : null;
    case "quests": { const log = (ctx && ctx.sys ? ctx.sys.state().log : []) || []; return log.filter(x => x && in_(x.day)).reduce((a, x) => a + (+x.done || 0), 0); }
  }
  return null;
}
const met = (c, v) => v != null && (c.op === "<=" ? v <= c.v : v >= c.v);

// run over every goal; returns the steps that ticked themselves now
export function autoGoals(S, ctx) {
  const t = today(), out = [];
  for (const g of S.goals || []) {
    const from = g.start || t;
    for (const s of g.steps || []) {
      const end = s.due || g.end || t, c = s.check;
      if (c && CHECKS[c.m] && isFinite(+c.v)) {
        const to = end < t ? end : t, v = from <= to ? measure(S, c, from, to, ctx) : null;
        s.val = v;
        if (!s.ok && met(c, v)) { s.ok = true; s.auto = true; s.okAt = t; out.push({ g, s }); }
        s.miss = !s.ok && end < t;
      }
    }
  }
  return out;
}
// the line under a step: «خودکار · ۳ از ۱۲ جلسه»
export function checkLine(s) {
  const c = s.check; if (!c || !CHECKS[c.m]) return "";
  const [name, unit] = CHECKS[c.m], u = c.unit || unit, v = s.val;
  const n = c.m === "metric" || c.m === "track" ? (c.name || "") : name;
  if (CHECKS[c.m][2] === "count") return `خودکار · ${fa(v || 0)} از ${fa(c.v)} ${u || n}`;
  return `خودکار · ${n} ${c.op === "<=" ? "تا" : "به"} ${fa(c.v)} ${u}${v != null ? ` · الان ${fa(v)}` : ""}`;
}
