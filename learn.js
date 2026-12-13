// «چیزهایی که درباره‌ات فهمیدم» (owner 2026-12-14, through LEON CODER): what «هوش لئون» picks up about the owner from what he
// says (the runner's «learn» lines: chat, «بگو»), kept as short dated lines with their source. Not a full profile: it keeps
// discovering him. He can edit or delete any line in «مربی»; every few days the chat checks one line with him («درسته؟»).
// whoAmI stays the short base; this list goes into each call trimmed (about()). Data: S.learn = [{id, t, day, src, ok?}].
import { today, addDays, faDay } from "./jdate.js?v=73";

const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = s => String(s || "").replace(/[‌\s.،,!؟?«»"]+/g, " ").trim().toLowerCase();
const SRC = { chat: "گفتگو", voice: "بگو", therapy: "هم‌صحبت", check: "تأیید خودت", hand: "خودت" };
const MAX = 80, EVERY = 3; // keep at most 80 lines; check one every 3 days

export function learnModule(ctx) {
  const L = () => ctx.S.learn || (ctx.S.learn = []);
  function add(lines, src = "chat") {
    let n = 0;
    for (const t of [].concat(lines || [])) { const x = String(t || "").trim().slice(0, 160); if (x.length < 4) continue;
      const k = norm(x); if (L().some(o => norm(o.t) === k || (k.length > 12 && (norm(o.t).includes(k) || k.includes(norm(o.t)))))) continue;
      L().push({ id: uid(), t: x, day: today(), src }); n++; }
    if (L().length > MAX) ctx.S.learn = L().slice(-MAX);
    return n;
  }
  // for the calls: the newest first, confirmed ones kept, at most n lines
  const about = (n = 25) => L().slice().sort((a, b) => (b.ok ? 1 : 0) - (a.ok ? 1 : 0) || b.day.localeCompare(a.day)).slice(0, n).map(o => o.t);
  // the line to check with him, if one is due (oldest unconfirmed, at most every EVERY days)
  function due() {
    const last = ctx.S.learnAsk || ""; if (last && last > addDays(today(), -EVERY)) return null;
    return L().filter(o => !o.ok && o.day < today()).sort((a, b) => a.day.localeCompare(b.day))[0] || null;
  }
  // in the chat thread: «درسته؟» with three chips (chat.js msgTail)
  function checkIn(push) {
    const o = due(); if (!o) return false;
    ctx.S.learnAsk = today(); push({ t: `یه چیزی که درباره‌ات فهمیدم: «${o.t}». درسته؟`, lk: o.id }); return true;
  }
  const tail = m => { if (!m.lk) return ""; const o = L().find(x => x.id === m.lk); if (!o) return `<em>پاک شد</em>`; if (o.ok) return `<em>✓ ثبت شد</em>`;
    return `<div class="lkrow"><button class="chip" data-lk="ok" data-id="${o.id}">درسته</button><button class="chip" data-lk="edit" data-id="${o.id}">اصلاحش کن</button><button class="chip" data-lk="del" data-id="${o.id}">پاکش کن</button></div>`; };
  function card() {
    const A = L().slice().reverse(); if (!A.length) return "";
    return `<details class="card chlearn"><summary><b>چیزهایی که درباره‌ات فهمیدم</b><small>${A.length.toLocaleString("fa-IR")} مورد</small></summary>
      <p class="hint">از حرف‌هایت یاد گرفتم؛ هر کدام اشتباه است اصلاح یا پاکش کن.</p><ul>${A.map(o => `<li><span>${esc(o.t)}<small>${faDay(o.day)} · ${SRC[o.src] || o.src}${o.ok ? " · ✓" : ""}</small></span><button data-lk="edit" data-id="${o.id}" aria-label="اصلاح">✎</button><button data-lk="del" data-id="${o.id}" aria-label="پاک">×</button></li>`).join("")}</ul></details>`;
  }
  function click(t) {
    const b = t.closest("[data-lk]"); if (!b) return false;
    const o = L().find(x => x.id === b.dataset.id), a = b.dataset.lk; if (!o) return true;
    if (a === "ok") { o.ok = today(); ctx.toast("ثبت شد"); }
    else if (a === "del") { ctx.S.learn = L().filter(x => x !== o); ctx.toast("پاک شد"); }
    else if (a === "edit") { const v = prompt("اصلاحش کن:", o.t); if (v === null) return true; const x = v.trim(); if (!x) ctx.S.learn = L().filter(y => y !== o); else { o.t = x.slice(0, 160); o.ok = today(); o.src = o.src || "hand"; } }
    ctx.save(); ctx.render(); return true;
  }
  return { add, about, due, checkIn, tail, card, click, list: L };
}
