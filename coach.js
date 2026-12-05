// The coach in the owner's own Claude app (owner 2026-12-05: «مربی رو ببریم تو کلاد روی گوشیم»; no API, no server).
// «برو پیش مربی» copies one self-contained message (the coach's instructions + today's data + the verifiable candidates)
// and opens Claude; the owner pastes it, Claude answers with a short Persian message and a ```json block; «وارد کن»
// reads that block back: the quests replace the System's own (verifiable ones keep their automatic check).
import { dimScore } from "./score.js?v=41";
import { today, addDays, daysBetween, faFull, weekday } from "./jdate.js?v=41";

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
- شب: صادقانه مرور کن چه خوب بود و چه نه (از داده‌ها و حرف خودم)، و یک خط برای فردا صبح بنویس.

شکل جواب: اول یک پیام کوتاه فارسی برای من (۲ تا ۴ جمله). بعد دقیقاً یک بلوک \`\`\`json به این شکل:
{"brief":"دو سه جمله: چه می‌بینی و چرا این مأموریت‌ها","focus":"مهم‌ترین کار امروز در یک خط","quests":[{"t":"","why":"","dim":"body|mind|psyche|work|money|people|meaning|life","xp":20,"time":"","cand":""}],"review":"","tomorrow":""}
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
      myTasksComing: s.quests.filter(q => q.date && q.date > t).map(q => ({ t: q.t, date: faFull(q.date) + "، " + weekday(q.date), time: q.time || "" })), goals: s.goals.map(g => ({ t: g.t, steps: g.steps.length, done: g.steps.filter(z => z.ok).length })),
      assessment: s.assess && s.assess.cur ? { date: faFull(s.assess.cur.day), byDimension: Object.fromEntries(Object.keys(DIMS_FA).map(k => { const r = s.assess.cur.res[k]; return [DIMS_FA[k], { score: r.s, weak: r.low, strong: r.high }]; })),
        measures: { ...s.assess.cur.res.body.extra, ...s.assess.cur.res.psyche.extra, ...s.assess.cur.res.work.extra, ...s.assess.cur.res.people.extra, ...s.assess.cur.res.meaning.extra }, screeningFlags: s.assess.cur.res.flags,
        history: (s.assess.hist || []).slice(-6) } : "هنوز ارزیابی نشده",
      lastNotes: (y.notes || []).slice(-3),
      focusToday: Math.round(((s.focus && s.focus.log) || []).filter(x => x.day === t).reduce((a, x) => a + x.sec, 0) / 60) + " دقیقه", focusLast7d: Math.round(((s.focus && s.focus.log) || []).filter(x => x.day > addDays(t, -7)).reduce((a, x) => a + x.sec, 0) / 60) + " دقیقه",
      candidates: C.map(c => ({ id: c.cid, dim: c.k, t: c.t })),
    };
  }

  async function go() {
    const mode = new Date().getHours() >= 17 ? "evening" : "morning";
    const text = RULES + "\n\n" + (mode === "evening" ? "الان شب است: روزم را مرور کن." : "الان صبح است: مأموریت‌های امروزم را بده.") + "\n\nداده‌های من:\n" + JSON.stringify(data(mode));
    let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch {}
    if (!ok) { ctx.sheet(`<h3>این متن را کپی کن</h3><textarea rows="10" readonly>${text.replace(/</g, "&lt;")}</textarea>`, () => { open(); }); return; }
    ctx.toast("کپی شد؛ در Claude فقط paste کن");
    setTimeout(open, 400);
  }
  // «برنامه‌ی فردا» with the coach: the planner's draft goes along; the answer's «plan» sets the times
  async function goPlan(P) {
    const d = P ? P.d : addDays(today(), 1), base = data("morning");
    const ask = `الان می‌خواهم برنامه‌ی ساعت‌دار ${d === today() ? "امروز" : "فردا"} (${faFull(d)}، ${weekday(d)}) را بچینیم. اپ یک پیش‌نویس ساخته (draft). با چیزهایی که از من می‌دانی (بهترین ساعت‌هایم، خواب، باشگاه و وعده‌ها، کارها و هدف‌ها، این‌که دیروز چطور گذشت) بهترش کن تا به همه‌اش برسم: کارهای سخت در ساعت‌های پرانرژی، فاصله‌ی کوتاه بین کارها، چیزی روی ساعت‌های ثابت (fixed) نیفتد، و اگر جا نمی‌شود بگو کدام را به روز دیگر ببرم.
شکل جواب: پیام کوتاه فارسی، بعد یک بلوک \`\`\`json: {"brief":"","plan":[{"t":"عنوان دقیقاً مثل draft","time":"HH:MM"}],"move":[""]}`;
    const draft = P ? { date: d, wake: P.wake, bed: P.bed, items: P.items.map(x => ({ t: x.t, time: String(Math.floor(x.at / 60)).padStart(2, "0") + ":" + String(x.at % 60).padStart(2, "0"), minutes: x.dur, fixed: !!x.fixed, kind: x.src === "r" ? "روتین" : x.src === "g" ? "قدم هدف" : x.sys ? "سیستم" : "کار" })), notPlaced: P.miss.map(x => x.t) } : null;
    const text = RULES + "\n\n" + ask + "\n\nداده‌های من:\n" + JSON.stringify({ ...base, draft, routineThatDay: ctx.routine.stepsOn(d).map(x => ({ t: x.t, time: x.time })) });
    planFor = d;
    let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch {}
    if (!ok) { ctx.sheet(`<h3>این متن را کپی کن</h3><textarea rows="10" readonly>${text.replace(/</g, "&lt;")}</textarea>`, () => { open(); }); return; }
    ctx.toast("کپی شد؛ در Claude paste کن و جوابش را با «وارد کن» بیاور"); setTimeout(open, 400);
  }
  let planFor = null;
  const open = () => { location.href = "https://claude.ai/new"; };

  // read Claude's answer: the ```json block (or the first {...} in the text)
  function parse(txt) {
    const m = txt.match(/```(?:json)?\s*([\s\S]*?)```/); let raw = m ? m[1] : txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1);
    try { return JSON.parse(raw); } catch { return null; }
  }
  function apply(o) {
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
    let planned = 0; if (Array.isArray(o.plan) && o.plan.length) planned = ctx.planner.applyCoach(o.plan, planFor || undefined);
    y.briefDay = t; ctx.save(); ctx.render(); ctx.toast(planned ? `برنامه‌ی مربی ثبت شد: ${planned.toLocaleString("fa-IR")} کار با ساعت` : o.quests && o.quests.length ? "مأموریت‌های مربی وارد شد" : "مرور مربی ثبت شد");
  }
  function paste() {
    ctx.sheet(`<h3>جواب مربی</h3><p class="hint">جواب Claude را کامل کپی کن و اینجا بگذار.</p><textarea name="r" rows="9" dir="auto" placeholder="اینجا paste کن"></textarea>`, f => {
      const o = parse(String(f.get("r") || "")); if (!o) { ctx.toast("بلوک json پیدا نشد؛ کل جواب را کپی کن"); return false; } apply(o);
    });
    navigator.clipboard && navigator.clipboard.readText && navigator.clipboard.readText().then(v => { const a = document.querySelector("#sheet textarea[name=r]"); if (a && v && v.includes("{")) a.value = v; }).catch(() => {});
  }
  return { go, goPlan, paste, parse, apply };
}
