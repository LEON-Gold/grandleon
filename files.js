// «هوش لئون» reads بدن files (stage 3): an InBody / body-composition report, a diet plan or a workout plan, as a PDF or a
// photo. A PDF's own text first (pdf.js); a scanned PDF's pages or a photo go to the model as images (Arvan: Opus 5.5 and
// DeepSeek-V4-Flash both read images; tested 2026-12-13). The answer is placed through the app's own stores: inbody.add()
// (which also writes the day's weight), S.body.diet/workout plans in body.js's shape with Shamsi→ISO dates. One summary
// line, undo through the chat (chat.keep). Only what is on the file: nothing guessed; unreadable fields are named.
import { askAi } from "./ai.js?v=71";
import { pdfText, pdfjs } from "./body.js?v=71";
import { today, addDays, j2g, faFull } from "./jdate.js?v=71";

const uid = () => Math.random().toString(36).slice(2, 10);
const fa = (n, d = 1) => Number(n).toLocaleString("fa-IR", { maximumFractionDigits: d });
// sane limits per field: a value outside is treated as misread and left out
const LIM = { weight: [25, 300], smm: [8, 90], fat: [1, 150], pbf: [2, 70], bmi: [10, 70], visceral: [1, 30], water: [10, 100], protein: [3, 30], minerals: [1, 9], ffm: [15, 160], bmr: [600, 4500], whr: [0.5, 1.6], score: [20, 100], h: [110, 230] };
const NAME = { weight: "وزن", smm: "عضله", pbf: "درصد چربی", fat: "چربی", bmi: "BMI", visceral: "چربی احشایی", bmr: "متابولیسم پایه", score: "امتیاز" };

const PROMPT = (hint, txt) => `این فایل را بخوان و فقط JSON بده، بدون هیچ متن دیگر:
{"kind":"inbody|diet|workout|other",
 "date":{"y":0,"m":0,"d":0,"cal":"jalali|gregorian"},
 "time":"HH:MM",
 "inbody":{"weight":0,"smm":0,"fat":0,"pbf":0,"bmi":0,"visceral":0,"water":0,"protein":0,"minerals":0,"ffm":0,"bmr":0,"whr":0,"score":0,"h":0,"place":"",
   "r":{"weight":[0,0],"water":[0,0],"protein":[0,0],"minerals":[0,0],"fat":[0,0]},"tg":{"weight":0,"fat":0,"muscle":0}},
 "plan":{"title":"","coach":"","start":{"y":0,"m":0,"d":0,"cal":"jalali"},"end":{"y":0,"m":0,"d":0,"cal":"jalali"},"weeks":0,
   "groups":[{"name":"","items":[""]}]},
 "unreadable":[""],
 "say":""}
قواعد:
- kind: آزمایش ترکیب بدن (InBody یا هر ترازوی آنالیز) = inbody؛ برنامه‌ی غذایی/رژیم = diet؛ برنامه‌ی تمرین/باشگاه = workout؛ هر چیز دیگر = other.
- فقط عددها و نوشته‌هایی که واقعاً روی فایل است. حدس نزن، حساب نکن. چیزی که نیست را کلاً نگذار (کلیدش را حذف کن).
- inbody: smm = Skeletal Muscle Mass، fat = Body Fat Mass (کیلو)، pbf = درصد چربی، visceral = سطح چربی احشایی، water = آب کل (لیتر)، ffm = Fat Free Mass، bmr = کالری، whr = نسبت دور کمر به باسن، h = قد (سانتی‌متر)، r = بازه‌ی نرمال چاپ‌شده، tg.weight = وزن هدف، tg.fat = Fat Control، tg.muscle = Muscle Control (با علامت).
- date: تاریخ آزمایش یا تاریخ روی برنامه، همان‌طور که نوشته شده؛ cal را درست بگذار (سال ۱۴۰۰ به بعد = jalali).
- plan: هر وعده (صبحانه، میان‌وعده، ناهار، …) یا هر روز تمرین یک group با name همان عنوان؛ items هر خط همان‌طور که نوشته شده (با مقدار و ست×تکرار). start/end اگر نوشته شده؛ اگر فقط مدت گفته (مثلاً ۴ هفته)، weeks.
- unreadable: نام فیلدهایی که روی فایل بود ولی خوانا نبود.
- say: یک خط کوتاه فارسی که چه بود.${hint ? `\n- این فایل را کاربر در بخش «${hint === "diet" ? "رژیم" : hint === "workout" ? "ورزش" : "آنالیز بدن"}» داده است.` : ""}
امروز ${today()} است.${txt ? "\n\nمتن فایل:\n" + txt.slice(0, 24000) : ""}`;

// a photo → a JPEG data URL, longest side ≤ 1600 px (enough for a report, small to send)
async function shrink(src) {
  const bmp = await createImageBitmap(src), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}
// a scanned PDF (no text): its first pages as images
async function pdfImages(file, n = 3) {
  const lib = await pdfjs(), pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, out = [];
  for (let i = 1; i <= Math.min(pdf.numPages, n); i++) {
    const pg = await pdf.getPage(i), v = pg.getViewport({ scale: 1 }), k = Math.min(2, 1600 / Math.max(v.width, v.height)), vp = pg.getViewport({ scale: k });
    const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise; out.push(c.toDataURL("image/jpeg", 0.85));
  }
  return out;
}
const dateOf = x => {
  if (!x || !+x.y || !+x.m || !+x.d) return "";
  const y = +x.y, m = +x.m, d = +x.d; if (m < 1 || m > 12 || d < 1 || d > 31) return "";
  const s = x.cal === "jalali" || y < 1700 ? j2g(y, m, d) : `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return /^\d{4}-\d\d-\d\d$/.test(s) && s > "2000-01-01" && s < "2100-01-01" ? s : "";
};
const parseJson = t => { const m = String(t || "").match(/\{[\s\S]*\}/); if (!m) return null; try { return JSON.parse(m[0]); } catch { return null; } };

export function filesModule(ctx) {
  // file → the model's reading (no change to the data yet)
  async function look(file, hint) {
    const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || ""), img = /^image\//.test(file.type || "");
    if (!pdf && !img) throw Object.assign(new Error("type"), { say: "فقط PDF یا عکس را می‌خوانم" });
    let txt = "", pics = [];
    if (pdf) { try { txt = await pdfText(file); } catch {} if (txt.replace(/\s/g, "").length < 40) { txt = ""; pics = await pdfImages(file); } }
    else pics = [await shrink(file)];
    const content = [{ type: "text", text: PROMPT(hint, txt) }, ...pics.map(url => ({ type: "image_url", image_url: { url } }))];
    const raw = await askAi(content, { big: true, maxTokens: 3000, temperature: 0 });
    const o = parseJson(raw); if (!o) throw Object.assign(new Error("parse"), { say: "فایل را خواندم ولی جوابش درست نیامد؛ دوباره بفرست" });
    return o;
  }

  // the reading → the app's stores; returns {say, done[], ops, ask}
  function place(o, hint) {
    const kind = ["inbody", "diet", "workout"].includes(o.kind) ? o.kind : hint && o.kind !== "other" ? hint : "other";
    const bad = (o.unreadable || []).filter(x => x && typeof x === "string").slice(0, 6);
    if (kind === "other") return { say: o.say || "این فایل آنالیز بدن یا برنامه‌ی رژیم و ورزش نبود؛ چیزی ثبت نکردم", done: [], ops: [] };
    if (kind === "inbody") {
      const I = o.inbody || {}, s = {};
      for (const [k, [lo, hi]] of Object.entries(LIM)) { const n = +I[k]; if (I[k] != null && I[k] !== "" && isFinite(n) && n >= lo && n <= hi) s[k] = n; }
      if (Object.keys(s).filter(k => k !== "h").length < 3) return { say: "", ask: "عددهای آزمایش خوانا نبود؛ یک عکس روشن‌تر یا PDF خودش را بفرست", done: [], ops: [] };
      const day = dateOf(o.date) || today(); s.day = day; if (/^\d\d:\d\d$/.test(o.time || "")) s.time = o.time; if (I.place) s.place = String(I.place).slice(0, 60);
      const r = {}; for (const k of ["weight", "water", "protein", "minerals", "fat"]) { const v = (I.r || {})[k]; if (Array.isArray(v) && v.length === 2 && v.every(x => isFinite(+x) && +x > 0)) r[k] = [Math.min(+v[0], +v[1]), Math.max(+v[0], +v[1])]; } s.r = r;
      const tg = {}; for (const k of ["weight", "fat", "muscle"]) { const v = (I.tg || {})[k]; if (v != null && v !== "" && isFinite(+v) && +v !== 0) tg[k] = +v; } s.tg = tg;
      const y = ctx.inbody.add(s); if (!y) return { say: `آزمایش ${faFull(day)} قبلاً ثبت شده بود؛ دوباره نگذاشتم`, done: [], ops: [] };
      const main = ["weight", "smm", "pbf", "visceral"].filter(k => s[k] != null).map(k => `${NAME[k]} ${fa(s[k])}`).join("، ");
      const line = `آزمایش بدن ${faFull(day)} ثبت شد: ${main}${dateOf(o.date) ? "" : " (تاریخ نداشت؛ امروز گذاشتم)"}${bad.length ? ` · خوانا نبود: ${bad.join("، ")}` : ""}`;
      return { say: line, done: [line], ops: [{ op: "file.inbody", day }] };
    }
    // diet / workout plan
    const P = o.plan || {}, groups = (Array.isArray(P.groups) ? P.groups : []).map(g => ({ name: String(g && g.name || "").trim().slice(0, 60) || (kind === "diet" ? "عمومی" : "روز"), items: (Array.isArray(g && g.items) ? g.items : []).map(t => String(t || "").trim()).filter(Boolean).slice(0, 40).map(t => ({ id: uid(), t: t.slice(0, 200) })) })).filter(g => g.items.length).slice(0, 14);
    if (!groups.length) return { say: "", ask: `برنامه‌ی ${kind === "diet" ? "رژیم" : "ورزش"} را نتوانستم بخوانم؛ عکس روشن‌تر یا PDF بفرست`, done: [], ops: [] };
    const start = dateOf(P.start) || today(), w = +P.weeks, end = dateOf(P.end) || (w > 0 && w < 60 ? addDays(start, Math.round(w * 7) - 1) : "");
    const x = { id: uid(), title: String(P.title || (kind === "diet" ? "برنامه‌ی رژیم" : "برنامه‌ی تمرین")).slice(0, 80), coach: String(P.coach || "").slice(0, 60), start, end: end && end >= start ? end : "", groups };
    const B = ctx.S.body; (B[kind] || (B[kind] = { plans: [], days: {} })).plans.push(x);
    let rt = ""; try { if (ctx.routine && ctx.routine.fromFile) rt = ctx.routine.fromFile(kind, x); } catch {} // the routine, the home timeline, the planner, the reminders
    const n = groups.reduce((a, g) => a + g.items.length, 0);
    const line = `برنامه‌ی ${kind === "diet" ? "رژیم" : "ورزش"} «${x.title}» ثبت شد: ${fa(groups.length)} ${kind === "diet" ? "وعده" : "روز"}، ${fa(n)} قلم، از ${faFull(start)}${x.end ? " تا " + faFull(x.end) : ""}${dateOf(P.start) ? "" : " (شروع نداشت؛ از امروز)"}${rt ? " · " + rt : ""}${bad.length ? ` · خوانا نبود: ${bad.join("، ")}` : ""}`;
    return { say: line, done: [line], ops: [{ op: "file." + kind, id: x.id }] };
  }

  async function read(file, hint) { const o = await look(file, hint); const r = place(o, hint); ctx.save(); return r; }
  return { read, look, place };
}
