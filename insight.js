// «از هوش لئون بپرس» (owner 2026-12-13, through LEON CODER): ask about one «پیشرفت» section or one of its parts. Only that
// part's data and history go into the call, with the numbers worked out here (now, 7/30-day trend, best and worst day,
// what pulls the score down), so the answer quotes real figures and never invents them. Grand Leon-specific: the sections,
// PARTS and the shapes of their data. The chat (chat.js) shows the picker and keeps the thread.
import { PARTS } from "./parts.js?v=68";
import { dimScore, partRates } from "./score.js?v=68";
import { today, addDays } from "./jdate.js?v=68";

const DIMN = { body: "بدن", mind: "ذهن", psyche: "روان", work: "کار", money: "پول", people: "روابط", meaning: "معنا", life: "محیط و تفریح" };
export const THERAPY = ["mind", "psyche", "meaning"]; // therapist mode (b) for these, once its spec is in
const r1 = v => v == null || !isFinite(v) ? null : Math.round(v * 10) / 10;
const pct = v => v == null ? null : Math.round(v * 100);
const mins = t => { const [h, m] = String(t || "0:0").split(":").map(Number); return h * 60 + m; };
const hrs = n => { let d = mins(n.wake) - mins(n.bed); if (d <= 0) d += 1440; return Math.round(d / 6) / 10; };

// a {day: number} series → the figures the answer must use
function stats(series, { lowGood = false } = {}) {
  const t = today(), d30 = addDays(t, -29), d7 = addDays(t, -6), d14 = addDays(t, -13);
  const E = Object.entries(series || {}).filter(([d, v]) => /^\d{4}-\d\d-\d\d$/.test(d) && d >= addDays(t, -59) && d <= t && isFinite(+v)).map(([d, v]) => [d, +v]).sort();
  if (!E.length) return { روزهای_دارای_داده: 0 };
  const avg = L => L.length ? r1(L.reduce((a, [, v]) => a + v, 0) / L.length) : null;
  const L30 = E.filter(([d]) => d >= d30), L7 = E.filter(([d]) => d >= d7), P7 = E.filter(([d]) => d >= d14 && d < d7), P30 = E.filter(([d]) => d < d30);
  const best = (L30.length ? L30 : E).reduce((a, x) => (lowGood ? x[1] < a[1] : x[1] > a[1]) ? x : a), worst = (L30.length ? L30 : E).reduce((a, x) => (lowGood ? x[1] > a[1] : x[1] < a[1]) ? x : a);
  return { آخرین: { روز: E[E.length - 1][0], مقدار: E[E.length - 1][1] }, میانگین_۷_روز: avg(L7), میانگین_۷_روز_قبلش: avg(P7), میانگین_۳۰_روز: avg(L30), میانگین_۳۰_روز_قبلش: avg(P30),
    بهترین_روز_۳۰: { روز: best[0], مقدار: best[1] }, بدترین_روز_۳۰: { روز: worst[0], مقدار: worst[1] }, روزهای_دارای_داده_۳۰: L30.length, کم_بودن_بهتر_است: lowGood || undefined };
}
const recent = (o, n = 30) => Object.fromEntries(Object.entries(o || {}).filter(([d]) => d >= addDays(today(), -(n - 1))).sort());

export function insightModule(ctx) {
  const S = () => ctx.S;
  // sections: life score, level/XP, the 8 dimensions
  const sections = () => [{ k: "life", name: "امتیاز زندگی" }, { k: "lv", name: "سطح و امتیاز (XP)" }, ...Object.entries(DIMN).map(([k, name]) => ({ k, name }))];
  const parts = k => DIMN[k] ? [{ id: "*", name: "کل " + DIMN[k] }, ...partRates(S(), k).map(p => ({ id: p.id, name: p.name }))] : [];
  const label = (k, id) => { const s = sections().find(x => x.k === k); if (!s) return ""; if (!id || id === "*" || !DIMN[k]) return s.name; const p = parts(k).find(x => x.id === id); return s.name + " › " + (p ? p.name : id); };

  // the dimension's own score over time (S.hist keeps the daily finals)
  const dimSeries = k => Object.fromEntries(Object.entries(S().hist || {}).map(([d, v]) => [d, v[k]]).filter(([, v]) => v != null));
  const lifeSeries = () => Object.fromEntries(Object.entries(S().hist || {}).map(([d, v]) => { const x = Object.values(v).filter(n => n != null); return [d, x.length ? r1(x.reduce((a, b) => a + b, 0) / x.length) : null]; }).filter(([, v]) => v != null));

  function partData(k, id) {
    const s = S(), P = (s.parts || {})[id], def = (PARTS[k] || []).find(p => p.id === id), rate = (partRates(s, k).find(p => p.id === id) || {}).r;
    const o = { بخش: label(k, id), امتیاز_این_بخش_درصد: pct(rate) };
    if (id === "body.diet" || id === "body.workout") {
      const kind = id === "body.diet" ? "diet" : "workout", K = s.body[kind], pl = K.plans.filter(p => p.start <= today() && (!p.end || today() <= p.end)).pop();
      o.برنامه_فعال = pl ? { عنوان: pl.title, از: pl.start, تا: pl.end || "", اقلام: pl.groups.reduce((a, g) => a + g.items.length, 0) } : "برنامه‌ی فعالی نیست";
      const done = Object.fromEntries(Object.entries(K.days || {}).map(([d, r]) => [d, (r.done || []).length])); o.تیک_‌خورده_در_روز = stats(done); return o;
    }
    if (id === "body.sleep") {
      const sl = s.body.sleep; o.هدف = { خواب: sl.bed, بیداری: sl.wake, ساعت: hrs(sl) };
      const H = Object.fromEntries(Object.entries(sl.nights || {}).map(([d, n]) => [d, hrs(n)])); o.ساعت_خواب = stats(H);
      o.شب‌های_اخیر = Object.entries(recent(sl.nights, 14)).map(([d, n]) => `${d} ${n.bed}→${n.wake}`); return o;
    }
    if (id === "q." + k) { const Q = s.quests.filter(q => q.s === k); o.مأموریت‌های_امروز = Q.filter(q => !q.date || q.date === today()).map(q => ({ کار: q.t, انجام: s.done.includes(q.id) })); return o; }
    if (!P || !def) { o.داده = "هنوز داده‌ای ثبت نشده"; return o; }
    o.نوع = def.kind; if (def.unit) o.واحد = def.unit; if (def.target) o.هدف_روزانه = def.target;
    switch (def.kind) {
      case "metric": o.روند = stats(P.days, { lowGood: id === "body.weight" && false }); o.روزها_۳۰ = recent(P.days); break;
      case "journal": { const E = recent(P.e); if (def.mood) o.روند_حال = stats(Object.fromEntries(Object.entries(P.e || {}).map(([d, e]) => [d, e && e.mood]).filter(([, v]) => v))); o.روزهای_نوشته_۳۰ = Object.keys(E).length; o.آخرین_نوشته‌ها = Object.entries(E).slice(-5).map(([d, e]) => [d, JSON.stringify(e).slice(0, 200)]); break; }
      case "ledger": { const T = (P.tx || []).filter(t => t.day >= addDays(today(), -29)), sum = (dir, L = T) => L.filter(t => t.dir === dir).reduce((a, t) => a + t.amt, 0);
        const T7 = T.filter(t => t.day >= addDays(today(), -6)), cats = {}; for (const t of T.filter(t => t.dir === "out")) cats[t.cat || "بی‌دسته"] = (cats[t.cat || "بی‌دسته"] || 0) + t.amt;
        const byDay = {}; for (const t of T.filter(t => t.dir === "out")) byDay[t.day] = (byDay[t.day] || 0) + t.amt;
        Object.assign(o, { درآمد_۳۰_روز: sum("in"), خرج_۳۰_روز: sum("out"), خرج_۷_روز: sum("out", T7), خرج_به_دسته_۳۰: Object.fromEntries(Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 8)), خرج_روزانه: stats(byDay, { lowGood: true }), بودجه: P.budget || {}, سقف_کل: P.total || null }); break; }
      case "debts": { const O = (P.items || []).filter(x => !x.done); o.باز = O.map(x => ({ با: x.who, مبلغ: x.amt, جهت: x.dir === "owe" ? "بدهی من" : "طلب من", موعد: x.due || "" })).slice(0, 20); o.بسته‌شده = (P.items || []).length - O.length; break; }
      case "people": o.آدم‌ها = (P.items || []).map(x => ({ نام: x.name || x.t, هر_چند_روز: x.every || null, آخرین_تماس: x.last || "" })).slice(0, 30); break;
      case "track": o.موارد = (P.items || []).map(x => ({ عنوان: x.t, وضعیت: x.status || "", انجام: x.doneDay || "", دارم: x.have ?? undefined, کل: x.total ?? undefined })).slice(-30); break;
      default: o.داده = JSON.stringify(P).slice(0, 2500);
    }
    return o;
  }
  function dimData(k) {
    const sc = dimScore(S(), k), L = sc.parts.filter(p => p.w > 0);
    return { بخش: "کل " + DIMN[k], امتیاز_از_۱۰: sc.final, از_داده: sc.data, از_ارزیابی_اول: sc.assess, روند_امتیاز: stats(dimSeries(k)),
      بخش‌ها_درصد: Object.fromEntries(L.map(p => [p.name, pct(p.r)])), پایین‌کشنده‌ها: L.filter(p => p.r != null).sort((a, b) => a.r - b.r).slice(0, 3).map(p => `${p.name} ${pct(p.r)}٪`), بدون_داده: L.filter(p => p.r == null).map(p => p.name) };
  }
  // the data for one question; mode "therapy" for ذهن/روان/معنا (b)
  function data(k, id) {
    const s = S();
    if (k === "life") return { بخش: "امتیاز زندگی", امتیاز_کل: r1(ctx.life()), روند: stats(lifeSeries()), بعدها_از_۱۰: Object.fromEntries(Object.keys(DIMN).map(x => [DIMN[x], dimScore(s, x).final])) };
    if (k === "lv") return { بخش: "سطح و امتیاز", سطح: s.lv, رتبه: ctx.rank(s.lv), امتیاز_XP: s.xp, روزهای_پشت_سر_هم: s.streak, بهترین_رکورد: s.best, روزهای_از_دست_رفته: s.missed };
    return id && id !== "*" ? partData(k, id) : dimData(k);
  }
  const SYS = `تو «هوش لئون» هستی و درباره‌ی یک بخش از برنامه‌ی پیشرفت شخصی کاربر جواب می‌دهی.
فقط از عددهای «داده» استفاده کن و عددی نساز؛ اگر داده نیست، صادقانه بگو و بگو چه چیزی ثبت شود.
جواب کوتاه (حداکثر ۶ خط)، فارسی ساده و دوستانه، و اگر سؤال کلی بود به این ترتیب: وضع الان (با عدد)، روند ۷ و ۳۰ روز، بهترین و بدترین روز، چه چیزی امتیاز را پایین می‌کشد، و یک قدم بعدی مشخص.
تاریخ‌ها را شمسی و کوتاه بگو (مثلاً «۱۹ آذر»). عددها را با رقم فارسی بنویس. JSON و کد ننویس.`;
  return { sections, parts, label, data, SYS, therapy: k => THERAPY.includes(k) };
}
