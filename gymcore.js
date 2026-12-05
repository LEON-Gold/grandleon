// «روتین من» itself, moved in (owner 2026-12-05: «یه پکیج کامل از روتین من، انگار اصلاً خود روتین من رو منتقل کردی تو این»).
// The plan is kept raw, exactly as «روتین من» has it (S.routine.gym), and every date is built with its own rules: the
// week's day (or the one picked for that date), the training / rest day steps (byDay, or steps filtered by on/when),
// a skipped gym day (the session moved to another date), the workout list with warm-up and cool-down and the same
// exercise keys (so its ticks come over 1:1), the menus (the person's own, the plan's, else the defaults).
// Text from the plan that is HTML (info, cheat-day note) is cleaned before it is shown.
export const DEFAULT_MENUS = {
  breakfast: [["نان و پنیر و گردو", "نان سنگک ۱ کف دست، پنیر کم‌چرب ۳۰ گرم، گردو ۲ عدد، گوجه و خیار", "d"], ["املت", "تخم‌مرغ ۲ عدد، گوجه و پیاز، نان سنگک نصف کف دست", "e"], ["اوت‌میل", "جو دوسر پرک ۴ قاشق، شیر کم‌چرب ۱ لیوان، ۱ واحد میوه، دارچین", "d"], ["ماست یونانی و میوه", "ماست پروتئینی ۱۵۰ گرم، ۱ واحد میوه، ۱ قاشق چای‌خوری عسل، ۱ واحد مغز", "d"], ["نون و کره بادام‌زمینی", "نان تست ۱ عدد، کره بادام‌زمینی ۱ قاشق، موز نصف", ""]],
  msnack: [["میوه و مغز", "۱ واحد میوه + ۱ واحد مغزیجات", ""], ["ماست و خیار", "ماست کم‌چرب ۱ کاسه کوچک، خیار", "d"]],
  lunch: [["برنج و مرغ", "برنج ۶ تا ۸ قاشق، سینه مرغ ۱۵۰ گرم، سالاد ۱ لیوان", "m"], ["خوراک گوشت و سبزیجات", "گوشت قرمز کم‌چرب ۱۲۰ گرم، سبزیجات پخته، نان نصف کف دست", "m"], ["ماهی و سیب‌زمینی", "ماهی ۱۵۰ گرم، سیب‌زمینی آب‌پز ۱ عدد متوسط، سالاد", "m"], ["عدس‌پلو", "عدس‌پلو ۸ قاشق، ماست ۱ کاسه کوچک، سالاد", "d"], ["کینوا و حبوبات", "کینوا ۱ لیوان پخته، نخود یا لوبیا ۱ لیوان، سبزیجات", ""]],
  snack: [["میوه و مغز", "۱ واحد میوه + ۱ واحد مغزیجات", ""], ["دوغ و خرما", "دوغ ۱ لیوان، خرما ۲ عدد", "d"], ["نان و پنیر", "نان تست ۱ عدد، پنیر کم‌چرب ۲۰ گرم", "d"], ["هوموس و هویج", "هوموس ۳ قاشق، هویج و خیار", ""]],
  pre: [["موز و خرما", "موز ۱ عدد کوچک یا ۳ خرما، چند لیوان آب", ""], ["نان و عسل", "نان تست ۱ عدد، عسل ۱ قاشق چای‌خوری", ""]],
  post: [["شیر و موز", "شیر کم‌چرب ۱ لیوان، موز ۱ عدد", "d"], ["نان و تخم‌مرغ", "تخم‌مرغ آب‌پز ۲ عدد، نان نصف کف دست", "e"], ["پروتئین و میوه", "پودر پروتئین ۱ اسکوپ با آب، ۱ واحد میوه", "d"], ["نان و مرغ", "نان تست ۱ عدد، مرغ یا بوقلمون ۶۰ گرم", "m"]],
  dinner: [["خوراک لوبیا", "خوراک لوبیا ۱ کاسه، نان سنگک ۱ کف دست", ""], ["سالاد مرغ گریل", "مرغ گریل ۱۲۰ گرم، سالاد بزرگ، ۱ قاشق روغن زیتون", "m"], ["نیمرو", "تخم‌مرغ ۲ عدد، نان سنگک ۱ کف دست، سبزی", "e"], ["کوکو سبزی", "کوکو ۱ برش متوسط، ماست ۱ کاسه کوچک، نان کم", "e"], ["ته‌چین یا کباب مرغ", "مرغ ۱۲۰ گرم، برنج ۴ قاشق، سالاد", "m"]],
  bed: [["ماست یا شیر", "ماست کم‌چرب یا شیر ۱ لیوان", "d"], ["پنیر و خیار", "پنیر کم‌چرب ۳۰ گرم، خیار", "d"], ["مغزیجات", "۱ واحد مغز", ""]]
};
export const SKIP_REASONS = ["بیماری", "خستگی یا درد عضلانی", "کار", "مهمانی یا سفر", "آسیب‌دیدگی", "دیگر"];
export const SUPP_WHEN = { wake: "بعد بیدار شدن (ناشتا)", breakfast: "با صبحانه", pre: "قبل تمرین", post: "بعد تمرین", lunch: "با ناهار", snack: "با میان‌وعده عصر", dinner: "با شام", bed: "قبل خواب" };
export const SUPP_DAYS = { all: "هر روز", train: "فقط روزهای تمرین", rest: "فقط روزهای استراحت" };
const ORD = ["", "اول", "دوم", "سوم", "چهارم", "پنجم", "ششم"];
const wdOf = iso => new Date(iso + "T12:00:00").getDay();
const fa2en = s => String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
export function hm(x) { const s = fa2en(x), m = s.match(/(\d{1,2})\s*[:٫.]\s*(\d{2})/) || s.match(/(?:^|\D)(\d{1,2})(?:\D|$)/); if (!m) return ""; const h = +m[1], mm = m[2] && m[0].includes(":") || m[2] ? +m[2] : 0; return h < 24 && mm < 60 ? String(h).padStart(2, "0") + ":" + String(mm).padStart(2, "0") : ""; }

export const isTrainDay = (p, k) => p.byDay ? !!(p.byDay[k] || []).some(s => s.workout) : k !== "rest";
export function stepsOf(p, k, iso) {
  if (p.byDay) return p.byDay[k] || [];
  const train = isTrainDay(p, k), friRest = wdOf(iso) === 5 && !train;
  return (p.steps || []).filter(s => (!s.on || (s.on === "train") === train) && (!s.when || (s.when === "friRest") === friRest));
}
export const menusFor = (G, cat) => { const m = (G.menus || {})[cat]; return m && m.length ? m : (G.plan.menus && G.plan.menus[cat]) || DEFAULT_MENUS[cat] || []; };
export const workoutOf = (p, s, k) => (p.workouts || {})[s.workout === true ? k : s.workout];
export function exList(p, wk, w) {
  const list = [{ n: "گرم کردن", r: w.warm || "حداکثر توان" }].concat(w.ex || [], [{ n: "سرد کردن", r: w.cool || "حداکثر توان" }]), out = [];
  list.forEach((e, i) => { if (e.g) (e.items || []).forEach((x, j) => out.push({ id: wk + "-" + i + "-" + j, n: x.n, r: x.r || "", d: x.d || "", g: e.g, how: x.how || x.note || "" })); else out.push({ id: wk + "-" + i, n: e.n, r: e.r || "", d: e.d || "", how: e.how || e.note || "" }); });
  return out;
}
// the key of the day plan for a date: picked for that date, else the week's
export function dayKey(p, iso, rec) {
  const def = String((p.week || [])[wdOf(iso)] ?? "rest");
  return rec && rec.day != null && (p.dayKeys || []).some(d => String(d[0]) === String(rec.day)) ? String(rec.day) : def;
}
export const labelOf = (p, k) => { const d = (p.dayKeys || []).find(x => String(x[0]) === String(k)); return d ? d[1] + (d[2] ? " · " + d[2] : "") : ""; };
// a date of the plan, as steps in this app's shape (ids = «روتین من»'s, so ticks match)
export function gymDay(G, iso, rec) {
  const p = G.plan, k = dayKey(p, iso, rec);
  let steps = stepsOf(p, k, iso);
  if (rec && rec.skip && p.byDay) steps = steps.filter(s => !s.workout && !["go", "pre", "post"].includes(s.id));
  return { key: k, label: labelOf(p, k) || (isTrainDay(p, k) ? "روز تمرین" : "استراحت"), train: steps.some(s => s.workout),
    steps: steps.map(s => {
      const w = s.workout ? workoutOf(p, s, k) : null, wk = s.workout === true ? k : s.workout;
      const t = w ? String(s.t || "").replace("{name}", w.name || "").replace("{ord}", ORD[+k] || k) : String(s.t || "");
      const ms = s.menu ? menusFor(G, s.menu) : null;
      return { id: String(s.id), h: hm(s.h), t: t.trim(), detail: String(s.detail || ""), tag: s.tag || "", warn: s.warn || "", cheat: !!s.cheat,
        kind: w ? "workout" : s.menu ? "meal" : s.water ? "water" : "step", wk: w ? wk : "", wname: w ? (w.label || w.name || "") : "",
        ex: w ? exList(p, wk, w) : null, menus: ms ? ms.map(m => [String(m[0]), String(m[1] || "")]) : null,
        water: s.water ? (typeof s.water === "number" ? s.water : p.water || 8) : 0 };
    }) };
}
// what a future date will be (for moving a skipped session)
export function futureDay(G, iso, rec) { const k = dayKey(G.plan, iso, rec); return { key: k, train: !(rec && rec.skip) && stepsOf(G.plan, k, iso).some(s => s.workout), taken: !!(rec && rec.moved) }; }
// the plan's HTML pieces, without scripts, event handlers or outside links
export function clean(html) {
  const t = document.createElement("template"); t.innerHTML = String(html || "");
  t.content.querySelectorAll("script,style,iframe,object,embed,link,meta,form,input,button").forEach(n => n.remove());
  t.content.querySelectorAll("*").forEach(n => { for (const a of [...n.attributes]) if (/^on/i.test(a.name) || /^(src|href|style)$/i.test(a.name) && /javascript:|url\(/i.test(a.value) || a.name === "href") n.removeAttribute(a.name); });
  return t.innerHTML;
}
