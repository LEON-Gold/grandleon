// «هوش لئون» chat tab, generic: a thread (kept in the synced state, last 200), a box with mic and send, «امروز چه کردم» on
// top with an undo chip on every action. The app gives: S (state holder), run(text, history) → {say, ask, done, ops},
// mic {state(), toggle()}, save/render/toast. Undo diffs stay on this device only (localStorage), never in sync.
import { diff, revert } from "./undo.js?v=63";

const UK = "grandleon.undo", KEEP = 200, SEND = 20;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fa = s => String(s).replace(/\d/g, c => "۰۱۲۳۴۵۶۷۸۹"[c]);
const hm = ts => { const d = new Date(ts); return fa(String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")); };
const dayOf = ts => { const d = new Date(ts); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const uid = () => Math.random().toString(36).slice(2, 10);
const loadU = () => { try { return JSON.parse(localStorage.getItem(UK) || "{}"); } catch { return {}; } };
const saveU = u => { try { const k = Object.keys(u); for (const x of k.slice(0, -40)) delete u[x]; localStorage.setItem(UK, JSON.stringify(u)); } catch {} };

export function chatModule(ctx) {
  const C = () => ctx.S.chat || (ctx.S.chat = { msgs: [] });
  let busy = false, draft = "";

  // keep one AI action: a line in the thread, its diff on this device; used by the chat and by auto-runs (by: "auto")
  function keep(before, r, by = "chat") {
    const strip = o => { const { chat, ...x } = o; return x; }; /* the thread itself is never part of an undo */
    const id = uid(), d = r.done && r.done.length ? diff(strip(before), strip(JSON.parse(JSON.stringify(ctx.S)))) : [];
    C().msgs.push({ id, by: "ai", ts: Date.now(), t: (r.done && r.done.length ? r.say : r.ask || r.say || "").slice(0, 600), did: (r.done || []).slice(0, 12), ops: (r.ops || []).slice(0, 12), ask: r.ask && !(r.done || []).length ? 1 : 0, src: by });
    if (d.length) { const u = loadU(); u[id] = d; saveU(u); }
    C().msgs = C().msgs.slice(-KEEP); return id;
  }
  function history() {
    return C().msgs.slice(-SEND).map(m => m.by === "me" ? { role: "user", content: m.t } : { role: "assistant", content: JSON.stringify({ ops: m.ops || [], say: m.ask ? "" : m.t, ask: m.ask ? m.t : "" }) });
  }
  async function send(text) {
    text = String(text || "").trim(); if (!text || busy) return;
    const hist = history();
    C().msgs.push({ id: uid(), by: "me", ts: Date.now(), t: text.slice(0, 2000) }); busy = true; draft = ""; ctx.save(); ctx.render(); down();
    const before = JSON.parse(JSON.stringify(ctx.S)); let r;
    try { r = await ctx.run(text, hist); }
    catch (e) { r = { say: e.say || "هوش لئون الان جواب نداد؛ دوباره بفرست", done: [], ops: [] }; }
    busy = false; keep(before, r); ctx.save(); ctx.render(); down();
  }
  function undo(id) {
    const u = loadU(), d = u[id], m = C().msgs.find(x => x.id === id); if (!d || !m) return;
    const r = revert(ctx.S, d); delete u[id]; saveU(u); m.undone = 1;
    ctx.save(); ctx.render(); ctx.toast(r.conflicts && !r.ok ? "بعدش عوض شده؛ دستی درستش کن" : r.conflicts ? "برگشت؛ جاهایی که بعداً عوض کردی ماند" : "برگشت");
  }
  const canUndo = id => !!loadU()[id];
  const down = () => requestAnimationFrame(() => { const el = document.getElementById("chlog"); if (el) window.scrollTo({ top: document.documentElement.scrollHeight }); });

  // «امروز چه کردم»: today's actions by the AI (chat and auto-runs), each with undo
  function todayCard() {
    const t = dayOf(Date.now()), all = C().msgs.filter(m => m.by === "ai" && m.did && m.did.length && dayOf(m.ts) === t), L = all.slice(-3);
    if (!L.length) return "";
    return `<section class="card chday"><small>امروز چه کردم</small><ul>${L.map(m => m.did.map((x, i) => `<li${m.undone ? ' class="off"' : ""}><time>${hm(m.ts)}</time><span>${esc(x)}</span>${i === 0 && !m.undone && canUndo(m.id) ? `<button class="chip" data-ch="undo" data-id="${m.id}">برگردان</button>` : i === 0 && m.undone ? `<em>برگشت</em>` : ""}</li>`).join("")).join("")}</ul>${all.length > 3 ? `<p class="more">و ${fa(all.length - 3)} کار دیگر؛ در گفتگو پایین‌تر</p>` : ""}</section>`;
  }
  function page() {
    const M = C().msgs, mic = ctx.mic.state();
    const log = M.length ? M.map(m => `<div class="cm ${m.by === "me" ? "me" : "ai"}${m.undone ? " off" : ""}"><p>${esc(m.t)}</p>${m.by === "ai" && m.did && m.did.length > 1 ? `<ul>${m.did.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<footer><time>${hm(m.ts)}</time>${m.by === "ai" && m.did && m.did.length && !m.undone && canUndo(m.id) ? `<button class="chip" data-ch="undo" data-id="${m.id}">برگردان</button>` : m.undone ? "<em>برگشت</em>" : ""}</footer></div>`).join("")
      : `<div class="chempty"><b>هر چه می‌خواهی بگو</b><p>«فردا ساعت ۵ دندان‌پزشکی»، «پنجاه تومن بنزین زدم»، «هدف وزنم را دو ماهه کن»؛ خودم در جای درستش می‌گذارم.</p></div>`;
    return `<h1 class="ptitle">مربی</h1>${todayCard()}<section class="card chbox"><div class="chlog" id="chlog">${log}${busy ? `<div class="cm ai wait"><p><i></i><i></i><i></i></p></div>` : ""}</div>
      ${mic.on ? `<div class="chlive" id="vlive">${esc(mic.live) || mic.label}</div>` : ""}
      <form class="chin" data-ch="form"><button type="button" class="chmic${mic.on ? " on" : ""}" data-ch="mic" aria-label="${mic.on ? "تمام" : "حرف بزن"}"${mic.wait ? " disabled" : ""}><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
        <textarea name="t" rows="1" dir="auto" placeholder="بنویس یا بگو…" enterkeyhint="send">${esc(draft)}</textarea>
        <button class="chsend" aria-label="بفرست"${busy ? " disabled" : ""}><svg viewBox="0 0 24 24"><path d="M19 12H6M11 6l-6 6 6 6"/></svg></button></form></section>`;
  }
  // wiring: one listener on the document, after each render the log scrolls to the end
  function bind() {
    document.addEventListener("click", e => { const b = e.target.closest("[data-ch]"); if (!b || b.tagName === "FORM") return;
      if (b.dataset.ch === "undo") undo(b.dataset.id); else if (b.dataset.ch === "mic") { keepDraft(); ctx.mic.toggle(); } });
    document.addEventListener("submit", e => { const f = e.target.closest("form[data-ch=form]"); if (!f) return; e.preventDefault(); send(f.t.value); });
    document.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && e.target.matches("form[data-ch=form] textarea") && !e.isComposing) { e.preventDefault(); send(e.target.value); } });
    document.addEventListener("input", e => { if (e.target.matches("form[data-ch=form] textarea")) { draft = e.target.value; e.target.style.height = "auto"; e.target.style.height = Math.min(140, e.target.scrollHeight) + "px"; } });
  }
  const keepDraft = () => { const a = document.querySelector("form[data-ch=form] textarea"); if (a) draft = a.value; };
  bind();
  return { page, send, keep, undo, todayCard, down, get busy() { return busy; } };
}
