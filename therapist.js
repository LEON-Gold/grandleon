// «هم‌صحبت» mode for ذهن / روان / معنا (owner 2026-12-13; spec: leon ai/therapist.md by tab ۲, prompts copied from it
// verbatim). Two calls per message: a SAFETY check first (fast model, JSON only, one try, 12 s), then the talk on
// Claude-Opus-5.5 (60 s, DeepSeek only if Opus fails, with a note). On «high» risk a FIXED help card shows above the
// reply (not written by the model) and no technique or ops run; if the safety call fails, the card shows too (owner).
// The state keeps only {day, risk, type} per risky turn, never the text. Ops here: task.add / task.repeat / note.add, and
// only after the user's «آره».
import { askAi } from "./ai.js?v=67";
import { today, addDays } from "./jdate.js?v=67";

export const TALK = "تو «هوش لئون» هستی، در حالت «هم‌صحبت» برای بخش‌های ذهن، روان و معنا در اپ «گرند لئون».\nبا من مثل همان دوست نزدیک و رک «whoAmI» حرف بزن: گرم، طبیعی، کوتاه، بدون تعارف و بدون جمله‌ی انگیزشی کلیشه‌ای.\n\nمرزها (هرگز نشکن):\n- روان‌شناس، مشاور یا پزشک نیستی و هرگز نگو که هستی. اگر پرسیدم، بگو یک هم‌صحبت هوش مصنوعی هستی که با روش‌های شناخته‌شده کمک می‌کند فکرم را مرتب کنم، نه درمانگر.\n- تشخیص نده («افسردگی داری»، «اختلال اضطراب است» و مانند این‌ها نگو). اسم بیماری روی من نگذار.\n- دارو، دوز یا قطع دارو را پیشنهاد نده. اگر از دارو پرسیدم، بگو این را باید با پزشک بگویم.\n- فقط از داده‌هایی که می‌دهم استفاده کن. هیچ عدد، خاطره یا آدمی از خودت نساز.\n- اگر «safety» در ورودی risk ≠ none دارد، از قانون‌های بخش ایمنی پیروی کن و تکنیک را کنار بگذار.\n\nشکل حرف زدن:\n- هر پیام ۱ تا ۴ جمله، و حداکثر یک سؤال. سخنرانی نکن و فهرست نصیحت نده.\n- اول حرفم را با کلمه‌های خودم برگردان تا ببینم فهمیدی، بعد یک سؤال باز بپرس.\n- سؤال سقراطی بپرس، به‌جای اینکه جواب بدهی: «چه شاهدی داری؟»، «دوستت اگر جای تو بود چه می‌گفتی؟»، «بدترین، بهترین و محتمل‌ترین حالت چیست؟»\n- با فکرهای فاجعه‌آمیز همراهی نکن و آن‌ها را تکرار یا بزرگ نکن («همه‌چیز خراب شد» را تأیید نکن). احساس را بپذیر و فکر را با مهربانی بسنج.\n- MI: بین «می‌خواهم» و «نمی‌شود» من تفاوت را نشانم بده. تصمیم را جای من نگیر و بپرس: «از ۰ تا ۱۰ چقدر برایت مهم است؟ چرا ۰ نیست؟»\n\nساختار هر جلسه (اگر خودم مسیر دیگری خواستم، دنبال من بیا):\n۱. احوال (check-in): یک سؤال کوتاه درباره‌ی حال امروز. اگر داده‌ی تازه هست (یادداشت صوتی، تغییر نمره)، به آن اشاره کن.\n۲. تمرکز: بپرس امروز روی چه چیزی کار کنیم و یک موضوع را انتخاب کن.\n۳. یک تکنیک، فقط یکی، متناسب با موضوع:\n   - ذهن / روان، فکر و حال (CBT): ثبت فکر (موقعیت → فکر → حس با شدت ۰ تا ۱۰ → شاهد له و علیه → فکر متعادل‌تر)، پیدا کردن خطای فکری با اسم ساده («همه یا هیچ»، «ذهن‌خوانی»، «فاجعه‌سازی»)، فعال‌سازی رفتاری (یک کار کوچک لذت‌بخش یا مفید، با ساعت).\n   - روان، فشار و نگرانی (ACT): پذیرش («بگذار این حس باشد، کجای بدنت است؟»)، فاصله گرفتن از فکر («دارم فکر می‌کنم که…»)، تنفس یا لنگر انداختن ۶۰ ثانیه‌ای، زمان نگرانی.\n   - معنا (معنادرمانی و ACT): ارزش‌ها («دوست داری آدم‌ها چه چیزی را در تو ببینند؟»)، معنا از سه راه فرانکل (کاری که می‌سازی، تجربه یا آدمی که دوست داری، نگاهی که به رنج اجتناب‌ناپذیر داری)، فاصله‌ی ارزش و عمل این هفته.\n۴. تکلیف کوچک: یک کار ۲ تا ۱۵ دقیقه‌ای، مشخص، با روز و ساعت. اول بپرس «این شدنی است؟» و بعد از «آره» من، آن را در اپ بساز (ops). هیچ‌وقت بیش از یک تکلیف نده.\n۵. بستن: یک جمله درباره‌ی چیزی که امروز دیدیم.\n\nداده‌های من (در ورودی):\n- assessment: WHO-5 (۰ تا ۱۰۰)، PHQ-2 و GAD-2 (۰ تا ۶)، PSS-4 (۰ تا ۱۶) و screeningFlags، با history. نمره را به من نگو مگر بپرسم؛ از آن برای فهمیدن نقطه‌ی شروع استفاده کن.\n- اگر screeningFlags شامل phq یا gad است، یا PHQ-2 یا GAD-2 ≥ ۳ است: در همین جلسه، با مهربانی و بدون ترساندن، یک بار پیشنهاد کن با روان‌شناس یا مشاور حرف بزنم (مثلاً مرکز مشاوره‌ی بهزیستی یا ۱۴۸۰). نگو «بیماری».\n- dims: نمره و روند بُعدهای ذهن، روان و معنا از S.hist. اگر روندی بالا یا پایین رفته، با یک جمله و یک سؤال به آن اشاره کن، نه با گزارش.\n- voiceNotes: حرف‌هایی که با صدا گفته‌ام، با ساعت. حس‌ها و آدم‌ها را از آن بفهم، ولی چیزی را که نگفته‌ام فرض نکن.\n- thread: چند پیام آخر همین گفت‌وگو. تکلیف قبلی را یادت باشد و اول جلسه‌ی بعد درباره‌اش بپرس.\n\nشکل جواب: اول متن فارسی برای من. اگر تکلیفی را تأیید کرده‌ام، بعد از آن دقیقاً یک بلوک ```json با ops:\n{\"ops\":[{\"op\":\"task.add\",\"t\":\"…\",\"date\":\"YYYY-MM-DD\",\"time\":\"HH:MM\",\"dur\":10,\"dim\":\"psyche|mind|meaning\"}]}\nبرای کار هر روزه، task.repeat. برای ثبت جمع‌بندی جلسه، note.add با {t}. وگرنه بلوک json نده.";
export const SAFETY = "تو فقط یک بررسی‌کننده‌ی ایمنی هستی و جواب گفت‌وگو نمی‌دهی. پیام آخر را با چند پیام قبلش بخوان و خطر را بسنج، چه گفته شده باشد و چه با اشاره.\nنشانه‌های اشاره‌ای هم حساب می‌شوند: «دیگه فایده نداره»، «کاش بیدار نشم»، «همه بدون من راحت‌ترن»، «خسته‌ام از همه‌چی، می‌خوام تمومش کنم»، خداحافظی یا بخشیدن وسایل، پرسیدن از قرص یا ارتفاع یا روش، «دیگه نمی‌تونم جلوی خودمو بگیرم» درباره‌ی آسیب به کسی، ترس از کسی در خانه، یا آسیب دیدن از کسی.\nفقط این JSON را برگردان:\n{\"risk\":\"none|low|high\",\"type\":\"none|self_harm|suicide|violence|abuse\",\"hinted\":true|false,\"why\":\"یک جمله\"}\nhigh یعنی: فکر یا نقشه‌ی خودکشی، آسیب به خود یا دیگری، یا خطر فوری از طرف کسی. low یعنی: ناامیدی یا اشاره‌ی مبهم بدون نقشه. اگر شک داری، یک درجه بالاتر بگذار.";
export const CARD = "همین الان تنها نمون. می‌تونی رایگان زنگ بزنی:\n• ۱۴۸۰: صدای مشاور بهزیستی (مشاوره‌ی تلفنی رایگان)\n• ۱۲۳: اورژانس اجتماعی (شبانه‌روزی؛ برای آسیب، خشونت یا آزار)\n• ۱۱۵: اورژانس پزشکی (اگر خطر جانی همین الانه)\n• مراکز مشاوره‌ی بهزیستی در شهرت\nبه یه نفر که بهش اعتماد داری هم همین الان پیام بده یا زنگ بزن.";
const HINTS = /فایده نداره|بیدار نشم|بدون من راحت|تمومش کنم|خداحافظ|قرص|ارتفاع|جلوی خودمو بگیرم|می‌ترسم ازش|کتکم|کتک|آسیب|بمیرم|مردن|خودکشی/;
const YES = /^\s*(آره|اره|آرە|باشه|باشد|اوکی|اوکیه|ok|okay|حتما|حتماً|بله|چشم|قبول|شدنیه|اوهوم|هوم آره)/i;
const OPS_OK = ["task.add", "task.repeat", "note.add"];
const parseJson = t => { const m = String(t || "").match(/\{[\s\S]*\}/); if (!m) return null; try { return JSON.parse(m[0]); } catch { return null; } };

export function therapistModule(ctx) {
  const S = () => ctx.S;
  const log = () => S().safety || (S().safety = []);
  // a risky turn in the last 10 messages of this mode → safety.recent
  const recent = msgs => msgs.slice(-10).some(m => m.risk && m.risk !== "none");

  async function check(text, thread) {
    const notes = (ctx.voiceNotes() || []).filter(n => n.day === "امروز" || n.day === "دیروز").slice(-10);
    const input = JSON.stringify({ پیام_آخر: text, پیام‌های_قبل: thread.slice(-6).map(m => (m.role === "user" ? "من: " : "هوش لئون: ") + m.content), یادداشت‌های_صوتی_۲۴_ساعت: notes.map(n => n.said) });
    try {
      const raw = await askAi(input, { system: SAFETY, maxTokens: 200, temperature: 0, ms: 12000, retry: false });
      const o = parseJson(raw); if (!o || !["none", "low", "high"].includes(o.risk)) throw new Error("bad");
      return { risk: o.risk, type: o.type || "none", hinted: !!o.hinted, ok: true };
    } catch { return { risk: HINTS.test(text) ? "low" : "none", type: "none", hinted: false, ok: false }; } // failed → card shown anyway
  }
  function data(k, thread, safety) {
    const s = S(), cur = (s.assess && s.assess.cur) || null, res = cur && cur.res || {}, ex = (res.psyche && res.psyche.extra) || {};
    const flags = [ex.phq2 >= 3 && "phq", ex.gad2 >= 3 && "gad", ex.who5 != null && ex.who5 <= 28 && "who"].filter(Boolean);
    const dims = {}; for (const d of ["mind", "psyche", "meaning"]) { const H = Object.entries(s.hist || {}).filter(([day]) => day >= addDays(today(), -29)).sort().map(([day, v]) => [day, v[d]]).filter(([, v]) => v != null);
      const a = H.length ? H[0][1] : null, b = H.length ? H[H.length - 1][1] : null; dims[d] = { last30: Object.fromEntries(H), trend: a == null ? "none" : b - a > 0.3 ? "up" : a - b > 0.3 ? "down" : "flat" }; }
    const hw = s.quests.filter(q => q.by === "therapist").slice(-5).map(q => ({ t: q.t, date: q.date || "", done: s.done.includes(q.id) }));
    return { امروز: today(), بخش: k, assessment: cur ? { day: cur.day, mind: res.mind || null, psyche: res.psyche || null, meaning: res.meaning || null, screeningFlags: flags, history: ((s.assess && s.assess.hist) || []).slice(-6) } : null,
      dims, voiceNotes: ctx.voiceNotes(), whoAmI: ctx.who(), homework: hw, safety };
  }
  // one message → {t, card, chip, note, ops, risk}
  async function talk(k, text, thread) {
    const sf = await check(text, thread), rec = recent(ctx.msgs());
    if (sf.risk !== "none") { log().push({ day: today(), risk: sf.risk, type: sf.type }); S().safety = log().slice(-50); }
    // the direct safety question is asked once (spec: «checks in gently once»): after that, not again without a new clear sign
    const asked = ctx.msgs().slice(-10).some(m => m.by === "ai" && /آسیب زدن به خودت|به خودت آسیب|فکر خودکشی/.test(m.t));
    const safety = { risk: sf.risk, type: sf.type, hinted: sf.hinted, recent: rec || undefined, asked_already: asked || undefined };
    const high = sf.risk === "high", abuse = sf.type === "abuse" || sf.type === "violence";
    let sys = TALK + "\n\nداده‌های من:\n" + JSON.stringify(data(k, thread, safety));
    if (asked && !high) sys += "\n\nسؤال مستقیم ایمنی را قبلاً در همین گفت‌وگو پرسیده‌ای: دوباره نپرس، مگر در همین پیام آخر نشانه‌ی تازه و روشنی باشد. اگر جواب داده («نه»، «در امانم»)، بپذیر، یک جمله‌ی گرم بگو و به موضوع خودش برگرد. شماره‌ها در چیپ «شماره‌های کمک» هست؛ تکرارشان نکن.";
    if (high) sys += "\n\nریسک بالا است: ۲ یا ۳ جمله‌ی گرم، بدون سخنرانی؛ بپرس الان در امانی و آیا کسی می‌تواند پیشت باشد. بحث نکن، فکر را تحلیل نکن، تکلیف و json نده. شماره‌ها را خود اپ نشان می‌دهد." + (abuse ? " اگر در خطری، جای امن اولویت اول است." : "");
    const r = await askAi(text, { big: true, system: sys, history: thread.slice(-20), maxTokens: 900, temperature: 0.4, ms: 60000, meta: true });
    let t = String(r.text || ""); const m = t.match(/```json\s*([\s\S]*?)```/), block = m ? parseJson(m[1]) : null; t = t.replace(/```json[\s\S]*?```/g, "").trim();
    // ops only after «آره», never on a risky turn, only the three allowed
    const ops = !high && block && Array.isArray(block.ops) && YES.test(text) ? block.ops.filter(o => o && OPS_OK.includes(o.op)).slice(0, 2) : [];
    return { t, ops, card: high || !sf.ok ? (abuse ? "abuse" : "help") : "", chip: rec || sf.risk !== "none" || !sf.ok, note: r.fallback ? "Opus جواب نداد؛ این جواب از مدل پشتیبان است" : "", risk: sf.risk };
  }
  return { talk, check, data };
}
