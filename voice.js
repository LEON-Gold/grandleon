// «بگو» (owner 2026-12-08: «حال ندارم دونه دونه داده وارد کنم… مگر یه اپشن ویس بذاریم که هرچی میگم رو یادداشت کنه بده به مربی»):
// one big mic button on «خانه». Leon says what happened, in plain Persian, even in the middle of doing it
// («رسیدم باشگاه»، «دو لیوان آب خوردم»، «پنجاه تومن بنزین زدم»). Every sentence is kept with its time.
// Simple things are filled right away on the phone (parse → auto.act): sleep, water, gym, work, steps, weight,
// spending, study/meditation/deep work/fun minutes, mood. Everything is also handed to the coach: the notes go
// inside «برو پیش مربی» (coach.js voiceNotes), so meals, people, ideas and feelings reach him too.
// Speech (owner 2026-12-09: Vosk): the iPhone's own recognition has no Persian, so the words are heard on the phone itself,
// offline: Vosk (vosk-browser 0.0.8, Apache-2.0) runs Kaldi in a Web Worker with the small Persian model
// (vosk-model-small-fa-0.42, Apache-2.0, ~53 MB in lib/fa.tar.gz). It is downloaded once, on the first tap, and kept in
// the phone (IndexedDB); after that no internet and no key. If it can't run, the browser's own recognition, then a text box.

const lat = s => String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const ONES = { "یک": 1, "یه": 1, "دو": 2, "سه": 3, "چهار": 4, "پنج": 5, "شش": 6, "شیش": 6, "هفت": 7, "هشت": 8, "نه": 9, "ده": 10, "یازده": 11, "دوازده": 12, "سیزده": 13, "چهارده": 14, "پانزده": 15, "پونزده": 15, "شانزده": 16, "شونزده": 16, "هفده": 17, "هیفده": 17, "هجده": 18, "هیجده": 18, "نوزده": 19,
  "بیست": 20, "سی": 30, "چهل": 40, "پنجاه": 50, "شصت": 60, "هفتاد": 70, "هشتاد": 80, "نود": 90, "صد": 100, "یکصد": 100, "دویست": 200, "سیصد": 300, "چهارصد": 400, "پانصد": 500, "پونصد": 500, "ششصد": 600, "شیشصد": 600, "هفتصد": 700, "هشتصد": 800, "نهصد": 900 };
const W = Object.keys(ONES).sort((a, b) => b.length - a.length).join("|");
// Persian number words → digits: «بیست و پنج» 25, «یک و نیم» 1.5, «نیم ساعت» 0.5; «نه» only before a unit (it also means «no»)
export function numWords(text) {
  let t = " " + lat(text).replace(/‌/g, " ").replace(/ي/g, "ی").replace(/ك/g, "ک") + " ";
  t = t.replace(new RegExp(`(^|[\\s،,.])((?:(?:${W})(?:\\s+و\\s+(?:${W}))*)(?:\\s+و\\s+نیم)?)(?=[\\s،,.])`, "g"), (all, pre, grp) => {
    const parts = grp.split(/\s+و\s+/); let sum = 0;
    for (const p of parts) sum += p === "نیم" ? 0.5 : ONES[p] || 0;
    if (parts.length === 1 && grp === "نه") return all; // decided below
    return pre + sum;
  });
  t = t.replace(/(^|\s)نه(?=\s+(لیوان|دقیقه|ساعت|هزار|میلیون|تومن|تومان|کیلو|قدم))/g, "$19");
  t = t.replace(/(^|\s)نیم(?=\s+(ساعت|لیوان|کیلو))/g, "$10.5");
  t = t.replace(/(\d+(?:\.\d+)?)\s*و\s*نیم/g, (m, x) => String(+x + 0.5));
  t = t.replace(/(\d)[,،٬](?=\d{3})/g, "$1").replace(/(\d)٫(\d)/g, "$1.$2");
  return t.replace(/\s+/g, " ").trim();
}
const num = s => parseFloat(s);
const hm = (h, m = 0, pm) => { h = +h; if (pm && h < 12) h += 12; return String(h % 24).padStart(2, "0") + ":" + String(+m || 0).padStart(2, "0"); };
const CATS = [["رفت‌وآمد", /بنزین|اسنپ|تپسی|تاکسی|مترو|اتوبوس|کرایه|پارکینگ|ماشین/], ["رستوران و خوش‌گذرانی", /رستوران|کافه|قهوه|سینما|فست|پیتزا|برگر|بیرون غذا/],
  ["خوراک", /ناهار|نهار|شام|صبحانه|صبحونه|نون|نان|میوه|سوپر|خوراکی|غذا|گوشت|مرغ|خرید خونه/], ["خانه و قبض", /قبض|اجاره|شارژ|برق|گاز|آب و برق|اینترنت|موبایل/], ["خرید", /لباس|کفش|خرید|گوشی|ساعت|عطر/]];

// one sentence → actions for auto.act, and the labels shown under the note
export function parse(text, nowD = new Date()) {
  const ops = [], said = [];
  const sentences = numWords(text).split(/(?<!\d)\.(?!\d)|[؟?!،,;\n]+|\s(?:بعدش|بعد|و بعد|ولی)\s/).map(x => x.trim()).filter(Boolean);
  for (const s of sentences) {
    let m;
    // money: «۵۰ تومن بنزین زدم»، «۲ میلیون خرید کردم»، «۳۰۰ هزار تومن گرفتم»؛ «۵۰ تومن» alone means 50 thousand, as people say it
    if ((m = s.match(/(\d+(?:\.\d+)?)\s*(میلیون|هزار)?\s*(?:تومن|تومان|تومنی)?/)) && /(تومن|تومان|میلیون)/.test(s)) {
      let amt = num(m[1]); const u = m[2]; amt = u === "میلیون" ? amt * 1e6 : u === "هزار" ? amt * 1e3 : /تومن|تومان/.test(s.slice(m.index, m.index + m[0].length + 8)) && amt < 1000 ? amt * 1e3 : amt;
      const inc = /(گرفتم|واریز شد|واریز کرد|درآمد|فروختم|دستمزد|حقوق)/.test(s) && !/(خریدم|دادم|زدم)/.test(s);
      const cat = inc ? "" : (CATS.find(([, re]) => re.test(s)) || ["سایر"])[0];
      ops.push(["spend", { dir: inc ? "in" : "out", amt: Math.round(amt), cat, note: s.slice(0, 80) }]); said.push(`${inc ? "درآمد" : cat} ${Math.round(amt).toLocaleString("fa-IR")} تومان`); continue;
    }
    // water: «دو لیوان آب»، «یه بطری آب» (a bottle = 2 glasses)، «آب خوردم»
    if ((m = s.match(/(\d+(?:\.\d+)?)?\s*(لیوان|بطری|شیشه)\s*آب/)) || /آب خوردم/.test(s)) {
      const k = m ? (num(m[1]) || 1) * (m[2] === "لیوان" ? 1 : 2) : 1; ops.push(["water", Math.round(k)]); said.push(`آب +${Math.round(k).toLocaleString("fa-IR")}`); continue; }
    // sleep: «دیشب ساعت ۱۲ خوابیدم ۷ بیدار شدم»، «خوابیدم»، «بیدار شدم»
    const bedT = s.match(/(?:ساعت\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:شب\s*)?(?:خوابیدم|خوابم برد)/), wakeT = s.match(/(?:ساعت\s*)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:صبح\s*)?(?:بیدار شدم|پاشدم|بلند شدم)/);
    if (bedT || wakeT) { ops.push(["sleepAt", { bed: bedT ? (+bedT[1] === 12 && !/ظهر/.test(s) ? hm(0, bedT[2]) : hm(bedT[1], bedT[2], +bedT[1] >= 7 && +bedT[1] < 12 && !/صبح/.test(s))) : "", wake: wakeT ? hm(wakeT[1], wakeT[2]) : "" }]); said.push("خواب"); continue; }
    if (/(دارم میخوابم|دارم می‌خوابم|میرم بخوابم|خوابیدم|شب بخیر)/.test(s)) { ops.push(["bed"]); said.push("خوابیدم"); continue; }
    if (/(بیدار شدم|پاشدم|صبح بخیر)/.test(s)) { ops.push(["wake"]); said.push("بیدار شدم"); continue; }
    // gym: «رسیدم باشگاه»، «تمرینم تموم شد»، «یک ساعت تمرین کردم»
    if (/(باشگاه|تمرین|ورزش)/.test(s)) {
      if ((m = s.match(/(\d+(?:\.\d+)?)\s*(دقیقه|ساعت)/))) { const mn = Math.round(num(m[1]) * (m[2] === "ساعت" ? 60 : 1)); ops.push(["gymm", mn]); said.push(`باشگاه ${mn.toLocaleString("fa-IR")}′`); continue; }
      if (/(تموم|تمام|اومدم بیرون|برگشتم|زدم بیرون)/.test(s)) { ops.push(["gymout"]); said.push("تمرین تمام شد"); continue; }
      if (/(رسیدم|اومدم|رفتم|هستم|دارم میرم|شروع)/.test(s)) { ops.push(["gymin"]); said.push("رسیدم باشگاه"); continue; }
    }
    // work: «رسیدم مغازه»، «از مغازه اومدم»، «۸ ساعت کار کردم»
    if ((m = s.match(/(\d+(?:\.\d+)?)\s*ساعت\s*کار\s*(?:عمیق)/))) { ops.push(["metric", { id: "work.deep", n: num(m[1]) }]); said.push("کار عمیق"); continue; }
    if (/(مغازه|سر کار|محل کار|دفتر)/.test(s) || /کار کردم/.test(s)) {
      if ((m = s.match(/(\d+(?:\.\d+)?)\s*ساعت/)) && /کار/.test(s)) { ops.push(["workh", num(m[1])]); said.push(`کار ${num(m[1]).toLocaleString("fa-IR")} ساعت`); continue; }
      if (/(از مغازه|تعطیل|بستم|اومدم بیرون|کارم تموم|برگشتم خونه)/.test(s)) { ops.push(["workout"]); said.push("رفتم از مغازه"); continue; }
      if (/(رسیدم|اومدم|رفتم|هستم|باز کردم)/.test(s)) { ops.push(["workin"]); said.push("رسیدم مغازه"); continue; }
    }
    // weight, steps
    if ((m = s.match(/وزن\S*\s*(?:شد|هست|هستم|امروز)?\s*(\d+(?:\.\d+)?)/) || s.match(/(\d+(?:\.\d+)?)\s*کیلو(?:م| شدم)/))) { ops.push(["wtabs", num(m[1])]); said.push(`وزن ${num(m[1]).toLocaleString("fa-IR")}`); continue; }
    if ((m = s.match(/(\d+(?:\.\d+)?)\s*(هزار)?\s*قدم/))) { const st = Math.round(num(m[1]) * (m[2] ? 1000 : 1)); ops.push(["steps", st]); said.push(`قدم ${st.toLocaleString("fa-IR")}`); continue; }
    // minutes: study, meditation, fun
    const mins = s.match(/(\d+(?:\.\d+)?)\s*(دقیقه|ساعت)/), mn = mins ? num(mins[1]) * (mins[2] === "ساعت" ? 60 : 1) : 0;
    if (mn && /(مطالعه|خوندم|خواندم|درس|کتاب|یاد گرفتم|کلاس|دوره)/.test(s)) { ops.push(["metric", { id: "mind.study", n: Math.round(mn) }]); said.push(`مطالعه ${Math.round(mn).toLocaleString("fa-IR")}′`); continue; }
    if (mn && /(مدیتیشن|تنفس|آرام)/.test(s)) { ops.push(["metric", { id: "psyche.calm", n: Math.round(mn) }]); said.push(`مدیتیشن ${Math.round(mn).toLocaleString("fa-IR")}′`); continue; }
    if (mn && /(تفریح|بازی|فیلم|سریال|پیانو|بیرون بودم|گردش)/.test(s)) { ops.push(["metric", { id: "life.fun", n: Math.round(mn / 6) / 10 }]); said.push("تفریح"); continue; }
    // mood
    if (/حالم|حس|احساس|خستم|خسته‌ام|خسته ام|کلافه|ناراحت|خوشحال|عالیم|داغونم/.test(s)) {
      const v = /(خوب نیست|خوب نبود|خوب نیستم)/.test(s) ? 2 : /(عالی|خیلی خوب|خوشحال|فوق)/.test(s) ? 5 : /(داغون|افتضاح|خیلی بد|ناامید)/.test(s) ? 1 : /(بد|ناراحت|کلافه|خستم|خسته)/.test(s) ? 2 : /(خوب|بهتر)/.test(s) ? 4 : 3;
      ops.push(["mood", v]); said.push("حال امروز"); continue; }
  }
  return { ops, said };
}

// «تقویم» by voice (owner 2026-12-09): «فردا ساعت پنج عصر جلسه با علی» → {d: tomorrow, time: "17:00", t: "جلسه با علی"}.
// The day words are read before numWords (it would turn «سه‌شنبه» into «3 شنبه»). No period said: 1–6 is afternoon, 7–11 morning.
const WDS = [["پنج شنبه", 4], ["پنجشنبه", 4], ["چهار شنبه", 3], ["چهارشنبه", 3], ["سه شنبه", 2], ["سشنبه", 2], ["دو شنبه", 1], ["دوشنبه", 1], ["یک شنبه", 0], ["یکشنبه", 0], ["جمعه", 5], ["شنبه", 6]];
const addD = (d, n) => { const x = new Date(d + "T12:00"); x.setDate(x.getDate() + n); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
export function parseEvent(text, base) {
  let r = " " + lat(text).replace(/‌/g, " ").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[؟?!.،,]/g, " ").replace(/\s+/g, " ") + " ", d = null, m;
  const cut = re => { const x = r.match(re); if (x) r = r.replace(x[0], " "); return x; };
  if (cut(/\sپس ?فردا(?:\s*(?:صبح|شب|عصر|ظهر))?(?=\s)/)) d = addD(base, 2);
  else if (cut(/\sفردا(?=\s)/)) d = addD(base, 1);
  else if ((m = cut(/\s(امروز|امشب)(?=\s)/))) { d = base; if (m[1] === "امشب") r += " شب "; }
  else if ((m = r.match(/\s(\S+)\s+روز\s+(?:دیگه|دیگر|بعد)(?=\s)/))) { const n = parseFloat(numWords(m[1])); if (n > 0) { r = r.replace(m[0], " "); d = addD(base, Math.round(n)); } }
  if (!d) for (const [w, k] of WDS) { const x = r.match(new RegExp("\\s(?:این\\s+|همین\\s+)?" + w + "(?:\\s+(?:بعد|آینده|دیگه|دیگر|هفته\\s+بعد))?(?=\\s)")); if (x) {
    r = r.replace(x[0], " "); const now = new Date(base + "T12:00").getDay(); let n = (k - now + 7) % 7; if (!n) n = 7; d = addD(base, n); break; } }
  r = " " + numWords(r) + " ";
  let time = "", h = -1, mi = 0;
  if ((m = cut(/\s(?:ساعت\s*)(\d{1,2}(?:\.\d+)?)(?:\s*[:.]\s*(\d{1,2}))?(?:\s*و\s*(ربع|\d{1,2}\s*دقیقه))?(?=\s)/)) || (m = cut(/\s(\d{1,2})[:](\d{2})(?=\s)/))) {
    const v = parseFloat(m[1]); h = Math.floor(v); mi = Math.round((v - h) * 60) + (m[2] ? +m[2] : 0) + (m[3] ? (m[3] === "ربع" ? 15 : parseInt(m[3])) : 0);
  }
  if (h >= 0) {
    const pd = cut(/\s(صبح|ظهر|بعد از ظهر|بعدازظهر|عصر|شب)(?=\s)/), p = pd ? pd[1] : "";
    if (p === "صبح") { if (h === 12) h = 0; }
    else if (p === "ظهر") { if (h < 5) h += 12; }
    else if (p) { if (h < 12 && (p !== "شب" || h >= 5)) h += 12; }
    else if (h >= 1 && h <= 6) h += 12;
    if (h < 24 && mi < 60) time = String(h).padStart(2, "0") + ":" + String(mi).padStart(2, "0");
  }
  let t = r.replace(/\s(?:من|که|و)\s/g, " ").replace(/\s(?:قرار|برنامه)\s+(?:دارم|هست|است)?\s*$/, " ").replace(/\s(?:دارم|هست|است|داریم|باید\s+برم|میرم|می\s+رم)\s*$/, " ").replace(/^\s*(?:باید|قراره|می\s*خوام|میخوام)\s/, " ").replace(/\s+/g, " ").trim();
  return { d, time, t };
}

const MODEL = "lib/fa.tar.gz?v=1", VOSKJS = "lib/vosk.js?v=1";
let modelP = null;
const loadScript = src => new Promise((ok, bad) => { if (window.Vosk) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = bad; document.head.append(s); });
// Vosk keeps the unpacked model in IndexedDB («/vosk», keyed by the model's address) and marks it «extracted.ok»
const ABS = () => new URL(MODEL, location.href).href;
const haveModel = () => new Promise(ok => { try {
  const r = indexedDB.open("/vosk"); r.onerror = () => ok(false);
  r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains("FILE_DATA")) { d.close(); return ok(false); }
    const g = d.transaction("FILE_DATA").objectStore("FILE_DATA").count("/vosk/" + ABS().replace(/[\W]/g, "_") + "/extracted.ok");
    g.onsuccess = () => { d.close(); ok(g.result > 0); }; g.onerror = () => { d.close(); ok(false); }; };
} catch { ok(false); } });
// the first time: download it here to show how far it is (the worker then gets it from the browser's cache)
async function prefetch(onPct) {
  const res = await fetch(ABS()); if (!res.ok) throw new Error("model " + res.status); if (!res.body) return;
  const n = +res.headers.get("content-length") || 53e6, rd = res.body.getReader(); let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; onPct(Math.min(99, Math.round(got * 100 / n))); }
}
const voskModel = onPct => modelP || (modelP = (async () => {
  const [have] = await Promise.all([haveModel(), loadScript(VOSKJS)]);
  if (!have) { try { navigator.storage.persist(); } catch {} await prefetch(onPct); onPct(100); }
  return await window.Vosk.createModel(ABS());
})().catch(e => { modelP = null; throw e; }));

export function voiceModule(ctx) {
  const V = () => ctx.S.voice || (ctx.S.voice = { notes: [], who: "" });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, live = "", listening = false;
  const hhmm = ts => { const d = new Date(ts); return (String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")).replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]); };

  // keep a sentence, fill what it says, remember how to undo it
  // a planned thing for the calendar: a one-day task (the planner shows S.quests with date + time in the day)
  function toCal(ev, day) {
    const q = { id: "v" + Math.random().toString(36).slice(2, 9), t: ev.t || "کار", s: "work", xp: 20, date: ev.d || day, time: ev.time };
    if (!q.time) delete q.time; ctx.S.quests.push(q); return q;
  }
  function hear(text, calDay) {
    text = String(text || "").trim(); if (!text) return;
    if (ctx.agent && ctx.agent(text, calDay)) return; // with an Arvan key «هوش لئون» does it all (agent.js); else the local parse below
    if (calDay) { // «تقویم»: everything said is something planned
      const ev = parseEvent(text, ctx.today()), q = toCal(ev, calDay), L = V().notes;
      L.push({ id: Math.random().toString(36).slice(2, 9), ts: Date.now(), day: ctx.today(), t: text.slice(0, 600), said: ["تقویم"], q: q.id }); V().notes = L.slice(-200);
      ctx.save(); if (ctx.calOpen) ctx.calOpen(q.date); ctx.render();
      ctx.toast("در تقویم: " + q.t + " · " + (q.date === ctx.today() ? "امروز" : q.date === ctx.addDays(ctx.today(), 1) ? "فردا" : (ctx.faDay ? ctx.faDay(q.date) : q.date)) + (q.time ? " ساعت " + q.time.replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]) : ""));
      return;
    }
    // on «خانه» only the part from the day word on is the plan («دو لیوان آب خوردم پس فردا ساعت ده دندونپزشکی»)
    const dw = text.replace(/\u200c/g, " ").search(/(^|\s)(پس ?فردا|فردا|امشب|(?:یک|دو|سه|چهار|پنج)? ?شنبه|جمعه|\S+ روز (?:دیگه|دیگر|بعد))(?=\s|$)/);
    const ev0 = dw < 0 ? {} : parseEvent(text.replace(/\u200c/g, " ").slice(dw), ctx.today()), plan = ev0.d && ev0.time && ev0.d > ctx.today() ? toCal(ev0) : null;
    const { ops, said } = parse(text), ids = ["body.water", "body.steps", "body.weight", "body.gym", "work.hours", "work.deep", "mind.study", "psyche.calm", "life.fun", "psyche.mood", "money.ledger"];
    const snap = JSON.stringify({ p: Object.fromEntries(ids.map(i => [i, (ctx.S.parts || {})[i] || null])), n: ctx.S.body.sleep.nights, a: ctx.S.auto ? { place: ctx.S.auto.place, bedAt: ctx.S.auto.bedAt } : null });
    let did = 0; for (const [k, v] of ops) { try { if (ctx.auto.act(k, v, true)) did++; } catch {} }
    if (plan) said.push("تقویم");
    const L = V().notes; L.push({ id: Math.random().toString(36).slice(2, 9), ts: Date.now(), day: ctx.today(), t: text.slice(0, 600), said, undo: did ? snap : "", ...(plan ? { q: plan.id } : {}) });
    for (const x of L.slice(0, -6)) delete x.undo; // undo only for the last few
    V().notes = L.slice(-200);
    ctx.save(); ctx.render();
    ctx.toast(said.length ? "ثبت شد: " + said.join("، ") : "یادداشت شد؛ مربی می‌خواندش");

  }
  function undo(id) {
    const x = V().notes.find(n => n.id === id); if (!x) return;
    if (x.undo) { const o = JSON.parse(x.undo), P = ctx.S.parts || (ctx.S.parts = {});
      for (const [i, v] of Object.entries(o.p)) { if (v) P[i] = v; else delete P[i]; }
      ctx.S.body.sleep.nights = o.n; if (o.a && ctx.S.auto) { ctx.S.auto.place = o.a.place || {}; if (o.a.bedAt) ctx.S.auto.bedAt = o.a.bedAt; else delete ctx.S.auto.bedAt; } }
    if (x.q) ctx.S.quests = ctx.S.quests.filter(q => q.id !== x.q);
    V().notes = V().notes.filter(n => n.id !== id); ctx.save(); ctx.render(); ctx.toast(x.undo || x.q ? "پاک شد و داده‌هایش برگشت" : "پاک شد");
  }

  // Vosk: mic → AudioContext → recognizer in the worker; the words show while Leon talks; the second tap ends it
  let ac = null, stream = null, node = null, krec = null, fin = "", loading = -1, ending = false, calTo = null;
  const show = () => { const el = document.getElementById("vlive"); if (el) el.textContent = live || "…"; };
  async function listen(to) {
    if (listening) return stopV();
    calTo = to || null;
    if (loading >= 0 || ending) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !navigator.mediaDevices || !window.WebAssembly || !window.Worker) return listenSR();
    ac = new AC(); try { ac.resume(); } catch {} // made inside the tap, or the iPhone keeps it silent
    let model;
    loading = 0; ctx.render();
    try { model = await voskModel(p => { loading = p; const el = document.getElementById("vlive"); if (el) el.textContent = p >= 100 ? "دارم آماده‌اش می‌کنم…" : "فقط بار اول: موتور صدای فارسی را می‌آورم… " + String(p).replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]) + "٪"; }); }
    catch { loading = -1; close(); ctx.render(); ctx.toast("موتور صدا نیامد؛ اینترنت را ببین و دوباره بزن"); return; }
    loading = -1;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); }
    catch { close(); ctx.render(); ctx.toast("برای حرف زدن، اجازه‌ی میکروفون لازم است"); return typeBox(calTo); }
    try { await ac.resume(); } catch {}
    krec = new model.KaldiRecognizer(ac.sampleRate); fin = ""; live = "";
    krec.on("result", m => { const t = ((m.result && m.result.text) || "").trim(); if (t) fin += t + " "; live = fin.trim(); show(); });
    krec.on("partialresult", m => { live = (fin + ((m.result && m.result.partial) || "")).trim(); show(); });
    const src = ac.createMediaStreamSource(stream); node = ac.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = e => { try { krec && krec.acceptWaveform(e.inputBuffer); } catch {} };
    src.connect(node); node.connect(ac.destination); // a ScriptProcessor only runs when it is connected
    listening = true; ctx.render();
  }
  function close() {
    try { if (node) { node.onaudioprocess = null; node.disconnect(); } } catch {}
    if (stream) stream.getTracks().forEach(t => t.stop());
    try { if (ac) ac.close(); } catch {}
    ac = stream = node = null;
  }
  async function stopV() {
    const r = krec; listening = false; ending = true; close(); ctx.render();
    if (r) { await new Promise(ok => { r.on("result", ok); setTimeout(ok, 3000); r.retrieveFinalResult(); }); try { r.remove(); } catch {} }
    krec = null; ending = false;
    const t = (fin.trim() || live.trim()); fin = ""; live = "";
    if (t) hear(t, calTo); else { ctx.render(); ctx.toast("چیزی نشنیدم؛ دوباره بزن و بلندتر بگو"); }
  }
  // the browser's own recognition: only where Vosk can't run
  function listenSR() {
    if (listening) { try { rec.stop(); } catch {} return; }
    if (!SR) return typeBox(calTo);
    rec = new SR(); rec.lang = "fa-IR"; rec.interimResults = true; rec.continuous = true; live = ""; let got = false;
    rec.onresult = e => { let fin = "", tmp = ""; for (const r of e.results) (r.isFinal ? (fin += r[0].transcript + " ") : (tmp += r[0].transcript)); live = (fin + tmp).trim(); got = true; const el = document.getElementById("vlive"); if (el) el.textContent = live || "…"; };
    rec.onerror = e => { listening = false; ctx.render(); if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "language-not-supported") { SRok = false; typeBox(calTo); } };
    rec.onend = () => { const t = live; listening = false; live = ""; if (got && t) hear(t, calTo); else ctx.render(); };
    try { rec.start(); listening = true; ctx.render(); } catch { typeBox(calTo); }
  }
  let SRok = true;
  // the iPhone keyboard's own mic: the box opens with the keyboard up, Leon taps 🎤 on the keyboard and talks
  function typeBox(to) {
    if (to === "chat") { const a = document.querySelector("form[data-ch=form] textarea"); if (a) a.focus(); return; }
    if (to) return ctx.sheet(`<h3>چه برنامه‌ای داری؟</h3><p class="hint">روز و ساعتش را هم بگو.</p><textarea name="t" rows="3" dir="auto" placeholder="مثلاً: فردا ساعت پنج عصر دندان‌پزشکی"></textarea>`, f => { hear(String(f.get("t") || ""), to); }), setTimeout(() => { const a = document.querySelector("#sheet textarea[name=t]"); if (a) a.focus(); }, 80);
    ctx.sheet(`<h3>بگو چه شد</h3><p class="hint">روی میکروفونِ کیبورد بزن و حرف بزن؛ بعد «ثبت».</p><textarea name="t" rows="4" dir="auto" placeholder="مثلاً: رسیدم باشگاه، دو لیوان آب خوردم، پنجاه تومن بنزین زدم"></textarea>`, f => { hear(String(f.get("t") || "")); });
    setTimeout(() => { const a = document.querySelector("#sheet textarea[name=t]"); if (a) a.focus(); }, 80);
  }

  function card() {
    const t = ctx.today(), L = V().notes.filter(n => n.day === t).slice(-4).reverse();
    const br = ctx.brief(), eve = new Date().getHours() >= 20 && L.length;
    return `<section class="card voicec">${br ? `<p class="vbrief"><small>مربی</small>${esc(br)}</p>` : ""}<button class="vmic${listening ? " on" : ""}" data-vk="mic" aria-label="${listening ? "تمام" : "حرف بزن"}"${loading >= 0 || ending ? " disabled" : ""}><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
      <div class="vtx">${loading >= 0 ? `<b>یک لحظه…</b><small id="vlive">فقط بار اول: موتور صدای فارسی را می‌آورم…</small>` : ending ? `<b>دارم می‌نویسم…</b><small id="vlive">${esc(live) || "…"}</small>` : listening ? `<b>دارم گوش می‌دهم…</b><small id="vlive">${esc(live) || "حرف بزن؛ تمام شد دوباره بزن"}</small>` : `<b>بگو چه شد</b><small>هر چه انجام دادی یا داری انجام می‌دهی؛ خودش ثبت می‌کند و به مربی می‌دهد.</small>`}
        ${listening || loading >= 0 || ending ? "" : `<button class="vtype" data-vk="type">نوشتن</button>`}</div>
      ${L.length ? `<ul class="vnotes">${L.map(n => `<li><time>${hhmm(n.ts)}</time><span>${esc(n.t)}${n.said.length ? `<em>✓ ${esc(n.said.join("، "))}</em>` : `<em class="c">برای مربی</em>`}${n.reply ? `<em class="r">مربی: ${esc(n.reply)}</em>` : ""}</span><button data-vk="undo" data-id="${n.id}" aria-label="پاک کن">×</button></li>`).join("")}</ul>` : ""}
      ${eve ? `<button class="btn wide vcoach" data-vk="coach">امروز را به مربی بده ›</button>` : ""}</section>`;
  }
  // «تقویم»: the same mic, for what is planned; without a day it goes on the day being looked at
  function calCard(d) {
    const me = calTo === d && (listening || loading >= 0 || ending);
    return `<section class="card voicec vcal"><button class="vmic${me && listening ? " on" : ""}" data-vk="calmic" data-d="${d}" aria-label="${me && listening ? "تمام" : "برنامه را بگو"}"${loading >= 0 || ending ? " disabled" : ""}><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
      <div class="vtx">${me && loading >= 0 ? `<b>یک لحظه…</b><small id="vlive">فقط بار اول: موتور صدای فارسی را می‌آورم…</small>` : me && ending ? `<b>دارم می‌نویسم…</b><small id="vlive">${esc(live) || "…"}</small>` : me && listening ? `<b>دارم گوش می‌دهم…</b><small id="vlive">${esc(live) || "بگو؛ تمام شد دوباره بزن"}</small>` : `<b>برنامه‌ات را بگو</b><small>مثلاً «فردا ساعت پنج عصر دندان‌پزشکی»؛ خودش در تقویم می‌نشیند.</small>`}
        ${listening || loading >= 0 || ending ? "" : `<button class="vtype" data-vk="caltype" data-d="${d}">نوشتن</button>`}</div></section>`;
  }
  function click(t) {
    const b = t.closest("[data-vk]"); if (!b) return false;
    const k = b.dataset.vk;
    if (k === "calmic") { listen(b.dataset.d); return true; }
    if (k === "caltype") { typeBox(b.dataset.d); return true; }
    if (k === "coach") { ctx.coachGo(); return true; }
    if (k === "mic") listen(null); else if (k === "type") typeBox(); else if (k === "undo") undo(b.dataset.id);
    return true;
  }
  // for the coach: the last two days' notes, with what the app already filled
  function forCoach() { const t = ctx.today(), y = ctx.addDays(t, -1); return V().notes.filter(n => n.day === t || n.day === y).map(n => ({ day: n.day === t ? "امروز" : "دیروز", time: hhmm(n.ts), said: n.t, appFilled: n.said.join("، ") })); }
  const who = () => V().who || "";
  // the «مربی» chat tab uses the same mic: what is heard goes into the chat (ctx.agent routes "chat")
  const state = () => ({ on: listening || loading >= 0 || ending, wait: loading >= 0 || ending, live, label: loading >= 0 ? "فقط بار اول: موتور صدای فارسی را می‌آورم…" : ending ? "دارم می‌نویسم…" : "دارم گوش می‌دهم… تمام شد دوباره بزن" });
  return { card, calCard, click, hear, forCoach, who, parse, state, chatMic: () => listen("chat") };
}
