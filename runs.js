// Stage 4 of «هوش لئون» (LEON CODER 2026-12-13): the coach works by itself, no tap.
//   vision   «چشم‌انداز» rebuilt when missing or 6+ days old, on the first open of the day (so it opens ready)   Opus
//   morning  today's quests and plan, once after waking (the owner's wake time), if he hasn't asked himself    Opus
//   goals    «اهداف» refreshed once a week                                                                   Opus
//   evening  the night review, once from 21:00; one-off tasks of today not done move to tomorrow (no AI)       DeepSeek
// At most 4 calls a day. Every job is kept like a chat action (chat.keep, by "auto"): a line in «مربی» and on home
// («مربی امروز این کارها را کرد»), each with «برگردان». Nothing here moves money, sends anything or hard-deletes.
import { today, addDays, daysBetween } from "./jdate.js?v=71";
import { hasAi } from "./ai.js?v=71";

const CAP = 4;
const LABEL = { vision: "چشم‌انداز را تازه کرد", morning: "مأموریت‌ها و برنامه‌ی امروز را چید", goals: "هدف‌ها را تازه کرد", evening: "روزت را مرور کرد" };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const hm = ts => new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
const toMin = x => { const m = /^(\d{1,2}):(\d{2})/.exec(x || ""); return m ? +m[1] * 60 + +m[2] : null; };

export function runsModule(ctx) {
  // ctx: { S (getter), coach, chat, sys, save, render, busy() (another AI call or the lock is open → wait) }
  const R = () => { const s = ctx.S, t = today(); const r = s.runs || (s.runs = { day: t, calls: 0, last: {} }); if (r.day !== t) { r.day = t; r.calls = 0; } return r; };
  let running = false;

  function due(now = new Date()) {
    const s = ctx.S, r = R(), t = today(), L = r.last || {}, nm = now.getHours() * 60 + now.getMinutes();
    const wake = toMin(s.body && s.body.sleep && s.body.sleep.wake) ?? 6 * 60, y = ctx.sys.state();
    const out = [];
    if (L.vision !== t && (!s.outlook || !s.outlook.day || daysBetween(s.outlook.day, t) >= 6)) out.push("vision");
    if (L.morning !== t && y.ai !== t && nm >= wake && now.getHours() < 17) out.push("morning");
    if (s.goals && (!L.goals || daysBetween(L.goals, t) >= 7) && L.goalsTry !== t) out.push("goals");
    if (L.evening !== t && now.getHours() >= 21) out.push("evening");
    return out;
  }

  // the night: today's one-off tasks not done go to tomorrow (without this the new day would drop them)
  function carry() {
    const s = ctx.S, t = today(), n = addDays(t, 1), moved = [];
    for (const q of s.quests || []) if (q.date === t && !(s.done || []).includes(q.id)) { q.date = n; moved.push(q.t); }
    return moved;
  }

  async function job(k) {
    const r = R(), before = JSON.parse(JSON.stringify(ctx.S));
    r.last = r.last || {}; if (k === "goals") r.last.goalsTry = today(); else r.last[k] = today(); // tried today: never twice, even if it fails
    r.calls++; ctx.save();
    let o = null, err = "";
    try { o = await ctx.coach.auto(k); } catch (e) { err = e.say || e.message || "خطا"; }
    if (k === "goals" && o) ctx.S.runs.last.goals = today();
    const moved = k === "evening" ? carry() : [];
    const did = [];
    if (o) {
      did.push(LABEL[k]);
      if (k === "morning" && o.quests && o.quests.length) did.push(`${o.quests.length.toLocaleString("fa-IR")} مأموریت`);
      if (k === "goals" && o.goals && o.goals.length) did.push(`${o.goals.length.toLocaleString("fa-IR")} هدف`);
    }
    if (moved.length) did.push(`${moved.length.toLocaleString("fa-IR")} کار انجام‌نشده رفت به فردا: ${moved.slice(0, 3).join("، ")}`);
    if (!did.length) { ctx.save(); return { k, err }; }
    const say = (o && (o.brief || o.review || o.outlook) ? String(o.brief || o.review || o.outlook) : did[0]).slice(0, 600);
    const id = ctx.chat.keep(before, { say, done: did, ops: [] }, "auto");
    ctx.save(); return { k, id, err };
  }

  // run whatever is due, one after another, within the day's cap
  async function tick(now) {
    if (running || !hasAi() || !navigator.onLine || document.hidden || (ctx.busy && ctx.busy())) return [];
    running = true; const done = [];
    try {
      for (const k of due(now)) {
        if (R().calls >= CAP) break;
        if (ctx.busy && ctx.busy()) break;
        done.push(await job(k));
      }
    } finally { running = false; }
    if (done.length) ctx.render();
    return done;
  }

  // home: «مربی امروز این کارها را کرد», each with «برگردان» (the chat's own undo, data-ch="undo")
  function card() {
    const M = ((ctx.S.chat || {}).msgs || []).filter(m => m.src === "auto" && m.did && m.did.length && new Date(m.ts).toDateString() === new Date().toDateString());
    if (!M.length) return "";
    return `<section class="card chday runs"><small>مربی امروز این کارها را کرد</small><ul>${M.map(m => `<li${m.undone ? ' class="off"' : ""}><time>${hm(m.ts)}</time><span>${esc(m.did.join(" · "))}</span>${m.undone ? "<em>برگشت</em>" : ctx.chat.canUndo && !ctx.chat.canUndo(m.id) ? "" : `<button class="chip" data-ch="undo" data-id="${m.id}">برگردان</button>`}</li>`).join("")}</ul></section>`;
  }

  return { tick, due, card, carry };
}
