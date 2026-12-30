/* The personal cabinet of the guest's desk (the owner, 29.12.2026: "нету личного кабинета с регистрацией логина и пароля"). A login and a
   password, no mail and no telephone. The site keeps the play-money game of this one person, so that it opens on any computer; the key of
   the visit lies in a cookie that scripts cannot read. Without a cabinet the desk works as before, in the memory of the browser. */
(() => {
  "use strict";
  const API = location.origin + "/wp-json/trobot/v1/", KEYS = ["online", "offline", "tries"], P = "trobot-guest-", $ = (id) => document.getElementById(id), net = window.fetch.bind(window);
  const get = (k) => { try { return localStorage.getItem(P + k); } catch { return null; } }, set = (k, v) => { try { if (v === null) localStorage.removeItem(P + k); else localStorage.setItem(P + k, v); } catch { /* no room */ } };
  const me = () => { try { return JSON.parse(get("me")); } catch { return null; } }, setMe = (x) => set("me", x ? JSON.stringify(x) : null);
  // The whole game as one string: it is kept on the site letter for letter.
  const gather = (before = "") => { const x = {}; for (const k of KEYS) { if (k === "online" && !before && me()) continue;   // that one lives on the site
     try { const v = JSON.parse(get(before + k)); if (v && typeof v === "object") x[k] = v; } catch { /* not a game */ } } return Object.keys(x).length ? JSON.stringify(x) : ""; };
  const lay = (game, before = "") => { let x = {}; try { x = JSON.parse(game || "{}") || {}; } catch { /* an empty desk */ } for (const k of KEYS) set(before + k, x[k] && typeof x[k] === "object" ? JSON.stringify(x[k]) : null); };
  // The robot of the site: its number tells whether this desk shows the newest game.
  let rev = 0, info = null; const robot = () => window.trobotLive;
  const show = (x) => { info = { ...info, ...x }; if (x.live) { robot().adopt(JSON.parse(x.live)); } if (x.liveRev) rev = x.liveRev; site(); };
  const watch = async (all) => { const x = await ask("live?rev=" + (all ? 0 : rev) + "&t=" + Date.now()); if (x.login) show(x); return x; };
  async function drive(o, twice) { try { const x = await ask("live", { rev, live: robot().get() }); rev = x.liveRev; info = { ...info, live: 1, work: robot().running }; site(); } catch (e) { if (e.code === 409 && !twice) { show(e.body); robot().press(o); return drive(o, true); } if (e.code === 401) { setMe(null); draw(); } site("Не сохранилось: " + e.message); } }
  const clock = (t) => new Date(t).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  function site(bad) { const p = $("siteSay"); if (!p) return; p.hidden = typeof place !== "undefined" && place !== "online"; const m = me(), on = robot()?.running, late = info?.beat && Date.now() / 1000 - info.beat > 5400;
    p.textContent = bad || (!m ? "Играет, пока открыта эта страница. Чтобы играл сам, без компьютера и света, войди в КАБИНЕТ УЧЕБНОГО РОБОТА вверху." : !on ? "Нажми СТАРТ: робот будет играть на самом сайте. Страницу и компьютер можно выключить." : "Играет на сайте сам, компьютер можно выключить. " + (typeof last !== "undefined" && last?.couple ? "POLIS и ATLAS: новая цена раз в 4 часа. " : "") + (info?.stepped ? "Дожил до " + clock(robot().lived) + ". " : "Первый ход сделает в ближайшие 15–30 минут. ") + (late ? "Цены не приносили с " + clock(info.beat * 1000) + ": когда принесут, доживёт пропущенное по свечам." : "Просыпается раз в 15 минут.")); }
  /* An open page does not know that the site has a newer one ("it must be renewed on the site too"): it asks now and then, and renews itself when nobody looks. */
  const mine = /[?&]v=([\w.]+)/.exec(document.querySelector('script[src*="app.js"]')?.src || "")?.[1]; async function newer() { if (!mine) return; try { const t = await (await net(location.pathname + "?fresh=" + Date.now(), { cache: "no-store" })).text(), v = /app\.js\?v=([\w.]+)/.exec(t)?.[1]; if (!v || v === mine) return; if (document.hidden) return void location.reload(); let b = $("newer"); if (!b) { b = document.createElement("button"); b.id = "newer"; b.className = "key"; b.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:60;padding:12px 18px;background:#7b4fe0;color:#fff"; b.onclick = () => location.reload(); document.body.append(b); } b.textContent = "ВЫШЛА НОВАЯ ВЕРСИЯ: ОБНОВИТЬ"; } catch { /* no net now */ } }
  setInterval(newer, 180000); document.addEventListener("visibilitychange", () => setTimeout(newer, document.hidden ? 60000 : 1500));
  const fresh = () => { window.trobotStill = true; location.reload(); };
  async function ask(what, body) {
    let r; try { r = await net(API + what, { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store", headers: { "X-Trobot": "1", ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); } catch { throw Object.assign(Error("Нет связи с сайтом"), { code: 0 }); }
    const x = await r.json().catch(() => null); if (!r.ok || !x) throw Object.assign(Error(x?.error || x?.message || "Сайт не ответил (" + r.status + ")"), { code: r.status, body: x }); return x;
  }
  // ── the window ──
  const css = document.createElement("style"); css.textContent = "#cabinet{border:4px solid #06140f;background:#e8dfae;color:#1b2a22;font:16px/1.45 ui-monospace,Consolas,monospace;padding:18px;width:min(420px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;box-shadow:8px 8px 0 #06140f}#cabinet::backdrop{background:#020806c9}#cabinet h2{margin:0 0 10px;font-size:20px}#cabinet form{display:grid;gap:10px}#cabinet label{display:block}#cabinet input{text-transform:none;margin-top:4px;min-height:44px;font-size:16px;box-sizing:border-box}#cabinet .row{display:flex;flex-wrap:wrap;gap:8px}#cabinet .key{min-height:44px;flex:1 1 130px}#cabinet p{margin:8px 0}#cabMsg2{min-height:1.4em;color:#8a1f08}#cabMsg2.good{color:#1d6a35}#cabinet details{margin-top:12px}#cabinet [hidden]{display:none}#guestDoor{min-height:32px;padding:4px 10px;margin-left:8px}";
  const box = document.createElement("dialog"); box.id = "cabinet"; box.setAttribute("aria-labelledby", "cabTitle");
  box.innerHTML = `<h2 id="cabTitle">КАБИНЕТ УЧЕБНОГО РОБОТА</h2>
<div id="cabOut"><p>С кабинетом твой Тробот открывается на любом компьютере и телефоне. Нужны только логин и пароль.</p>
<form id="cabForm"><label>Логин<input name="login" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="24" required></label><label>Пароль, от 8 знаков<input name="pass" type="password" autocomplete="current-password" minlength="8" maxlength="72" required></label><label class="check"><input type="checkbox" id="cabShow"> Показать пароль</label>
<div class="row"><button class="key" value="login">ВОЙТИ</button><button class="key" value="join">ЗАРЕГИСТРИРОВАТЬСЯ</button></div></form><p>Почты нет, поэтому забытый пароль не вернуть: запиши его. Не бери пароль от биржи или кошелька.</p></div>
<div id="cabIn" hidden><p>Ты вошёл как <b id="guestName"></b>. <span id="cabWhen"></span></p><div class="row"><button class="key" id="cabSave" type="button">СОХРАНИТЬ СЕЙЧАС</button><button class="key" id="cabLeave" type="button">ВЫЙТИ</button></div>
<details><summary>Сменить пароль</summary><form id="cabPass"><input name="login" autocomplete="username" hidden><label>Старый пароль<input name="pass" type="password" autocomplete="current-password" maxlength="72" required></label><label>Новый пароль, от 8 знаков<input name="new" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></label><button class="key">СМЕНИТЬ</button></form></details>
<details><summary>Удалить кабинет</summary><form id="cabForget"><p>Кабинет и сохранённая на сайте игра удаляются навсегда.</p><label>Пароль<input name="pass" type="password" autocomplete="current-password" maxlength="72" required></label><button class="key">УДАЛИТЬ НАВСЕГДА</button></form></details></div>
<p id="cabMsg2" role="status" aria-live="polite"></p><div class="row"><button class="key" id="cabClose" type="button">ЗАКРЫТЬ</button></div>`;
  document.head.append(css); document.body.append(box); let kept = null, when = 0, busy = false;
  const say = (t, good) => { $("cabMsg2").textContent = t; $("cabMsg2").className = good ? "good" : ""; };
  function draw() { const m = me(); $("cabOut").hidden = !!m; $("cabIn").hidden = !m; $("guestName").textContent = m?.login || ""; $("cabPass").elements.login.value = m?.login || ""; $("cabWhen").textContent = when ? "Сохранено в " + new Date(when).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) + "." : ""; $("guestDoor").textContent = m ? "КАБИНЕТ: " + m.login : "КАБИНЕТ УЧЕБНОГО РОБОТА"; }
  const run = async (job) => { if (busy) return; busy = true; box.querySelectorAll("button").forEach((b) => { b.disabled = true; }); say("Минуту…", true); try { await job(); } catch (e) { say(e.message); } finally { busy = false; box.querySelectorAll("button").forEach((b) => { b.disabled = false; }); draw(); } };
  $("guestDoor").onclick = () => { say(""); draw(); box.showModal(); }; $("cabClose").onclick = () => box.close(); $("cabShow").onchange = () => { $("cabForm").elements.pass.type = $("cabShow").checked ? "text" : "password"; };
  $("cabForm").onsubmit = (e) => { e.preventDefault(); const f = $("cabForm").elements, way = e.submitter?.value === "join" ? "join" : "login", login = f.login.value.trim(), pass = f.pass.value; run(async () => {
    // Who registers takes along what was played here; who comes in finds their own game, and the one of this browser waits aside.
    if (way === "join") { const game = gather(), live = get("online") || robot().get(), x = await ask("join", { login, pass, game, live }); setMe({ login: x.login, rev: x.rev }); kept = game; when = Date.now(); f.pass.value = ""; robot().changed = drive; await watch(true); say("Готово. Теперь робот НА ЖИВЫХ ЦЕНАХ играет на самом сайте: нажми СТАРТ и можешь всё выключать.", true); return; }
    const x = await ask("login", { login, pass }).catch((e) => { throw e.code === 403 ? Error("Логин или пароль не подходит. Этот кабинет отдельный: вход от Тробота на твоём компьютере сюда не переносится. Если здесь ещё не регистрировался, нажми ЗАРЕГИСТРИРОВАТЬСЯ, логин и пароль можно взять те же.") : e; }); f.pass.value = ""; lay(gather(), "aside-"); window.trobotStill = true; lay(x.game); set("online", x.live || null); setMe({ login: x.login, rev: x.rev }); fresh();
  }); };
  // After leaving, nobody at this computer sees the game of the one who has left.
  const away = () => { window.trobotStill = true; setMe(null); lay(gather("aside-")); lay("", "aside-"); fresh(); };
  $("cabLeave").onclick = () => run(async () => { await send(true).catch(() => {}); await ask("logout", {}); away(); });
  $("cabSave").onclick = () => run(async () => { await send(true); say("Сохранено.", true); });
  $("cabPass").onsubmit = (e) => { e.preventDefault(); const f = $("cabPass").elements; run(async () => { await ask("password", { pass: f.pass.value, new: f.new.value }); f.pass.value = f.new.value = ""; say("Пароль сменён. На других устройствах нужно войти заново.", true); }); };
  $("cabForget").onsubmit = (e) => { e.preventDefault(); const f = $("cabForget").elements; run(async () => { await ask("forget", { pass: f.pass.value }); away(); }); };
  // ── the game goes to the site once a minute, when it has changed ──
  async function send(now) {
    const m = me(), game = gather(); if (!m || !game || !now && game === kept) return;
    try { const x = await ask("game", { rev: m.rev, game }); setMe({ ...m, rev: x.rev }); kept = game; when = Date.now(); draw(); }
    catch (e) { if (e.code === 409) { await take(); return; } if (e.code === 401) { setMe(null); draw(); } throw e; }
  }
  // The site knows a later game than this browser: another device has played on.
  async function take() { const x = await ask("game"), m = me(); if (!x.login) { if (m) { setMe(null); draw(); } return; } if (!m || m.login !== x.login || m.rev !== x.rev) { window.trobotStill = true; lay(x.game || gather()); if (x.live) set("online", x.live); setMe({ login: x.login, rev: x.rev }); fresh(); } }
  { const p = document.createElement("p"); p.id = "siteSay"; p.className = "wide"; p.setAttribute("role", "status"); $("run").after(p); } addEventListener("DOMContentLoaded", async () => { site(); if (me()) { robot().changed = drive; await watch(true).catch(() => site("Сайт не отвечает: робот играет, но отсюда его пока не видно.")); } setInterval(() => site(), 2000); setInterval(() => { if (me() && !document.hidden && !busy) watch().catch(() => {}); }, 45000); });
  draw(); if (me()) take().catch(() => {}); setInterval(() => { if (!busy && !window.trobotStill) send().catch(() => {}); }, 60000);
  document.addEventListener("visibilitychange", () => { if (document.hidden && !busy && !window.trobotStill && Date.now() - when > 15000) send().catch(() => {}); });
})();
