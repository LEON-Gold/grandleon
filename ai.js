// The coach's brain, called straight from the browser: ArvanCloud AI (OpenAI-style Chat Completions; CORS allows any
// origin + Authorization). Same Arvan details as jarvis/server/arvan.mjs + MODELS.md (measured 2026-12-12):
//   DeepSeek-V4-Flash: fast (~4 s), good Persian, right JSON → everyday calls.
//   Claude-Opus-5.5: better for the big jobs (plan, goals, vision); its Arvan route sometimes hangs → 60 s, then DeepSeek.
// The key: pasted once in «تنظیمات», kept ONLY in localStorage["grandleon.ai"] on this device: never in S, so never
// synced, exported, backed up or in git. No key → the coach keeps the copy-paste way.
const URL = "https://api.arvancloudai.ir/v1/chat/completions", K = "grandleon.ai";
export const MODELS = { fast: "DeepSeek-V4-Flash", big: "Claude-Opus-5.5" };
// DeepSeek-V4-Flash reasons by default: on the full coach message it spent all 4000 tokens thinking and answered nothing
// (31 s). reasoning_effort "none" → 0 reasoning tokens, the same JSON, 11 s (measured 2026-12-13).
const EXTRA = { [MODELS.fast]: { reasoning_effort: "none" } };
const SYS = "فقط با خط فارسی بنویس (جز id ها و کلیدهای json). فکرها یا اصلاح‌هایت را ننویس؛ فقط جواب نهایی را.";

export const aiKey = () => (localStorage.getItem(K) || "").trim();
export const hasAi = () => /^[^\s]{16,}$/.test(aiKey()) && !/^https?:/i.test(aiKey());
export function setAiKey(v) { v = String(v || "").trim(); if (v) localStorage.setItem(K, v); else localStorage.removeItem(K); }

async function once(model, prompt, ms, maxTokens, o = {}) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(URL, { method: "POST", signal: ac.signal, headers: { "Content-Type": "application/json", Authorization: "Bearer " + aiKey() },
      body: JSON.stringify({ model, max_tokens: maxTokens, ...(EXTRA[model] || {}), ...(o.temperature != null ? { temperature: o.temperature } : {}),
        messages: [{ role: "system", content: o.system ? SYS + "\n\n" + o.system : SYS }, ...(o.history || []), { role: "user", content: prompt }] }) });
    if (r.status === 401 || r.status === 403) throw Object.assign(new Error("key"), { say: "کلید آروان کار نمی‌کند؛ در «تنظیمات» عوضش کن.", final: true });
    if (!r.ok) throw Object.assign(new Error("http " + r.status), { say: r.status === 429 ? "آروان شلوغ است؛ کمی بعد دوباره بزن." : "آروان جواب درست نداد؛ دوباره بزن." });
    const j = await r.json(), text = j.choices?.[0]?.message?.content || "";
    if (!text.trim()) throw Object.assign(new Error("empty"), { say: "جواب خالی آمد؛ دوباره بزن." });
    return text;
  } catch (e) {
    if (ac.signal.aborted) throw Object.assign(new Error("timeout"), { say: "آروان دیر کرد؛ دوباره بزن." });
    if (!e.say) throw Object.assign(new Error("net"), { say: "به آروان وصل نشد؛ اینترنت را ببین." });
    throw e;
  } finally { clearTimeout(t); }
}

/** prompt → the answer's text. big: Opus first (60 s), then DeepSeek; otherwise DeepSeek, one retry. */
//   system: extra system text (the app map, the ops), history: earlier [{role, content}], temperature (0 = same input, same answer)
//   ms: timeout per try; retry: false = one try only (a quick check); meta: → {text, model, fallback} (which model answered)
export async function askAi(prompt, { big = false, maxTokens = 4000, system, history, temperature, ms, retry = true, meta = false } = {}) {
  if (!hasAi()) throw Object.assign(new Error("nokey"), { say: "کلید آروان در «تنظیمات» نیست." });
  const tries = (big ? [[MODELS.big, ms || 60000], [MODELS.fast, ms || 60000]] : [[MODELS.fast, ms || 45000], [MODELS.fast, ms || 45000]]).slice(0, retry ? 2 : 1);
  let err; for (const [m, t] of tries) { try { const text = await once(m, prompt, t, maxTokens, { system, history, temperature }); return meta ? { text, model: m, fallback: m !== tries[0][0] } : text; } catch (e) { err = e; if (e.final) break; } }
  throw err;
}

/** the «در حال فکر…» veil while a call runs; returns a function that removes it */
export function thinking(label = "مربی در حال فکر…") {
  const el = document.createElement("div"); el.className = "aiwait"; el.setAttribute("role", "status");
  el.innerHTML = `<div><i></i><span>${label}</span></div>`; document.body.appendChild(el);
  return () => el.remove();
}
