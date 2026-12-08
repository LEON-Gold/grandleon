// The parts of every dimension (owner, 2026-12-05: «همه ۸ بعد باید انقدر دقیق باشن»). Each part is one of a few kinds, set
// up in PARTS below, with its own page; «بدن»'s diet, workout and sleep live in body.js.
//   metric   a number a day (minutes read, glasses of water, weight), its target and the last 14 days
//   track    things with progress and a status (books, courses, skills, savings, trips)
//   ledger   money in and out by category, by شمسی month, with a budget per category
//   debts    what I owe and what I am owed, with due dates
//   people   the people who matter: how often to be in touch, the last time, birthdays (to the phone's calendar)
//   journal  a daily or weekly entry: mood, energy, questions, a short list (gratitude)
//   recur    things that come back every N days (home chores), what is due
//   projects work projects with a deadline and their tasks
//   text     writing that changes slowly (vision, values)
// Data: S.parts[partId] (each kind's own shape, see blank()).
import { GOALS, STYLES, LENGTHS, WORK, BOOKS, recommend } from "./books.js?v=57";
import { today, addDays, daysBetween, faDay, faFull, weekday, g2j, j2g, MONTHS, jPicker, readJ } from "./jdate.js?v=57";

const fa = n => Number(n).toLocaleString("fa-IR", { maximumFractionDigits: 2 });
const money = n => Math.round(n).toLocaleString("fa-IR");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const num = s => +String(s ?? "").replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,،٬\s]/g, "").replace("٫", ".") || 0;
const opts = (L, v) => L.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(k) === String(v) ? " selected" : ""}>${esc(t)}</option>`; }).join("");
const weekStart = d => { const x = new Date(d + "T12:00"); return addDays(d, -((x.getDay() + 1) % 7)); }; // weeks start on Saturday
const MOOD = ["خیلی بد", "بد", "معمولی", "خوب", "عالی"];
const EVERY = [[0, "یادآوری نکن"], [1, "هر روز"], [3, "هر سه روز"], [7, "هر هفته"], [14, "هر دو هفته"], [30, "هر ماه"], [60, "هر دو ماه"], [90, "هر سه ماه"]];

export const PARTS = {
  body: [
    { id: "body.weight", kind: "metric", name: "وزن", about: "وزن هر صبح، و روندش", unit: "کیلو", step: 0.1, mode: "last" },
    { id: "body.water", kind: "metric", name: "آب", about: "لیوان‌های آب امروز", unit: "لیوان", target: 8, step: 1, mode: "sum" },
    { id: "body.steps", kind: "metric", name: "قدم", about: "خودکار از آیفون، هر شب", unit: "قدم", target: 8000, step: 500, mode: "sum" },
    { id: "body.gym", kind: "metric", name: "ورزش و باشگاه", about: "خودکار: دقیقه‌های باشگاه (رسیدن تا رفتن) یا تمرین ساعت", unit: "دقیقه", target: 45, step: 15, mode: "sum" },
  ],
  mind: [
    { id: "mind.pick", kind: "pick", name: "کتاب برای من", about: "چند سؤال درباره‌ی سلیقه‌ات، و پنج کتاب پیشنهادی" },
    { id: "mind.books", kind: "track", name: "کتاب‌ها", about: "چه می‌خوانم، چقدر مانده", unit: "صفحه", sub: "نویسنده", statuses: ["می‌خواهم بخوانم", "در حال خواندن", "خواندم"] },
    { id: "mind.courses", kind: "track", name: "دوره‌ها و یادگیری", about: "دوره‌ها، کلاس‌ها، آموزش‌ها", unit: "جلسه", sub: "کجا / استاد", statuses: ["برنامه دارم", "در حال یادگیری", "تمام شد"], schedule: true },
    { id: "mind.skills", kind: "track", name: "مهارت‌ها", about: "هر مهارت و سطحش از ۱۰", unit: "سطح", total: 10, sub: "برای چه", statuses: ["شروع نشده", "در حال تمرین", "مسلط شدم"] },
    { id: "mind.study", kind: "metric", name: "زمان مطالعه", about: "دقیقه‌های خواندن و یادگیری", unit: "دقیقه", target: 30, step: 10, mode: "sum" },
  ],
  psyche: [
    { id: "psyche.mood", kind: "journal", name: "حال روزانه", about: "حال، انرژی و یک خط از امروز", period: "day", mood: true, energy: true, questions: ["امروز چه حسی داشتم و چرا؟"] },
    { id: "psyche.thanks", kind: "journal", name: "شکرگزاری", about: "هر روز سه چیز", period: "day", items: 3, itemLabel: "بابت چه چیزی شکرگزارم" },
    { id: "psyche.calm", kind: "metric", name: "مدیتیشن و تنفس", about: "دقیقه‌های آرام شدن", unit: "دقیقه", target: 10, step: 5, mode: "sum" },
  ],
  work: [
    { id: "work.projects", kind: "projects", name: "پروژه‌ها", about: "هر پروژه، مهلتش و کارهایش" },
    { id: "work.hours", kind: "metric", name: "ساعت کار", about: "خودکار: از رسیدن به مغازه تا رفتن", unit: "ساعت", step: 0.5, mode: "sum" },
    { id: "work.deep", kind: "metric", name: "کار عمیق", about: "ساعت‌های کار بی‌وقفه", unit: "ساعت", target: 4, step: 0.5, mode: "sum" },
    { id: "work.review", kind: "journal", name: "مرور هفتگی کار", about: "دستاوردها، درس‌ها، هفته‌ی بعد", period: "week", questions: ["این هفته چه چیزی به دست آوردم؟", "چه چیزی یاد گرفتم یا اشتباه کردم؟", "مهم‌ترین کار هفته‌ی بعد چیست؟"] },
  ],
  money: [
    { id: "money.ledger", kind: "ledger", name: "درآمد و خرج", about: "هر تراکنش، جمع ماه، بودجه",
      out: ["رفت‌وآمد", "رژیم غذایی", "باشگاه", "رستوران و خوش‌گذرانی", "خوراک", "خانه و قبض", "خرید", "سلامت", "قسط و بدهی", "سایر"], in: ["حقوق", "کار و فروش", "سود و سرمایه", "سایر"] },
    { id: "money.save", kind: "track", name: "پس‌انداز", about: "هر هدف پس‌انداز و چقدر جمع شده", unit: "تومان", money: true, sub: "برای چه", statuses: ["در حال جمع کردن", "رسیدم"] },
    { id: "money.debts", kind: "debts", name: "بدهی و طلب", about: "به چه کسی بدهکارم، از چه کسی طلب دارم" },
  ],
  people: [
    { id: "people.list", kind: "people", name: "آدم‌های مهم", about: "تماس‌ها، آخرین دیدار، تولدها", circles: ["خانواده", "شریک زندگی", "دوست", "همکار", "سایر"] },
    { id: "people.review", kind: "journal", name: "مرور روابط", about: "هر هفته: با چه کسانی بودم", period: "week", questions: ["این هفته با چه کسی وقت خوبی گذراندم؟", "به چه کسی باید سر بزنم یا زنگ بزنم؟"] },
  ],
  meaning: [
    { id: "meaning.vision", kind: "text", name: "چشم‌انداز", about: "یک سال، پنج سال، ده سال بعد", fields: [["y1", "یک سال بعد کجا هستم؟"], ["y5", "پنج سال بعد؟"], ["y10", "ده سال بعد؟"], ["me", "آدمی که می‌خواهم باشم"]] },
    { id: "meaning.values", kind: "text", name: "ارزش‌ها و اصول", about: "آنچه برایم مهم است", fields: [["values", "ارزش‌های من (هر خط یکی)"], ["rules", "اصولی که رعایت می‌کنم"], ["no", "کارهایی که دیگر نمی‌کنم"]] },
    { id: "meaning.review", kind: "journal", name: "مرور هفتگی", about: "نزدیک‌تر شدم یا دورتر؟", period: "week", questions: ["این هفته به ارزش‌هایم نزدیک‌تر شدم یا دورتر؟", "چه چیزی به زندگی‌ام معنا داد؟", "هفته‌ی بعد چه چیزی را عوض می‌کنم؟"] },
  ],
  life: [
    { id: "life.chores", kind: "recur", name: "کارهای خانه", about: "کارهایی که هر چند روز تکرار می‌شوند" },
    { id: "life.fun", kind: "metric", name: "سرگرمی", about: "ساعت‌هایی که برای دلم گذاشتم", unit: "ساعت", step: 0.5, mode: "sum" },
    { id: "life.trips", kind: "track", name: "سفرها و جاهای دیدنی", about: "جاهایی که می‌خواهم بروم", progress: false, sub: "کی / با چه کسی", statuses: ["می‌خواهم بروم", "برنامه‌ریزی شد", "رفتم"] },
    { id: "life.watch", kind: "track", name: "فیلم و سریال", about: "دیدنی‌ها", progress: false, sub: "ژانر / پیشنهاد کی", statuses: ["می‌خواهم ببینم", "در حال دیدن", "دیدم"] },
  ],
};
const ALL = Object.values(PARTS).flat(), byId = id => ALL.find(p => p.id === id);
const blank = p => ({ metric: { days: {} }, track: { items: [] }, ledger: { tx: [], budget: {} }, debts: { items: [] }, people: { items: [] }, journal: { e: {} }, recur: { items: [] }, projects: { items: [] }, text: { v: {}, at: "" }, pick: { a: {}, recs: [] } })[p.kind];

export function partsModule(ctx) {
  const D = p => { const P = ctx.S.parts || (ctx.S.parts = {}); return P[p.id] || (P[p.id] = blank(p)); };
  const save = () => { ctx.save(); ctx.render(); };
  let monthOff = 0; // the ledger's month, counted back from this one

  // ---------------- summaries (the cards on a dimension's page) ----------------
  function summary(p) {
    const d = D(p);
    switch (p.kind) {
      case "metric": { const v = d.days[today()]; if (p.mode === "last") { const L = Object.keys(d.days).sort(); return L.length ? `آخرین: ${fa(d.days[L[L.length - 1]])} ${p.unit}` : "هنوز ثبت نشده"; }
        return v ? `امروز ${fa(v)} ${p.unit}${p.target ? " از " + fa(p.target) : ""}` : "امروز هنوز ثبت نشده"; }
      case "track": { if (!d.items.length) return "هنوز چیزی اضافه نشده"; return p.statuses.map(s => [s, d.items.filter(i => i.status === s).length]).filter(x => x[1]).map(([s, n]) => fa(n) + " " + s).join(" · "); }
      case "ledger": { const m = monthTx(d, 0), o = m.filter(t => t.dir === "out").reduce((a, t) => a + t.amt, 0), i = m.filter(t => t.dir === "in").reduce((a, t) => a + t.amt, 0); return m.length ? `این ماه: درآمد ${money(i)} · خرج ${money(o)} تومان` : "این ماه چیزی ثبت نشده"; }
      case "debts": { const O = d.items.filter(x => !x.done); if (!O.length) return "بدهی و طلب باز نداری"; const a = O.filter(x => x.dir === "owe").reduce((s, x) => s + x.amt, 0), b = O.filter(x => x.dir === "owed").reduce((s, x) => s + x.amt, 0); return `بدهی ${money(a)} · طلب ${money(b)} تومان`; }
      case "people": { if (!d.items.length) return "هنوز کسی اضافه نشده"; const due = d.items.filter(isDue).length, bd = d.items.filter(x => bdayIn(x) !== null && bdayIn(x) <= 14).length; return `${fa(d.items.length)} نفر${due ? " · " + fa(due) + " نفر وقت تماس" : ""}${bd ? " · " + fa(bd) + " تولد نزدیک" : ""}`; }
      case "journal": { const e = d.e[key(p)]; return e ? (p.period === "week" ? "این هفته نوشته شد" : "امروز نوشته شد" + (e.mood ? " · " + MOOD[e.mood - 1] : "")) : (p.period === "week" ? "این هفته هنوز نه" : "امروز هنوز نه"); }
      case "recur": { if (!d.items.length) return "هنوز کاری اضافه نشده"; const due = d.items.filter(x => left(x) <= 0).length; return due ? fa(due) + " کار امروز یا عقب‌افتاده" : "همه به‌روز است"; }
      case "projects": { const A = d.items.filter(x => !x.done); return A.length ? fa(A.length) + " پروژه‌ی در جریان" : "پروژه‌ی در جریانی نیست"; }
      case "text": return d.at ? "آخرین تغییر: " + faDay(d.at) : "هنوز نوشته نشده";
      case "pick": return d.recs.length ? fa(d.recs.length) + " کتاب پیشنهاد شده" : "چهار سؤال، پنج پیشنهاد";
    }
  }
  const cards = k => (PARTS[k] || []).map(p => `<button class="sub" data-sub="${p.id}" style="--c:var(--d-${k})"><b>${p.name}</b><small>${esc(summary(p))}</small><i>›</i></button>`).join("");

  // ---------------- pages ----------------
  function page(k, id) {
    const p = byId(id); if (!p) return "";
    const head = `<button class="back" data-act="back-dim">→ ${ctx.dimName(k)}</button><h1 class="ttl" style="color:var(--d-${k})">${p.name}</h1><p class="lead">${esc(p.about)}</p>`;
    return `<div style="--c:var(--d-${k})">${head}${({ metric, track, ledger, debts, people, journal, recur, projects, text, pick })[p.kind](p, D(p))}</div>`;
  }

  // metric: today's number, quick steps, the last 14 days
  function metric(p, d) {
    const v = d.days[today()] || 0, L = Object.keys(d.days).sort(), last7 = Array.from({ length: 7 }, (_, i) => d.days[addDays(today(), -i)]).filter(x => x !== undefined);
    const avg = last7.length ? last7.reduce((a, b) => a + b, 0) / last7.length : 0, sum30 = Array.from({ length: 30 }, (_, i) => d.days[addDays(today(), -i)] || 0).reduce((a, b) => a + b, 0);
    return `<section class="card"><div class="mhead"><div class="big num">${fa(p.mode === "last" && !v && L.length ? d.days[L[L.length - 1]] : v)}<small> ${p.unit}</small></div>
        ${p.target ? `<div class="lv"><span>هدف روزانه</span><b class="num">${fa(p.target)} ${p.unit}</b></div><div class="bar"><i style="width:${Math.min(100, v / p.target * 100)}%"></i></div>` : ""}</div>
      ${p.mode === "sum" ? `<div class="quick">${[p.step, p.step * 2, p.step * 5].map(s => `<button data-p="madd" data-part="${p.id}" data-v="${s}">${fa(s)}+</button>`).join("")}</div>` : ""}
      <form class="inl" data-pf="metric" data-part="${p.id}"><input name="v" inputmode="decimal" placeholder="${p.mode === "sum" ? "مقدار دقیق امروز" : "امروز چند؟"}" value="${d.days[today()] !== undefined ? d.days[today()] : ""}"><button class="btn">ثبت</button></form></section>
      <div class="kpis"><div><small>میانگین ۷ روز</small><b class="num">${fa(Math.round(avg * 10) / 10)}</b></div>${p.mode === "sum" ? `<div><small>جمع ۳۰ روز</small><b class="num">${fa(sum30)}</b></div>` : `<div><small>از شروع</small><b class="num">${L.length > 1 ? (d.days[L[L.length - 1]] - d.days[L[0]] >= 0 ? "+" : "−") + fa(Math.abs(Math.round((d.days[L[L.length - 1]] - d.days[L[0]]) * 10) / 10)) : "–"}</b></div>`}<div><small>روزهای ثبت</small><b class="num">${fa(L.length)}</b></div></div>
      <h2>۱۴ روز اخیر</h2><section class="card">${chart14(p, d)}</section>`;
  }
  function chart14(p, d) {
    const W = 340, H = 120, days = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13)), V = days.map(x => d.days[x]), have = V.filter(x => x !== undefined);
    if (!have.length) return `<div class="empty">از امروز ثبت کن تا نمودار ساخته شود.</div>`;
    const lo = p.mode === "last" ? Math.min(...have) * 0.98 : 0, hi = Math.max(p.target || 0, ...have) * (p.mode === "last" ? 1.02 : 1.1) || 1, bw = (W - 10) / 14, Y = v => H - (v - lo) / (hi - lo) * (H - 8);
    const marks = p.mode === "last" ? `<polyline points="${V.map((v, i) => v === undefined ? null : `${(10 + i * bw + bw / 2).toFixed(1)},${Y(v).toFixed(1)}`).filter(Boolean).join(" ")}" class="ln"/>` + V.map((v, i) => v === undefined ? "" : `<circle cx="${(10 + i * bw + bw / 2).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3" class="dt"/>`).join("")
      : V.map((v, i) => v ? `<rect x="${(10 + i * bw + 3).toFixed(1)}" y="${Y(v).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${(H - Y(v)).toFixed(1)}" rx="3" class="${p.target && v >= p.target ? "ok" : "bt"}"/>` : "").join("");
    return `<svg class="mchart" viewBox="0 0 ${W} ${H + 16}">${p.target ? `<line x1="10" x2="${W}" y1="${Y(p.target)}" y2="${Y(p.target)}" class="goal"/>` : ""}${marks}<text x="10" y="${H + 13}" class="gl">⁧${faDay(days[0])}⁩</text><text x="${W}" y="${H + 13}" text-anchor="end" class="gl">امروز</text></svg>`;
  }

  // track: items by status, each with progress
  function track(p, d) {
    const prog = p.progress !== false, order = [p.statuses[1], p.statuses[0], ...p.statuses.slice(2)].filter((s, i, a) => s && a.indexOf(s) === i);
    const row = i => `<div class="titem${i.status === p.statuses[p.statuses.length - 1] ? " fin" : ""}" data-p="tedit" data-part="${p.id}" data-id="${i.id}"><div class="th"><b>${esc(i.t)}</b>${prog ? `<span class="num">${p.money ? money(i.have) : fa(i.have)} از ${p.money ? money(i.total) : fa(i.total)} ${p.unit}</span>` : ""}</div>
      ${i.sub ? `<small>${esc(i.sub)}</small>` : ""}${p.schedule && i.start ? `<small class="sched">${esc(schedLine(i))}</small>` : ""}${prog ? `<div class="bar"><i style="width:${Math.min(100, i.total ? i.have / i.total * 100 : 0)}%"></i></div>` : ""}</div>`;
    return `${order.map(s => { const L = d.items.filter(i => i.status === s); return L.length ? `<h2>${s} <small>${fa(L.length)}</small></h2><div class="tlist">${L.map(row).join("")}</div>` : ""; }).join("") || `<div class="empty">هنوز چیزی اضافه نشده.</div>`}
      <button class="add" data-p="tnew" data-part="${p.id}">+ ${p.name.split(" ")[0]} تازه</button>`;
  }
  // a course's schedule (owner 2026-12-05: «برای بخش دوره‌ها زمان شروع دوره ثبت کن که بره تو همون کلندر داخل برنامه و روزهایی
  // که باید کلاس برم رو هم جا بذار»): start (and optional end) date, the class weekdays, the class time and length.
  // planner.agenda() puts every class day (and the start day) on the calendar, with its reminder.
  const WDS = [[6, "شنبه"], [0, "یکشنبه"], [1, "دوشنبه"], [2, "سه‌شنبه"], [3, "چهارشنبه"], [4, "پنجشنبه"], [5, "جمعه"]];
  const schedForm = i => `<label>شروع دوره</label>${jPicker("start", i && i.start ? i.start : today())}
      <label class="ckl"><input type="checkbox" name="hasend"${i && i.end ? " checked" : ""}> تاریخ پایان دارد</label><div class="endp">${jPicker("end", i && i.end ? i.end : addDays(today(), 60))}</div>
      <label>روزهای کلاس</label><div class="wdays">${WDS.map(([d, n]) => `<label class="wd"><input type="checkbox" name="wd${d}"${i && (i.days || []).includes(d) ? " checked" : ""}><span>${n}</span></label>`).join("")}</div>
      <div class="two"><div><label>ساعت کلاس</label><input name="ctime" type="time" value="${i && i.time ? i.time : ""}"></div><div><label>چند دقیقه</label><input name="cdur" inputmode="numeric" value="${i && i.dur ? i.dur : 90}"></div></div>`;
  function schedRead(f, x) {
    x.start = readJ(f, "start"); x.end = f.get("hasend") ? readJ(f, "end") : ""; if (x.end && x.end < x.start) x.end = "";
    x.days = WDS.map(w => w[0]).filter(d => f.get("wd" + d)); x.time = f.get("ctime") || ""; x.dur = Math.max(15, Math.min(480, num(f.get("cdur")) || 90));
    if (x.start && x.start <= today() && x.status === "برنامه دارم") x.status = "در حال یادگیری";
  }
  const schedLine = i => !i.start ? "" : [(i.start > today() ? "شروع " : "از ") + faDay(i.start) + (i.end ? " تا " + faDay(i.end) : ""), (i.days || []).length ? WDS.filter(w => i.days.includes(w[0])).map(w => w[1]).join("، ") : "", i.time ? "ساعت " + fa(+i.time.slice(0, 2)) + ":" + i.time.slice(3).replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]) : ""].filter(Boolean).join(" · ");
  function trackSheet(p, i) {
    const prog = p.progress !== false;
    ctx.sheet(`<h3>${i ? esc(i.t) : p.name.split(" ")[0] + " تازه"}</h3>
      <label>اسم</label><input name="t" required value="${esc(i ? i.t : "")}">
      <label>${p.sub}</label><input name="sub" value="${esc(i ? i.sub : "")}">
      ${prog ? `<div class="two"><div><label>${p.money ? "جمع شده (تومان)" : "انجام شده (" + p.unit + ")"}</label><input name="have" inputmode="decimal" value="${i ? i.have : 0}"></div><div><label>${p.money ? "هدف (تومان)" : "کل (" + p.unit + ")"}</label><input name="total" inputmode="decimal" value="${i ? i.total : p.total || ""}"></div></div>` : ""}
      <label>وضعیت</label><select name="status">${opts(p.statuses, i ? i.status : p.statuses[prog ? 1 : 0] || p.statuses[0])}</select>
      ${p.schedule ? schedForm(i) : ""}
      ${i ? `<button type="button" class="add danger" data-p="tdel" data-part="${p.id}" data-id="${i.id}">پاک کردن</button>` : ""}`, f => {
      const x = i || { id: uid(), day: today() }, had = i ? i.have : 0;
      Object.assign(x, { t: f.get("t").trim(), sub: f.get("sub").trim(), status: f.get("status") });
      if (p.schedule) schedRead(f, x);
      if (prog) { x.have = num(f.get("have")); x.total = num(f.get("total")); if (x.total && x.have >= x.total) x.status = p.statuses[p.statuses.length - 1]; }
      if (!i) D(p).items.push(x);
      if (prog && x.have > had) { ctx.gain(5, dimOf(p)); (x.hist || (x.hist = [])).push({ day: today(), d: x.have - had }); }
      if (x.status === p.statuses[p.statuses.length - 1] && (!i || i.doneDay === undefined)) { x.doneDay = today(); ctx.gain(30, dimOf(p)); ctx.toast(x.t + ": " + x.status); }
    });
  }

  // ledger: a شمسی month at a time
  function monthTx(d, off) { const [y, m] = g2j(today()); let mm = m - off, yy = y; while (mm < 1) { mm += 12; yy--; } return d.tx.filter(t => { const [a, b] = g2j(t.day); return a === yy && b === mm; }); }
  function ledger(p, d) {
    const [y, m] = g2j(today()); let mm = m - monthOff, yy = y; while (mm < 1) { mm += 12; yy--; }
    const T = monthTx(d, monthOff), sumOf = (dir, c) => T.filter(t => t.dir === dir && (!c || t.cat === c)).reduce((a, t) => a + t.amt, 0), I = sumOf("in"), O = sumOf("out");
    return `<div class="mnav"><button data-p="lmon" data-v="1">‹ ماه قبل</button><b>${MONTHS[mm - 1]} ${fa(yy).replace(/٬/g, "")}</b><button data-p="lmon" data-v="-1" ${monthOff ? "" : "disabled"}>ماه بعد ›</button></div>
      <div class="kpis"><div><small>درآمد</small><b class="num up">${money(I)}</b></div><div><small>خرج</small><b class="num down">${money(O)}</b></div><div><small>مانده</small><b class="num">${money(I - O)}</b></div></div>
      ${d.total ? `<section class="card cat"><div class="lv"><span>بودجه‌ی کل ماه</span><span class="num">${money(O)} از ${money(d.total)}</span></div><div class="bar${O > d.total ? " over" : ""}"><i style="width:${Math.min(100, O / d.total * 100)}%"></i></div><small class="hint">${O > d.total ? money(O - d.total) + " تومان بیشتر از بودجه" : money(d.total - O) + " تومان مانده"}</small></section>` : ""}
      <button class="btn wide" data-p="lnew" data-part="${p.id}">+ تراکنش تازه</button>
      <h2>خرج به تفکیک <small><button class="linkb" data-p="lbud" data-part="${p.id}">بودجه‌ها</button></small></h2>
      <section class="card cats">${p.out.map(c => { const s = sumOf("out", c), b = d.budget[c] || 0; if (!s && !b) return ""; return `<div class="cat"><div class="lv"><span>${c}</span><span class="num">${money(s)}${b ? " از " + money(b) : ""}</span></div>${b ? `<div class="bar${s > b ? " over" : ""}"><i style="width:${Math.min(100, s / b * 100)}%"></i></div>` : ""}</div>`; }).join("") || `<div class="empty">این ماه خرجی ثبت نشده.</div>`}</section>
      <h2>تراکنش‌ها <small>${fa(T.length)}</small></h2>
      <div class="txs">${T.slice().sort((a, b) => b.day.localeCompare(a.day)).map(t => `<div class="tx" data-p="ledit" data-part="${p.id}" data-id="${t.id}"><span class="d num">${faDay(t.day)}</span><span class="t"><b>${t.cat}</b>${t.note ? `<small>${esc(t.note)}</small>` : ""}</span><span class="a num ${t.dir === "in" ? "up" : "down"}">${t.dir === "in" ? "+" : "−"}${money(t.amt)}</span></div>`).join("") || `<div class="empty">تراکنشی نیست.</div>`}</div>`;
  }
  function txSheet(p, t) {
    ctx.sheet(`<h3>${t ? "ویرایش تراکنش" : "تراکنش تازه"}</h3>
      <div class="two"><div><label>نوع</label><select name="dir" data-p-dir>${opts([["out", "خرج"], ["in", "درآمد"]], t ? t.dir : "out")}</select></div><div><label>مبلغ (تومان)</label><input name="amt" inputmode="numeric" required value="${t ? money(t.amt) : ""}" data-money></div></div>
      <label>دسته</label><select name="cat">${opts([...p.out.map(c => ["out|" + c, "خرج · " + c]), ...p.in.map(c => ["in|" + c, "درآمد · " + c])], t ? t.dir + "|" + t.cat : "out|" + p.out[0])}</select>
      <label>توضیح (اختیاری)</label><input name="note" value="${esc(t ? t.note : "")}">
      <label>تاریخ</label>${jPicker("day", t ? t.day : today())}
      ${t ? `<button type="button" class="add danger" data-p="ldel" data-part="${p.id}" data-id="${t.id}">پاک کردن</button>` : ""}`, f => {
      const amt = num(f.get("amt")); if (!amt) { ctx.toast("مبلغ را بنویس"); return false; }
      const [dir0, cat] = f.get("cat").split("|"), x = t || { id: uid() };
      Object.assign(x, { dir: dir0, cat, amt, note: f.get("note").trim(), day: readJ(f, "day") });
      if (!t) { D(p).tx.push(x); ctx.gain(2, "money"); }
    });
  }
  function budgetSheet(p) {
    const d = D(p);
    ctx.sheet(`<h3>بودجه‌ی ماهانه (تومان)</h3><label><b>کل ماه</b></label><input name="b__total" inputmode="numeric" data-money value="${d.total ? money(d.total) : ""}">${p.out.map(c => `<label>${c}</label><input name="b_${c}" inputmode="numeric" data-money value="${d.budget[c] ? money(d.budget[c]) : ""}">`).join("")}`,
      f => { d.total = num(f.get("b__total")) || 0; for (const c of p.out) { const v = num(f.get("b_" + c)); if (v) d.budget[c] = v; else delete d.budget[c]; } });
  }

  // debts
  function debts(p, d) {
    const O = d.items.filter(x => !x.done).sort((a, b) => (a.due || "9").localeCompare(b.due || "9")), C = d.items.filter(x => x.done);
    const s = dir => O.filter(x => x.dir === dir).reduce((a, x) => a + x.amt, 0);
    const row = x => `<div class="tx" data-p="dedit" data-part="${p.id}" data-id="${x.id}"><span class="t"><b>${esc(x.who)}</b><small>${x.dir === "owe" ? "بدهی من" : "طلب من"}${x.due ? " · تا " + faFull(x.due) + (daysBetween(today(), x.due) < 0 ? " (گذشته)" : "") : ""}${x.note ? " · " + esc(x.note) : ""}</small></span><span class="a num ${x.dir === "owe" ? "down" : "up"}">${money(x.amt)}</span></div>`;
    return `<div class="kpis"><div><small>بدهی من</small><b class="num down">${money(s("owe"))}</b></div><div><small>طلب من</small><b class="num up">${money(s("owed"))}</b></div><div><small>خالص</small><b class="num">${money(s("owed") - s("owe"))}</b></div></div>
      <button class="btn wide" data-p="dnew" data-part="${p.id}">+ بدهی یا طلب تازه</button>
      <h2>باز <small>${fa(O.length)}</small></h2><div class="txs">${O.map(row).join("") || `<div class="empty">چیزی باز نیست.</div>`}</div>
      ${C.length ? `<h2>تسویه شده <small>${fa(C.length)}</small></h2><div class="txs fin">${C.map(row).join("")}</div>` : ""}`;
  }
  function debtSheet(p, x) {
    ctx.sheet(`<h3>${x ? "ویرایش" : "بدهی یا طلب تازه"}</h3>
      <label>نوع</label><select name="dir">${opts([["owe", "من بدهکارم"], ["owed", "من طلب دارم"]], x ? x.dir : "owe")}</select>
      <label>چه کسی</label><input name="who" required value="${esc(x ? x.who : "")}">
      <label>مبلغ (تومان)</label><input name="amt" inputmode="numeric" data-money required value="${x ? money(x.amt) : ""}">
      <label><input type="checkbox" name="hasdue" ${!x || x.due ? "checked" : ""}> مهلت دارد</label>${jPicker("due", x && x.due ? x.due : addDays(today(), 30))}
      <label>توضیح</label><input name="note" value="${esc(x ? x.note : "")}">
      ${x ? `<button type="button" class="add" data-p="dset" data-part="${p.id}" data-id="${x.id}">${x.done ? "باز کردن دوباره" : "تسویه شد"}</button><button type="button" class="add danger" data-p="ddel" data-part="${p.id}" data-id="${x.id}">پاک کردن</button>` : ""}`, f => {
      const amt = num(f.get("amt")); if (!amt) { ctx.toast("مبلغ را بنویس"); return false; }
      const y = x || { id: uid(), done: false }; Object.assign(y, { dir: f.get("dir"), who: f.get("who").trim(), amt, due: f.get("hasdue") ? readJ(f, "due") : "", note: f.get("note").trim() });
      if (!x) D(p).items.push(y);
    });
  }

  // people
  const isDue = x => x.every > 0 && (!x.last || daysBetween(x.last, today()) >= x.every);
  function bdayIn(x) { if (!x.bm || !x.bd) return null; const [y] = g2j(today()); let g = j2g(y, x.bm, x.bd); if (g < today()) g = j2g(y + 1, x.bm, x.bd); return daysBetween(today(), g); }
  function people(p, d) {
    const due = d.items.filter(isDue).sort((a, b) => (a.last || "").localeCompare(b.last || "")), bd = d.items.filter(x => bdayIn(x) !== null && bdayIn(x) <= 60).sort((a, b) => bdayIn(a) - bdayIn(b));
    const row = x => `<div class="person"><span class="t" data-p="pedit" data-part="${p.id}" data-id="${x.id}"><b>${esc(x.name)}</b><small>${x.circle}${x.last ? " · آخرین بار " + (daysBetween(x.last, today()) ? fa(daysBetween(x.last, today())) + " روز پیش" : "امروز") : " · هنوز ثبت نشده"}</small></span><button class="btn ghost sm" data-p="ptalk" data-part="${p.id}" data-id="${x.id}">حرف زدیم</button></div>`;
    return `${due.length ? `<h2>وقت تماس <small>${fa(due.length)}</small></h2><div class="plist">${due.map(row).join("")}</div>` : ""}
      ${bd.length ? `<h2>تولدهای نزدیک</h2><section class="card">${bd.map(x => `<div class="lv"><span>${esc(x.name)} · ${fa(x.bd)} ${MONTHS[x.bm - 1]}</span><b>${bdayIn(x) ? fa(bdayIn(x)) + " روز دیگر" : "امروز"}</b></div>`).join("")}</section>` : ""}
      ${p.circles.map(c => { const L = d.items.filter(x => x.circle === c); return L.length ? `<h2>${c} <small>${fa(L.length)}</small></h2><div class="plist">${L.map(row).join("")}</div>` : ""; }).join("") || `<div class="empty">آدم‌های مهم زندگی‌ات را اضافه کن.</div>`}
      <button class="add" data-p="pnew" data-part="${p.id}">+ آدم تازه</button>
      ${d.items.some(x => x.bm) ? `<button class="add" data-p="pics" data-part="${p.id}">تولدها به تقویم گوشی</button>` : ""}`;
  }
  function personSheet(p, x) {
    ctx.sheet(`<h3>${x ? esc(x.name) : "آدم تازه"}</h3>
      <label>اسم</label><input name="name" required value="${esc(x ? x.name : "")}">
      <div class="two"><div><label>دسته</label><select name="circle">${opts(p.circles, x ? x.circle : p.circles[0])}</select></div><div><label>یادآور تماس</label><select name="every">${opts(EVERY, x ? x.every : 30)}</select></div></div>
      <label>تولد (روز و ماه، اختیاری)</label><div class="two"><select name="bd">${opts([["", "—"], ...Array.from({ length: 31 }, (_, i) => [i + 1, fa(i + 1)])], x ? x.bd || "" : "")}</select><select name="bm">${opts([["", "—"], ...MONTHS.map((t, i) => [i + 1, t])], x ? x.bm || "" : "")}</select></div>
      <label>یادداشت (علاقه‌ها، حرف‌های مهم)</label><textarea name="note" rows="3">${esc(x ? x.note : "")}</textarea>
      ${x && x.log && x.log.length ? `<label>دیدارها و تماس‌ها</label><div class="log">${x.log.slice(-10).reverse().map(l => `<div>${faDay(l)}</div>`).join("")}</div>` : ""}
      ${x ? `<button type="button" class="add danger" data-p="pdel" data-part="${p.id}" data-id="${x.id}">پاک کردن</button>` : ""}`, f => {
      const y = x || { id: uid(), log: [] }; Object.assign(y, { name: f.get("name").trim(), circle: f.get("circle"), every: +f.get("every"), bd: +f.get("bd") || 0, bm: +f.get("bm") || 0, note: f.get("note").trim() });
      if (!x) D(p).items.push(y);
    });
  }
  // birthdays for the next three years (a شمسی date falls on a different Gregorian day each year, so no yearly repeat)
  function birthdaysIcs(d) {
    const [y] = g2j(today()), L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Grand Leon//FA"];
    for (const x of d.items.filter(x => x.bm && x.bd)) for (let k = 0; k < 3; k++) { const g = j2g(y + k, x.bm, x.bd); if (g < today()) continue; const s = g.replace(/-/g, "");
      L.push("BEGIN:VEVENT", `UID:gl-bd-${x.id}-${y + k}@local`, "DTSTAMP:" + today().replace(/-/g, "") + "T000000", "DTSTART;VALUE=DATE:" + s, "SUMMARY:تولد " + x.name, "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:فردا تولد " + x.name, "END:VALARM", "END:VEVENT"); }
    L.push("END:VCALENDAR");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([L.join("\r\n")], { type: "text/calendar" })); a.download = "grand-leon-birthdays.ics"; a.click();
  }

  // journal (daily or weekly)
  const key = p => p.period === "week" ? weekStart(today()) : today();
  function journal(p, d) {
    const k = key(p), e = d.e[k] || {}, seg = (name, v) => `<input type="hidden" name="${name}" value="${v || ""}"><div class="seg q5">${MOOD.map((t, i) => `<button type="button" data-p="seg" data-name="${name}" data-v="${i + 1}" class="${v === i + 1 ? "on" : ""}">${name === "energy" ? ["خیلی کم", "کم", "متوسط", "خوب", "پر"][i] : t}</button>`).join("")}</div>`;
    const past = Object.keys(d.e).sort().reverse().filter(x => x !== k).slice(0, 12);
    return `<h2>${p.period === "week" ? "این هفته <small>از " + faDay(k) + "</small>" : "امروز <small>" + weekday(k) + " " + faDay(k) + "</small>"}</h2>
      <form class="card jform" data-pf="journal" data-part="${p.id}">
        ${p.mood ? `<small>حال</small>${seg("mood", e.mood)}` : ""}${p.energy ? `<small>انرژی</small>${seg("energy", e.energy)}` : ""}
        ${(p.questions || []).map((q, i) => `<small>${q}</small><textarea name="q${i}" rows="3">${esc((e.q || [])[i])}</textarea>`).join("")}
        ${p.items ? Array.from({ length: p.items }, (_, i) => `<input name="it${i}" placeholder="${fa(i + 1)}. ${p.itemLabel}" value="${esc((e.items || [])[i])}">`).join("") : ""}
        <button class="btn wide">${d.e[k] ? "ذخیره‌ی تغییرها" : "ثبت"}</button></form>
      ${p.mood ? `<h2>حال ۱۴ روز اخیر</h2><section class="card">${moodChart(d)}</section>` : ""}
      ${past.length ? `<h2>قبلی‌ها</h2><div class="jpast">${past.map(x => { const v = d.e[x], txt = [...(v.q || []), ...(v.items || [])].filter(Boolean).join(" · "); return `<div class="note"><span class="d num">${faDay(x)}</span><span class="t">${v.mood ? `<b>${MOOD[v.mood - 1]}</b> ` : ""}${esc(txt.slice(0, 140))}</span></div>`; }).join("")}</div>` : ""}`;
  }
  function moodChart(d) {
    const days = Array.from({ length: 14 }, (_, i) => addDays(today(), i - 13)), W = 340, H = 90, bw = (W - 10) / 14;
    if (!days.some(x => d.e[x] && d.e[x].mood)) return `<div class="empty">از امروز ثبت کن.</div>`;
    return `<svg class="mchart" viewBox="0 0 ${W} ${H + 16}">${days.map((x, i) => { const v = d.e[x] && d.e[x].mood; return v ? `<rect x="${(10 + i * bw + 3).toFixed(1)}" y="${(H - v / 5 * H).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${(v / 5 * H).toFixed(1)}" rx="3" class="m${v}"/>` : ""; }).join("")}<text x="10" y="${H + 13}" class="gl">⁧${faDay(days[0])}⁩</text><text x="${W}" y="${H + 13}" text-anchor="end" class="gl">امروز</text></svg>`;
  }

  // recur
  const left = x => x.last ? x.every - daysBetween(x.last, today()) : 0;
  function recur(p, d) {
    const L = d.items.slice().sort((a, b) => left(a) - left(b));
    return `<div class="plist">${L.map(x => { const l = left(x); return `<div class="person${l <= 0 ? " due" : ""}"><span class="t" data-p="redit" data-part="${p.id}" data-id="${x.id}"><b>${esc(x.t)}</b><small>هر ${fa(x.every)} روز · ${l < 0 ? fa(-l) + " روز عقب" : l === 0 ? "امروز" : fa(l) + " روز دیگر"}</small></span><button class="btn ${l <= 0 ? "" : "ghost "}sm" data-p="rdone" data-part="${p.id}" data-id="${x.id}">انجام شد</button></div>`; }).join("") || `<div class="empty">کارهایی که تکرار می‌شوند (نظافت، خرید هفتگی، قبض‌ها…) را اضافه کن.</div>`}</div>
      <button class="add" data-p="rnew" data-part="${p.id}">+ کار تکراری تازه</button>`;
  }
  function recurSheet(p, x) {
    ctx.sheet(`<h3>${x ? esc(x.t) : "کار تکراری تازه"}</h3><label>چه کاری؟</label><input name="t" required value="${esc(x ? x.t : "")}">
      <label>هر چند روز؟</label><input name="every" inputmode="numeric" value="${x ? x.every : 7}">
      ${x ? `<button type="button" class="add danger" data-p="rdel" data-part="${p.id}" data-id="${x.id}">پاک کردن</button>` : ""}`, f => {
      const y = x || { id: uid(), last: "" }; Object.assign(y, { t: f.get("t").trim(), every: Math.max(1, num(f.get("every")) || 7) }); if (!x) D(p).items.push(y);
    });
  }

  // projects
  function projects(p, d) {
    const A = d.items.filter(x => !x.done).sort((a, b) => (a.deadline || "9").localeCompare(b.deadline || "9")), C = d.items.filter(x => x.done);
    return `${A.map(x => { const ok = x.tasks.filter(t => t.ok).length, pc = x.tasks.length ? Math.round(ok / x.tasks.length * 100) : 0, dl = x.deadline ? daysBetween(today(), x.deadline) : null;
      return `<section class="card goal"><div class="gh"><div data-p="jedit" data-part="${p.id}" data-id="${x.id}"><b>${esc(x.t)}</b><div class="when">${dl === null ? "بدون مهلت" : dl < 0 ? `<span class="down">${fa(-dl)} روز از مهلت گذشته</span>` : `${fa(dl)} روز تا ${faFull(x.deadline)}`}</div></div><span class="pct num">${fa(pc)}٪</span></div>
        <div class="bar"><i style="width:${pc}%"></i></div>
        <ul class="steps">${x.tasks.map(t => `<li class="${t.ok ? "ok" : ""}" data-p="jtask" data-part="${p.id}" data-id="${x.id}" data-v="${t.id}"><span class="box">${t.ok ? "✓" : ""}</span><span>${esc(t.t)}</span></li>`).join("")}</ul>
        <form class="addstep" data-pf="jtask" data-part="${p.id}" data-id="${x.id}"><input name="t" placeholder="کار تازه…" autocomplete="off"><button class="btn ghost">افزودن</button></form></section>`; }).join("") || `<div class="empty">پروژه‌ای در جریان نیست.</div>`}
      <button class="add" data-p="jnew" data-part="${p.id}">+ پروژه‌ی تازه</button>
      ${C.length ? `<h2>تمام شده <small>${fa(C.length)}</small></h2><div class="plist">${C.map(x => `<div class="person"><span class="t" data-p="jedit" data-part="${p.id}" data-id="${x.id}"><b>${esc(x.t)}</b><small>${x.doneDay ? "تمام شد " + faFull(x.doneDay) : ""}</small></span></div>`).join("")}</div>` : ""}`;
  }
  function projectSheet(p, x) {
    ctx.sheet(`<h3>${x ? esc(x.t) : "پروژه‌ی تازه"}</h3><label>اسم پروژه</label><input name="t" required value="${esc(x ? x.t : "")}">
      <label><input type="checkbox" name="hasdl" ${!x || x.deadline ? "checked" : ""}> مهلت دارد</label>${jPicker("dl", x && x.deadline ? x.deadline : addDays(today(), 30))}
      ${x ? `<button type="button" class="add" data-p="jdone" data-part="${p.id}" data-id="${x.id}">${x.done ? "برگرداندن به در جریان" : "پروژه تمام شد"}</button><button type="button" class="add danger" data-p="jdel" data-part="${p.id}" data-id="${x.id}">پاک کردن</button>` : ""}`, f => {
      const y = x || { id: uid(), tasks: [], done: false }; Object.assign(y, { t: f.get("t").trim(), deadline: f.get("hasdl") ? readJ(f, "dl") : "" }); if (!x) D(p).items.push(y);
    });
  }

  // text
  function text(p, d) {
    return `${p.fields.map(([k, l]) => `<h2>${l}</h2><textarea class="card big" data-ptext="${k}" data-part="${p.id}" rows="5" placeholder="بنویس…">${esc(d.v[k])}</textarea>`).join("")}
      <p class="hint">${d.at ? "آخرین تغییر: " + faFull(d.at) : "هر وقت از خانه بیرون بیایی خودش ذخیره می‌شود."}</p>`;
  }

  // «کتاب برای من»: four questions, then five books; each can go straight into «کتاب‌ها»
  let draftA = null;
  function pick(p, d) {
    const a = draftA || (draftA = JSON.parse(JSON.stringify(d.a))), books = (D(byId("mind.books")).items || []).map(i => i.t);
    const q = (title, name, L) => `<h2>${title}</h2><div class="seg wrap">${L.map(([k, t]) => `<button type="button" data-p="bq" data-name="${name}" data-v="${k}" class="${(name === "g" ? (a.g || []).includes(k) : a[name] === k) ? "on" : ""}">${t}</button>`).join("")}</div>`;
    const ready = (a.g || []).length && a.st && a.len && a.w;
    const R = d.recs.map(t => BOOKS.find(b => b[0] === t)).filter(Boolean);
    return `${q("۱. الان بیشتر دنبال چه هستی؟ <small>تا دو مورد</small>", "g", GOALS)}${q("۲. چه جور کتابی را تا آخر می‌خوانی؟", "st", STYLES)}${q("۳. حجم کتاب", "len", LENGTHS)}${q("۴. به کارت (لئون، فروش، برند) ربط داشته باشد؟", "w", WORK)}
      <button class="btn wide" data-p="bgo" data-part="${p.id}" ${ready ? "" : "disabled"}>${R.length ? "پیشنهاد تازه" : "پیشنهاد بده"}</button>
      ${R.length ? `<h2>پیشنهادهای تو</h2><div class="plist">${R.map(b => `<div class="person"><span class="t"><b>${b[0]}</b><small>${b[1]} · ${b[5]}</small></span>${books.includes(b[0]) ? `<span class="chip">در فهرست</span>` : `<button class="btn ghost sm" data-p="badd" data-part="${p.id}" data-v="${esc(b[0])}">به فهرستم</button>`}</div>`).join("")}</div>
      <p class="hint">کتاب را که اضافه کنی، در «کتاب‌ها» تعداد صفحه‌اش را بنویس تا پیشرفتت حساب شود.</p>` : ""}`;
  }

  const dimOf = p => Object.keys(PARTS).find(k => PARTS[k].includes(p));
  const item = (L, id) => L.find(x => x.id === id);

  // ---------------- events ----------------
  function click(t) {
    const a = t.dataset.p, p = byId(t.dataset.part), d = p && D(p), id = t.dataset.id;
    switch (a) {
      case "madd": { d.days[today()] = Math.round(((d.days[today()] || 0) + +t.dataset.v) * 100) / 100; if (p.target && d.days[today()] >= p.target && d.days[today()] - +t.dataset.v < p.target) { ctx.gain(15, dimOf(p)); ctx.toast(p.name + ": هدف امروز رسید"); } else ctx.gain(1, dimOf(p)); save(); return true; }
      case "tnew": trackSheet(p); return true;
      case "tedit": trackSheet(p, item(d.items, id)); return true;
      case "tdel": if (confirm("پاک شود؟")) { d.items = d.items.filter(x => x.id !== id); ctx.closeSheet(); save(); } return true;
      case "lmon": monthOff = Math.max(0, monthOff + +t.dataset.v); ctx.render(); return true;
      case "lnew": txSheet(p); return true;
      case "ledit": txSheet(p, item(d.tx, id)); return true;
      case "ldel": d.tx = d.tx.filter(x => x.id !== id); ctx.closeSheet(); save(); return true;
      case "lbud": budgetSheet(p); return true;
      case "dnew": debtSheet(p); return true;
      case "dedit": debtSheet(p, item(d.items, id)); return true;
      case "dset": { const x = item(d.items, id); x.done = !x.done; if (x.done) { x.doneDay = today(); ctx.gain(20, "money"); } ctx.closeSheet(); save(); return true; }
      case "ddel": if (confirm("پاک شود؟")) { d.items = d.items.filter(x => x.id !== id); ctx.closeSheet(); save(); } return true;
      case "pnew": personSheet(p); return true;
      case "pedit": personSheet(p, item(d.items, id)); return true;
      case "pdel": if (confirm("پاک شود؟")) { d.items = d.items.filter(x => x.id !== id); ctx.closeSheet(); save(); } return true;
      case "ptalk": { const x = item(d.items, id); if (x.last !== today()) { x.last = today(); (x.log || (x.log = [])).push(today()); ctx.gain(10, "people"); ctx.toast("با " + x.name + " ثبت شد"); } save(); return true; }
      case "pics": birthdaysIcs(d); return true;
      case "seg": { const f = t.closest("form"); f.querySelector(`[name=${t.dataset.name}]`).value = t.dataset.v; t.parentElement.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === t)); return true; }
      case "rnew": recurSheet(p); return true;
      case "redit": recurSheet(p, item(d.items, id)); return true;
      case "rdel": if (confirm("پاک شود؟")) { d.items = d.items.filter(x => x.id !== id); ctx.closeSheet(); save(); } return true;
      case "rdone": { const x = item(d.items, id); if (x.last !== today()) { x.last = today(); ctx.gain(10, "life"); ctx.toast(x.t + " انجام شد"); } save(); return true; }
      case "jnew": projectSheet(p); return true;
      case "jedit": projectSheet(p, item(d.items, id)); return true;
      case "jdel": if (confirm("پروژه پاک شود؟")) { d.items = d.items.filter(x => x.id !== id); ctx.closeSheet(); save(); } return true;
      case "jdone": { const x = item(d.items, id); x.done = !x.done; if (x.done) { x.doneDay = today(); ctx.gain(50, "work"); ctx.toast("پروژه تمام شد: ۵۰+ امتیاز"); } ctx.closeSheet(); save(); return true; }
      case "bq": { const a = draftA || (draftA = JSON.parse(JSON.stringify(D(byId("mind.pick")).a))), n = t.dataset.name, v = t.dataset.v;
        if (n === "g") { const G = a.g || (a.g = []), i = G.indexOf(v); if (i >= 0) G.splice(i, 1); else { G.push(v); if (G.length > 2) G.shift(); } } else a[n] = v;
        ctx.render(); return true; }
      case "bgo": { d.a = JSON.parse(JSON.stringify(draftA || d.a)); const have = (D(byId("mind.books")).items || []).map(i => i.t); d.recs = recommend(d.a, have).map(b => b[0]); save(); return true; }
      case "badd": { const b = BOOKS.find(x => x[0] === t.dataset.v), B = D(byId("mind.books")); if (b && !B.items.some(i => i.t === b[0])) { B.items.push({ id: uid(), day: today(), t: b[0], sub: b[1], status: "می‌خواهم بخوانم", have: 0, total: 0 }); ctx.gain(5, "mind"); ctx.toast(b[0] + " به فهرست کتاب‌ها رفت"); } save(); return true; }
      case "jtask": { const x = item(d.items, id), s = x.tasks.find(z => z.id === t.dataset.v); s.ok = !s.ok; ctx.gain(s.ok ? 10 : -10, "work"); save(); return true; }
    }
    return false;
  }
  function submit(f) {
    const p = byId(f.dataset.part), d = p && D(p); if (!p) return false;
    if (f.dataset.pf === "metric") { const v = num(f.v.value); if (!f.v.value.trim()) { delete d.days[today()]; } else { const had = d.days[today()] !== undefined; d.days[today()] = v; if (!had) ctx.gain(5, dimOf(p)); } ctx.toast(p.name + ": " + fa(v) + " " + p.unit); save(); return true; }
    if (f.dataset.pf === "journal") { const k = key(p), had = !!d.e[k], fd = new FormData(f);
      d.e[k] = { mood: +fd.get("mood") || 0, energy: +fd.get("energy") || 0, q: (p.questions || []).map((_, i) => (fd.get("q" + i) || "").trim()), items: Array.from({ length: p.items || 0 }, (_, i) => (fd.get("it" + i) || "").trim()) };
      if (!had) ctx.gain(p.period === "week" ? 30 : 10, dimOf(p)); ctx.toast("ذخیره شد"); save(); return true; }
    if (f.dataset.pf === "jtask") { const v = f.t.value.trim(); if (v) item(d.items, f.dataset.id).tasks.push({ id: uid(), t: v, ok: false }); save(); return true; }
    return false;
  }
  function change(e) {
    const t = e.target;
    if (t.dataset.ptext) { const d = D(byId(t.dataset.part)); d.v[t.dataset.ptext] = t.value; d.at = today(); ctx.save(); return true; }
    return false;
  }
  function input(e) { const t = e.target; if (t.dataset.money !== undefined) { const v = num(t.value); t.value = v ? money(v) : ""; } }
  return { cards, page, click, submit, change, input, has: id => !!byId(id) };
}
