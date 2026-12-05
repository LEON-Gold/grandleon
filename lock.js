// «ورود» (owner 2026-12-05: «صفحه ورود بساز همینجوری وارد این نشه… اون دایره‌هایی که تو طراحی قدیمی دفتر بودن میچرخیدن
// می‌خوام اینجا باشن»). A six-digit code in front of the app. The code itself is never kept: only PBKDF2-SHA-256 of it
// (150 000 rounds, own salt) in the synced data (S.lock), so every device of the owner opens with the same code.
// It is a door, not a safe: the data on the device is not encrypted. It asks at every fresh start and after 3 minutes in the background.
// The background is the old ledger's login: guilloché rosettes (the same formula as «دفتر لئون»'s first look) turning slowly.

const LEN = 6, AWAY = 3 * 60e3, SK = "grandleon.unl", FK = "grandleon.fid";
// Face ID (owner 2026-12-05: «با فیس ایدی هم باز بشه»): a passkey made on this device (WebAuthn, platform authenticator,
// user verification required). Opening = the phone confirming Face ID for it; the key stays on this device (its id in
// localStorage, not synced), each device turns it on for itself. The six-digit code always works too.
const FACE = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 16a3.5 3.5 0 0 0 5 0"/></svg>`;
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const fid = () => { try { return localStorage.getItem(FK) || ""; } catch { return ""; } };
export const faceAvailable = async () => { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } };
const FA = "۰۱۲۳۴۵۶۷۸۹";
const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a)));
async function derive(pin, salt) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: Uint8Array.from(atob(salt), c => c.charCodeAt(0)), iterations: 150000 }, k, 256));
}
// guilloché rings: r(t) = R + A·sin(N(t+φ)) + a·sin(M(t−φ)), L phase-shifted copies (as the ledger drew them)
function ring(S, R, A, N, a, M, L, n) {
  const c = S / 2; let o = "";
  for (let j = 0; j < L; j++) { const ph = j / L * Math.PI * 2 / N; let p = "";
    for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, r = R + A * Math.sin(N * (t + ph)) + a * Math.sin(M * (t - ph)); p += (c + r * Math.cos(t)).toFixed(1) + "," + (c + r * Math.sin(t)).toFixed(1) + " "; }
    o += `<polyline points="${p}"/>`; }
  return o;
}
const rose = (body, op) => `<svg viewBox="0 0 400 400" fill="none" stroke="#D4AF6A" stroke-width=".55" stroke-opacity="${op}" aria-hidden="true">${body}</svg>`;

export function lockModule(ctx) {
  const L = () => ctx.S.lock;
  let el = null, pin = "", mode = "open", first = "", busy = false, fails = 0, until = 0, onDone = null;
  const mark = () => { try { sessionStorage.setItem(SK, Date.now()); } catch {} };

  function build() {
    el = document.createElement("div"); el.id = "lock"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "ورود به گرند لئون");
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, fid() ? "face" : "", 0, "⌫"];
    el.innerHTML = `<div class="lk-rose r1">${rose(ring(400, 150, 22, 24, 8, 72, 12, 520) + ring(400, 95, 16, 18, 5, 54, 10, 400) + ring(400, 48, 10, 12, 3, 36, 8, 260), .5)}</div>
      <div class="lk-rose r2">${rose(ring(400, 182, 12, 36, 5, 90, 8, 640), .32)}</div>
      <div class="lk-in">
        <img class="lk-leaf" src="leaf.png" alt="" width="44" height="80">
        <h1 class="lk-wm">گرند لئون</h1><small class="lk-sub">GRAND LEON · PERSONAL SYSTEM</small>
        <p class="lk-msg" aria-live="polite"></p>
        <div class="lk-dots" aria-hidden="true">${"<i></i>".repeat(LEN)}</div>
        <div class="lk-pad">${keys.map(k => k === "" ? `<span></span>` : k === "face" ? `<button type="button" class="lk-face" data-face aria-label="باز کردن با Face ID">${FACE}</button>` : `<button type="button" data-k="${k}" aria-label="${k === "⌫" ? "پاک کردن" : FA[k]}">${k === "⌫" ? `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5H9l-6 7 6 7h12z"/><path d="m13 9 5 6m0-6-5 6"/></svg>` : FA[k]}</button>`).join("")}</div>
        <button type="button" class="lk-alt" hidden></button>
      </div>`;
    document.body.appendChild(el);
    el.addEventListener("click", e => { if (e.target.closest("[data-face]")) { face(); return; } const b = e.target.closest("[data-k]"); if (b) key(b.dataset.k); else if (e.target.closest(".lk-alt")) alt(); });
    addEventListener("keydown", onKey);
  }
  const onKey = e => { if (!el) return; if (/^[0-9۰-۹]$/.test(e.key)) key(String(FA.includes(e.key) ? FA.indexOf(e.key) : e.key)); else if (e.key === "Backspace") key("⌫"); };
  const msg = t => { el.querySelector(".lk-msg").textContent = t; };
  const dots = () => el.querySelectorAll(".lk-dots i").forEach((d, i) => d.classList.toggle("on", i < pin.length));
  function shake(t) { msg(t); const d = el.querySelector(".lk-dots"); d.classList.remove("no"); void d.offsetWidth; d.classList.add("no"); navigator.vibrate?.(60); pin = ""; setTimeout(dots, 260); }
  function setMode(m) {
    mode = m; pin = ""; first = ""; dots();
    msg(m === "open" ? "رمزت را بزن" : m === "new" ? "یک رمز ۶ رقمی برای ورود بساز" : m === "old" ? "رمز فعلی را بزن" : "");
    const a = el.querySelector(".lk-alt"); a.hidden = !(m === "old" || m === "new" && onDone); a.textContent = "انصراف";
  }
  function alt() { close(false); }
  async function key(k) {
    if (busy) return;
    if (k === "⌫") { pin = pin.slice(0, -1); dots(); return; }
    if (pin.length >= LEN) return;
    if (Date.now() < until) { msg("چند بار اشتباه شد؛ نیم دقیقه صبر کن"); return; }
    pin += k; dots(); if (pin.length < LEN) return;
    busy = true;
    try {
      if (mode === "open" || mode === "old") {
        const l = L(); if (l && await derive(pin, l.salt) === l.hash) { fails = 0; if (mode === "old") { setMode("new"); } else { mark(); close(true); } }
        else { fails++; if (fails >= 5) { until = Date.now() + 30e3; fails = 0; } shake("رمز درست نیست"); }
      } else if (mode === "new") { first = pin; pin = ""; mode = "again"; msg("همان رمز را دوباره بزن"); setTimeout(dots, 180); }
      else if (mode === "again") {
        if (pin !== first) { mode = "new"; first = ""; shake("یکی نبود؛ از اول یک رمز بساز"); }
        else { const salt = b64(crypto.getRandomValues(new Uint8Array(16))); ctx.S.lock = { salt, hash: await derive(pin, salt), at: Date.now() }; ctx.save(); mark(); ctx.toast("رمز ورود ثبت شد"); close(true); }
      }
    } finally { busy = false; }
  }
  function close(ok) {
    if (!el) return; const x = el; el = null; removeEventListener("keydown", onKey);
    document.documentElement.classList.remove("locked");
    x.classList.add("out"); setTimeout(() => x.remove(), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650);
    const f = onDone; onDone = null; if (ok) ctx.opened(); if (f) f(ok);
  }
  // Face ID: ask the phone to confirm the passkey made on this device
  async function face() {
    const id = fid(); if (!id || busy || !el || mode !== "open") return;
    busy = true;
    try {
      await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: "public-key", id: Uint8Array.from(atob(id), c => c.charCodeAt(0)) }], userVerification: "required", timeout: 60000 } });
      fails = 0; mark(); busy = false; close(true);
    } catch (e) { busy = false; if (el && e && e.name !== "NotAllowedError") msg("Face ID نشد؛ رمز را بزن"); }
  }
  async function enableFace() {
    if (!(await faceAvailable())) { ctx.toast("این دستگاه Face ID برای وب ندارد"); return; }
    try {
      const c = await navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: "گرند لئون" }, user: { id: rnd(16), name: "grandleon", displayName: "گرند لئون" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, timeout: 60000 } });
      localStorage.setItem(FK, btoa(String.fromCharCode(...new Uint8Array(c.rawId)))); ctx.toast("Face ID روشن شد"); ctx.opened();
    } catch { ctx.toast("Face ID روشن نشد"); }
  }
  const disableFace = () => { try { localStorage.removeItem(FK); } catch {} ctx.toast("Face ID در این دستگاه خاموش شد"); ctx.opened(); };
  function show(m, done) {
    if (el) return; onDone = done || null; build(); document.documentElement.classList.add("locked"); setMode(m);
    if (m === "open" && fid()) setTimeout(face, 350); // straight away; if the phone wants a tap first, the Face ID key is there
    try { document.activeElement && document.activeElement.blur(); } catch {}
  }

  // at start: the door (the first time, making the code)
  function gate() { if (!crypto.subtle) return; show(L() ? "open" : "new"); } // every fresh start asks
  // closed again after 3 minutes in the background
  let hid = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hid = Date.now(); mark(); return; }
    if (L() && hid && Date.now() - hid > AWAY) show("open");
  });
  // «تنظیمات»: change the code (asks the current one first)
  const change = () => show(L() ? "old" : "new", () => {});
  const lockNow = () => { try { sessionStorage.removeItem(SK); } catch {} show("open"); };
  return { gate, change, lockNow, isSet: () => !!L(), face: () => !!fid(), enableFace, disableFace };
}
