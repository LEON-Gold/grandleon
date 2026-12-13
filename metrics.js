// Each day in numbers, for the coach and the outlook (owner 2026-12-05: «تخمین و محاسبه‌ی تمام موارد رژیم… همین‌طور برای ورزش
// و باقی موارد هم که معیارهای خودش رو داره»): what was eaten (estimated calories, protein, carbs, fat, from food.js) next to
// what the plan gives that day, the training done (sets, minutes, estimated calories burned), water, sleep, focus and spending.
import { estimate, add, zero, exercise } from "./food.js?v=73";
import { today, addDays } from "./jdate.js?v=73";

const hrs = n => { const m = t => { const [h, x] = String(t).split(":").map(Number); return h * 60 + (x || 0); }; let d = m(n.wake) - m(n.bed); if (d <= 0) d += 1440; return Math.round(d / 6) / 10; };
const activeOn = (plans, d) => (plans || []).filter(p => p.start <= d && (!p.end || d <= p.end)).sort((a, b) => b.start.localeCompare(a.start))[0];

export function weightNow(S) {
  const W = ((S.parts || {})["body.weight"] || {}).days || {}, k = Object.keys(W).sort().pop();
  if (k) return +W[k]; const sc = (S.body.scans || []).slice().sort((a, b) => a.day.localeCompare(b.day)).pop();
  return sc && sc.weight ? +sc.weight : null;
}

export function dayMetrics(S, routine, d) {
  const B = S.body, P = S.parts || {};
  // food: the routine's meals (a plan from «روتین من»), else the active diet plan's ticked items
  let eat = zero(), plan = zero(); const items = [], guess = [];
  const M = routine && routine.meals ? routine.meals(d) : [];
  if (M.length) for (const m of M) { const e = estimate(m.text); plan = add(plan, e); if (m.ok) { eat = add(eat, e); items.push(m.meal + ": " + m.text); if (m.guess) guess.push(m.meal); } }
  const dp = activeOn(B.diet.plans, d), dr = (B.diet.days || {})[d];
  if (dp) for (const g of dp.groups) {
    const supp = g.name === "مکمل‌ها"; if (M.length && !supp) continue; // with the routine, the plan's meals are the same food
    for (const i of g.items) { const e = estimate(i.t); plan = add(plan, e); if (dr && dr.done.includes(i.id)) { eat = add(eat, e); items.push((supp ? "مکمل: " : g.name + ": ") + i.t); } }
  }
  // training: the routine's exercises, else the workout plan's ticked lines
  const X = routine && routine.exercises ? routine.exercises(d) : [];
  let done = X.filter(x => x.ok).map(x => x.t);
  const wp = activeOn(B.workout.plans, d), wr = (B.workout.days || {})[d];
  if (!X.length && wp && wr) { const g = wp.groups[wr.day] || wp.groups[0]; done = g.items.filter(i => wr.done.includes(i.id)).map(i => i.t); }
  let sets = 0, min = 0, cardio = 0; for (const t of done) { const e = exercise(t); sets += e.sets; min += e.min; if (e.cardio) cardio += e.min; }
  if (min) min += 10; // warm-up and cool-down
  const kg = weightNow(S) || 75, out = Math.round((5 * (min - cardio) + 7 * cardio) * kg / 60);
  const N = (B.sleep.nights || {})[d], tx = ((P["money.ledger"] || {}).tx || []).filter(x => x.day === d && x.dir === "out");
  return {
    d, food: { kcal: eat.kcal, protein: eat.p, carbs: eat.c, fat: eat.f, planKcal: plan.kcal, planProtein: plan.p, items, notCounted: [...new Set(eat.unknown)], menuGuessed: guess },
    workout: { moves: done.length, sets, minutes: min, kcalBurned: done.length ? out : 0 },
    water: +(((P["body.water"] || {}).days || {})[d] || 0), sleepH: N ? hrs(N) : null,
    focusMin: Math.round(((S.focus || {}).log || []).filter(x => x.day === d).reduce((a, x) => a + x.sec, 0) / 60),
    spent: tx.reduce((a, x) => a + (+x.amt || 0), 0),
  };
}

// the last n days (today last) and their averages over the days that have data
export function lastDays(S, routine, n = 7) {
  const t = today(), L = []; for (let i = n - 1; i >= 0; i--) L.push(dayMetrics(S, routine, addDays(t, -i)));
  const av = (f, keep = v => v > 0) => { const v = L.map(f).filter(x => x != null && keep(x)); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null; };
  return { days: L, avg: { kcal: av(x => x.food.kcal), protein: av(x => x.food.protein), planKcal: av(x => x.food.planKcal), workoutMin: av(x => x.workout.minutes), kcalBurned: av(x => x.workout.kcalBurned), water: av(x => x.water), sleepH: av(x => x.sleepH), focusMin: av(x => x.focusMin, () => true) },
    trainingDays: L.filter(x => x.workout.moves).length, loggedFoodDays: L.filter(x => x.food.kcal).length };
}

// for the coach: short and readable
export function forCoach(S, routine) {
  const W = lastDays(S, routine, 7), G = (S.routine && S.routine.prog) || {};
  return {
    note: "همه‌ی عددهای خوراک و کالری تخمینی‌اند (از متن وعده‌ها، با جدول غذاهای رایج)؛ notCounted یعنی آن قلم در جدول نبود.",
    dietTargetKcal: G.kcal || "", weightKg: weightNow(S),
    averages7d: W.avg, trainingDays7d: W.trainingDays, foodLoggedDays7d: W.loggedFoodDays,
    byDay: W.days.map(x => ({ d: x.d, kcal: x.food.kcal || "", protein: x.food.protein || "", planKcal: x.food.planKcal || "", ate: x.food.items, notCounted: x.food.notCounted.length ? x.food.notCounted : undefined,
      workout: x.workout.moves ? `${x.workout.moves} حرکت · ${x.workout.sets} ست · ${x.workout.minutes} دقیقه · ≈${x.workout.kcalBurned} کالری` : "", water: x.water || "", sleepH: x.sleepH ?? "", focusMin: x.focusMin || "", spent: x.spent || "" })),
  };
}
