// «هوش لئون» ops runner (generic; the same in every app, see ../../leon ai/README.md). The app gives:
//   map:   a short written map of its parts (Persian/English, what each holds)
//   ops:   { name: { doc: "args and meaning, one line", check(args, st) → "" | error text, apply(args, st) → summary line } }
//   state: () → today's facts the model needs to avoid duplicates and resolve dates (JSON-able)
//   snapshot() / restore(snap): the whole state, for one undo per run
//   commit(): save + render + refresh reminders, once after all ops
// run(text) → { say, ask, done: [summary], undo } . The model answers one JSON object:
//   {"ops":[{"op":"name", ...args}], "say":"one short Persian line of what was done", "ask":"a short question, or empty",
//    "learn":["a lasting new fact about the user, said in this message"] } (at most 2; the app keeps them: learn.js)
// Every op is checked first; if any is unknown or fails its check, nothing is applied and the reason comes back as a
// question (never a guess). Temperature 0, so the same sentence gives the same ops.
import { askAi } from "./ai.js?v=71";

export function makeRunner({ map, ops, state, snapshot, restore, commit, rules = "" }) {
  const opsDoc = Object.entries(ops).map(([k, o]) => `- ${k}: ${o.doc}`).join("\n");
  const system = `تو «هوش لئون» هستی: مدیر این اپ. هر کاری که صاحب اپ با دست می‌کند تو هم با «ops» می‌کنی.
نقشه‌ی اپ:
${map}

ops مجاز (فقط همین‌ها؛ اسم و آرگومان‌ها دقیقاً همین‌طور):
${opsDoc}

قواعد:
- جواب تو فقط و فقط یک شیء JSON است، بدون هیچ متن دیگر: {"ops":[...],"say":"","ask":"","learn":[]}
- learn: فقط اگر در همین حرف چیز ماندگار و تازه‌ای درباره‌ی خودم گفتم (عادت، سلیقه، آدم مهم، محدودیت، ساعت‌های خوب و بد، چیزی که برایم مهم است)، حداکثر ۲ خط کوتاه سوم‌شخص («صبح‌ها انرژی بیشتری دارد»). کار و قرار روزانه learn نیست. چیزی که در state.about هست را تکرار نکن. وگرنه [].
- هر op یک شیء است: {"op":"نام", ...آرگومان‌ها}.
- تاریخ‌ها فقط YYYY-MM-DD میلادی، از جدول «days» در state (روز هفته‌ها همان‌جا هست). ساعت‌ها HH:MM بیست‌وچهارساعته.
- «شب/عصر/بعدازظهر» با ساعت ۱ تا ۱۱ یعنی +۱۲ (۸ شب = 20:00، ۳ بعدازظهر = 15:00). «از ۳ تا ۸ شب» یعنی 15:00 تا 20:00. «صبح» یعنی همان ساعت.
- «از دوشنبه» یعنی نزدیک‌ترین دوشنبه‌ی آینده (اگر امروز دوشنبه است، همین امروز). «یک ماه، هفته‌ای یک جلسه» یعنی ۴ جلسه.
- اول state را ببین: اگر همان چیز هست، تکراری نساز؛ برای تغییرش از id خودش استفاده کن.
- چیزی که گفته نشده را نساز و حدس نزن. اگر چیزی لازم و نامعلوم است (مثلاً ساعت یا روز یا مبلغ)، ops را خالی بگذار و در ask یک سؤال کوتاه فارسی بپرس.
- say: یک خط کوتاه، گرم و ساده فارسی که دقیقاً بگوید چه کردی (با روز و ساعت). اگر کاری نکردی و فقط حرف یا سؤال بود، کوتاه و دوستانه جواب بده.
${rules}`;

  function parse(txt) {
    const m = String(txt).match(/```(?:json)?\s*([\s\S]*?)```/); const raw = m ? m[1] : String(txt).slice(String(txt).indexOf("{"), String(txt).lastIndexOf("}") + 1);
    try { const o = JSON.parse(raw); return o && typeof o === "object" ? o : null; } catch { return null; }
  }

  /** check every op; null when all fine, else the first problem in Persian */
  function check(list, st) {
    for (const x of list) {
      const o = ops[x && x.op]; if (!o) return `این کار را بلد نیستم (${x && x.op})`;
      const e = o.check ? o.check(x, st) : ""; if (e) return e;
    }
    return null;
  }

  async function run(text, { history = [], big = false, extra = "" } = {}) {
    const st = state();
    const reply = await askAi(`state:\n${JSON.stringify(st)}\n\n${extra ? extra + "\n\n" : ""}حرف من:\n${text}`, { system, history, temperature: 0, big, maxTokens: 2000 });
    const o = parse(reply); if (!o) return { say: "", ask: "جوابم درست درنیامد؛ یک بار دیگر بگو؟", done: [], raw: reply };
    const learn = (Array.isArray(o.learn) ? o.learn : []).map(x => String(x || "").trim()).filter(x => x.length > 3 && x.length < 160).slice(0, 2);
    const list = Array.isArray(o.ops) ? o.ops.filter(Boolean) : [];
    if (!list.length) return { say: String(o.say || ""), ask: String(o.ask || ""), done: [], learn, raw: reply };
    const bad = check(list, st); if (bad) return { say: "", ask: bad + "؛ دقیق‌ترش را بگو؟", done: [], ops: list, raw: reply };
    const snap = snapshot(), done = [];
    try { for (const x of list) done.push(ops[x.op].apply(x, st)); }
    catch (e) { restore(snap); return { say: "", ask: "نتوانستم انجامش بدهم (" + (e.message || e) + ")؛ یک بار دیگر بگو؟", done: [], ops: list, raw: reply }; }
    commit();
    return { say: String(o.say || done.filter(Boolean).join("، ")), ask: String(o.ask || ""), done: done.filter(Boolean), learn, ops: list, undo: () => { restore(snap); commit(); }, raw: reply };
  }
  return { run, check, parse, system: () => system };
}

// small shared checks for ops
export const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
export const isTime = v => /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(v || ""));
export const hhmm = v => String(v).padStart(5, "0");
export const isNum = v => v !== "" && v != null && isFinite(+v);
