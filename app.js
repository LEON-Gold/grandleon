// گرند لئون (2026-12-04). The day as quests, XP and levels; eight dimensions of growth (from SAMHSA's eight dimensions of
// wellness, Gallup's five elements and the coaches' wheel of life), each with its own page where a 1–10 score and notes
// are recorded by date, so the path from today on is kept; the octagon chart shows them all at once against the start.
// Everything lives on this device (localStorage "grandleon.v1"). Each section is its own function below (hero, radar,
// dims, dimPage, quests, goals, me) so each can be redesigned or remodelled on its own.

import { bodyModule, blank as bodyBlank } from "./body.js?v=73";
import { partsModule, PARTS } from "./parts.js?v=73";
import { dimScore, snapshot, histAt, histFirst } from "./score.js?v=73";
import { systemModule, TARGET } from "./system.js?v=73";
import { coachModule } from "./coach.js?v=73";
import { visionModule } from "./vision.js?v=73";
import { syncModule, stamp, body as syncBody } from "./sync.js?v=73";
import { assessModule } from "./assess.js?v=73";
import { g2j, faFull as faFullJ, jPicker, jRelabel, readJ, weekday as wdJ, faDay as faDayJ, addDays as addD, daysBetween as dbt, qOn } from "./jdate.js?v=73";
import { pushModule } from "./push.js?v=73";
import { overviewModule } from "./overview.js?v=73";
import { routineModule } from "./routine.js?v=73";
import { inbodyModule } from "./inbody.js?v=73";
import { calendarModule } from "./calendar.js?v=73";
import { autoGoals, checkLine } from "./autogoal.js?v=73";
import { plannerModule } from "./planner.js?v=73";
import { lockModule } from "./lock.js?v=73";
import { autoModule } from "./auto.js?v=73";
import { voiceModule } from "./voice.js?v=73";
import { hasAi, setAiKey, askAi, MODELS, thinking } from "./ai.js?v=73";
import { agentModule } from "./agent.js?v=73";
import { chatModule } from "./chat.js?v=73";
import { runsModule } from "./runs.js?v=73";
import { nativeModule } from "./native.js?v=73";
import { filesModule } from "./files.js?v=73";
import { insightModule } from "./insight.js?v=73";
import { therapistModule, CARD } from "./therapist.js?v=73";
import { learnModule } from "./learn.js?v=73";
import { enter, pullToRefresh, fitViewport } from "./fx.js?v=73";
import { glassModule } from "./glass.js?v=73";
fitViewport();

const KEY = "grandleon.v1";
// the eight dimensions: key → [name, colour variable, what it covers]
const DIMS = {
  body:    ["بدن", "--d-body", "ورزش، خواب، تغذیه، انرژی"],
  mind:    ["ذهن", "--d-mind", "یادگیری، مهارت، خلاقیت"],
  psyche:  ["روان", "--d-psyche", "آرامش، احساسات، کنار آمدن با فشار"],
  work:    ["کار", "--d-work", "شغل، رضایت و رشد کاری"],
  money:   ["پول", "--d-money", "درآمد، پس‌انداز، خرج، آینده‌ی مالی"],
  people:  ["روابط", "--d-people", "خانواده، دوستان، حس تعلق"],
  meaning: ["معنا", "--d-meaning", "هدف، ارزش‌ها، معنای زندگی"],
  life:    ["محیط و تفریح", "--d-life", "خانه، نظم، سرگرمی، جایی که زندگی می‌کنی"],
};
const DK = Object.keys(DIMS);
const RANKS = [[1, "E"], [5, "D"], [10, "C"], [20, "B"], [35, "A"], [50, "S"]];
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const fa = n => Number(n).toLocaleString("fa-IR", { maximumFractionDigits: 1 });
const faDate = d => new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long" }).format(d);
const faDay = s => new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "long" }).format(new Date(s + "T12:00"));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const cv = k => `var(${DIMS[k][1]})`;

// XP to go from level n to n+1 grows slowly: 100, 120, 140 …
const need = lv => 100 + (lv - 1) * 20;
// a task is either every day (no date) or for one day (date); either may have a time (HH:MM)
const isToday = (q, d = today()) => qOn(q, d); // one-day, weekly (days/from/until) or every day
const todayQ = () => S.quests.filter(q => isToday(q)).sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
const faTime = t => t ? t.replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]) : "";
const rankOf = lv => RANKS.filter(r => lv >= r[0]).pop()[1];

function fresh() {
  return {
    name: "لئون", xp: 0, lv: 1, streak: 0, best: 0, day: today(), missed: 0,
    stats: Object.fromEntries(DK.map(k => [k, 0])),        // XP earned in each dimension (from quests and goal steps)
    scores: Object.fromEntries(DK.map(k => [k, []])),      // [[YYYY-MM-DD, 1..10]] one per day: how you rate it
    notes: Object.fromEntries(DK.map(k => [k, []])),       // [{id, day, t}] what happened in it
    // quests repeat every day; done[] is today's ticks
    quests: [
      { id: uid(), t: "ورزش ۳۰ دقیقه", s: "body", xp: 30 },
      { id: uid(), t: "۲۰ صفحه کتاب", s: "mind", xp: 20 },
      { id: uid(), t: "مهم‌ترین کار امروز", s: "work", xp: 40 },
      { id: uid(), t: "ثبت خرج‌های امروز", s: "money", xp: 15 },
    ],
    done: [], goals: [], log: [], body: bodyBlank(),
  };
}
let S = load();
function load() {
  let s; try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!s) return fresh();
  // older copies had four stats only: the new dimensions start empty
  if (!s.body) s.body = bodyBlank();
  // owner 2026-12-05: «دوست دارم ساعت ۱۱ بخوابم و ۶ پاشم» — the owner's own sleep times win over «روتین من»'s (once)
  { const z = s.body.sleep = s.body.sleep || { nights: {} }; if (!z.m1) { z.m1 = 1; z.bed = "23:00"; z.wake = "06:00"; z.mine = true; } }
  for (const f of ["stats", "scores", "notes"]) { s[f] = s[f] || {}; for (const k of DK) if (s[f][k] === undefined) s[f][k] = f === "stats" ? 0 : []; }
  return s;
}
// every save marks the time of a real change and asks sync to push it (sync.js)
// v69: each changed spot also gets a time stamp in S._ts, so two devices' edits merge per field (sync.js merge3)
const APP_V = 73;
let lastJ = "", prevS = null;
const save = () => {
  const j = JSON.stringify(syncBody(S));
  if (j !== lastJ) {
    if (!prevS) { try { prevS = JSON.parse(localStorage.getItem(KEY)); } catch {} }
    if (prevS) { S.mt = Date.now(); S._ts = stamp(prevS, S, S._ts || {}); }
    lastJ = j; prevS = JSON.parse(j); if (typeof sync !== "undefined") sync.soon();
  }
  localStorage.setItem(KEY, JSON.stringify(S));
};
const last = k => { const L = S.scores[k]; return L.length ? L[L.length - 1][1] : 0; };
const first = k => { const L = S.scores[k]; return L.length ? L[0][1] : 0; };
// the computed score (score.js): 60% the last 30 days' data, 40% the self score
const fin = k => dimScore(S, k).final || 0;
const startOf = k => { const h = histFirst(S); return h && h[1][k] !== undefined ? h[1][k] : 0; };
const weekAgo = k => { const d = new Date(); d.setDate(d.getDate() - 7); const h = histAt(S, d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")); return h && h[k] !== undefined ? h[k] : null; };

// a new day: yesterday's unfinished quests are counted; a day with every quest done keeps the streak
function rollDay() {
  if (S.day === today()) return;
  const Q = S.quests.filter(q => isToday(q, S.day)), left = Q.filter(q => !S.done.includes(q.id)).length;
  const gap = Math.round((new Date(today()) - new Date(S.day)) / 864e5);
  S.log.unshift({ day: S.day, done: Q.filter(q => S.done.includes(q.id)).length, of: Q.length });
  S.log = S.log.slice(0, 60);
  S.qhist = S.qhist || {}; const qd = {};
  for (const q of Q) { const v = qd[q.s] || (qd[q.s] = [0, 0]); v[1]++; if (S.done.includes(q.id)) v[0]++; }
  S.qhist[S.day] = qd; for (const x of Object.keys(S.qhist).sort().slice(0, -60)) delete S.qhist[x];
  S.streak = left === 0 && gap === 1 ? S.streak + 1 : 0;
  S.missed = gap > 1 ? S.quests.filter(q => !q.date).length : left;
  S.quests = S.quests.filter(q => q.date ? q.date >= today() : !q.until || q.until >= today()); // one-day / weekly tasks whose time has passed
  S.done = []; S.day = today(); save();
}

// every earned point is also a time stamp for the activity map (S.acts, last 60 days)
function act(k) { S.acts = S.acts || []; S.acts.push({ ts: Date.now(), k: k || "" }); const lim = Date.now() - 60 * 864e5; if (S.acts[0] && S.acts[0].ts < lim) S.acts = S.acts.filter(a => a.ts >= lim); }
function gain(xp, k) {
  if (xp > 0) act(k);
  S.xp += xp; if (k) S.stats[k] = Math.max(0, S.stats[k] + Math.sign(xp) * Math.max(1, Math.round(Math.abs(xp) / 10)));
  let up = false;
  while (S.xp >= need(S.lv)) { S.xp -= need(S.lv); S.lv++; up = true; }
  while (S.xp < 0 && S.lv > 1) { S.lv--; S.xp += need(S.lv); }
  if (S.xp < 0) S.xp = 0;
  if (up) toast("سطح " + fa(S.lv) + " · رتبه " + rankOf(S.lv));
}

let tab = "home", dim = null, sub = null, lastTab = "", lastTabName = "home";
const ORDER = ["home", "today", "cal", "coach", "goals", "dims", "me"];
// the page itself scrolls, like the ledger (a full-screen fixed scroller triggers iOS 26's undrawn bottom strip)
const top = () => { scrollTo(0, 0); window.nudgeViewport && window.nudgeViewport(); };
const $ = q => document.querySelector(q);
function toast(t) { const el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2200); }

// ---------------- sections ----------------
function hero() {
  const p = Math.min(100, S.xp / need(S.lv) * 100);
  return `<section class="card hero">
    <div class="top"><div><div class="hi">${faDate(new Date())}</div><div class="name">${esc(S.name)}</div></div><div class="rank">${rankOf(S.lv)}</div></div>
    <div class="lv"><span>سطح <b class="num">${fa(S.lv)}</b></span><span class="num">${fa(S.xp)} از ${fa(need(S.lv))} امتیاز</span></div>
    <div class="bar"><i style="width:${p}%"></i></div>
    <div class="chips"><span class="chip">زنجیره <b>${fa(S.streak)}</b> روز</span><span class="chip">بهترین <b>${fa(Math.max(S.best, S.streak))}</b></span><span class="chip">امروز <b>${fa(todayQ().filter(q => S.done.includes(q.id)).length)}/${fa(todayQ().length)}</b></span></div>
  </section>`;
}

// the octagon: rings 2…10, one axis per dimension (clockwise from the top), today's scores filled, the first ones dashed
function radar(size = 320) {
  const c = size / 2, R = size / 2 - 58, n = DK.length;
  const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [c + Math.cos(a) * R * v / 10, c + Math.sin(a) * R * v / 10]; };
  const poly = f => DK.map((k, i) => pt(i, f(k)).map(x => x.toFixed(1)).join(",")).join(" ");
  const rings = [2, 4, 6, 8, 10].map(v => `<polygon points="${poly(() => v)}" class="ring${v === 10 ? " out" : ""}"/>`).join("");
  const axes = DK.map((k, i) => { const [x, y] = pt(i, 10); return `<line x1="${c}" y1="${c}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="ax"/>`; }).join("");
  const any = DK.some(k => fin(k)), h0 = histFirst(S), moved = h0 && h0[0] !== Object.keys(S.hist).sort().pop();
  const labels = DK.map((k, i) => { const [x, y] = pt(i, 13.2), v = fin(k);
    return `<g class="lab" data-dim="${k}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="30" fill="transparent"/>
      <text x="${x.toFixed(1)}" y="${(y - 4).toFixed(1)}" style="fill:${cv(k)}">${DIMS[k][0].split(" ")[0]}</text>
      <text x="${x.toFixed(1)}" y="${(y + 13).toFixed(1)}" class="v">${v ? fa(v) : "–"}</text></g>`; }).join("");
  const dots = DK.map((k, i) => { const v = fin(k); if (!v) return ""; const [x, y] = pt(i, v); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" style="fill:${cv(k)}"/>`; }).join("");
  return `<svg class="radar" viewBox="0 0 ${size} ${size}" role="img" aria-label="نمودار هشت بُعد">${rings}${axes}<polygon points="${poly(() => TARGET)}" class="best"/>
    ${moved ? `<polygon points="${poly(startOf)}" class="start"/>` : ""}
    ${any ? `<polygon points="${poly(fin)}" class="now"/>` : ""}${dots}${labels}</svg>
    ${any ? `<div class="legend"><span><i class="now"></i>نمره</span><span><i class="best"></i>من برتر</span>${moved ? `<span><i class="start"></i>شروع</span>` : ""}</div>` : ""}
    ${any ? "" : `<p class="hint">نمره‌ها خودکار از چیزهایی که ثبت می‌کنی ساخته می‌شوند: رژیم، خواب، خرج، کتاب… هر بُعد را باز کن و شروع کن.</p>`}`;
}

function dims() {
  const avg = DK.filter(k => fin(k)).map(fin);
  return `<h2>هشت بُعد <small>${avg.length ? "میانگین " + fa(avg.reduce((a, b) => a + b, 0) / avg.length) : "هنوز نمره‌ای نیست"}</small></h2>
  <section class="card">${radar()}</section>
  <div class="dlist">${DK.map(k => { const v = fin(k), w = weekAgo(k), d = v && w !== null ? Math.round((v - w) * 10) / 10 : 0;
    return `<button class="drow" data-dim="${k}" style="--c:${cv(k)}"><i class="dot"></i><span class="t"><b>${DIMS[k][0]}</b><small>${DIMS[k][2]}</small></span>
      <span class="sc num">${v ? fa(v) : "–"}${d ? `<em class="${d > 0 ? "up" : "down"}">${d > 0 ? "▲" : "▼"}${fa(Math.abs(d))}</em>` : ""}</span></button>`; }).join("")}</div>`;
}

// one dimension: today's score, its path over time, what happened in it, its quests and goals
function dimPage(k) {
  const [name, , about] = DIMS[k], sc = dimScore(S, k), F = sc.final || 0, F0 = startOf(k);
  const N = S.notes[k].slice().reverse();
  const Q = S.quests.filter(q => q.s === k), G = S.goals.filter(g => g.s === k);
  return `<button class="back" data-act="back">→ همه‌ی بُعدها</button>
  <section class="card dhead" style="--c:${cv(k)}"><div class="top"><div><div class="name">${name}</div><div class="hi">${about}</div></div><div class="big num">${F ? fa(F) : "–"}<small>/۱۰</small></div></div>
    <div class="chips">${hasAi() ? `<button class="ask" data-ask="${k}">از هوش لئون بپرس</button>` : ""}<span class="chip">بخش‌های دارای داده <b>${fa(sc.cover)} از ${fa(sc.n)}</b></span>${F && F0 && F !== F0 ? `<span class="chip">از شروع <b>${(F - F0 >= 0 ? "+" : "−") + fa(Math.abs(Math.round((F - F0) * 10) / 10))}</b></span>` : ""}</div></section>
  ${glass.dim(k)}${breakdown(k, sc)}

  ${k === "body" ? routine.card() + inbody.card() + body.cards() : ""}<div class="subs">${parts.cards(k)}</div>

  <h2>مسیر <small>${pathOf(k).length ? "از " + faDay(pathOf(k)[0][0]) : ""}</small></h2>
  <section class="card">${line(k)}</section>

  <h2>ثبت‌ها <small>هر چه در این بُعد اتفاق افتاد</small></h2>
  <form class="addnote" data-k="${k}"><input name="t" placeholder="مثلاً: ۷ ساعت خوابیدم" autocomplete="off"><button class="btn">ثبت</button></form>
  <div class="notes">${N.slice(0, 30).map(n => `<div class="note"><span class="d num">${faDay(n.day)}</span><span class="t">${esc(n.t)}</span><button class="x" data-del="${n.id}" data-k="${k}" aria-label="پاک کردن">×</button></div>`).join("") || `<div class="empty">هنوز چیزی ثبت نشده.</div>`}</div>

  <h2>مأموریت‌های این بُعد</h2>
  ${Q.length ? `<div class="quests">${Q.map(questRow).join("")}</div>` : `<div class="empty">مأموریتی برای ${name} نداری.</div>`}
  <button class="add" data-act="newq" data-k="${k}">+ مأموریت ${name}</button>
  ${G.length ? `<h2>اهداف این بُعد</h2>` + G.map(goalCard(false)).join("") : ""}`;
}

// the path of one dimension's scores (1–10) by date
const pathOf = k => Object.keys(S.hist || {}).sort().filter(d => S.hist[d][k] !== undefined).map(d => [d, S.hist[d][k]]);
function line(k) {
  const L = pathOf(k);
  if (!L.length) return `<div class="empty">از روزی که داده ثبت کنی مسیر شروع می‌شود.</div>`;
  const W = 340, H = 150, px = 26, py = 14, t0 = new Date(L[0][0]).getTime(), t1 = new Date(L[L.length - 1][0]).getTime(), span = Math.max(1, t1 - t0);
  const X = d => L.length === 1 ? W / 2 : px + 8 + (new Date(d).getTime() - t0) / span * (W - 2 * px - 8); // oldest on the left
  const Y = v => H - py - (v - 1) / 9 * (H - 2 * py);
  const grid = [1, 5, 10].map(v => `<line x1="${px}" x2="${W - px}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${px - 6}" y="${Y(v) + 4}" class="gl" text-anchor="end">${fa(v)}</text>`).join("");
  const pts = L.map(([d, v]) => `${X(d).toFixed(1)},${Y(v).toFixed(1)}`).join(" ");
  return `<svg class="line" viewBox="0 0 ${W} ${H + 16}" style="--c:${cv(k)}">${grid}<polyline points="${pts}"/>${L.length < 40 ? L.map(([d, v]) => `<circle cx="${X(d).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3"/>`).join("") : ""}
    <text x="${px}" y="${H + 12}" class="gl" text-anchor="start">⁧${faDay(L[0][0])}⁩</text>${L.length > 1 ? `<text x="${W - px}" y="${H + 12}" class="gl" text-anchor="end">⁧${faDay(L[L.length - 1][0])}⁩</text>` : ""}</svg>
    <div class="legend"><span><i class="now"></i>نمره‌ی هر روز</span></div>`;
}

// which part pulls the score down: each part's rate, its weight, the lowest one marked; tap a row to open the part
function breakdown(k, sc) {
  const use = sc.parts.filter(x => x.r !== null && x.w > 0), lo0 = use.length > 1 ? use.reduce((a, b) => b.r < a.r ? b : a) : null, low = lo0 && use.some(x => x.r > lo0.r) ? lo0 : null;
  const A = sc.assess !== null && sc.assess !== undefined ? `<div class="br asr"><span class="t">ارزیابی<small>${sc.data !== null ? "سهم " + fa(Math.round((1 - sc.wd) * 100)) + "٪" : "تنها منبع فعلاً"}</small></span><span class="bar"><i style="width:${sc.assess * 10}%"></i></span><b class="num">${fa(sc.assess)}</b></div>` : "";
  return `<h2>نمره از کجا آمده <small>ارزیابی${sc.data !== null ? " + داده‌های ۳۰ روز اخیر" : ""}</small></h2>
  <section class="card brk" style="--c:${cv(k)}">${A}${sc.parts.map(x => `<div class="br${x === low ? " low" : ""}${x.w ? "" : " off"}"${x.sub ? ` data-sub="${x.sub}"` : ""}>
      <span class="t">${esc(x.name)}${x.w !== 1 ? `<small>وزن ${fa(x.w)}</small>` : ""}${x === low ? `<small class="lo">پایین‌ترین</small>` : ""}</span>
      ${x.r === null ? `<span class="na">هنوز داده نیست</span>` : `<span class="bar"><i style="width:${Math.round(x.r * 100)}%"></i></span><b class="num">${fa(Math.round(x.r * 100))}٪</b>`}</div>`).join("")}
    <button class="add" data-act="weights" data-k="${k}">وزن بخش‌ها</button></section>`;
}

function questRow(q) {
  const d = S.done.includes(q.id) && isToday(q), when = [q.date && q.date !== today() ? wdJ(q.date) + " " + faDayJ(q.date) : q.date ? "فقط امروز" : q.days && q.days.length && q.days.length < 7 ? "هر " + q.days.map(n => ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"][n]).join(" و ") : "هر روز"].join("");
  return `<div class="q${d ? " done" : ""}"${isToday(q) ? ` data-q="${q.id}"` : ""} style="--c:${cv(q.s)}">
    <span class="box">${d ? "✓" : ""}</span><span class="t"><b>${q.time ? `<i class="qt num">${faTime(q.time)}</i>` : ""}${esc(q.t)}</b><small><span class="tag"></span>${DIMS[q.s][0]} · ${when}</small></span><span class="xp num">${fa(q.xp)}+</span>
    <button class="qe" data-qe="${q.id}" aria-label="ویرایش">⋯</button></div>`;
}
function quests() {
  const pen = S.missed ? `<div class="card penalty">دیروز ${fa(S.missed)} مأموریت ماند. جریمه: امروز همه را تمام کن تا زنجیره دوباره شروع شود.</div>` : "";
  const T = todayQ(), U = S.quests.filter(q => q.date && q.date > today()).sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")));
  return `${pen}<h2>کارهای من <small>امروز</small></h2>
  <div class="quests">${T.map(questRow).join("") || `<div class="empty">برای امروز کاری نداری.</div>`}</div>
  <button class="add" data-act="newq">+ کار تازه</button>
  ${T.length && T.every(q => S.done.includes(q.id)) ? `<div class="dayend">همه‌ی کارهای امروز انجام شد.</div>` : ""}
  ${U.length ? `<h2>کارهای آینده <small>${fa(U.length)} کار</small></h2><div class="quests">${U.map(questRow).join("")}</div>` : ""}`;
}
// the add / edit sheet of a task: what, which dimension, every day or one day, time, points
const qForm = q => `<h3>${q ? "ویرایش کار" : "کار تازه"}</h3><label>چه کاری؟</label><input name="t" required autocomplete="off" value="${q ? esc(q.t) : ""}">${seg}
  <label>کِی؟</label><div class="seg rep"><label><input type="radio" name="rep" value="d"${q && q.date ? "" : " checked"}><span>هر روز</span></label><label><input type="radio" name="rep" value="o"${q && q.date ? " checked" : ""}><span>یک روز مشخص</span></label></div>
  <div class="qdate"${q && q.date ? "" : " hidden"}><label>تاریخ</label>${jPicker("qd", q && q.date || today())}</div>
  <label>ساعت <small>(اختیاری؛ یادآور همین ساعت روی گوشی می‌آید)</small></label><input name="tm" type="time" value="${q && q.time || ""}">
  <label>امتیاز</label><input name="xp" type="number" inputmode="numeric" value="${q ? q.xp : 20}" min="5" max="200">
  ${q ? `<button type="button" class="add danger" data-qdel="${q.id}">حذف این کار</button>` : ""}`;
const qRead = (f, s, q) => Object.assign(q, { t: f.get("t").trim(), s, xp: Math.max(5, Math.min(200, +f.get("xp") || 20)),
  date: f.get("rep") === "o" ? readJ(f, "qd") : "", time: /^\d{2}:\d{2}$/.test(f.get("tm") || "") ? f.get("tm") : "" });
const goalCard = all => g => { const ok = g.steps.filter(s => s.ok).length, p = g.steps.length ? Math.round(ok / g.steps.length * 100) : 0; return `<section class="card goal" style="--c:${cv(g.s)}">
    <div class="gh"><div><b>${esc(g.t)}</b><div class="when">${DIMS[g.s][0]}${g.end ? ` · ${fa(g.days || dbt(g.start || g.end, g.end))} روز · تا ${faDayJ(g.end)} · ${dbt(today(), g.end) >= 0 ? fa(dbt(today(), g.end)) + " روز مانده" : "زمانش گذشته"}` : g.when ? " · تا " + esc(g.when) : ""}</div>${g.why ? `<small class="gwhy">${esc(g.why)}</small>` : ""}</div><span class="pct num">${fa(p)}٪</span></div>
    <div class="bar"><i style="width:${p}%"></i></div>
    ${stepsOf(g, all)}
  </section>`; };
// one goal step (tap to tick), and a goal's whole step list with the add form (also used by glass.js on «اهداف»)
const stepLi = g => s => `<li class="${s.ok ? "ok" : ""}" data-g="${g.id}" data-s="${s.id}"><span class="box">${s.ok ? "✓" : ""}</span><span>${esc(s.t)}${s.due ? `<small class="due${!s.ok && s.due < today() ? " late" : ""}">${s.ok && s.auto ? "خودش تیک خورد · " : s.miss ? "نرسید · " : ""}تا ${faDayJ(s.due)}</small>` : ""}${s.check ? `<small class="chk">${esc(checkLine(s))}</small>` : ""}</span></li>`;
const stepsOf = (g, all) => `<ul class="steps">${g.steps.map(stepLi(g)).join("")}</ul>
    ${all ? `<form class="addstep" data-g="${g.id}"><input name="t" placeholder="قدم تازه…" autocomplete="off"><button class="btn ghost">افزودن</button></form>` : ""}`;
function goals(all) {
  const G = all ? S.goals : S.goals.filter(g => g.steps.some(s => !s.ok)).slice(0, 2);
  if (!all && !G.length) return "";
  return `<h2>اهداف ${all ? "" : "<small>در جریان</small>"}</h2>
  ${G.map(goalCard(all)).join("") || `<div class="empty">هدف بزرگت را بنویس و به قدم‌های کوچک بشکن.</div>`}
  ${all ? `<button class="btn wide" data-coach="goGoals">مربی هدف‌ها را بچیند</button><button class="add" data-coach="paste">وارد کردن جواب مربی</button><button class="add" data-act="newg">+ هدف تازه</button>` : ""}`;
}
// «پیشرفت» (the «آمار» tab): where you stand: level, the eight dimensions (each opens its parts), the life score and the history
function progressPage() {
  const L = S.log.slice(0, 14);
  return `<h1 class="ptitle">پیشرفت</h1><p class="psub">سطح، هشت بُعد زندگی و روند. هر بُعد را بزن تا بخش‌هایش (رژیم، ورزش، پول، کتاب…) باز شود.</p>${hero()}${glass.progress()}${dims()}${ov.progress()}${sys.best(DIMS, cv)}${assess.cur() ? `<section class="card"><div class="lv"><span>آخرین ارزیابی: ${faFullJ(assess.cur().day)}</span></div><div class="two"><button class="add" data-act="assessres">نتیجه</button><button class="add" data-act="assess">ارزیابی دوباره</button></div></section>` : `<button class="btn wide" data-act="assess">شروع ارزیابی</button>`}
  <h2>دو هفته‌ی اخیر</h2><section class="card">${L.length ? L.map(d => `<div class="lv" style="margin:4px 0"><span class="num">${faDay(d.day)}</span><span class="num">${fa(d.done)}/${fa(d.of)}</span></div>`).join("") : `<div class="empty">از فردا اینجا روزهایت را می‌بینی.</div>`}</section>
  `;
}
// home: greeting first, then the coach / evening cards and the assessment reminder, then the day
const homeTop = pg => { const i = pg.indexOf('<div class="bento">'), a = runs.card() + voice.card() + auto.card() + catchCard(); return i < 0 ? a + dayCards() + intake() + pg : pg.slice(0, i) + a + dayCards() + intake() + pg.slice(i); };
// «دیروز همه را انجام دادم» (owner 2026-12-07: «همه کارهای دیروز انجام شد، فقط وقت نداشتم داده وارد کنم»): one tap ticks
// yesterday's routine (meals, workout, water), its tasks and the System's quests, gives back their points and the streak,
// and fills water and sleep from the targets. Numbers only the owner knows (money, pages) are left alone.
function catchUp(d) {
  let xp = 0; const n = routine.tickAll(d);
  const e = S.log.find(x => x.day === d); if (e && e.done < e.of) { const Q = S.quests.filter(q => isToday(q, d)), avg = Q.length ? Q.reduce((a, q) => a + (+q.xp || 0), 0) / Q.length : 10; xp += Math.round(avg * (e.of - e.done)); e.done = e.of; }
  const qh = (S.qhist || {})[d]; if (qh) for (const v of Object.values(qh)) v[0] = v[1];
  if (S.log[0] && S.log[0].day === d) { S.missed = 0; S.streak = Math.max(S.streak, 1); S.best = Math.max(S.best, S.streak); }
  const Y = sys.state(), ye = (Y.log || []).find(x => x.day === d);
  if (ye && ye.done < ye.of) { xp += 10 * (ye.of - ye.done); ye.done = ye.of; if (Y.log[0] === ye) { Y.pen = 0; Y.q = Y.q.filter(q => !q.pen); Y.streak = Math.max(Y.streak, 1); Y.best = Math.max(Y.best, Y.streak); } }
  const P = S.parts || (S.parts = {}), W = P["body.water"] || (P["body.water"] = { days: {} }); if (!W.days[d]) W.days[d] = S.body.waterGoal || 8;
  const sl = S.body.sleep; if (!sl.nights[d]) { const m = sl.mine || {}; sl.nights[d] = { bed: m.bed || sl.bed, wake: m.wake || sl.wake, q: 0 }; }
  (S.caught || (S.caught = {}))[d] = 1; for (const k of Object.keys(S.caught).sort().slice(0, -30)) delete S.caught[k];
  if (xp) gain(xp, null); save(); render();
  toast(`دیروز کامل شد${n ? ` · ${fa(n)} قدم روتین تیک خورد` : ""}${xp ? ` · ${fa(xp)}+ امتیاز` : ""}`);
}
const catchCard = () => { const d = addD(today(), -1); if ((S.caught || {})[d] || !S.log.length && !(sys.state().log || []).length) return "";
  return `<button class="btn wide ghost catchup" data-act="catchup">دیروز همه را انجام دادم ✓</button>`; };
// «تنظیمات»: only settings
// «از هوش لئون بپرس» on a part page: opens the chat with that part already picked
const SUBPART = { diet: "body.diet", workout: "body.workout", sleep: "body.sleep" };
const askBtn = (k, sub) => hasAi() ? `<button class="askai" data-ask="${k}|${SUBPART[sub] || (sub.includes(".") ? sub : "*")}">از هوش لئون بپرس</button>` : "";
const noKey = () => `<h1 class="ptitle">مربی</h1><section class="card chday"><b>مربی هنوز کلید ندارد</b><p>کلید آروان را یک بار در «تنظیمات» بگذار؛ بعد هر چه اینجا بنویسی یا بگویی، خودش در برنامه می‌نشیند.</p><button class="btn wide" data-tab="me">برو به تنظیمات</button></section>`;
function me() {
  return `<h1 class="ptitle">تنظیمات</h1><section class="card"><label>اسم</label><input id="nm" value="${esc(S.name)}">${syncCard()}</section><section class="card"><label>مربی من را بشناسد</label><p class="hint">هر چه دوست داری مربی درباره‌ی تو بداند (مثل «من کی‌ام»)؛ با هر بار رفتن پیش مربی همراه می‌رود. فقط در داده‌های خصوصی خودت می‌ماند.</p><textarea id="whoami" rows="6" dir="auto">${esc((S.voice || {}).who || "")}</textarea></section><section class="card"><label>مربی خودکار (آروان)</label><p class="hint">${hasAi() ? "کلید روی همین دستگاه هست: مربی با یک لمس جواب می‌دهد." : "کلید API آروان را یک بار اینجا بگذار تا مربی با یک لمس جواب بدهد. بدون کلید، مثل قبل کپی و paste."} کلید فقط روی همین دستگاه می‌ماند: نه همگام می‌شود، نه در کد پشتیبان می‌رود.</p><input id="aikey" type="password" autocomplete="off" dir="ltr" placeholder="${hasAi() ? "••••••••  (برای عوض کردن، کلید تازه بگذار)" : "کلید آروان"}"><div class="two"><button class="add" data-act="aitest">${hasAi() ? "امتحان کلید" : "ذخیره و امتحان"}</button>${hasAi() ? `<button class="add" data-act="aioff" style="color:var(--bad)">پاک کردن کلید</button>` : ""}</div></section>${auto.setup()}<section class="card">${push.card()}<button class="add" data-act="pinchange">${lock.isSet() ? "عوض کردن رمز ورود" : "ساختن رمز ورود"}</button>${lock.isSet() ? `<button class="add" data-act="faceid">${lock.face() ? "خاموش کردن Face ID در این دستگاه" : "باز شدن با Face ID"}</button>` : ""}<button class="add" data-act="lock">قفل کن</button><button class="add" data-act="backup">کپی کد پشتیبان</button><button class="add" data-act="restore">وارد کردن کد پشتیبان</button><button class="add" data-act="reset" style="color:var(--bad)">شروع از صفر</button></section>`;
}

// the first thing on «امروز» until the assessment is done; afterwards a monthly reminder
function intake() {
  const c = assess.cur(), age = c ? Math.round((new Date(today()) - new Date(c.day)) / 864e5) : null;
  if (c && age < 30) return "";
  return `<section class="card intake"><b>${c ? "وقت ارزیابی ماهانه است" : "اول، ارزیابی شروع"}</b><p>${c ? "یک ماه از ارزیابی قبلی گذشته. دوباره جواب بده تا مسیرت دیده شود." : "حدود ۱۵ تا ۲۰ دقیقه، ۹۱ سؤال کوتاه در ۸ بُعد. سیستم و مربی از نتیجه‌ی همین ارزیابی می‌فهمند از کجا شروع کنی."}</p><button class="btn wide" data-act="assess">${c ? "ارزیابی دوباره" : "شروع ارزیابی"}</button></section>`;
}

function syncCard() {
  const st = sync.status(), when = st.at ? new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" }).format(new Date(st.at)) : "";
  return `<div class="synccard"><div class="lv"><span><i id="syncdot" data-s="${st.state}"></i> همگام‌سازی دستگاه‌ها</span><b>${st.on ? (st.state === "err" ? "خطا" : "روشن") : "خاموش"}</b></div>
    ${st.on ? `<small class="hint">${st.err ? esc(st.err) : when ? "آخرین همگام‌سازی " + when : "در حال همگام‌سازی…"}</small><div class="two"><button class="add" data-act="syncnow">الان همگام کن</button><button class="add" data-act="syncoff">قطع در این دستگاه</button></div>` : ""}
    ${st.server ? "" : `<button class="add" data-act="syncon">ورود به سرور</button>`}</div>`;
}

// «بدن» has its own parts (body.js); the other dimensions get theirs the same way, one by one
const body = bodyModule({
  get S() { return S; }, save: () => save(), render: () => render(), gain: (x, k) => gain(x, k), toast: t => toast(t),
  sheet: (html, onOk) => sheet(html, null, f => onOk(f)), closeSheet: () => { $("#sheet").hidden = true; },
  go: (k, s) => { tab = "dims"; dim = k; sub = s; render(); top(); },
  aiOn: () => hasAi(), aiFile: (f, kind) => { if (!hasAi()) return false; const off = thinking("هوش لئون فایل را می‌خواند…"); chat.file(f, kind).finally(off); return true; },
});
// the parts of every dimension (parts.js)
const parts = partsModule({
  get S() { return S; }, save: () => save(), render: () => render(), gain: (x, k) => gain(x, k), toast: t => toast(t),
  sheet: (html, onOk) => sheet(html, null, f => onOk(f)), closeSheet: () => { $("#sheet").hidden = true; }, dimName: k => DIMS[k][0],
});

// «سیستم»: quests made from the data every day (system.js)
const sys = systemModule({
  get S() { return S; }, save: () => save(), render: () => render(), gain: (x, k) => gain(x, k), toast: t => toast(t),
  go: (k, s) => { tab = "dims"; dim = k; sub = s; render(); top(); }, coach: () => coach,
});
// the coach in the owner's Claude app (coach.js)
const coach = coachModule({ about: () => learn.about(),
  get S() { return S; }, get sys() { return sys; }, get planner() { return planner; }, get routine() { return routine; }, get inbody() { return inbody; }, get vision() { return vision; }, get voice() { return voice; }, save: () => save(), render: () => render(), toast: t => toast(t),
  sheet: (html, onOk) => sheet(html, null, f => onOk(f)), undoable: (before, msg) => undoable(before, msg), say: t => say(t),
});
// «هوش لئون» (agent.js + runner.js): one sentence → the right things in the right places, one undo
const agent = agentModule({ about: () => learn.about(), get S() { return S; }, get planner() { return planner; }, get auto() { return auto; }, get coach() { return coach; }, get push() { return push; },
  save: () => save(), render: () => render(), replace: x => { S = x; } });
let lastAsk = null; // the agent's open question: the next sentence is the answer to it (5 minutes)
async function tell(text, calDay) {
  text = String(text || "").trim(); if (!text) return;
  const history = lastAsk && Date.now() - lastAsk.at < 300000 ? [{ role: "user", content: lastAsk.text }, { role: "assistant", content: JSON.stringify({ ops: [], say: "", ask: lastAsk.ask }) }] : [];
  const off = thinking("هوش لئون در حال فکر…"); let r; const before = JSON.parse(JSON.stringify(S));
  try { r = await agent.run(text, { history, extra: calDay ? `این جمله را در «تقویم» روی روز ${calDay} گفته‌ام (اگر روز نگفتم، همان روز).` : "" }); }
  catch (e) { off(); toast(e.say || "هوش لئون جواب نداد"); return; }
  learn.add(r.learn, "voice");
  off(); lastAsk = r.ask && !r.done.length ? { text: (history.length ? lastAsk.text + "\n" : "") + text, ask: r.ask, at: Date.now() } : null;
  const V = S.voice || (S.voice = { notes: [], who: "" }); V.notes.push({ id: Math.random().toString(36).slice(2, 9), ts: Date.now(), day: today(), t: text.slice(0, 600), said: r.done.length ? ["هوش لئون"] : [], reply: (r.done.length ? r.say : r.ask || r.say || "").slice(0, 300) }); V.notes = V.notes.slice(-200);
  (S.chat || (S.chat = { msgs: [] })).msgs.push({ id: Math.random().toString(36).slice(2, 10), by: "me", ts: Date.now(), t: text.slice(0, 2000), src: "voice" }); chat.keep(before, r, "voice");
  save(); render();
  if (r.done.length) { undoable(r.undo, "برگشت"); say(r.say); } else say(r.ask || r.say || "چیزی برای انجام نبود");
  return r;
}
// after the coach changed things by itself: «برگردان» puts the whole state back (12 s); before = a snapshot or an undo function
function undoable(before, msg) {
  let el = $("#undo"); if (!el) { el = document.createElement("div"); el.id = "undo"; el.className = "undobar"; document.body.appendChild(el); }
  el.innerHTML = `<span>مربی اعمال کرد</span><button type="button">برگردان</button>`; el.hidden = false; clearTimeout(undoable.t);
  el.querySelector("button").onclick = () => { if (typeof before === "function") before(); else { S = JSON.parse(before); save(); render(); } el.hidden = true; toast(msg || "برگشت"); };
  undoable.t = setTimeout(() => { el.hidden = true; }, 12000);
}
// the coach's one line back (a «بگو» note): stays a few seconds, tap to close
function say(t) {
  let el = $("#aisay"); if (!el) { el = document.createElement("div"); el.id = "aisay"; el.className = "aisay"; el.onclick = () => { el.hidden = true; }; document.body.appendChild(el); }
  el.textContent = t; el.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { el.hidden = true; }, 9000);
}

// «ارزیابی» (assess.js): the professional intake that sets every dimension's starting score
let assessOn = false;
const assess = assessModule({
  get S() { return S; }, save: () => save(), render: () => render(), gain: (x, k) => gain(x, k), faFull: d => faFullJ(d),
  close: () => { assessOn = false; render(); top(); },
});

// «خانه»: the Overview dashboard (overview.js)
// «روتین روزانه» (routine.js) and the day planner (planner.js)
const routine = routineModule({
  get S() { return S; }, save: () => save(), render: () => render(), gain: (x, k) => gain(x, k), toast: t => toast(t),
  sheet: (html, onOk) => sheet(html, null, f => onOk(f)), closeSheet: () => { $("#sheet").hidden = true; },
});
// «آنالیز بدن» (inbody.js): body-composition tests
const inbody = inbodyModule({
  get S() { return S; }, save: () => save(), render: () => render(), toast: t => toast(t),
  sheet: (html, onOk) => sheet(html, null, f => onOk(f)), closeSheet: () => { $("#sheet").hidden = true; },
  go: () => { tab = "dims"; dim = "body"; sub = "inbody"; render(); top(); },
});
// «خودکار» (auto.js): data from iPhone Shortcuts (health, bank SMS, places) through the data repo's in/ folder
const auto = autoModule({ get S() { return S; }, save: () => save(), render: () => render(), toast: t => toast(t), gain: (x, k) => gain(x, k), today, addDays: (d, n) => addD(d, n), fa });
// «بگو» (voice.js): what Leon says is kept, filled where it can be, and handed to the coach
const voice = voiceModule({ get S() { return S; }, get auto() { return auto; }, save: () => save(), render: () => render(), toast: t => toast(t), today, addDays: (d, n) => addD(d, n),
  sheet: (html, onOk) => sheet(html, null, f => onOk(f)), brief: () => { const y = sys.state(); return y.briefDay === today() && y.brief ? y.brief : ""; }, coachGo: () => coach.go(), calOpen: d => cal.open(d), faDay: d => faDay(d), coachReply: (id, t) => coach.quick(id, t), agent: (t, calDay) => hasAi() ? (calDay === "chat" ? chat.send(t) : tell(t, calDay), true) : false });
// «مربی» tab (chat.js): the thread with «هوش لئون», same ops layer, an undo chip on every action
const chat = chatModule({ get S() { return S; }, run: async (t, history) => { const r = await agent.run(t, { history }); learn.add(r.learn, "chat"); return r; },
  msgTail: m => learn.tail(m), top: () => learn.card(), mic: { state: () => voice.state(), toggle: () => voice.chatMic() },
  save: () => save(), render: () => render(), toast: t => toast(t),
  attach: (f, hint) => files.read(f, hint),
  topics: { badge: k => insight.therapy(k) ? "حالت هم‌صحبت" : "", card: kind => helpCard(kind), sections: () => insight.sections(), parts: k => insight.parts(k), label: (k, id) => insight.label(k, id),
    ask: (k, id, q, history) => insight.therapy(k) ? talk(k, q, history) : askAi(q, { system: insight.SYS + "\n\nداده (فقط همین بخش):\n" + JSON.stringify({ امروز: today(), ...insight.data(k, id), آنچه_درباره‌ام_می‌دانی: learn.about(15) }).replace(/\d{4}-\d\d-\d\d/g, d => faDayJ(d)), history, maxTokens: 900, temperature: 0.2 }) }, told: r => { if (tab === "coach") return; say(r.ask || r.say); if (r.done && r.done.length) undoable(() => chat.undo(r.id), "برگشت"); } });
const learn = learnModule({ get S() { return S; }, save: () => save(), render: () => render(), toast: t => toast(t) });
const insight = insightModule({ get S() { return S; }, life: () => ov.life(Object.fromEntries(DK.map(k => [k, dimScore(S, k).final]))), rank: lv => rankOf(lv) });
// «هم‌صحبت» for ذهن/روان/معنا (therapist.js): safety check, then the talk on Opus; ops (task.add/task.repeat/note.add)
// only after «آره», applied through the agent's own ops and marked by: "therapist" (its homework)
const therapist = therapistModule({ about: () => learn.about(), get S() { return S; }, voiceNotes: () => voice.forCoach(), who: () => voice.who(), msgs: () => ((S.chat || {}).msgs || []).filter(m => m.fk && insight.therapy(m.fk)) });
async function talk(k, q, history) {
  const r = await therapist.talk(k, q, history), done = [], ids = new Set(S.quests.map(x => x.id));
  for (const o of r.ops) { const op = agent.ops[o.op]; const x = { ...o, dim: o.dim || k }; if (!op || op.check(x)) continue; try { done.push(op.apply(x)); } catch {} }
  for (const x of S.quests) if (!ids.has(x.id)) x.by = "therapist";
  if (done.length) { save(); push.soon(); }
  return { ...r, done };
}
const tel = t => esc(t).replace(/(۱۴۸۰|۱۲۳|۱۱۵)/g, n => `<a href="tel:${n.replace(/[۰-۹]/g, c => "۰۱۲۳۴۵۶۷۸۹".indexOf(c))}">${n}</a>`);
const helpCard = kind => { const L = CARD.split("\n"); if (kind === "abuse") { const i = L.findIndex(l => l.includes("۱۲۳")); if (i > 1) L.splice(1, 0, L.splice(i, 1)[0]); L.push("اگر در خطری، جای امن اولویت اوله."); } return `<div>${tel(L.join("\n"))}</div>`; };
const files = filesModule({ get S() { return S; }, get inbody() { return inbody; }, get routine() { return routine; }, save: () => save() });
// «تقویم» (calendar.js): the day on a 24-hour line, every block editable
const cal = calendarModule({
  get S() { return S; }, agenda: d => planner.agenda(d), routine, cv: k => cv(k), coachGo: () => coach.go(), save: () => save(), render: () => render(), toast: t => toast(t),
  sheet: (html, onOk) => sheet(html, null, f => onOk(f)), closeSheet: () => { $("#sheet").hidden = true; },
});
// stage 4: the coach's own runs (morning plan, night review, vision, weekly goals), each undoable (runs.js)
const runs = runsModule({ get S() { return S; }, coach, chat, sys, save: () => save(), render: () => render(),
  busy: () => chat.busy || !!document.getElementById("lock") || !!document.querySelector(".aiwait") });

// «چشم‌انداز مربی» (vision.js): goals at the current pace, the monthly InBody and the plans' last days ahead
const vision = visionModule({ get S() { return S; }, get routine() { return routine; }, get sys() { return sys; } });
const planner = plannerModule({
  get S() { return S; }, get vision() { return vision; }, get sys() { return sys; }, get push() { return push; }, get coach() { return coach; }, routine,
  save: () => save(), render: () => render(), toast: t => toast(t),
  sheet: (html, onOk) => sheet(html, null, f => onOk(f)), closeSheet: () => { $("#sheet").hidden = true; },
});
const ov = overviewModule({
  get S() { return S; }, get sys() { return sys; }, fa, esc, cv, DIMS, faDate, faDay, g2j, rank: rankOf, toast: t => toast(t),
  save: () => save(), render: () => render(), gain: (x, k) => gain(x, k), act: k => act(k), agenda: d => planner.agenda(d), plan: d => planner.sheetFor(d),
  sheet: (html, onOk) => sheet(html, null, f => onOk(f)),
});
// the glass dashboard skin (glass.js): home, «پیشرفت» and the dimension pages
const glass = glassModule({ get S() { return S; }, get sys() { return sys; }, ov, fa, esc, cv, DIMS, need, rank: rankOf, render: () => render(),
  get vision() { return vision; }, stepLi: (g, s) => stepLi(g)(s), stepsOf: g => stepsOf(g, true) });

// phone reminders through the Leon server (push.js)
const push = pushModule({ get S() { return S; }, get sys() { return sys; }, agenda: d => planner.agenda(d), save: () => save(), toast: t => toast(t), render: () => render(), DIMS });
// the iPhone app (../ios): Apple Health, the phone's calendar and local reminders (native.js); nothing in Safari
const native = nativeModule({ get S() { return S; }, health: ev => auto.ingest(ev), save: () => save(), render: () => render(), toast: t => toast(t), items: () => push.items() });

// sync between devices through the private data repo (sync.js)
const sync = syncModule({
  get S() { return S; },
  replace: x => { S = x; lastJ = JSON.stringify(syncBody(S)); prevS = JSON.parse(lastJ); localStorage.setItem(KEY, JSON.stringify(S)); render(); },
  appV: APP_V,
  stale: () => toast("نسخه‌ی تازه آمد؛ برنامه دوباره باز می‌شود"),
});

// goal steps that reached their number tick themselves (autogoal.js); points as for a hand tick
function goalsTick() {
  const L = autoGoals(S, { routine, sys }); if (!L.length) return;
  for (const { g, s } of L) gain(25, g.s);
  toast(L.length === 1 ? `قدم هدف خودش تیک خورد: «${L[0].s.t}»` : `${fa(L.length)} قدم هدف خودشان تیک خوردند`);
}
// missed steps of today get a new time (planner.reflow), and «روتین من» is read again; on open, on return and every 10 minutes
function keepUp() {
  try { const m = planner.reflow(); if (m.length) { save(); render(); push.soon && push.soon(); toast(m.length === 1 ? `«${m[0].t}» عقب افتاد؛ مربی ساعت ${m[0].time.replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c])} گذاشت` : `${fa(m.length)} کار عقب افتاده ساعت تازه گرفتند`); } } catch {}
  routine.refresh(); auto.pull(); native.ask();
  (sync.status().on ? sync.run() : Promise.resolve()).then(() => runs.tick()).catch(() => {}); // pull first, so two devices don't both run a job
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) keepUp(); });
setInterval(() => { if (!document.hidden) keepUp(); }, 10 * 60e3);

// home: the morning talk with the coach after waking, and tomorrow's plan in the evening
function dayCards() {
  const t = today(), A = planner.agenda(t), m = A.find(x => x.src === "m"), e = A.find(x => x.src === "e"), now = new Date(), nm = now.getHours() * 60 + now.getMinutes();
  const toMin = x => { const [h, mm] = x.split(":").map(Number); return h * 60 + mm; };
  let h = "";
  if (m && !m.ok && !hasAi() && nm >= toMin(m.time) - 15 && now.getHours() < 14) h += `<section class="card inv daycard"><small>صبح بخیر</small><b>اول با مربی: برنامه‌ی امروز را بچینیم</b><p>کارها و بیرون رفتن‌هایی که دیشب وارد کردی، باشگاه و وعده‌ها همه پیش مربی می‌رود.</p><div class="two"><button class="btn" data-coach="go">برو پیش مربی</button><button class="btn ghost" data-coach="paste">وارد کن</button></div></section>`;
  if (e && !e.ok && nm >= toMin(e.time) - 120) h += `<section class="card daycard"><small>قبل از خواب</small><b>برنامه‌ی کاری و بیرون رفتن‌های فردا</b><p>با ساعت واردشان کن تا مربی فردا را دورشان بچیند.</p><button class="btn wide" data-cev="${addD(t, 1)}">وارد کردن برنامه‌ی فردا</button></section>`;
  return h;
}

function render() {
  goalsTick();
  { const w = PARTS.body.find(p => p.id === "body.water"); if (w) w.target = (S.body && S.body.waterGoal) || 8; } // the water goal from «روتین من»
  rollDay(); snapshot(S, DK); sys.refresh(); save();
  if (assessOn + tab + dim + sub === lastTab) $("#app").classList.remove("enter"); // a plain refresh of the same page does not replay the entrance
  $("#app").innerHTML = assessOn ? assess.page() : tab === "home" ? ov.brand() + homeTop(glass.home(ov.page())) : tab === "today" ? `<h1 class="ptitle">کارهای امروز</h1><p class="psub">مأموریت‌های سیستم و کارهای خودت؛ تیک بزن تا امتیاز بگیری.</p>` + sys.panel(DIMS, cv) + quests()
    : tab === "dims" ? (dim ? (sub ? askBtn(dim, sub) + (sub === "routine" ? routine.page() : sub === "inbody" ? inbody.page() : parts.has(sub) ? parts.page(dim, sub) : (sub === "diet" || sub === "workout") && routine.has(sub) && !routine.classic() ? routine.page(sub) : body.page(sub)) : dimPage(dim)) : progressPage()) : tab === "goals" ? glass.goals() : tab === "cal" ? voice.calCard(cal.day()) + cal.page() : tab === "coach" ? (hasAi() ? (learn.checkIn(o => chat.post(o)), chat.page()) : noKey()) : me();
  document.body.classList.toggle("ai", hasAi()); // with a key the copy-paste buttons hide (chat.css)
  if (tab === "coach") chat.down();
  document.querySelectorAll("#tabs button").forEach(b => { b.classList.toggle("on", b.dataset.tab === tab); b.toggleAttribute("aria-current", b.dataset.tab === tab); });
  const view = assessOn + tab + dim + sub; if (view !== lastTab) { lastTab = view;
    const dir = tab !== lastTabName ? Math.sign(ORDER.indexOf(tab) - ORDER.indexOf(lastTabName)) : (dim || sub || assessOn ? 1 : -1); lastTabName = tab;
    enter($("#app"), dir); }
  push.soon(); native.soon();
}

// ---------------- sheets (add a quest / a goal) ----------------
function sheet(html, k0, onOk) {
  const el = $("#sheet"); el.innerHTML = `<form class="in">${html}<div class="row"><button class="btn">ثبت</button><button type="button" class="btn ghost" data-x>انصراف</button></div></form>`; el.hidden = false;
  let st = k0 || "body";
  el.querySelectorAll(".seg button").forEach(b => { b.classList.toggle("on", b.dataset.s === st); b.onclick = () => { st = b.dataset.s; el.querySelectorAll(".seg button").forEach(x => x.classList.toggle("on", x === b)); }; });
  el.querySelector("[data-x]").onclick = () => el.hidden = true;
  el.onclick = e => { if (e.target === el) el.hidden = true; };
  el.querySelector("form").onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); if (onOk(f, st) !== false) { el.hidden = true; save(); render(); } };
  el.querySelector("input")?.focus();
}
const seg = `<label>بُعد</label><div class="seg">${DK.map(k => `<button type="button" data-s="${k}" style="--c:${cv(k)}">${DIMS[k][0].split(" ")[0]}</button>`).join("")}</div>`;

document.addEventListener("click", e => {
  const qe = e.target.closest("[data-qe]");
  if (qe) { const q = S.quests.find(x => x.id === qe.dataset.qe); if (q) sheet(qForm(q), q.s, (f, s) => { qRead(f, s, q); }); return; }
  const qd = e.target.closest("[data-qdel]");
  if (qd) { if (confirm("این کار حذف شود؟")) { S.quests = S.quests.filter(x => x.id !== qd.dataset.qdel); S.done = S.done.filter(x => x !== qd.dataset.qdel); $("#sheet").hidden = true; save(); render(); } return; }
  if (push.click(e.target)) return;
  if (planner.click(e.target)) return;
  if (cal.click(e.target)) return;
  if (routine.click(e.target)) return;
  if (inbody.click(e.target)) return;
  if (voice.click(e.target)) return;
  if (auto.click(e.target)) return;
  if (ov.click(e.target)) return;
  if (sys.click(e.target)) return;
  if (assessOn && assess.click(e.target)) return;
  const go = e.target.closest("[data-go]");
  if (go) { const [k, sb] = go.dataset.go.split(":"); tab = "dims"; dim = k; sub = sb || null; assessOn = false; if (sb === "diet" || sb === "workout") routine.plans(); render(); top(); return; }
  const g = e.target.closest("[data-sub],[data-act=back-dim]");
  if (g) { sub = g.dataset.sub || null; render(); top(); return; }
  const pp = e.target.closest("[data-p]");
  if (pp && parts.click(pp)) return;
  const b = e.target.closest("[data-sub],[data-tick],[data-wday],[data-new],[data-edit],[data-delplan],[data-q5],[data-act=back-body],[data-act=ics-sleep]");
  if (b && body.click(b)) return;
  if (learn.click(e.target)) return;
  const ak = e.target.closest("[data-ask]");
  if (ak) { const [k, id] = ak.dataset.ask.split("|"); chat.focus(k, id || "*"); tab = "coach"; dim = null; sub = null; render(); top(); return; }
  const t = e.target.closest("[data-tab],[data-dim],[data-score],[data-del],[data-q],[data-g][data-s],[data-act]"); if (!t) return;
  if (t.dataset.tab) { tab = t.dataset.tab; dim = null; sub = null; assessOn = false; if (tab === "cal") cal.open(); render(); top(); if (tab === "cal") setTimeout(cal.scrollIn, 30); return; }
  if (t.dataset.dim) { tab = "dims"; dim = t.dataset.dim; sub = null; render(); top(); return; }
  if (t.dataset.score) { const L = S.scores[dim], v = +t.dataset.score, d = today();
    if (L.length && L[L.length - 1][0] === d) L[L.length - 1][1] = v; else { L.push([d, v]); gain(10, null); }
    save(); render(); toast(DIMS[dim][0] + ": " + fa(v) + " از ۱۰"); return; }
  if (t.dataset.del) { const k = t.dataset.k; S.notes[k] = S.notes[k].filter(n => n.id !== t.dataset.del); save(); render(); return; }
  if (t.dataset.q) { const id = t.dataset.q, q = S.quests.find(x => x.id === id), i = S.done.indexOf(id);
    if (i < 0) { S.done.push(id); navigator.vibrate?.(10); gain(q.xp, q.s); if (todayQ().every(x => S.done.includes(x.id))) { S.missed = 0; S.best = Math.max(S.best, S.streak + 1); } } else { S.done.splice(i, 1); gain(-q.xp, q.s); }
    save(); render(); return; }
  if (t.dataset.g && t.dataset.s) { const g = S.goals.find(x => x.id === t.dataset.g), s = g.steps.find(x => x.id === t.dataset.s); s.ok = !s.ok; if (!s.ok && s.check) s.manual = true; if (s.ok) s.manual = false; gain(s.ok ? 25 : -25, g.s);
    if (s.ok && g.steps.every(x => x.ok)) { gain(100, g.s); toast("هدف کامل شد: ۱۰۰+ امتیاز"); } save(); render(); return; }
  const a = t.dataset.act;
  if (a === "back") { dim = null; render(); top(); }
  if (a === "newq") sheet(qForm(null), t.dataset.k, (f, s) => { S.quests.push(qRead(f, s, { id: uid() })); });
  if (a === "newg") sheet(`<h3>هدف تازه</h3><label>هدف</label><input name="t" required autocomplete="off">${seg}<label>مدت (روز)</label><input name="days" inputmode="numeric" value="30">`, null,
    (f, s) => { const n = Math.max(1, Math.min(365, +String(f.get("days")).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)) || 30)), end = addD(today(), n);
      S.goals.push({ id: uid(), t: f.get("t").trim(), s, start: today(), end, days: n, when: faFullJ(end), steps: [] }); });
  if (a === "weights") { const k = t.dataset.k, P = dimScore(S, k).parts;
    sheet(`<h3>وزن بخش‌های ${DIMS[k][0]}</h3><p class="hint">۰ یعنی این بخش در نمره حساب نشود.</p>${P.map(x => `<label>${esc(x.name)}</label><select name="w_${x.id}">${[0, 1, 2, 3].map(v => `<option value="${v}"${x.w === v ? " selected" : ""}>${fa(v)}</option>`).join("")}</select>`).join("")}`, null,
      f => { S.weights = S.weights || {}; for (const x of P) { const v = +f.get("w_" + x.id); if (v === 1) delete S.weights[x.id]; else S.weights[x.id] = v; } }); }
  if (a === "catw") ov.weights();
  if (a === "assess") { assessOn = true; assess.start(0); render(); top(); }
  if (a === "assessres") { assessOn = true; assess.showResult(); render(); top(); }
  // v73: our own server instead of a GitHub key; username + password once per device (sync.js login)
  if (a === "syncon") {
    const form = (first, u = "") => sheet(`<h3>${first ? "ساختن حساب سرور" : "ورود به سرور"}</h3><p class="hint">${first ? "اولین بار است: نام کاربری و رمزی بگذار که یادت بماند. دستگاه‌های دیگر با همین وارد می‌شوند." : "یک بار در هر دستگاه. رمز روی دستگاه نمی‌ماند؛ فقط یک کلید ورود برای همین دستگاه."}</p>
      <label>نام کاربری</label><input name="u" dir="ltr" autocomplete="username" autocapitalize="off" value="${esc(u)}">
      <label>رمز</label><input name="p" type="password" dir="ltr" autocomplete="${first ? "new-password" : "current-password"}">
      ${first ? `<label>تکرار رمز</label><input name="p2" type="password" dir="ltr" autocomplete="new-password">` : ""}`, null, f => {
      const u2 = f.get("u"), wait = thinking("در حال ورود…");
      sync.login(u2, f.get("p"), first ? f.get("p2") : undefined).then(e => { wait();
        if (e === "first") return form(true, u2);
        toast(e || "این دستگاه وارد شد و همگام است"); render(); }); });
    form(false);
  }
  if (a === "syncnow") sync.run().then(() => { render(); toast(sync.status().err || "همگام شد"); });
  if (a === "syncoff" && confirm("همگام‌سازی در این دستگاه قطع شود؟ اطلاعات روی دستگاه می‌ماند.")) { sync.disconnect(); render(); }
  if (a === "backup") { const code = "GL1:" + btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    navigator.clipboard.writeText(code).then(() => toast("کد پشتیبان کپی شد؛ جایی امن نگهش دار"), () => sheet(`<h3>کد پشتیبان</h3><textarea rows="8" readonly>${code}</textarea>`, null, () => {})); }
  if (a === "catchup") { catchUp(addD(today(), -1)); return; }
  if (a === "pinchange") { lock.change(); return; }
  if (a === "lock") { lock.lockNow(); return; }
  if (a === "aitest") { const v = ($("#aikey") || {}).value; if (v && v.trim()) { setAiKey(v); $("#aikey").value = ""; }
    if (!hasAi()) { toast("اول کلید آروان را بگذار"); return; } toast("در حال امتحان…");
    askAi("فقط بنویس: سلام", { maxTokens: 20 }).then(() => { toast("کلید کار می‌کند ✓ (" + MODELS.fast + ")"); render(); }).catch(e => toast(e.say || "کار نکرد")); return; }
  if (a === "aioff") { setAiKey(""); render(); toast("کلید پاک شد؛ مربی برگشت به کپی و paste"); return; }
  if (a === "faceid") { lock.face() ? lock.disableFace() : lock.enableFace(); return; }
  if (a === "restore") sheet(`<h3>وارد کردن کد پشتیبان</h3><p class="hint">همه‌ی داده‌های این دستگاه با کد عوض می‌شود.</p><textarea name="c" rows="6" dir="ltr"></textarea>`, null, f => {
    try { const v = String(f.get("c") || "").trim().replace(/^GL1:/, ""); const x = JSON.parse(decodeURIComponent(escape(atob(v)))); if (!x || !x.parts && !x.quests) throw 0; S = x; save(); toast("داده‌ها وارد شد"); } catch { toast("کد درست نیست"); return false; } });
  if (a === "reset" && confirm("همه‌چیز پاک شود و از صفر شروع کنی؟")) { const k = S.pushKey, lk = S.lock; S = fresh(); if (k) S.pushKey = k; if (lk) S.lock = lk; save(); render(); }
});
document.addEventListener("submit", e => {
  if (e.target.dataset.pf) { e.preventDefault(); parts.submit(e.target); return; }
  if (e.target.classList.contains("night")) { e.preventDefault(); body.submit(e.target); return; }
  const f = e.target.closest(".addstep,.addnote"); if (!f) return; e.preventDefault(); const v = f.t.value.trim(); if (!v) return;
  if (f.classList.contains("addnote")) { S.notes[f.dataset.k].push({ id: uid(), day: today(), t: v }); gain(5, f.dataset.k); }
  else { const g = S.goals.find(g => g.id === f.dataset.g); g.steps.push({ id: uid(), t: v, ok: false, ...(g.end ? { due: g.end } : {}) }); }
  save(); render();
});
document.addEventListener("input", e => { if (assess.input(e)) return; parts.input(e); });
document.addEventListener("change", e => {
  const jp = e.target.closest(".jpick"); if (jp && !/_d$/.test(e.target.name)) jRelabel(jp);
  if (e.target.name === "rep") { const b = e.target.form.querySelector(".qdate"); if (b) b.hidden = e.target.value !== "o"; }
  if (push.change(e)) return;
  if (auto.change(e.target)) return;
  body.change(e); parts.change(e); if (e.target.id === "nm") { S.name = e.target.value.trim() || "لئون"; save(); } if (e.target.id === "whoami") { (S.voice || (S.voice = { notes: [] })).who = e.target.value.trim().slice(0, 20000); save(); toast("مربی حالا تو را بهتر می‌شناسد"); } });
render();

// a one-time import of data the owner gave in chat (app/start.json, not in git): items are added once, by title
async function seed() {
  let X = hashSeed(); if (!X) try { const r = await fetch("start.json", { cache: "no-store" }); if (!r.ok) return; X = await r.json(); } catch { return; }
  S.seeded = S.seeded || []; let n = 0;
  for (const x of [].concat(X)) { if (S.seeded.includes(x.id)) continue; n++;
  S.parts = S.parts || {};
  for (const [id, v] of Object.entries(x.parts)) { const d = S.parts[id] || (S.parts[id] = {});
    for (const [f, val] of Object.entries(v)) {
      if (Array.isArray(val)) { d[f] = d[f] || []; for (const it of val) if (!d[f].some(y => (y.t || y.name) === (it.t || it.name))) d[f].push({ id: uid(), ...it }); }
      else if (val && typeof val === "object") d[f] = { ...(d[f] || {}), ...val };
      else d[f] = val; } }
  S.seeded.push(x.id); }
  if (n) { save(); render(); toast("اطلاعات تازه وارد شد"); }
}
// a link that carries the start data to another device: #seed=<base64 of the same list as start.json>
function hashSeed() {
  if (!location.hash.startsWith("#seed=")) return null;
  try { const v = decodeURIComponent(escape(atob(location.hash.slice(6).replace(/-/g, "+").replace(/_/g, "/")))); history.replaceState(null, "", location.pathname); return JSON.parse(v); } catch { return null; }
}
// «ورود» (lock.js): the six-digit door in front of everything
const lock = lockModule({ get S() { return S; }, save: () => save(), toast: t => toast(t), opened: () => { lastTab = ""; render(); inbody.importHash(); keepUp(); } });
lock.gate(); if (!document.getElementById("lock")) inbody.importHash();
seed().then(() => sync.start());
pullToRefresh(document.scrollingElement, $("#app"), async () => { if (sync.status().on) await sync.run(); lastTab = ""; render(); });
// local tests only (headless checks on 127.0.0.1 / localhost): a handle on the modules; never on the live site
if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname)) window.__gl = { get S() { return S; }, set S(x) { S = x; }, coach, runs, native, agent, tell, sync, chat, voice, planner, routine, auto, sys, save: () => save(), render: () => render(), get tab() { return tab; }, set tab(x) { tab = x; render(); } };
