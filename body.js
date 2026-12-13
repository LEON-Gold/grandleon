// «بدن» in detail (owner, 2026-12-05): three parts, each its own page. With a routine program, «تغذیه» and «برنامه ورزشی»
// open the day pages of fitness.js; the plan list below (dates, PDF, editing) stays here («برنامه‌ها و PDF»).
//  تغذیه: the monthly plan the coach writes, with start and end dates; read from the coach's PDF (or pasted text) into meals,
//        reviewed by the owner, then ticked off item by item each day.
//  برنامه ورزشی: the training programme the same way (days → exercises with sets × reps), each session ticked off by date.
//  خواب: target bed and wake times, each night logged (bed, wake, how it felt), an alarm on the phone through a Shortcut
//        (iPhone) or the clock app (Android), and the bedtime as a daily event in the phone's calendar (.ics).
// Data: S.body = { diet: {plans, days}, workout: {plans, days}, sleep: {bed, wake, nights} } (see blank()).
import { today, addDays, daysBetween, faDay, faFull, weekday, jPicker, readJ } from "./jdate.js?v=71";

export const blank = () => ({ diet: { plans: [], days: {} }, workout: { plans: [], days: {} }, sleep: { bed: "23:30", wake: "07:00", nights: {} } });
const uid = () => Math.random().toString(36).slice(2, 10);
const fa = n => Number(n).toLocaleString("fa-IR", { maximumFractionDigits: 1 });
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const en = s => String(s).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const norm = s => String(s).replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/‏|‎/g, "").replace(/[ \t]+/g, " ").trim();

// ---------------- reading a PDF ----------------
export async function pdfjs() {
  if (!window.pdfjsLib) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "lib/pdf.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = "lib/pdf.worker.min.js";
  return window.pdfjsLib;
}
// the text of a PDF, line by line. Persian PDFs often hold one glyph per piece, in their joined (presentation) forms and
// in any order: pieces on the same height make a line, NFKC turns the joined forms back into letters, the pieces are put
// right to left, and a space goes in only where there is a real gap between two pieces
const AR = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
export async function pdfText(file) {
  const lib = await pdfjs(), pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, out = [];
  for (let i = 1; i <= Math.min(pdf.numPages, 30); i++) {
    const items = (await (await pdf.getPage(i)).getTextContent()).items.filter(t => t.str && t.str.trim());
    const rows = [];
    for (const t of items) {
      const y = t.transform[5], x = t.transform[4], h = Math.abs(t.transform[3]) || t.height || 10;
      let r = rows.find(r => Math.abs(r.y - y) < h * 0.45); if (!r) rows.push(r = { y, h, parts: [] });
      const str = t.str.normalize("NFKC").replace(/\u200c/g, ""); if (str) r.parts.push({ x, w: t.width || 0, s: str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      const rtl = r.parts.some(p => AR.test(p.s)); r.parts.sort((a, b) => rtl ? (b.x + b.w) - (a.x + a.w) : a.x - b.x);
      let line = "";
      r.parts.forEach((p, j) => { if (j) { const q = r.parts[j - 1], gap = rtl ? q.x - (p.x + p.w) : p.x - (q.x + q.w); if (gap > r.h * 0.18 && !line.endsWith(" ") && !p.s.startsWith(" ")) line += " "; else if (rtl && gap > r.h * 0.05 && AR.test(line.slice(-1)) && AR.test(p.s[0])) line += "\u200c"; } line += p.s; });
      out.push(norm(line));
    }
  }
  return out.filter(Boolean).join("\n");
}

// ---------------- plan text ⇄ plan ----------------
// the editable form of a plan: "# heading" starts a meal (or a training day), "- item" is one line of it
const MEALS = ["ناشتا", "صبحانه", "میان وعده", "میان‌وعده", "میانوعده", "ناهار", "نهار", "عصرانه", "شام", "قبل از خواب", "قبل خواب", "قبل از تمرین", "بعد از تمرین", "حین تمرین", "مکمل"];
const isMeal = l => MEALS.some(m => l.replace(/^[\d\-–.)\s]+/, "").startsWith(m));
const isDay = l => /^(روز|جلسه|day|session)\s*[\d۰-۹ا-ی]/i.test(l.replace(/^[\d\-–.)\s#]+/, "")) || /^(شنبه|یکشنبه|دوشنبه|سه‌?شنبه|چهارشنبه|پنجشنبه|پنج‌شنبه|جمعه)\b/.test(l);
// a PDF's text → the editable form (the owner checks it before saving)
// → {text, title}: a first line that names the plan («برنامه غذایی آذر…») becomes its title, not an item
export function draft(text, kind) {
  const lines = norm(text).split(/\n+/).map(l => norm(l.replace(/^[•●▪■◦*·\-–]+\s*/, ""))).filter(l => l.length > 1);
  const head = kind === "diet" ? isMeal : isDay, out = [];
  let title = "";
  if (lines.length && !head(lines[0]) && /برنامه|رژیم|تمرین/.test(lines[0]) && lines[0].length < 80) title = lines.shift();
  for (const l of lines) {
    if (head(l)) { const [h, ...rest] = l.split(/[:：]/); out.push("# " + h.trim()); if (rest.join(":").trim()) out.push("- " + rest.join(":").trim()); }
    else out.push("- " + l);
  }
  if (out.length && !out[0].startsWith("#")) out.unshift("# " + (kind === "diet" ? "عمومی" : "روز ۱"));
  return { text: out.join("\n"), title };
}
// the editable form → groups with items (ids kept for lines that did not change, so ticks survive an edit)
function parse(text, old = []) {
  const prev = new Map(old.flatMap(g => g.items.map(i => [g.name + "|" + i.t, i.id]))), out = [];
  for (const raw of text.split(/\n/)) {
    const l = norm(raw); if (!l) continue;
    if (l.startsWith("#")) { out.push({ name: norm(l.slice(1)), items: [] }); continue; }
    if (!out.length) out.push({ name: "عمومی", items: [] });
    const g = out[out.length - 1], t = norm(l.replace(/^[-–•*]\s*/, ""));
    g.items.push({ id: prev.get(g.name + "|" + t) || uid(), t });
  }
  return out.filter(g => g.items.length);
}
const unparse = groups => groups.map(g => "# " + g.name + "\n" + g.items.map(i => "- " + i.t).join("\n")).join("\n\n");
// sets × reps inside an exercise line ("۴×۱۲", "4x10-12", "۳ ست ۱۵ تکرار")
const setsOf = t => { const s = en(t), m = s.match(/(\d+)\s*[×xX*]\s*(\d+(?:\s*-\s*\d+)?)/) || s.match(/(\d+)\s*ست\D{0,8}(\d+(?:\s*-\s*\d+)?)\s*تکرار/); return m ? fa(m[1]) + "×" + m[2].replace(/\d+/g, x => fa(x)) : ""; };

const active = (plans, d = today()) => plans.filter(p => p.start <= d && (!p.end || d <= p.end)).sort((a, b) => b.start.localeCompare(a.start))[0];
const count = p => p ? p.groups.reduce((a, g) => a + g.items.length, 0) : 0;

export function bodyModule(ctx) {
  const B = () => ctx.S.body;
  const done = (kind, d = today()) => (B()[kind].days[d] && B()[kind].days[d].done) || [];

  // ---- summaries on the «بدن» page ----
  function cards() {
    const dp = active(B().diet.plans), wp = active(B().workout.plans), sl = B().sleep, n = sl.nights[today()];
    const dPct = dp ? Math.round(done("diet").length / Math.max(1, count(dp)) * 100) : 0;
    const left = p => p && p.end ? daysBetween(today(), p.end) : null;
    return `<div class="subs">
      <button class="sub" data-sub="diet" style="--c:var(--d-body)"><b>تغذیه</b><small>${dp ? `${esc(dp.title)} · امروز ${fa(dPct)}٪${left(dp) !== null ? " · " + fa(left(dp)) + " روز مانده" : ""}` : "برنامه‌ای ثبت نشده"}</small><i>›</i></button>
      <button class="sub" data-sub="workout" style="--c:var(--d-body)"><b>برنامه ورزشی</b><small>${wp ? `${esc(wp.title)} · ${B().workout.days[today()] ? "امروز تمرین ثبت شد" : "امروز هنوز نه"}` : "برنامه‌ای ثبت نشده"}</small><i>›</i></button>
      <button class="sub" data-sub="sleep" style="--c:var(--d-body)"><b>خواب</b><small>${n ? `دیشب ${fa(hours(n))} ساعت` : `هدف: ${fa0(sl.bed)} تا ${fa0(sl.wake)}`}</small><i>›</i></button>
    </div>`;
  }

  // ---- رژیم / ورزش: the active plan, today's ticks, the last 30 days, every plan ----
  function planPage(kind) {
    const K = B()[kind], p = active(K.plans), name = kind === "diet" ? "تغذیه" : "برنامه ورزشی";
    const all = K.plans.slice().sort((a, b) => b.start.localeCompare(a.start));
    let body = "";
    if (!p) body = `<section class="card empty">${all.length ? "امروز هیچ برنامه‌ای فعال نیست." : `هنوز برنامه‌ی ${name} نداری.`}<br>PDF مربی را بده یا متنش را بچسبان.</section>`;
    else if (kind === "diet") {
      const D = done("diet"), n = count(p);
      body = `<section class="card plan"><div class="ph"><div><b>${esc(p.title)}</b><small>${faFull(p.start)}${p.end ? " تا " + faFull(p.end) : ""}${p.coach ? " · " + esc(p.coach) : ""}</small></div><span class="pct num">${fa(Math.round(D.length / Math.max(1, n) * 100))}٪</span></div>
        ${p.end ? progress(p) : ""}</section>
        <h2>چک‌لیست امروز <small>${weekday(today())} ${faDay(today())}</small></h2>
        ${p.groups.map(g => `<section class="card meal"><h3>${esc(g.name)}</h3>${g.items.map(i => `<div class="ck${D.includes(i.id) ? " on" : ""}" data-tick="diet" data-id="${i.id}"><span class="box">${D.includes(i.id) ? "✓" : ""}</span><span>${esc(i.t)}</span></div>`).join("")}</section>`).join("")}`;
    } else {
      const T = K.days[today()], di = T ? T.day : nextDay(p), g = p.groups[di] || p.groups[0], D = T ? T.done : [];
      body = `<section class="card plan"><div class="ph"><div><b>${esc(p.title)}</b><small>${faFull(p.start)}${p.end ? " تا " + faFull(p.end) : ""}${p.coach ? " · " + esc(p.coach) : ""}</small></div><span class="pct num">${fa(Object.keys(K.days).filter(d => d >= p.start).length)}<small> جلسه</small></span></div>
        ${p.end ? progress(p) : ""}</section>
        <h2>تمرین امروز <small>${weekday(today())} ${faDay(today())}</small></h2>
        <div class="seg days">${p.groups.map((x, i) => `<button type="button" data-wday="${i}" class="${i === di ? "on" : ""}">${esc(x.name)}</button>`).join("")}</div>
        <section class="card meal">${g.items.map(i => { const s = setsOf(i.t); return `<div class="ck${D.includes(i.id) ? " on" : ""}" data-tick="workout" data-id="${i.id}" data-day="${di}"><span class="box">${D.includes(i.id) ? "✓" : ""}</span><span>${esc(i.t)}</span>${s ? `<em class="sets num">${s}</em>` : ""}</div>`; }).join("")}</section>`;
    }
    return `<button class="back" data-act="back-body">→ بدن</button><h1 class="ttl">${name}</h1>${body}
      ${p ? `<h2>۳۰ روز اخیر</h2><section class="card">${month(kind)}</section>` : ""}
      <h2>برنامه‌ها</h2>
      <div class="plist">${all.map(x => `<div class="prow${x === p ? " on" : ""}"><span><b>${esc(x.title)}</b><small>${faFull(x.start)}${x.end ? " تا " + faFull(x.end) : ""} · ${fa(count(x))} قلم</small></span><button class="btn ghost sm" data-edit="${kind}" data-id="${x.id}">ویرایش</button></div>`).join("")}</div>
      <label class="add file">+ برنامه‌ی تازه از PDF${ctx.aiFile && ctx.aiOn && ctx.aiOn() ? " یا عکس" : ""}<input type="file" accept="${ctx.aiOn && ctx.aiOn() ? "application/pdf,.pdf,image/*" : "application/pdf,.pdf"}" data-pdf="${kind}" hidden></label>
      <button class="add" data-new="${kind}">+ برنامه‌ی تازه با نوشتن یا چسباندن متن</button>`;
  }
  const progress = p => { const all = Math.max(1, daysBetween(p.start, p.end)), gone = Math.min(all, Math.max(0, daysBetween(p.start, today()))); return `<div class="bar"><i style="width:${gone / all * 100}%"></i></div><div class="lv"><span>روز ${fa(gone + 1)} از ${fa(all + 1)}</span><span>${fa(Math.max(0, all - gone))} روز مانده</span></div>`; };
  const nextDay = p => { const D = B().workout.days, last = Object.keys(D).filter(d => D[d].plan === p.id).sort().pop(); return last ? (D[last].day + 1) % p.groups.length : 0; };
  // a square per day for the last 30 days: how much of the plan was done
  function month(kind) {
    const K = B()[kind], cells = [];
    for (let i = 29; i >= 0; i--) { const d = addDays(today(), -i), p = active(K.plans, d), r = K.days[d];
      let v = 0; if (r && p) v = kind === "diet" ? r.done.length / Math.max(1, count(p)) : Math.min(1, r.done.length / Math.max(1, (p.groups[r.day] || p.groups[0]).items.length));
      cells.push(`<i title="${faDay(d)}" style="--v:${v.toFixed(2)}" class="${p ? "" : "off"}${d === today() ? " now" : ""}"></i>`); }
    return `<div class="month">${cells.join("")}</div><div class="lv"><span>${faDay(addDays(today(), -29))}</span><span>امروز</span></div>`;
  }

  // ---- the plan editor (new, from a PDF, or editing one) ----
  function editor(kind, p, text, title) {
    const name = kind === "diet" ? "تغذیه" : "برنامه ورزشی";
    ctx.sheet(`<h3>${p ? "ویرایش" : "برنامه‌ی تازه‌ی"} ${name}</h3>
      <label>اسم برنامه</label><input name="title" required value="${esc(p ? p.title : title || name + " " + faDay(today()))}">
      <label>مربی (اختیاری)</label><input name="coach" value="${esc(p ? p.coach : "")}">
      <label>تاریخ شروع</label>${jPicker("start", p ? p.start : today())}
      <label>تاریخ پایان</label>${jPicker("end", p ? p.end : addDays(today(), 29))}
      <label>برنامه <small>هر خطی که با # شروع شود ${kind === "diet" ? "یک وعده" : "یک روز تمرین"} است؛ زیرش هر خط یک ${kind === "diet" ? "قلم" : "حرکت"}</small></label>
      <textarea name="text" rows="14" dir="rtl" placeholder="${kind === "diet" ? "# صبحانه\n- ۲ عدد تخم‌مرغ آب‌پز\n- ۱ کف دست نان سنگک\n\n# ناهار\n- ۶ قاشق برنج" : "# روز ۱ — سینه و پشت بازو\n- پرس سینه ۴×۱۰\n- قفسه ۳×۱۲\n\n# روز ۲ — پشت و جلو بازو\n- بارفیکس ۴×۸"}">${esc(text ?? (p ? unparse(p.groups) : ""))}</textarea>
      ${p ? `<button type="button" class="add danger" data-delplan="${kind}" data-id="${p.id}">پاک کردن این برنامه</button>` : ""}`,
      f => {
        const groups = parse(f.get("text"), p ? p.groups : []);
        if (!groups.length) { ctx.toast("برنامه خالی است"); return false; }
        const start = readJ(f, "start"), end = readJ(f, "end");
        if (end < start) { ctx.toast("تاریخ پایان قبل از شروع است"); return false; }
        const x = p || { id: uid() }; Object.assign(x, { title: f.get("title").trim(), coach: f.get("coach").trim(), start, end, groups });
        if (!p) B()[kind].plans.push(x);
        ctx.toast(`${name} ثبت شد: ${fa(count(x))} ${kind === "diet" ? "قلم" : "حرکت"} در ${fa(groups.length)} ${kind === "diet" ? "وعده" : "روز"}`);
      });
  }

  // ---- خواب ----
  const mins = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
  const hours = n => { let d = mins(n.wake) - mins(n.bed); if (d <= 0) d += 1440; return Math.round(d / 6) / 10; };
  const fa0 = t => String(t).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
  function sleepPage() {
    const sl = B().sleep, n = sl.nights[today()], L = Object.entries(sl.nights).sort().slice(-7), avg = L.length ? L.reduce((a, [, x]) => a + hours(x), 0) / L.length : 0;
    const goal = hours({ bed: sl.bed, wake: sl.wake });
    return `<button class="back" data-act="back-body">→ بدن</button><h1 class="ttl">خواب</h1>
      <section class="card"><div class="two"><div><small>ساعت خواب</small><input type="time" data-sl="bed" value="${sl.bed}"></div><div><small>ساعت بیداری</small><input type="time" data-sl="wake" value="${sl.wake}"></div></div>
        <div class="lv"><span>هدف هر شب</span><b class="num">${fa(goal)} ساعت</b></div></section>
      <h2>روی گوشی</h2>
      <section class="card acts">
        <a class="btn" href="shortcuts://run-shortcut?name=${encodeURIComponent("آلارم گرند لئون")}&input=text&text=${sl.wake}">آلارم بیداری ${fa0(sl.wake)} روی آیفون</a>
        <a class="btn ghost" href="intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=${+sl.wake.split(":")[0]};i.android.intent.extra.alarm.MINUTES=${+sl.wake.split(":")[1]};S.android.intent.extra.alarm.MESSAGE=${encodeURIComponent("گرند لئون")};end">آلارم روی اندروید</a>
        <button class="btn ghost" data-act="ics-sleep">یادآور ساعت خواب در تقویم گوشی</button>
        <details><summary>آلارم آیفون بار اول چطور وصل می‌شود؟</summary><ol>
          <li>برنامه‌ی Shortcuts (میان‌برها) را باز کن و یک میان‌بر تازه بساز به اسم <b>آلارم گرند لئون</b>.</li>
          <li>کار <b>Get Dates from Input</b> (گرفتن تاریخ از ورودی) را اضافه کن.</li>
          <li>بعد کار <b>Create Alarm</b> (ساختن زنگ هشدار) از Clock را اضافه کن و زمانش را روی <b>Dates</b> بگذار.</li>
          <li>از این به بعد این دکمه آلارم را با ساعت بیداری‌ات روی گوشی می‌سازد.</li></ol></details>
      </section>
      <h2>دیشب <small>${n ? "ثبت شده" : "ثبت کن"}</small></h2>
      <form class="card night"><div class="two"><div><small>خوابیدم</small><input type="time" name="bed" value="${n ? n.bed : sl.bed}"></div><div><small>بیدار شدم</small><input type="time" name="wake" value="${n ? n.wake : sl.wake}"></div></div>
        <small>کیفیت خواب</small><div class="seg q5">${["خیلی بد", "بد", "معمولی", "خوب", "عالی"].map((t, i) => `<button type="button" data-q5="${i + 1}" class="${n && n.q === i + 1 ? "on" : ""}">${t}</button>`).join("")}</div>
        <button class="btn" style="width:100%;margin-top:12px">ثبت دیشب</button></form>
      <h2>دو هفته‌ی اخیر <small>${L.length ? "میانگین ۷ شب: " + fa(avg) + " ساعت" : ""}</small></h2>
      <section class="card">${sleepChart(goal)}</section>`;
  }
  function sleepChart(goal) {
    const N = B().sleep.nights, W = 340, H = 130, days = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13)), bw = (W - 30) / 14, Y = h => H - h / 12 * H;
    const bars = days.map((d, i) => { const n = N[d]; if (!n) return ""; const h = Math.min(12, hours(n)); return `<rect x="${(26 + i * bw + 3).toFixed(1)}" y="${Y(h).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${(H - Y(h)).toFixed(1)}" rx="3" class="${h >= goal - 0.25 ? "ok" : "low"}"/>`; }).join("");
    return `<svg class="sleep" viewBox="0 0 ${W} ${H + 16}"><line x1="26" x2="${W}" y1="${Y(goal)}" y2="${Y(goal)}" class="goal"/><text x="22" y="${Y(goal) + 4}" text-anchor="end" class="gl">${fa(goal)}</text>${bars}
      <text x="26" y="${H + 13}" class="gl">⁧${faDay(days[0])}⁩</text><text x="${W}" y="${H + 13}" text-anchor="end" class="gl">امروز</text></svg>${Object.keys(N).length ? "" : `<div class="empty">از امشب هر شب را ثبت کن.</div>`}`;
  }
  // the bedtime as a daily calendar event, 30 minutes' notice: the phone's own calendar takes it in
  function ics() {
    const sl = B().sleep, d = today().replace(/-/g, ""), t = sl.bed.replace(":", "") + "00";
    const txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Grand Leon//FA", "BEGIN:VEVENT", "UID:grandleon-sleep@local", "DTSTAMP:" + d + "T000000", "DTSTART:" + d + "T" + t, "DURATION:PT15M", "RRULE:FREQ=DAILY",
      "SUMMARY:وقت خواب (گرند لئون)", "DESCRIPTION:بیداری " + sl.wake, "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:نیم ساعت تا وقت خواب", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/calendar" })); a.download = "grand-leon-sleep.ics"; a.click();
  }

  // ---- events ----
  let q5 = 0;
  function click(t) {
    if (t.dataset.act === "back-body") { ctx.go("body", null); return true; }
    if (t.dataset.tick) { const kind = t.dataset.tick, K = B()[kind], d = today(), p = active(K.plans), id = t.dataset.id;
      const r = K.days[d] || (K.days[d] = { plan: p.id, day: kind === "workout" ? +t.dataset.day : 0, done: [] }), i = r.done.indexOf(id);
      if (i < 0) { r.done.push(id); ctx.gain(kind === "diet" ? 2 : 5, "body"); if (kind === "diet" && r.done.length === count(p)) { ctx.gain(20, "body"); ctx.toast("رژیم امروز کامل شد: ۲۰+ امتیاز"); } }
      else { r.done.splice(i, 1); ctx.gain(kind === "diet" ? -2 : -5, "body"); if (!r.done.length) delete K.days[d]; }
      ctx.save(); ctx.render(); return true; }
    if (t.dataset.wday !== undefined) { const K = B().workout, r = K.days[today()]; if (r) { r.day = +t.dataset.wday; r.done = []; } else K.days[today()] = { plan: active(K.plans).id, day: +t.dataset.wday, done: [] }; ctx.save(); ctx.render(); return true; }
    if (t.dataset.new) { editor(t.dataset.new, null, ""); return true; }
    if (t.dataset.edit) { editor(t.dataset.edit, B()[t.dataset.edit].plans.find(x => x.id === t.dataset.id)); return true; }
    if (t.dataset.delplan) { if (confirm("این برنامه پاک شود؟ تیک‌های روزهایش می‌مانند.")) { const K = B()[t.dataset.delplan]; K.plans = K.plans.filter(x => x.id !== t.dataset.id); ctx.closeSheet(); ctx.save(); ctx.render(); } return true; }
    if (t.dataset.q5) { q5 = +t.dataset.q5; t.parentElement.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === t)); return true; }
    if (t.dataset.act === "ics-sleep") { ics(); return true; }
    return false;
  }
  function submit(f) {
    if (!f.classList.contains("night")) return false;
    const sl = B().sleep, had = sl.nights[today()], x = { bed: f.bed.value, wake: f.wake.value, q: q5 || (had && had.q) || 0 };
    sl.nights[today()] = x; if (!had) ctx.gain(Math.abs(mins(x.wake) - mins(sl.wake)) <= 30 ? 15 : 5, "body");
    ctx.toast("دیشب: " + fa(hours(x)) + " ساعت"); q5 = 0; ctx.save(); ctx.render(); return true;
  }
  async function change(e) {
    const t = e.target;
    if (t.dataset.sl) { B().sleep[t.dataset.sl] = t.value; ctx.save(); ctx.render(); return true; }
    if (t.dataset.pdf && t.files[0]) {
      if (ctx.aiFile) { const f = t.files[0]; t.value = ""; if (ctx.aiFile(f, t.dataset.pdf)) return true; } // with a key «هوش لئون» reads and places it (files.js); else the draft below
      ctx.toast("در حال خواندن PDF…");
      try { const txt = await pdfText(t.files[0]); t.value = "";
        if (txt.replace(/\s/g, "").length < 20) { ctx.toast("این PDF متن ندارد (عکس است)؛ متنش را بنویس یا بچسبان"); editor(t.dataset.pdf, null, ""); return true; }
        const dr = draft(txt, t.dataset.pdf); editor(t.dataset.pdf, null, dr.text, dr.title); ctx.toast("خوانده شد؛ یک بار نگاهش کن و ثبت بزن");
      } catch (x) { ctx.toast("PDF باز نشد"); }
      return true; }
    return false;
  }
  return { cards, page: sub => sub === "sleep" ? sleepPage() : planPage(sub), click, submit, change };
}
