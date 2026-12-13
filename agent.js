// «هوش لئون» in Grand Leon: the app map, today's state and the ops list (the app-specific half; runner.js is the generic
// half). Owner 2026-12-13: «مدیریت این برنامه باید دست اون هوش مصنوعی باشه»: one sentence («دوره جامع فروش دکتر علوی از
// ۲شنبه ساعت ۳ تا ۸ شب شروع میشه به مدت ۱ ماه هفته‌ای ۱ جلسه») → the right thing in the right place, through the same data
// the app's own forms write (so the planner, the home timeline, reminders and free time all see it), with one undo.
import { makeRunner, isDate, isTime, hhmm, isNum } from "./runner.js?v=70";
import { today, addDays, faFull, weekday, qOn } from "./jdate.js?v=70";

const DIMS = ["body", "mind", "psyche", "work", "money", "people", "meaning", "life"];
const WD = { "یکشنبه": 0, "دوشنبه": 1, "سه‌شنبه": 2, "سه شنبه": 2, "چهارشنبه": 3, "پنجشنبه": 4, "پنج‌شنبه": 4, "جمعه": 5, "شنبه": 6 };
const WDN = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
const uid = () => Math.random().toString(36).slice(2, 10);
const wdOf = v => typeof v === "number" ? v : WD[String(v).trim().replace(/‌/g, "‌")] ?? WD[String(v).trim().replace(/\s+/g, " ")] ?? (/^\d$/.test(String(v)) ? +v : null);
const days = list => (Array.isArray(list) ? list : [list]).map(wdOf);
const faT = t => String(t || "").replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]);
const toM = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };

const MAP = `«گرند لئون»: اپ شخصی لئون برای روز، کارها، هدف‌ها و ۸ بُعد زندگی (body بدن، mind ذهن، psyche روان، work کار، money پول، people روابط، meaning معنا، life محیط و تفریح).
- کارها (quests): یک‌روزه (date)، هفتگی (days = روزهای هفته، با from/until)، یا هر روز. با ساعت (time) و مدت (dur دقیقه) روی تقویم و خط زمانی خانه می‌آیند و یادآور دارند.
- دوره‌ها و کلاس‌ها (mind.courses): اسم، کجا/استاد، تاریخ شروع و پایان، روزهای کلاس، ساعت و مدت، تعداد جلسه. هر روز کلاس خودش روی تقویم و یادآور می‌آید. هر «دوره/کلاس/کارگاه/ترم» این‌جاست، نه در کارها.
- روتین روزانه و خواب: ساعت خواب و بیداری (sleep). «هر روز ساعت ۷ بیدارم کن» یعنی ساعت بیداری 07:00.
- ثبت‌های روز: آب (لیوان)، قدم، وزن (کیلو)، ورزش (دقیقه)، ساعت کار، کار عمیق (ساعت)، مطالعه/مدیتیشن (دقیقه)، سرگرمی (ساعت)، حال (۱ تا ۵).
- پول: درآمد و خرج (تومان)، بدهی و طلب. «پنجاه تومن» یعنی ۵۰٬۰۰۰ تومان، «۳۰۰ تومن» یعنی ۳۰۰٬۰۰۰، «دو میلیون» یعنی ۲٬۰۰۰٬۰۰۰.
- هدف‌ها (goals): هر هدف یک بُعد، مدت (روز) و چند قدم. کتاب‌ها، آدم‌ها، پروژه‌ها، کارهای خانه‌ی تکراری، چشم‌انداز (y1 یک سال، y5، y10، me)، یادداشت.`;

const RULES = `- «جلسه با علی فردا ساعت ۵» یک‌روزه است (task.add). «هر سه‌شنبه ساعت ۶ باشگاه» هفتگی است (task.repeat). «دوره/کلاس» course.add است.
- برای جابه‌جا کردن، پاک کردن یا تیک زدن چیزی که هست، id آن را از state بردار (item.move / item.delete / item.done). اگر چند چیز شبیه هست و معلوم نیست کدام، بپرس.
- پول: فقط چیزی که خودش گفته خرج کرده یا گرفته را ثبت کن؛ هیچ انتقال یا پرداختی انجام نده.
- پاک کردن فقط وقتی خودش گفته پاک کن.`;

// «۲شنبه» / «2 شنبه» → «دوشنبه»: fixed in code so the model can't misread it.
export const norm = t => String(t || "").replace(/([۱-۵1-5])\s*‌?\s*شنبه/g, (_, d) => WDN[("۰۱۲۳۴۵".indexOf(d) > 0 ? "۰۱۲۳۴۵".indexOf(d) : +d) - 1]);

export function agentModule(ctx) {
  const S = () => ctx.S, P = id => { const p = S().parts || (S().parts = {}); return p[id]; };
  const part = (id, blank) => { const p = S().parts || (S().parts = {}); return p[id] || (p[id] = blank); };
  const items = id => part(id, { items: [] }).items;

  // today's facts: the calendar to resolve «دوشنبه», and what already exists (no duplicates, ids to change things)
  function state() {
    const s = S(), t = today(), now = new Date(), d21 = Array.from({ length: 21 }, (_, i) => addDays(t, i));
    const ag = [t, addDays(t, 1)].flatMap(d => ctx.planner.agenda(d).filter(x => x.src !== "m" && x.src !== "e").map(x => ({ id: x.id, t: x.t, date: d, time: x.time || "", dur: x.dur || "", src: x.src })));
    const C = items("mind.courses");
    return {
      about: ctx.about ? ctx.about() : [], // what it has learned about him (learn.js)
      today: t, now: String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0"), todayFa: faFull(t) + "، " + weekday(t),
      days: d21.map(d => d + " " + WDN[new Date(d + "T12:00").getDay()]),
      agendaTodayTomorrow: ag,
      tasks: s.quests.map(q => ({ id: q.id, t: q.t, ...(q.date ? { date: q.date } : q.days && q.days.length ? { days: q.days.map(n => WDN[n]), from: q.from || "", until: q.until || "" } : { every: "day" }), time: q.time || "", dur: q.dur || "" })),
      courses: C.map(c => ({ id: "c:" + c.id, t: c.t, where: c.sub || "", start: c.start || "", end: c.end || "", days: (c.days || []).map(n => WDN[n]), time: c.time || "", dur: c.dur || "", sessions: c.total || "", status: c.status })),
      goals: s.goals.map(g => ({ id: g.id, t: g.t, dim: g.s, end: g.end || "", steps: (g.steps || []).map(x => x.t) })),
      sleep: { bed: s.body.sleep.bed, wake: s.body.sleep.wake }, waterGoal: s.body.waterGoal || 8,
      people: items("people.list").map(x => x.name), books: items("mind.books").map(x => x.t), projects: items("work.projects").filter(x => !x.done).map(x => ({ id: x.id, t: x.t })),
      debtsOpen: items("money.debts").filter(x => !x.done).map(x => ({ id: x.id, who: x.who, dir: x.dir, amt: x.amt })), chores: items("life.chores").map(x => x.t),
    };
  }

  const need = (o, ...k) => k.filter(x => o[x] == null || o[x] === "").length ? "این را کامل نگفتی (" + k.filter(x => o[x] == null || o[x] === "").join("، ") + ")" : "";
  const dimOk = v => !v || DIMS.includes(v);
  const findQ = id => S().quests.find(q => q.id === id), findC = id => String(id).startsWith("c:") && items("mind.courses").find(c => c.id === String(id).slice(2));
  const when = (date, time) => (date ? (date === today() ? "امروز" : date === addDays(today(), 1) ? "فردا" : weekday(date) + " " + faFull(date).split(" ").slice(0, 2).join(" ")) : "") + (time ? " ساعت " + faT(time) : "");

  const OPS = {
    "task.add": { doc: `{t, date, time?, dur?, dim?} کار یا قرار یک‌روزه (date از days، time اگر گفته شد، dur دقیقه، dim یکی از ${DIMS.join("|")})`,
      check: o => need(o, "t", "date") || (!isDate(o.date) ? "تاریخ را نفهمیدم" : o.date < today() ? "این روز گذشته" : "") || (o.time && !isTime(o.time) ? "ساعت را نفهمیدم" : "") || (!dimOk(o.dim) ? "بُعد نامعلوم" : ""),
      apply: o => { S().quests.push({ id: "a" + uid(), t: String(o.t), s: o.dim || "work", xp: 20, date: o.date, ...(o.time ? { time: hhmm(o.time) } : {}), ...(isNum(o.dur) ? { dur: +o.dur } : {}) }); return `«${o.t}» ${when(o.date, o.time)}`; } },
    "task.repeat": { doc: "{t, days:[روزهای هفته به فارسی] (همه‌ی هفت روز = هر روز), time?, dur?, from?, until?, dim?} کار تکراری هفتگی",
      check: o => need(o, "t", "days") || (days(o.days).some(x => x == null) ? "روزهای هفته را نفهمیدم" : "") || (o.time && !isTime(o.time) ? "ساعت را نفهمیدم" : "") || (o.from && !isDate(o.from) || o.until && !isDate(o.until) ? "تاریخ را نفهمیدم" : "") || (!dimOk(o.dim) ? "بُعد نامعلوم" : ""),
      apply: o => { const D = [...new Set(days(o.days))].sort(); S().quests.push({ id: "a" + uid(), t: String(o.t), s: o.dim || "work", xp: 20, ...(D.length < 7 ? { days: D } : {}), ...(o.from ? { from: o.from } : {}), ...(o.until ? { until: o.until } : {}), ...(o.time ? { time: hhmm(o.time) } : {}), ...(isNum(o.dur) ? { dur: +o.dur } : {}) });
        return `«${o.t}» ${D.length < 7 ? "هر " + D.map(n => WDN[n]).join(" و ") : "هر روز"}${o.time ? " ساعت " + faT(hhmm(o.time)) : ""}`; } },
    "course.add": { doc: "{t, where?, days:[روزهای کلاس به فارسی], time, dur (دقیقه), start (اولین جلسه), end?, sessions?} دوره یا کلاس؛ اگر end نگفته ولی تعداد جلسه یا مدت گفته، end را خودت حساب کن",
      check: o => need(o, "t", "days", "time", "start") || (days(o.days).some(x => x == null) ? "روز کلاس را نفهمیدم" : "") || (!isTime(o.time) ? "ساعت کلاس را نفهمیدم" : "") || (!isDate(o.start) ? "شروع را نفهمیدم" : "") || (o.end && (!isDate(o.end) || o.end < o.start) ? "پایان را نفهمیدم" : "") || (o.dur && !(+o.dur >= 15 && +o.dur <= 720) ? "مدت کلاس را نفهمیدم" : ""),
      apply: o => { const D = [...new Set(days(o.days))].sort(), n = isNum(o.sessions) ? Math.max(1, Math.round(+o.sessions)) : 0;
        let end = n ? "" : o.end || ""; if (n) { /* a session count wins over the model's own end date (it counted one Monday too many) */ let c = 0, d = o.start; for (let i = 0; i < 400; i++, d = addDays(d, 1)) if (D.includes(new Date(d + "T12:00").getDay()) && ++c === n) { end = d; break; } }
        const x = { id: uid(), day: today(), t: String(o.t), sub: String(o.where || ""), status: o.start <= today() ? "در حال یادگیری" : "برنامه دارم", have: 0, total: n, start: o.start, end, days: D, time: hhmm(o.time), dur: isNum(o.dur) ? +o.dur : 90 };
        items("mind.courses").push(x);
        return `دوره‌ی «${o.t}»: هر ${D.map(n => WDN[n]).join(" و ")} ساعت ${faT(x.time)}${x.dur ? " تا " + faT(String(Math.floor((toM(x.time) + x.dur) / 60) % 24).padStart(2, "0") + ":" + String((toM(x.time) + x.dur) % 60).padStart(2, "0")) : ""}، از ${when(o.start)}${n ? `، ${n.toLocaleString("fa-IR")} جلسه` : ""}`; } },
    "item.move": { doc: "{id, date?, time?} جابه‌جا کردن کار، دوره یا قدم روتین به روز یا ساعت دیگر (id از state)",
      check: (o, st) => need(o, "id") || (!o.date && !o.time ? "به کی ببرم؟" : "") || (o.date && !isDate(o.date) ? "تاریخ را نفهمیدم" : "") || (o.time && !isTime(o.time) ? "ساعت را نفهمیدم" : "") || (!findQ(o.id) && !findC(o.id) && !st.agendaTodayTomorrow.some(x => x.id === o.id) ? "آن مورد را پیدا نکردم" : ""),
      apply: (o, st) => { const q = findQ(o.id), c = findC(o.id);
        if (q) { if (o.date && q.date) q.date = o.date; else if (o.date && !q.date) { /* a repeating task moved for one day: that day's time only */ }
          if (o.time) { if (q.date || !o.date) q.time = hhmm(o.time); else { const m = (S().dayPlan = S().dayPlan || {}); (m[o.date] = m[o.date] || {})[q.id] = hhmm(o.time); } } return `«${q.t}» رفت به ${when(o.date || q.date, o.time)}`; }
        if (c) { if (o.time) c.time = hhmm(o.time); if (o.date) c.start = o.date; return `دوره‌ی «${c.t}» ${o.time ? "ساعت " + faT(hhmm(o.time)) : ""}${o.date ? " از " + when(o.date) : ""}`; }
        const a = st.agendaTodayTomorrow.find(x => x.id === o.id), d = o.date || a.date, m = (S().dayPlan = S().dayPlan || {}); (m[d] = m[d] || {})[a.id] = hhmm(o.time || a.time); return `«${a.t}» ${when(d, o.time || a.time)}`; } },
    "item.delete": { doc: "{id} پاک کردن کار یا دوره (فقط اگر خودش گفت)",
      check: o => need(o, "id") || (!findQ(o.id) && !findC(o.id) ? "آن مورد را پیدا نکردم" : ""),
      apply: o => { const q = findQ(o.id), c = findC(o.id);
        if (q) { S().quests = S().quests.filter(x => x.id !== q.id); S().done = S().done.filter(x => x !== q.id); return `«${q.t}» پاک شد`; }
        const C = items("mind.courses"); C.splice(C.indexOf(c), 1); return `دوره‌ی «${c.t}» پاک شد`; } },
    "item.done": { doc: "{id} تیک زدن کار امروز",
      check: o => need(o, "id") || (!findQ(o.id) ? "آن کار را پیدا نکردم" : !qOn(findQ(o.id), today()) ? "آن کار برای امروز نیست" : ""),
      apply: o => { const q = findQ(o.id); if (!S().done.includes(q.id)) S().done.push(q.id); return `«${q.t}» تیک خورد`; } },
    "sleep.set": { doc: "{bed?, wake?} ساعت همیشگی خواب و بیداری (مثلاً «هر روز ساعت ۷ بیدارم کن» → wake 07:00)",
      check: o => (!o.bed && !o.wake ? "ساعت را نگفتی" : "") || (o.bed && !isTime(o.bed) || o.wake && !isTime(o.wake) ? "ساعت را نفهمیدم" : ""),
      apply: o => { const sl = S().body.sleep; if (o.bed) sl.bed = hhmm(o.bed); if (o.wake) sl.wake = hhmm(o.wake); sl.mine = true; return [o.wake ? "بیداری هر روز " + faT(hhmm(o.wake)) : "", o.bed ? "خواب " + faT(hhmm(o.bed)) : ""].filter(Boolean).join("، "); } },
    "log": { doc: "{what: water|steps|weight|gym|work|deep|study|calm|fun|mood, n} ثبت امروز (water لیوانِ اضافه، steps کل قدم، weight کیلو، gym دقیقه، work و deep و fun ساعت، study و calm دقیقه، mood ۱ تا ۵)",
      check: o => need(o, "what", "n") || (!["water", "steps", "weight", "gym", "work", "deep", "study", "calm", "fun", "mood"].includes(o.what) ? "این ثبت را بلد نیستم" : "") || (!isNum(o.n) ? "عدد را نفهمیدم" : "") || (o.what === "mood" && !(+o.n >= 1 && +o.n <= 5) ? "حال باید از ۱ تا ۵ باشد" : "") || (o.what === "weight" && !(+o.n > 20 && +o.n < 300) ? "وزن را نفهمیدم" : ""),
      apply: o => { const n = +o.n, A = ctx.auto, map = { water: ["water", n], steps: ["steps", n], weight: ["wtabs", n], gym: ["gymm", n], work: ["workh", n], deep: ["metric", { id: "work.deep", n }], study: ["metric", { id: "mind.study", n }], calm: ["metric", { id: "psyche.calm", n }], fun: ["metric", { id: "life.fun", n }], mood: ["mood", n] }[o.what];
        A.act(map[0], map[1], true); return { water: `${n.toLocaleString("fa-IR")} لیوان آب`, steps: `${n.toLocaleString("fa-IR")} قدم`, weight: `وزن ${n.toLocaleString("fa-IR")}`, gym: `${n.toLocaleString("fa-IR")} دقیقه ورزش`, work: `${n.toLocaleString("fa-IR")} ساعت کار`, deep: `${n.toLocaleString("fa-IR")} ساعت کار عمیق`, study: `${n.toLocaleString("fa-IR")} دقیقه مطالعه`, calm: `${n.toLocaleString("fa-IR")} دقیقه آرامش`, fun: `${n.toLocaleString("fa-IR")} ساعت سرگرمی`, mood: "حال امروز" }[o.what]; } },
    "money.add": { doc: "{dir: out|in, amt (تومان), cat?, note?} خرجی که کرده یا پولی که گرفته (فقط ثبت)",
      check: o => need(o, "amt") || (!(+o.amt > 0) ? "مبلغ را نفهمیدم" : "") || (o.dir && !["out", "in"].includes(o.dir) ? "خرج بود یا درآمد؟" : ""),
      apply: o => { ctx.auto.act("spend", { amt: Math.round(+o.amt), dir: o.dir === "in" ? "in" : "out", cat: o.cat ? String(o.cat) : "", note: String(o.note || "") }, true); return `${o.dir === "in" ? "درآمد" : "خرج"} ${Math.round(+o.amt).toLocaleString("fa-IR")} تومان${o.note ? " (" + o.note + ")" : ""}`; } },
    "debt.add": { doc: "{dir: owe (بدهکارم)|owed (طلب دارم), who, amt, due?, note?}",
      check: o => need(o, "dir", "who", "amt") || (!["owe", "owed"].includes(o.dir) ? "بدهی است یا طلب؟" : "") || (!(+o.amt > 0) ? "مبلغ را نفهمیدم" : "") || (o.due && !isDate(o.due) ? "سررسید را نفهمیدم" : ""),
      apply: o => { items("money.debts").push({ id: uid(), done: false, dir: o.dir, who: String(o.who), amt: Math.round(+o.amt), due: o.due || "", note: String(o.note || "") }); return `${o.dir === "owe" ? "بدهی به" : "طلب از"} ${o.who}: ${Math.round(+o.amt).toLocaleString("fa-IR")} تومان`; } },
    "goal.add": { doc: `{t, dim, days, why?, steps?:[{t, days}]} هدف تازه (dim یکی از ${DIMS.join("|")})`,
      check: o => need(o, "t", "dim", "days") || (!DIMS.includes(o.dim) ? "بُعد هدف نامعلوم" : "") || (!(+o.days >= 1) ? "مدت هدف را نفهمیدم" : ""),
      apply: o => { ctx.coach.applyGoals([{ t: o.t, dim: o.dim, days: +o.days, why: o.why || "", steps: o.steps || [] }]); return `هدف «${o.t}» (${(+o.days).toLocaleString("fa-IR")} روز)`; } },
    "goal.edit": { doc: "{id, t?, days?, why?} عوض کردن هدفی که هست",
      check: o => need(o, "id") || (!S().goals.some(g => g.id === o.id) ? "آن هدف را پیدا نکردم" : "") || (o.days && !(+o.days >= 1) ? "مدت را نفهمیدم" : ""),
      apply: o => { const g = S().goals.find(x => x.id === o.id); ctx.coach.applyGoals([{ same: g.id, t: o.t || g.t, dim: g.s, days: o.days ? +o.days : g.days || 30, why: o.why != null ? o.why : g.why || "", steps: g.steps || [] }]); return `هدف «${o.t || g.t}» به‌روز شد`; } },
    "goal.delete": { doc: "{id} پاک کردن هدف (فقط اگر خودش گفت)",
      check: o => need(o, "id") || (!S().goals.some(g => g.id === o.id) ? "آن هدف را پیدا نکردم" : ""),
      apply: o => { const g = S().goals.find(x => x.id === o.id); S().goals = S().goals.filter(x => x.id !== o.id); return `هدف «${g.t}» پاک شد`; } },
    "book.add": { doc: "{t, author?, status?: می‌خواهم بخوانم|در حال خواندن|خواندم}",
      check: o => need(o, "t") || (items("mind.books").some(b => b.t === o.t) ? "این کتاب از قبل هست" : ""),
      apply: o => { items("mind.books").push({ id: uid(), day: today(), t: String(o.t), sub: String(o.author || ""), status: ["می‌خواهم بخوانم", "در حال خواندن", "خواندم"].includes(o.status) ? o.status : "می‌خواهم بخوانم", have: 0, total: 0 }); return `کتاب «${o.t}»`; } },
    "person.add": { doc: "{name, circle?: خانواده|شریک زندگی|دوست|همکار|سایر, note?}",
      check: o => need(o, "name") || (items("people.list").some(p => p.name === o.name) ? "این آدم از قبل هست" : ""),
      apply: o => { items("people.list").push({ id: uid(), log: [], name: String(o.name), circle: ["خانواده", "شریک زندگی", "دوست", "همکار", "سایر"].includes(o.circle) ? o.circle : "سایر", every: 14, bd: 0, bm: 0, note: String(o.note || "") }); return `${o.name} به آدم‌های مهم`; } },
    "project.add": { doc: "{t, deadline?}", check: o => need(o, "t") || (o.deadline && !isDate(o.deadline) ? "مهلت را نفهمیدم" : ""),
      apply: o => { items("work.projects").push({ id: uid(), tasks: [], done: false, t: String(o.t), deadline: o.deadline || "" }); return `پروژه‌ی «${o.t}»`; } },
    "chore.add": { doc: "{t, every (هر چند روز)} کار تکراری خانه", check: o => need(o, "t", "every") || (!(+o.every >= 1) ? "هر چند روز؟" : ""),
      apply: o => { items("life.chores").push({ id: uid(), last: "", t: String(o.t), every: Math.round(+o.every) }); return `«${o.t}» هر ${(+o.every).toLocaleString("fa-IR")} روز`; } },
    "vision.set": { doc: "{y1?, y5?, y10?, me?} نوشتن چشم‌انداز (فقط بخش‌هایی که گفته)", check: o => (!o.y1 && !o.y5 && !o.y10 && !o.me ? "چه چیزی بنویسم؟" : ""),
      apply: o => { const v = part("meaning.vision", { v: {}, at: "" }); for (const k of ["y1", "y5", "y10", "me"]) if (o[k]) v.v[k] = String(o[k]); v.at = today(); return "چشم‌انداز به‌روز شد"; } },
    "water.goal": { doc: "{n} هدف لیوان آب روزانه", check: o => (!(+o.n >= 1 && +o.n <= 30) ? "چند لیوان؟" : ""), apply: o => { S().body.waterGoal = Math.round(+o.n); return `هدف آب ${Math.round(+o.n).toLocaleString("fa-IR")} لیوان`; } },
    "note.add": { doc: "{t} یادداشت برای خودش یا مربی", check: o => need(o, "t"),
      apply: o => { const V = S().voice || (S().voice = { notes: [], who: "" }); V.notes.push({ id: uid(), ts: Date.now(), day: today(), t: String(o.t).slice(0, 600), said: ["یادداشت"] }); V.notes = V.notes.slice(-200); return "یادداشت شد"; } },
  };

  const runner = makeRunner({ map: MAP, ops: OPS, state, rules: RULES,
    snapshot: () => JSON.stringify(S()), restore: j => ctx.replace(JSON.parse(j)), commit: () => { ctx.save(); ctx.render(); if (ctx.push) ctx.push.soon(); } });
  return { run: (text, o) => runner.run(norm(text), o), norm, state, ops: OPS, runner };
}
