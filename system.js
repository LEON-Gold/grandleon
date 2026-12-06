// «سیستم» (owner 2026-12-05: «خودش بیاد بهم کوئست بده برای پیشرفت و مجبورم کنه؛ من برترم رو بفهمه و کمکم کنه شبیهش بشم»).
// Every morning it reads the data, finds the weakest parts (score.js) and gives up to seven quests for today, one per dimension first.
// Most quests close by themselves when the data shows them done (water logged, pages read, a call ticked …), so they
// cannot be ticked without doing them; a few are ticked by hand. Quests left at midnight cost XP and bring a penalty
// quest the next day; a full day grows the System streak, and every 7 days of streak the quests get harder.
// «من برتر» is the owner's own 5- and 10-year vision (meaning.vision) and a target of 9 in every dimension.
import { partRates, dimScore } from "./score.js?v=55";
import { today, addDays, daysBetween } from "./jdate.js?v=55";

export const TARGET = 9;
const fa = n => Number(n).toLocaleString("fa-IR", { maximumFractionDigits: 1 });
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const weekStart = d => { const x = new Date(d + "T12:00"); return addDays(d, -((x.getDay() + 1) % 7)); };
const active = (plans, d) => plans.filter(p => p.start <= d && (!p.end || d <= p.end)).sort((a, b) => b.start.localeCompare(a.start))[0];
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export function systemModule(ctx) {
  const S = () => ctx.S;
  const P = id => (S().parts || {})[id];
  const Y = () => S().sys || (S().sys = { day: "", q: [], streak: 0, best: 0, log: [], pen: 0 });
  const tier = () => Math.min(3, Math.floor(Y().streak / 7));
  const step = L => L[tier()];

  // ---- the checks: each quest kind, and how the data proves it ----
  const CHECK = {
    metric: (q, t) => ((P(q.a.id) || {}).days || {})[t] >= q.a.n,
    logged: (q, t) => ((P(q.a.id) || {}).days || {})[t] !== undefined,
    journal: (q, t) => { const e = ((P(q.a.id) || {}).e || {})[q.a.week ? weekStart(t) : t]; return !!e && (!q.a.items || (e.items || []).filter(Boolean).length >= q.a.items); },
    pages: (q, t) => { const i = ((P("mind.books") || {}).items || []).find(x => x.id === q.a.item); return !!i && (i.hist || []).filter(h => h.day === t).reduce((a, h) => a + h.d, 0) >= q.a.n; },
    progress: (q, t) => { const i = ((P(q.a.id) || {}).items || []).find(x => x.id === q.a.item); return !!i && (i.hist || []).some(h => h.day === t); },
    hasItems: q => ((P(q.a.id) || {}).items || []).length > 0,
    tasks: q => { const x = ((P("work.projects") || {}).items || []).find(x => x.id === q.a.item); return !!x && x.tasks.length >= 3; },
    task: q => { const x = ((P("work.projects") || {}).items || []).find(x => x.id === q.a.item), k = x && x.tasks.find(z => z.id === q.a.task); return !k || k.ok; },
    talked: (q, t) => ((P("people.list") || {}).items || []).filter(x => q.a.ids.includes(x.id)).every(x => x.last === t),
    chore: (q, t) => { const x = ((P("life.chores") || {}).items || []).find(x => x.id === q.a.item); return !x || x.last === t; },
    tx: (q, t) => ((P("money.ledger") || {}).tx || []).some(x => x.day === t),
    field: q => String(((P(q.a.id) || {}).v || {})[q.a.f] || "").trim().length > 0,
    diet: (q, t) => { const B = S().body.diet, p = active(B.plans, t), r = B.days[t]; return !!(p && r) && r.done.length >= p.groups.reduce((a, g) => a + g.items.length, 0); },
    workout: (q, t) => { const B = S().body.workout, r = B.days[t], p = r && B.plans.find(x => x.id === r.plan); return !!(p && r) && r.done.length >= (p.groups[r.day] || p.groups[0]).items.length; },
    night: (q, t) => !!S().body.sleep.nights[t],
  };

  // ---- the quests it can give, from today's data; each with the part it serves ----
  function candidates() {
    const t = today(), L = [], add = (k, part, title, why, xp, check, a = {}) => L.push({ k, part, t: title, why, xp, check, a });
    const B = S().body, wd = new Date().getDay(); // 5 = Friday
    // body
    const dp = active(B.diet.plans, t); if (dp) add("body", "body.diet", "همه‌ی قلم‌های رژیم امروز", "رژیم مربی فقط وقتی جواب می‌دهد که کامل باشد", 30, "diet");
    const wp = active(B.workout.plans, t); if (wp) add("body", "body.workout", "تمرین امروز را کامل کن", "بدن قوی پایه‌ی همه‌ی بُعدهاست", 40, "workout");
    add("body", "body.sleep", "خواب دیشب را ثبت کن", "بدون ثبت خواب، سیستم نمی‌فهمد چقدر انرژی داری", 10, "night");
    { const wg = B.waterGoal || 8; add("body", "body.water", fa(wg) + " لیوان آب", "آب کم یعنی تمرکز و انرژی کم", 15, "metric", { id: "body.water", n: wg }); }
    const wl = Object.keys((P("body.weight") || {}).days || {}).sort().pop();
    if (!wl || daysBetween(wl, t) >= 7) add("body", "body.weight", "وزن امروز را ثبت کن", "مسیر بدن بدون عدد معلوم نمی‌شود", 10, "logged", { id: "body.weight" });
    // mind
    const books = (P("mind.books") || {}).items || [], rd = books.find(x => x.status === "در حال خواندن") || books.find(x => x.status === "می‌خواهم بخوانم");
    if (!books.length) add("mind", "mind.books", "از «کتاب برای من» اولین کتابت را انتخاب کن", "آدم‌های بزرگ هر روز می‌خوانند", 15, "hasItems", { id: "mind.books" });
    else if (rd) { const n = step([10, 15, 20, 30]); add("mind", "mind.books", `${fa(n)} صفحه از «${rd.t}»`, "صفحه‌ها را در «کتاب‌ها» ثبت کن تا تأیید شود", 25, "pages", { item: rd.id, n }); }
    const sm = step([20, 30, 45, 60]); add("mind", "mind.study", `${fa(sm)} دقیقه مطالعه یا یادگیری`, "دانش، سرمایه‌ای است که کسی نمی‌تواند از تو بگیرد", 20, "metric", { id: "mind.study", n: sm });
    for (const c of ((P("mind.courses") || {}).items || []).filter(x => x.status === "در حال یادگیری").slice(0, 1)) add("mind", "mind.courses", `یک جلسه از «${c.t}»`, "دوره را تمام‌شده ثبت کن تا تأیید شود", 25, "progress", { id: "mind.courses", item: c.id });
    // psyche
    add("psyche", "psyche.mood", "حال امروز را ثبت کن", "اول باید خودت را بشناسی", 10, "journal", { id: "psyche.mood" });
    add("psyche", "psyche.thanks", "سه چیز که امروز بابتش شکرگزاری", "ذهن قوی روی داشته‌ها می‌ایستد", 10, "journal", { id: "psyche.thanks", items: 3 });
    const cm = step([5, 10, 15, 20]); add("psyche", "psyche.calm", `${fa(cm)} دقیقه تنفس یا مدیتیشن`, "آرامش زیر فشار، فرق رهبر با بقیه است", 15, "metric", { id: "psyche.calm", n: cm });
    // work
    const dh = step([1, 2, 3, 4]); add("work", "work.deep", `${fa(dh)} ساعت کار عمیق، بی‌گوشی`, "امپراتوری لئون با ساعت‌های تمرکز ساخته می‌شود", 30, "metric", { id: "work.deep", n: dh });
    for (const x of ((P("work.projects") || {}).items || []).filter(x => !x.done)) {
      const open = x.tasks.find(z => !z.ok);
      if (x.tasks.length < 3) add("work", "work.projects", `«${x.t}» را به سه قدم کوچک بشکن`, "کار بزرگ فقط با قدم‌های کوچک جلو می‌رود", 20, "tasks", { item: x.id });
      else if (open) add("work", "work.projects", `${x.t}: ${open.t}`, "یک قدم از پروژه، امروز", 30, "task", { item: x.id, task: open.id });
    }
    if (wd === 5 || wd === 4) add("work", "work.review", "مرور هفتگی کار", "بدون مرور، اشتباه‌ها تکرار می‌شوند", 30, "journal", { id: "work.review", week: true });
    // money
    add("money", "money.ledger", "خرج‌های امروز را ثبت کن", "پولی که دیده نشود، فرار می‌کند؛ خرجی نبود؟ تیکش بزن", 10, "tx");
    if (wd === 6) for (const s of ((P("money.save") || {}).items || []).filter(x => x.status !== "رسیدم").slice(0, 1)) add("money", "money.save", `مبلغی به «${s.t}» اضافه کن`, "هر هفته، حتی کم", 30, "progress", { id: "money.save", item: s.id });
    // people
    const due = ((P("people.list") || {}).items || []).filter(x => x.every > 0 && (!x.last || daysBetween(x.last, t) >= x.every));
    if (due.length) add("people", "people.list", "حرف زدن با " + due.map(x => x.name).join("، "), "آدم‌های مهم را نباید منتظر گذاشت", 10 + 5 * due.length, "talked", { ids: due.map(x => x.id) });
    if (wd === 5) add("people", "people.review", "مرور هفتگی روابط", "", 20, "journal", { id: "people.review", week: true });
    // meaning
    const vis = (P("meaning.vision") || {}).v || {};
    for (const [f, l] of [["y1", "یک سال بعد کجا هستی؟"], ["me", "آدمی که می‌خواهی باشی"]]) if (!String(vis[f] || "").trim()) add("meaning", "meaning.vision", "بنویس: " + l, "من برتر باید روشن باشد تا سیستم بتواند تو را به سمتش ببرد", 25, "field", { id: "meaning.vision", f });
    if (!String(((P("meaning.values") || {}).v || {}).values || "").trim()) add("meaning", "meaning.values", "ارزش‌هایت را بنویس (هر خط یکی)", "تصمیم‌های سخت با ارزش‌ها گرفته می‌شوند", 25, "field", { id: "meaning.values", f: "values" });
    if (wd === 5) add("meaning", "meaning.review", "مرور هفتگی: نزدیک‌تر شدم یا دورتر؟", "", 30, "journal", { id: "meaning.review", week: true });
    // life
    for (const x of ((P("life.chores") || {}).items || []).filter(x => !x.last || daysBetween(x.last, t) >= x.every).slice(0, 2)) add("life", "life.chores", x.t, "خانه‌ی منظم، ذهن منظم", 10, "chore", { item: x.id });
    const fl = Object.keys((P("life.fun") || {}).days || {}).sort().pop();
    if (!fl || daysBetween(fl, t) >= 6) add("life", "life.fun", "یک ساعت فقط برای دل خودت", "بدون شارژ، کسی دوام نمی‌آورد", 15, "metric", { id: "life.fun", n: 1 });
    return L;
  }

  // the weakest parts first; never more than two quests from one dimension
  function generate() {
    const t = today(), C = candidates(), rate = {}, dim = {};
    for (const k of ["body", "mind", "psyche", "work", "money", "people", "meaning", "life"]) { const s = dimScore(S(), k); dim[k] = s.final ?? 5; for (const p of s.parts) rate[p.id] = p.r; }
    const pr = c => (1 - (rate[c.part] ?? 0.4)) + (10 - dim[c.k]) / 20 + (hash(t + c.t) % 100) / 400;
    C.sort((a, b) => pr(b) - pr(a));
    // first the best quest of each dimension (the weakest dimensions first), then a second one for the weakest, up to 7
    const out = [], per = {};
    for (const c of C) { if (out.length >= 7) break; if (per[c.k]) continue; per[c.k] = 1; out.push(c); }
    for (const c of C) { if (out.length >= 7) break; if (out.includes(c) || per[c.k] >= 2) continue; per[c.k]++; out.push(c); }
    return out.map(c => ({ id: uid(), k: c.k, part: c.part, t: c.t, why: c.why, xp: c.xp, check: c.check, a: c.a, done: false }));
  }

  // a new day: close yesterday (reward or penalty), then today's quests
  function roll() {
    const y = Y(), t = today();
    if (y.day === t) return;
    if (y.day) {
      const real = y.q.filter(q => !q.pen), left = real.filter(q => !q.done).length, penLeft = y.q.some(q => q.pen && !q.done), gap = daysBetween(y.day, t);
      y.log.unshift({ day: y.day, done: real.length - left, of: real.length }); y.log = y.log.slice(0, 90);
      if (!left && !penLeft && gap === 1) { y.streak++; y.best = Math.max(y.best, y.streak); y.pen = 0; }
      else { y.streak = 0; y.pen = (left || penLeft || gap > 1) ? Math.min(3, (y.pen || 0) + 1) : 0; if (!(S().auto && S().auto.lite === false)) { y.pen = 0; } else ctx.gain(-(10 * left + (penLeft ? 30 : 0)), null); }
    }
    y.day = t; y.q = generate();
    if (y.pen) y.q.unshift({ id: uid(), k: "body", t: y.pen > 1 ? `جریمه: ${fa(20 + 10 * y.pen)} دقیقه پیاده‌روی تند` : "جریمه: ۲۰ دقیقه پیاده‌روی تند", why: "دیروز مأموریت‌ها ناتمام ماند", xp: 0, check: null, pen: true, done: false });
    ctx.save();
  }

  // every render: quests whose data is in close by themselves
  function refresh() {
    roll();
    const t = today(); let n = 0;
    for (const q of Y().q) if (!q.done && q.check && CHECK[q.check] && CHECK[q.check](q, t)) { q.done = true; ctx.gain(q.xp, q.k); n++; }
    const all = Y().q.length && Y().q.every(q => q.done);
    if (n) { ctx.save(); ctx.toast(all ? "سیستم: همه‌ی مأموریت‌های امروز انجام شد" : "سیستم: مأموریت انجام شد"); }
  }

  // ---- the panel on «امروز» ----
  function panel(DIMS, cv) {
    const y = Y(), done = y.q.filter(q => q.done).length, h = 24 - new Date().getHours();
    const weak = Object.keys(DIMS).map(k => [k, dimScore(S(), k)]).filter(([, s]) => s.final !== null).sort((a, b) => a[1].final - b[1].final)[0];
    const row = q => `<div class="sq${q.done ? " done" : ""}${q.pen ? " pen" : ""}" style="--c:${cv(q.k)}"${q.part && !q.done ? ` data-go="${q.k}|${q.part}"` : ""}>
      <span class="box"${!q.done && (!q.check || q.check === "tx") ? ` data-sq="${q.id}"` : ""}>${q.done ? "✓" : ""}</span>
      <span class="t"><b>${q.time ? `<i class="tm num">${fa(+q.time.split(":")[0])}:${q.time.split(":")[1].replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d])}</i>` : ""}${esc(q.t)}</b><small>${q.pen ? "" : DIMS[q.k][0] + " · "}${esc(q.why)}${q.check && !q.done ? " · <em>خودکار تأیید می‌شود</em>" : ""}</small></span>
      <span class="xp num">${q.xp ? fa(q.xp) + "+" : ""}</span></div>`;
    return `<section class="card sys">
      <div class="sh"><span class="tag">سیستم</span><span class="num">${fa(done)} از ${fa(y.q.length)}</span></div>
      ${y.briefDay === today() && y.focus ? `<div class="focus"><small>تمرکز امروز</small><b>${esc(y.focus)}</b></div>` : ""}
      <p class="brief">${y.briefDay === today() && y.brief ? esc(y.brief) : weak ? `ضعیف‌ترین بُعد تو الان «${DIMS[weak[0]][0]}» است (${fa(weak[1].final)} از ۱۰). مأموریت‌های امروز تو را به «من برتر» نزدیک می‌کنند.` : "از داده‌هایت مأموریت‌های امروز را ساختم. هر چه بیشتر ثبت کنی، دقیق‌تر می‌شوند."}</p>
      <div class="sqs">${y.q.map(row).join("")}</div>
      ${y.review && y.review.day === today() ? `<div class="review"><small>مرور امشب مربی</small><p>${esc(y.review.t)}</p></div>` : ""}
      <div class="coach"><button class="btn" data-coach="go">${new Date().getHours() >= 17 ? "مرور شب با مربی" : y.ai === today() ? "دوباره از مربی بپرس" : "برو پیش مربی"}</button><button class="btn ghost" data-coach="paste">وارد کن</button></div>
      <div class="sf"><span>زنجیره‌ی سیستم <b class="num">${fa(y.streak)}</b> روز${tier() ? ` · سختی ${fa(tier() + 1)}` : ""}</span><span>${done === y.q.length ? "امروز کامل شد" : `${fa(h)} ساعت مانده · ناتمام = جریمه`}</span></div>
    </section>`;
  }

  // ---- «من برتر» on «وضعیت» ----
  function best(DIMS, cv) {
    const v = (P("meaning.vision") || {}).v || {}, line = s => esc(String(s || "").trim()).replace(/\n/g, "<br>");
    const rows = Object.keys(DIMS).map(k => { const f = dimScore(S(), k).final; return `<div class="bt" style="--c:${cv(k)}"><span>${DIMS[k][0]}</span><span class="bar"><i style="width:${(f || 0) * 10}%"></i><em style="right:${TARGET * 10}%"></em></span><b class="num">${f !== null ? fa(f) : "–"}</b></div>`; }).join("");
    return `<h2>من برتر <small>آدمی که داری می‌سازی</small></h2>
      <section class="card best">${v.y5 ? `<div class="vy"><small>پنج سال بعد</small><p>${line(v.y5)}</p></div>` : ""}${v.y10 ? `<div class="vy"><small>ده سال بعد</small><p>${line(v.y10)}</p></div>` : ""}
      ${v.y5 || v.y10 ? "" : `<p class="hint">در «معنا › چشم‌انداز» بنویس پنج و ده سال بعد کجا هستی.</p>`}
      <h3>فاصله تا من برتر <small>هدف هر بُعد: ${fa(TARGET)}</small></h3>${rows}</section>`;
  }

  function click(t) {
    const cb = t.closest("[data-coach]"); if (cb) { ctx.coach()[cb.dataset.coach](); return true; }
    const m = t.closest("[data-sq]");
    if (m) { const q = Y().q.find(x => x.id === m.dataset.sq); if (q && !q.done) { q.done = true; ctx.gain(q.xp, q.k); ctx.save(); ctx.render(); ctx.toast(q.pen ? "جریمه انجام شد" : "سیستم: مأموریت انجام شد"); } return true; }
    const g = t.closest("[data-go]");
    if (g) { const [k, part] = g.dataset.go.split("|"); ctx.go(k, part.startsWith("body.") && ["body.diet", "body.workout", "body.sleep"].includes(part) ? part.slice(5) : part); return true; }
    return false;
  }
  return { refresh, panel, best, click, state: Y, candidates };
}
