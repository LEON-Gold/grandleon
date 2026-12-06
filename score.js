// How a dimension's score is made (owner approved 2026-12-05, «بسازیم»):
//   final = the assessment (assess.js) blended with the data: data weight = share of parts with data, at most 70%
//   (owner 2026-12-05: no self score; the professional assessment replaces it)
//   data  = the weighted average of each part's rate (0–1) over the last 30 days, × 10
//   self  = the latest 1–10 the owner gave the dimension
// A part with no data yet is left out (not counted as zero); coverage says how many parts have data. Each part's
// weight is 0–3 (0 = left out), stored in S.weights[partId]. Every render keeps today's finals in S.hist[date].
import { PARTS } from "./parts.js?v=55";
import { today, addDays, daysBetween } from "./jdate.js?v=55";

const WIN = 30;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const weekStart = d => { const x = new Date(d + "T12:00"); return addDays(d, -((x.getDay() + 1) % 7)); };
const mins = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
const hours = n => { let d = mins(n.wake) - mins(n.bed); if (d <= 0) d += 1440; return d / 60; };
const active = (plans, d) => plans.filter(p => p.start <= d && (!p.end || d <= p.end)).sort((a, b) => b.start.localeCompare(a.start))[0];
const count = p => p.groups.reduce((a, g) => a + g.items.length, 0);

// the window: from the later of (30 days ago, the first entry) to today
const from0 = () => addDays(today(), -(WIN - 1));
const startOf = first => first && first > from0() ? first : from0();
const span = first => daysBetween(startOf(first), today()) + 1;
const days = first => Array.from({ length: span(first) }, (_, i) => addDays(startOf(first), i));
const weeks = first => { const s = new Set(days(first).map(weekStart)); return [...s]; };
const minKey = o => Object.keys(o).sort()[0];

// ---- rates of «بدن»'s own parts (body.js) ----
function diet(B) {
  const K = B.diet, f = minKey(K.days); if (!f) return null;
  const D = days(f).filter(d => active(K.plans, d)); if (!D.length) return null;
  return D.reduce((a, d) => { const p = active(K.plans, d), r = K.days[d]; return a + (r ? clamp(r.done.length / Math.max(1, count(p))) : 0); }, 0) / D.length;
}
function workout(B) {
  const K = B.workout, f = minKey(K.days); if (!f) return null;
  const D = days(f), done = D.filter(d => K.days[d] && K.days[d].done.length).length;
  let exp = 0; for (const d of D) { const p = active(K.plans, d); if (p) exp += Math.min(7, p.groups.length) / 7; }
  return exp ? clamp(done / Math.max(1, Math.round(exp))) : null;
}
function sleep(B) {
  const sl = B.sleep, f = minKey(sl.nights); if (!f) return null;
  const goal = hours({ bed: sl.bed, wake: sl.wake }), D = days(f);
  const good = D.filter(d => { const n = sl.nights[d]; if (!n) return false; const off = Math.abs(mins(n.bed) - mins(sl.bed)), o = Math.min(off, 1440 - off); return hours(n) >= goal - 0.5 && o <= 45; }).length;
  return good / D.length;
}

// ---- rates of each part kind (parts.js) ----
function rate(p, d) {
  if (!d) return null;
  switch (p.kind) {
    case "metric": { const f = minKey(d.days); if (!f) return null;
      if (p.mode === "last" || !p.target) { const W = weeks(f), have = new Set(Object.keys(d.days).filter(x => x >= startOf(f)).map(weekStart)); return W.filter(w => have.has(w)).length / W.length; }
      const D = days(f); return D.reduce((a, x) => a + clamp((d.days[x] || 0) / p.target), 0) / D.length; }
    case "track": { if (p.progress === false || !d.items.length) return null;
      const acts = d.items.flatMap(i => [i.doneDay, ...(i.hist || []).map(h => h.day)]).filter(Boolean); if (!acts.length) return null; // adding an item is not progress
      const f = acts.sort()[0], W = weeks(f), have = new Set(acts.filter(x => x >= startOf(f)).map(weekStart)); return W.filter(w => have.has(w)).length / W.length; }
    case "ledger": { const T = d.tx.filter(t => t.day >= from0() && t.day <= today()); if (!T.length) return null;
      const sum = (dir, c) => T.filter(t => t.dir === dir && (!c || t.cat === c)).reduce((a, t) => a + t.amt, 0), I = sum("in"), O = sum("out");
      const cats = Object.keys(d.budget || {}), K = cats.map(c => sum("out", c) <= d.budget[c] ? 1 : 0);
      if (d.total) K.push(O <= d.total ? 1 : 0);
      const kept = K.length ? K.reduce((a, b) => a + b, 0) / K.length : null;
      const sav = I ? clamp((I - O) / I / 0.2) : null;
      const L = [kept, sav].filter(x => x !== null); return L.length ? L.reduce((a, b) => a + b, 0) / L.length : null; }
    case "debts": { if (!d.items.length) return null; const O = d.items.filter(x => !x.done); if (!O.length) return 1; return 1 - O.filter(x => x.due && x.due < today()).length / O.length; }
    case "people": { const L = d.items.filter(x => x.every > 0); if (!L.length) return null; return L.filter(x => x.last && daysBetween(x.last, today()) < x.every).length / L.length; }
    case "journal": { const f = minKey(d.e); if (!f) return null;
      if (p.period === "week") { const W = weeks(f); return W.filter(w => d.e[w]).length / W.length; }
      const D = days(f), cons = D.filter(x => d.e[x]).length / D.length;
      if (!p.mood) return cons;
      const M = D.map(x => d.e[x] && d.e[x].mood).filter(Boolean); return M.length ? 0.5 * cons + 0.5 * (M.reduce((a, b) => a + b, 0) / M.length - 1) / 4 : cons; }
    case "recur": { if (!d.items.length) return null; return d.items.filter(x => x.last && daysBetween(x.last, today()) <= x.every).length / d.items.length; }
    case "projects": { const L = d.items.filter(x => !x.done || (x.doneDay && x.doneDay >= from0())); if (!L.length) return null;
      const ok = L.filter(x => !x.deadline || (x.done ? x.doneDay <= x.deadline : x.deadline >= today())).length / L.length;
      const T = L.filter(x => !x.done).flatMap(x => x.tasks); return 0.5 * ok + 0.5 * (T.length ? T.filter(t => t.ok).length / T.length : 0); } // no steps yet = nothing done
    case "text": { const n = p.fields.filter(([k]) => String((d.v || {})[k] || "").trim()).length; if (!n) return null;
      return n / p.fields.length * (d.at && daysBetween(d.at, today()) <= 90 ? 1 : 0.5); }
  }
  return null;
}

// the quests of one dimension: done / expected in the window, from S.qhist[date] = {k: [done, of]} and today
function quests(S, k) {
  let done = 0, of = 0;
  for (const [d, v] of Object.entries(S.qhist || {})) if (d >= from0() && v[k]) { done += v[k][0]; of += v[k][1]; }
  const Q = S.quests.filter(q => q.s === k && (!q.date || q.date === today())); if (Q.length) { done += Q.filter(q => S.done.includes(q.id)).length; of += Q.length; }
  // today is still open: count it only once something is ticked, so the morning does not drag the score down
  if (Q.length && !Q.some(q => S.done.includes(q.id))) of -= Q.length;
  return of > 0 ? done / of : null;
}

export const BODY_PARTS = [["body.diet", "تغذیه", "diet"], ["body.workout", "ورزش", "workout"], ["body.sleep", "خواب", "sleep"]];

// every part of a dimension with its rate (null = no data yet), weight and the sub-page it opens
export function partRates(S, k) {
  const W = S.weights || {}, w = id => W[id] === undefined ? 1 : W[id], L = [];
  if (k === "body") { const f = { "body.diet": diet, "body.workout": workout, "body.sleep": sleep };
    for (const [id, name, sub] of BODY_PARTS) L.push({ id, name, sub, r: f[id](S.body), w: w(id) }); }
  for (const p of PARTS[k] || []) if (p.kind !== "pick" && !(p.kind === "track" && p.progress === false)) L.push({ id: p.id, name: p.name, sub: p.id, r: rate(p, (S.parts || {})[p.id]), w: w(p.id) });
  L.push({ id: "q." + k, name: "مأموریت‌های روزانه", sub: null, r: quests(S, k), w: w("q." + k) });
  return L;
}

export function dimScore(S, k) {
  const L = partRates(S, k), use = L.filter(x => x.r !== null && x.w > 0), sw = use.reduce((a, x) => a + x.w, 0);
  const data = sw ? use.reduce((a, x) => a + x.w * x.r, 0) / sw * 10 : null;
  // the assessment (assess.js) is the starting point; as more parts have data, the data counts more (up to 70%)
  const A = S.assess && S.assess.cur && S.assess.cur.res && S.assess.cur.res[k], assess = A && A.s !== null ? A.s : null;
  const n0 = L.filter(x => x.w > 0).length, wd = n0 ? Math.min(0.7, use.length / n0) : 0;
  const self = null, final = data !== null && assess !== null ? wd * data + (1 - wd) * assess : data ?? assess;
  const r1 = v => v === null ? null : Math.round(v * 10) / 10;
  return { data: r1(data), self, assess, wd, final: r1(final), cover: use.length, n: L.filter(x => x.w > 0).length, parts: L };
}

// keep today's finals; the start of the path is the first day kept
export function snapshot(S, DK) {
  S.hist = S.hist || {};
  const v = {}; for (const k of DK) { const f = dimScore(S, k).final; if (f !== null) v[k] = f; }
  if (!Object.keys(v).length) return;
  S.hist[today()] = v;
  const K = Object.keys(S.hist).sort(); for (const x of K.slice(0, Math.max(0, K.length - 400))) delete S.hist[x];
}
// the finals on (or just before) a date
export function histAt(S, d) { const K = Object.keys(S.hist || {}).filter(x => x <= d).sort(); return K.length ? S.hist[K[K.length - 1]] : null; }
export function histFirst(S) { const K = Object.keys(S.hist || {}).sort(); return K.length ? [K[0], S.hist[K[0]]] : null; }
