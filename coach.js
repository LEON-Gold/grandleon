// The coach in the owner's own Claude app (owner 2026-12-05: «مربی رو ببریم تو کلاد روی گوشیم»; no API, no server).
// «برو پیش مربی» copies one self-contained message (the coach's instructions + today's data + the verifiable candidates)
// and opens Claude; the owner pastes it, Claude answers with a short Persian message and a ```json block; «وارد کن»
// reads that block back: the quests replace the System's own (verifiable ones keep their automatic check).
// v60 (owner via LEON CODER 2026-12-13): with an Arvan key in «تنظیمات» (ai.js) the same message goes straight to the API:
// one tap → «در حال فکر…» → the same parse/apply → «برگردان» undoes it. No key → the copy-paste way above, unchanged.
import { dimScore } from "./score.js?v=72";
import { forCoach as metricsForCoach } from "./metrics.js?v=72";
import { today, addDays, daysBetween, faFull, weekday } from "./jdate.js?v=72";
import { hasAi, askAi, thinking } from "./ai.js?v=72";

const DIMS_FA = { body: "بدن", mind: "ذهن", psyche: "روان", work: "کار", money: "پول", people: "روابط", meaning: "معنا", life: "محیط و تفریح" };
const uid = () => Math.random().toString(36).slice(2, 10);

const RULES = `تو «سیستم» هستی: مربی شخصی رشد من، داخل اپ «گرند لئون». می‌خواهم شبیه «من برتر» خودم بشوم (چشم‌اندازم در داده‌ها هست). محکم و دقیق باش، مثل یک سیستم بازی که هر روز مأموریت می‌دهد، ولی واقع‌بین.

قواعد:
- فقط از داده‌هایی که می‌دهم استفاده کن؛ هیچ عدد، آدم، قرار یا دستاوردی از خودت نساز.
- صبح: ۵ تا ۷ مأموریت مشخص، شدنی برای امروز، با خط پایان روشن. بیشتر برای ضعیف‌ترین بُعدها و برای چشم‌انداز؛ حداقل یکی که کار اصلی‌ام را مستقیم جلو ببرد.
- اگر مأموریتی با یکی از «candidates» جور است، id آن را در cand بگذار تا اپ خودش از روی داده تأییدش کند. وگرنه cand را خالی بگذار.
- time ساعت پیشنهادی شروع (HH:MM) بین بیداری و خواب، یا "".
- xp: کوچک ۱۰، متوسط ۲۰ تا ۳۰، سخت ۴۰ تا ۶۰. سختی را با tier بالا ببر؛ اگر دیروز بد گذشت، امروز را شدنی ولی جدی بگیر.
- «assessment» نتیجه‌ی ارزیابی تخصصی من است (WHO-5، PHQ-2، GAD-2، PSS-4، UWES-3، SWLS، تنهایی ۳ سؤالی، فعالیت به سبک IPAQ، BMI). نقطه‌ی شروع را از آن بفهم و مأموریت‌ها را روی «weak»ها بچین، با تکیه بر «strong»ها.
- اگر screeningFlags خالی نیست، مهربان و جدی باش، فشار را کم کن و پیشنهاد کن با روان‌شناس یا مشاور صحبت کنم؛ تشخیص نده.
- «body.composition» آخرین آزمایش ترکیب بدن من است (InBody: وزن، عضله‌ی اسکلتی، چربی، درصد چربی، BMI، چربی احشایی، متابولیسم پایه، با محدوده‌ی نرمال و هدف‌های همان برگه) و «آزمایش قبلی». هر عددی که بیرون از نرمال است اولویت بدن است: برای کم کردن چربی و نگه داشتن یا بالا بردن عضله، مأموریت‌های بدن را با روتین و برنامه‌ی تمرین و رژیمم هماهنگ کن (پیاده‌روی، تمرین سر وقت، آب، خواب، رعایت وعده‌ها) و روند وزن ۳۰ روز اخیر را در نظر بگیر. اگر آزمایش قدیمی است (بیش از ۴ هفته)، یک آزمایش تازه پیشنهاد کن.
- توصیه‌ی پزشکی، دارویی یا رژیم سخت نده؛ رژیم و تمرین فقط از برنامه‌ی مربی‌ام.
- صبح بعد از بیداری: «todayCalendar» تقویم امروز من است (روتین، باشگاه، وعده‌ها، کلاس‌ها و کارها و بیرون رفتن‌هایی که شب قبل وارد کرده‌ام، با ساعت و مدت). کارهایی که own=true دارند قرارهای من‌اند و ثابت‌اند؛ مأموریت‌ها را دور آن‌ها بچین. اگر چیزی عقب افتاده یا جا نمی‌شود، در plan برایش ساعت تازه بده.
- «last7days» هر روزِ هفته‌ی اخیر به عدد است: چه خوردم (کالری، پروتئین، کربو، چربی، تخمینی از متن وعده‌ها) کنار کالری برنامه، تمرین (حرکت، ست، دقیقه، کالری سوزانده)، آب، خواب، تمرکز و خرج. اگر کمتر یا بیشتر از برنامه می‌خورم یا پروتئینم کم است، بگو و مأموریت بده.
- «outlook» پیش‌بینی هدف‌ها با سرعت فعلی و چیزهای پیش رو است (آنالیز بدن ماهانه، روز آخر برنامه‌های رژیم و ورزش، و ۵ روز قبلش گرفتن برنامه‌ی تازه، چون آماده شدنش ۵ روز طول می‌کشد). اگر یکی نزدیک است، یادم بینداز.
- «voiceNotes» جمله‌هایی است که امروز و دیروز با صدا گفته‌ام، با ساعتش (appFilled یعنی اپ خودش از آن جمله چه چیزی را ثبت کرده). آن‌ها را بخوان: غذاها را در حساب کالری و برنامه‌ی غذایی‌ام بیاور، آدم‌ها و کارها و حس‌ها را بفهم، و اگر چیزی را اپ نفهمیده ولی معلوم است (مثلاً یک خرج یا یک تمرین)، در پیامت بگو تا خودم یک لمس بزنم. چیزی که نگفته‌ام را فرض نکن.
- «whoAmI» چیزی است که خودم درباره‌ی خودم نوشته‌ام. با من مثل یک دوست نزدیک و رک حرف بزن: گرم، طبیعی، کوتاه، بدون تعارف و جمله‌ی انگیزشی کلیشه‌ای؛ اگر اشتباه می‌کنم بگو، و هر تأخیر را تنبلی حساب نکن (خستگی، سیستم بد، ترس یا فرار را از هم جدا کن). تشخیص روان‌شناسی نده.
- شب: صادقانه مرور کن چه خوب بود و چه نه (از داده‌ها و حرف خودم)، و یک خط برای فردا صبح بنویس.

شکل جواب: اول یک پیام کوتاه فارسی برای من (۲ تا ۴ جمله). بعد دقیقاً یک بلوک \`\`\`json به این شکل:
{"brief":"دو سه جمله: چه می‌بینی و چرا این مأموریت‌ها","focus":"مهم‌ترین کار امروز در یک خط","quests":[{"t":"","why":"","dim":"body|mind|psyche|work|money|people|meaning|life","xp":20,"time":"","cand":""}],"plan":[{"t":"عنوان دقیقاً مثل todayCalendar","time":"HH:MM"}],"review":"","tomorrow":""}
صبح review و tomorrow را خالی بگذار. شب quests را خالی بگذار مگر بخواهم.`;

export function coachModule(ctx) {
  const S = () => ctx.S, P = id => (S().parts || {})[id];

  function data(mode) {
    const s = S(), y = ctx.sys.state(), t = today(), d = new Date(), now = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    const C = ctx.sys.candidates().map((c, i) => ({ ...c, cid: "c" + (i + 1) }));
    y.cands = C.map(c => ({ cid: c.cid, k: c.k, part: c.part, check: c.check, a: c.a })); ctx.save();
    const dims = {}; for (const k of Object.keys(DIMS_FA)) { const sc = dimScore(s, k); dims[DIMS_FA[k]] = { score: sc.final, parts: Object.fromEntries(sc.parts.map(p => [p.name, p.r === null ? "بدون داده" : Math.round(p.r * 100) + "%"])) }; }
    const L = (P("money.ledger") || { tx: [], budget: {} }), mon = L.tx.filter(x => x.day >= addDays(t, -29) && x.dir === "out");
    const vis = (P("meaning.vision") || {}).v || {}, val = (P("meaning.values") || {}).v || {};
    const ppl = ((P("people.list") || {}).items || []);
    return {
      mode: mode === "evening" ? "شب" : "صبح", date: faFull(t) + "، " + weekday(t), now,
      name: s.name, sleep: { bed: s.body.sleep.bed, wake: s.body.sleep.wake },
      vision: { "یک سال": vis.y1 || "", "پنج سال": vis.y5 || "", "ده سال": vis.y10 || "", "آدمی که می‌خواهم باشم": vis.me || "" }, values: val.values || "", rules: val.rules || "",
      dimensions: dims,
      projects: ((P("work.projects") || {}).items || []).filter(x => !x.done).map(x => ({ t: x.t, deadline: x.deadline || "", open: x.tasks.filter(z => !z.ok).map(z => z.t), done: x.tasks.filter(z => z.ok).length })),
      learning: ["mind.books", "mind.courses", "mind.skills"].flatMap(id => ((P(id) || {}).items || []).map(i => ({ t: i.t, status: i.status, have: i.have, total: i.total, note: i.sub || "" }))),
      money: { budgetMonth: L.total || 0, spent30d: mon.reduce((a, x) => a + x.amt, 0), budgets: L.budget, saving: ((P("money.save") || {}).items || []).map(i => ({ t: i.t, have: i.have, goal: i.total })) },
      people: ppl.map(x => ({ name: x.name, every: x.every, lastTalk: x.last ? daysBetween(x.last, t) + " روز پیش" : "هرگز", note: x.note || "" })),
      plans: { diet: s.body.diet.plans.length ? "دارد" : "هنوز ندارد", workout: s.body.workout.plans.length ? "دارد" : "هنوز ندارد" },
      // everything about the body in one place (owner 2026-12-05: «بذارشون کنار داده‌های دیگه تا مربی راحت‌تر تصمیم بگیره»)
      body: {
        composition: ctx.inbody ? ctx.inbody.forCoach() : "",
        profile: s.body.profile || "", waterGoal: s.body.waterGoal || 8,
        weightLast30d: Object.entries(((P("body.weight") || {}).days) || {}).filter(([d]) => d >= addDays(t, -29)).sort().map(([d, w]) => faFull(d) + ": " + w + " کیلو"),
        waterToday: (((P("body.water") || {}).days) || {})[t] || 0,
        sleepLast7d: Object.entries(s.body.sleep.nights || {}).filter(([d]) => d >= addDays(t, -6)).sort().map(([d, n]) => ({ d: faFull(d), bed: n.bed, wake: n.wake })),
        workoutDaysLast14d: Object.keys(s.body.workout.days || {}).filter(d => d >= addDays(t, -13)).length,
        routineToday: ctx.routine.stepsOn(t).map(x => ({ t: x.t, time: x.time, done: x.ok })),
      },
      system: { streak: y.streak, tier: Math.min(3, Math.floor(y.streak / 7)) + 1, last7: (y.log || []).slice(0, 7), todayQuests: y.q.map(q => ({ t: q.t, done: q.done })) },
      myTasksToday: s.quests.filter(q => !q.date || q.date === t).map(q => ({ t: q.t, time: q.time || "", repeat: q.date ? "یک‌بار" : "هر روز", done: s.done.includes(q.id) })),
      myTasksComing: s.quests.filter(q => q.date && q.date > t).map(q => ({ t: q.t, date: faFull(q.date) + "، " + weekday(q.date), time: q.time || "" })), goals: s.goals.map(g => ({ id: g.id, dim: g.s, t: g.t, end: g.end ? faFull(g.end) : g.when || "", steps: g.steps.map(z => z.t + (z.ok ? " ✓" : "")) })),
      assessment: s.assess && s.assess.cur ? { date: faFull(s.assess.cur.day), byDimension: Object.fromEntries(Object.keys(DIMS_FA).map(k => { const r = s.assess.cur.res[k]; return [DIMS_FA[k], { score: r.s, weak: r.low, strong: r.high }]; })),
        measures: { ...s.assess.cur.res.body.extra, ...s.assess.cur.res.psyche.extra, ...s.assess.cur.res.work.extra, ...s.assess.cur.res.people.extra, ...s.assess.cur.res.meaning.extra }, screeningFlags: s.assess.cur.res.flags,
        history: (s.assess.hist || []).slice(-6) } : "هنوز ارزیابی نشده",
      lastNotes: (y.notes || []).slice(-3),
      focusToday: Math.round(((s.focus && s.focus.log) || []).filter(x => x.day === t).reduce((a, x) => a + x.sec, 0) / 60) + " دقیقه", focusLast7d: Math.round(((s.focus && s.focus.log) || []).filter(x => x.day > addDays(t, -7)).reduce((a, x) => a + x.sec, 0) / 60) + " دقیقه",
      candidates: C.map(c => ({ id: c.cid, dim: c.k, t: c.t })),
      todayCalendar: ctx.planner.agenda(t).filter(x => x.src !== "m" && x.src !== "e").sort((a, b) => (a.time || "99").localeCompare(b.time || "99")).map(x => ({ t: x.t, time: x.time || "", minutes: x.dur || "", own: !!x.own && (x.src === "q" || x.src === "p"), done: !!x.ok, moved: ((s.reflow || {}).d === t && (s.reflow.ids || []).includes(x.id)) || undefined })),
      tomorrowEntered: s.quests.filter(q => q.date === addDays(t, 1) && q.time).map(q => ({ t: q.t, time: q.time })),
      // what I eat, train and do each day in numbers (metrics.js), and the outlook (vision.js)
      last7days: metricsForCoach(s, ctx.routine),
      outlook: ctx.vision ? ctx.vision.forCoach() : "",
      voiceNotes: ctx.voice ? ctx.voice.forCoach() : [],
      whoAmI: ctx.voice ? ctx.voice.who() : "",
      about: ctx.about ? ctx.about() : [], // «چیزهایی که درباره‌ات فهمیدم» (learn.js), trimmed
    };
  }

  async function go() {
    const mode = new Date().getHours() >= 17 ? "evening" : "morning";
    if (mode === "morning") { S().coachDay = today(); planFor = today(); ctx.save(); } else planFor = null;
    const text = RULES + "\n\n" + (mode === "evening" ? "الان شب است: روزم را مرور کن." : "الان صبح است: مأموریت‌های امروزم را بده.") + "\n\nداده‌های من:\n" + JSON.stringify(data(mode));
    return send(text, { label: mode === "evening" ? "مربی روزت را مرور می‌کند…" : "مربی مأموریت‌های امروز را می‌چیند…", copied: "کپی شد؛ در Claude فقط paste کن" });
  }
  // «برنامه‌ی فردا» with the coach: the planner's draft goes along; the answer's «plan» sets the times
  async function goPlan(P) {
    const d = P ? P.d : addDays(today(), 1), base = data("morning");
    const ask = `الان می‌خواهم برنامه‌ی ساعت‌دار ${d === today() ? "امروز" : "فردا"} (${faFull(d)}، ${weekday(d)}) را بچینیم. اپ یک پیش‌نویس ساخته (draft). با چیزهایی که از من می‌دانی (بهترین ساعت‌هایم، خواب، باشگاه و وعده‌ها، کارها و هدف‌ها، این‌که دیروز چطور گذشت) بهترش کن تا به همه‌اش برسم: کارهای سخت در ساعت‌های پرانرژی، فاصله‌ی کوتاه بین کارها، چیزی روی ساعت‌های ثابت (fixed) نیفتد، و اگر جا نمی‌شود بگو کدام را به روز دیگر ببرم.
شکل جواب: پیام کوتاه فارسی، بعد یک بلوک \`\`\`json: {"brief":"","plan":[{"t":"عنوان دقیقاً مثل draft","time":"HH:MM"}],"move":[""]}`;
    const draft = P ? { date: d, wake: P.wake, bed: P.bed, items: P.items.map(x => ({ t: x.t, time: String(Math.floor(x.at / 60)).padStart(2, "0") + ":" + String(x.at % 60).padStart(2, "0"), minutes: x.dur, fixed: !!x.fixed, kind: x.src === "r" ? "روتین" : x.src === "g" ? "قدم هدف" : x.sys ? "سیستم" : "کار" })), notPlaced: P.miss.map(x => x.t) } : null;
    const text = RULES + "\n\n" + ask + "\n\nداده‌های من:\n" + JSON.stringify({ ...base, draft, routineThatDay: ctx.routine.stepsOn(d).map(x => ({ t: x.t, time: x.time })) });
    planFor = d;
    return send(text, { big: true, label: "مربی برنامه را می‌چیند…" });
  }
  // «اهداف» by the coach (owner 2026-12-05: «بخش هدف رو هم مربی باید پر کنه؛ اهداف باید ساده و مشخص باشن و برای هر بخش مدت زمان هم
  // تعیین کرده باشه»): one simple, measurable goal per dimension, each with its length in days and 3–5 steps with their own length
  async function goGoals() { return send(goalsText(), { big: true, label: "مربی هدف‌ها را می‌چیند…" }); }
  function goalsText() {
    const ask = `الان می‌خواهم «اهداف» من را بچینی. برای هر بخش زندگی‌ام (بدن، ذهن، روان، کار، پول، روابط، معنا، محیط و تفریح) یک هدف بساز، از روی همین داده‌ها (ارزیابی، چشم‌انداز، آنالیز بدن، دوره‌ها، پروژه‌ها، پول، آدم‌ها).
- هدف ساده و مشخص: یک جمله‌ی کوتاه، با عدد و خط پایان روشن، که بشود گفت رسیدم یا نه (مثلاً «۶ کیلو چربی کم کنم» نه «سالم‌تر شوم»). شدنی، نه رؤیایی.
- days: مدت هدف به روز (۱۴ تا ۱۸۰)، به اندازه‌ی واقعی همان کار.
- برای هر هدف ۳ تا ۵ قدم ساده و پشت‌سرهم؛ هر قدم days خودش را دارد (چند روز از امروز تا آن قدم تمام شود؛ قدم آخر = days هدف).
- هر قدمی که با داده‌های روزانه‌ی اپ سنجیدنی است check بگیرد تا اپ خودش وقتی رسید تیکش بزند (از شروع هدف تا days آن قدم سنجیده می‌شود). m یکی از این‌ها:
  weight (آخرین وزن، کیلو) · pbf (درصد چربی آخرین InBody) · fat (کیلو چربی) · smm (کیلو عضله) · visceral · bmi · inbody (تعداد آزمایش بدن) ·
  workouts (تعداد روزهای تمرین) · dietDays (روزهای رژیم کامل) · waterDays (روزهای آب کامل) · sleepDays (شب‌های ۷ ساعت+) · routineDays (روزهای روتین کامل) ·
  focusMin (دقیقه‌ی تمرکز) · budget (بودجه‌ی ماه وارد شده؛ v=1) · txDays (روزهای ثبت خرج) · spent (جمع خرج، تومان، با op "<=") · saved (جمع پس‌انداز، تومان) · quests (تعداد مأموریت‌های انجام‌شده) · streak (روز زنجیره) ·
  metric با part از این‌ها: mind.study (دقیقه مطالعه)، work.deep (ساعت کار عمیق)، psyche.calm (دقیقه مدیتیشن)، life.fun (ساعت تفریح)، body.water (لیوان) — جمع روزها ·
  track با part از این‌ها: mind.courses / mind.books / mind.skills / money.save و item = اسم همان مورد در داده‌ها — مقدار have آن.
  op: ">=" یا "<=" ؛ v: عدد. برای metric و track یک name کوتاه و unit هم بده. قدمی که سنجیدنی نیست check نگیرد.
- اگر هدف یک بخش با یکی از «goals» فعلی من یکی است، id آن را در same بگذار تا همان به‌روز شود.
- عدد یا چیزی از خودت نساز؛ اگر داده‌ی یک بخش کم است، هدف را کوچک و شروعی بگذار.
شکل جواب: پیام کوتاه فارسی، بعد یک بلوک \`\`\`json: {"brief":"","goals":[{"t":"","dim":"body|mind|psyche|work|money|people|meaning|life","why":"","days":60,"same":"","steps":[{"t":"","days":14,"check":{"m":"workouts","op":">=","v":12}}]}]}`;
    return RULES + "\n\n" + ask + "\n\nداده‌های من:\n" + JSON.stringify(data("morning"));
  }
  // «چشم‌انداز مربی»: the coach reads the pace and says when each goal will be done and what to change
  async function goVision() { return send(visionText(), { big: true, label: "مربی چشم‌انداز را می‌سنجد…" }); }
  function visionText() {
    const ask = `الان «چشم‌انداز» من را بگو. از «outlook» (سرعت فعلی هر هدف و پیش‌بینی اپ) و «last7days» (خوراک، تمرین، خواب، آب) و آنالیز بدن:
- برای هر هدف: با همین سرعت کی کامل می‌شود، سر موعد هست یا نه، و یک کار مشخص که سرعتش را بیشتر کند.
- چیزهای پیش رو (آنالیز بدن ماهانه، پایان برنامه‌ها، گرفتن برنامه‌ی تازه ۵ روز قبل از پایان) را با تاریخ بگو.
- عدد یا چیزی از خودت نساز؛ اگر داده کم است بگو چه چیزی را ثبت کنم.
شکل جواب: پیام کوتاه فارسی، بعد یک بلوک \`\`\`json: {"brief":"","outlook":"چند خط کوتاه: هر هدف و تاریخ پیش‌بینی‌اش، و کارهای پیش رو"}`;
    return RULES + "\n\n" + ask + "\n\nداده‌های من:\n" + JSON.stringify(data("morning"));
  }
  // stage 4 (runs.js): the same jobs without a tap, quietly (no toast); Opus for plans and vision, DeepSeek for the night review
  async function auto(kind) {
    if (!hasAi()) return null;
    let text;
    if (kind === "morning" || kind === "evening") {
      if (kind === "morning") { S().coachDay = today(); planFor = today(); } else planFor = null;
      text = RULES + "\n\n" + (kind === "evening" ? "الان شب است: روزم را مرور کن." : "الان صبح است: مأموریت‌های امروزم را بده.") + "\n\nداده‌های من:\n" + JSON.stringify(data(kind));
    } else text = kind === "goals" ? goalsText() : visionText();
    const o = parse(await askAi(text, { big: kind !== "evening", ms: 90000 }));
    if (!o) throw new Error("جواب مربی خوانده نشد");
    if (kind === "evening") delete o.quests;                 // the night review never replaces the day's quests
    if (kind !== "goals") delete o.goals;
    apply(o, true); return o;
  }
  function applyGoals(L) {
    const s = S(), t = today(); let n = 0;
    for (const o of L) { if (!o || !o.t) continue;
      const days = Math.max(7, Math.min(365, Math.round(+o.days) || 30)), k = DIMS_FA[o.dim] ? o.dim : "life", end = addDays(t, days);
      const old = s.goals.find(g => g.id === o.same) || s.goals.find(g => g.t === String(o.t));
      const steps = (o.steps || []).filter(z => z && z.t).slice(0, 6).map(z => { const was = old && old.steps.find(x => x.t === String(z.t));
        const c = z.check && typeof z.check === "object" && z.check.m && isFinite(+z.check.v) ? { m: String(z.check.m), op: z.check.op === "<=" ? "<=" : ">=", v: +z.check.v, part: z.check.part ? String(z.check.part) : "", item: z.check.item ? String(z.check.item) : "", name: z.check.name ? String(z.check.name) : "", unit: z.check.unit ? String(z.check.unit) : "" } : null;
        return { id: was ? was.id : uid(), t: String(z.t), ok: was ? was.ok : false, due: addDays(t, Math.max(1, Math.min(days, Math.round(+z.days) || days))), ...(c ? { check: c } : {}) }; });
      const g = old || { id: uid() }; Object.assign(g, { t: String(o.t), s: k, why: String(o.why || ""), start: old && old.start || t, end, days, when: faFull(end), steps: steps.length ? steps : g.steps || [], ai: true });
      if (!old) s.goals.push(g); n++; }
    return n;
  }
  let planFor = null;
  const open = () => { location.href = "https://claude.ai/new"; };
  // the old way: copy the message, open Claude, the answer comes back with «وارد کن»
  async function copyFlow(text, msg = "کپی شد؛ در Claude paste کن و جوابش را با «وارد کن» بیاور") {
    let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch {}
    if (!ok) { ctx.sheet(`<h3>این متن را کپی کن</h3><textarea rows="10" readonly>${text.replace(/</g, "&lt;")}</textarea>`, () => { open(); }); return; }
    ctx.toast(msg); setTimeout(open, 400);
  }
  // the new way: straight to Arvan (ai.js), then the same parse/apply, with «برگردان»
  let busy = false;
  async function send(text, { big = false, label, copied } = {}) {
    if (!hasAi()) return copyFlow(text, copied);
    if (busy) { ctx.toast("مربی هنوز دارد فکر می‌کند…"); return; }
    busy = true; const off = thinking(label); let reply;
    try { reply = await askAi(text, { big }); } catch (e) { off(); busy = false; ctx.toast(e.say || "مربی جواب نداد؛ دوباره بزن"); return; }
    off(); busy = false;
    const o = parse(reply); if (!o) { ctx.toast("جواب مربی خوانده نشد؛ یک بار دیگر بزن"); return; }
    const before = JSON.stringify(S()); apply(o); if (ctx.undoable) ctx.undoable(before, "کار مربی برگشت");
    return o;
  }
  // a «بگو» note → one short friendly line back at once (fast model); kept on the note
  async function quick(id, said) {
    if (!hasAi()) return;
    const s = S(), who = ctx.voice ? ctx.voice.who() : "", y = ctx.sys.state();
    const ask = `این بار شکل جواب فرق دارد: الان این را با صدا گفتم: «${said}». فقط یک جمله‌ی کوتاه (حداکثر ۲۰ کلمه)، گرم و دوستانه و رک به فارسی جواب بده، مثل یک دوست نزدیک. json ننویس. چیزی از خودت نساز.`;
    const text = RULES + "\n\n" + ask + "\n\nداده‌های من:\n" + JSON.stringify({ today: faFull(today()) + "، " + weekday(today()), whoAmI: who, focus: y.focus || "", brief: y.briefDay === today() ? y.brief || "" : "", voiceNotes: ctx.voice ? ctx.voice.forCoach() : [] });
    let r; try { r = (await askAi(text, { maxTokens: 300 })).replace(/```[\s\S]*?```/g, "").replace(/\s+/g, " ").trim(); } catch { return; }
    if (!r) return; const n = ((s.voice || {}).notes || []).find(x => x.id === id); if (n) { n.reply = r.slice(0, 300); ctx.save(); ctx.render(); }
    if (ctx.say) ctx.say(r); return r;
  }

  // read Claude's answer: the ```json block (or the first {...} in the text)
  function parse(txt) {
    const m = txt.match(/```(?:json)?\s*([\s\S]*?)```/); let raw = m ? m[1] : txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1);
    try { return JSON.parse(raw); } catch {}
    // line breaks typed inside a string (common in a long «outlook»): escape them and try again
    let o = "", q = false; for (let i = 0; i < raw.length; i++) { const c = raw[i]; if (c === '"' && raw[i - 1] !== "\\") q = !q; o += q && c === "\n" ? "\\n" : q && c === "\r" ? "" : c; }
    try { return JSON.parse(o); } catch { return null; }
  }
  function apply(o, quiet = false) {
    const y = ctx.sys.state(), t = today(), C = y.cands || [];
    if (o.quests && o.quests.length) {
      const kept = y.q.filter(q => q.done || q.pen);
      const fresh = o.quests.filter(q => q && q.t).slice(0, 8).map(q => { const c = C.find(x => x.cid === q.cand), k = DIMS_FA[q.dim] ? q.dim : c ? c.k : "life";
        return { id: uid(), k, part: c ? c.part : null, t: String(q.t), why: String(q.why || ""), xp: Math.max(5, Math.min(80, +q.xp || 20)), time: /^\d{1,2}:\d{2}$/.test(q.time || "") ? q.time : "", check: c ? c.check : null, a: c ? c.a : {}, done: false, ai: true }; })
        .filter(q => !kept.some(k => k.t === q.t));
      y.q = [...kept.filter(q => q.pen), ...fresh.sort((a, b) => (a.time || "99").localeCompare(b.time || "99")), ...kept.filter(q => !q.pen)];
      y.ai = t;
    }
    if (o.brief) y.brief = String(o.brief); if (o.focus) y.focus = String(o.focus);
    if (o.review) y.review = { day: t, t: String(o.review) };
    if (o.tomorrow) { y.notes = (y.notes || []).filter(n => n.day !== t); y.notes.push({ day: t, t: String(o.tomorrow) }); y.notes = y.notes.slice(-14); }
    if (o.outlook) S().outlook = { day: t, text: String(o.outlook) };
    const ng = Array.isArray(o.goals) ? applyGoals(o.goals) : 0;
    let planned = 0; if (Array.isArray(o.plan) && o.plan.length) planned = ctx.planner.applyCoach(o.plan, planFor || undefined);
    y.briefDay = t; ctx.save(); ctx.render(); if (quiet) return { goals: ng, planned }; ctx.toast(o.outlook && !ng ? "چشم‌انداز مربی ثبت شد" : ng ? `هدف‌های مربی ثبت شد: ${ng.toLocaleString("fa-IR")} هدف با مدت و قدم‌ها` : planned ? `برنامه‌ی مربی ثبت شد: ${planned.toLocaleString("fa-IR")} کار با ساعت` : o.quests && o.quests.length ? "مأموریت‌های مربی وارد شد" : "مرور مربی ثبت شد");
  }
  function paste() {
    ctx.sheet(`<h3>جواب مربی</h3><p class="hint">جواب Claude را کامل کپی کن و اینجا بگذار.</p><textarea name="r" rows="9" dir="auto" placeholder="اینجا paste کن"></textarea>`, f => {
      const o = parse(String(f.get("r") || "")); if (!o) { ctx.toast("بلوک json پیدا نشد؛ کل جواب را کپی کن"); return false; } apply(o);
    });
    navigator.clipboard && navigator.clipboard.readText && navigator.clipboard.readText().then(v => { const a = document.querySelector("#sheet textarea[name=r]"); if (a && v && v.includes("{")) a.value = v; }).catch(() => {});
  }
  return { go, goPlan, goGoals, goVision, auto, paste, parse, apply, quick, send, applyGoals };
}
