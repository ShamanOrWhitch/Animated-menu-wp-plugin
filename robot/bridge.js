/* ONLINE on the site is the real thing (the owner, 30.12.2026: "a robot to practise with is OFFLINE; ONLINE is my POLIS and ATLAS, my deals, my history
   and the exchange, and here it is only a shell"). The page of the home Trobot is shown here whole. What it asks goes through the little window the Trobot
   itself opens (ui/pult.js): it decides who is let in and what may be asked; no key of a wallet or of an exchange ever comes to this page.
   The window is needed once. It gives a pass and closes, and from then on the page speaks to the Trobot by itself (core/site.mjs): the owner closed the
   window that shut everything from them, and the robot was gone from the page two seconds later.
   Since 30.12.2026 the real one lives at the server (core/cloud.mjs): "one place of work, one working wallet, and my own way in". It is the same Trobot with the same
   wallet, and the pass of this browser opens it there as it did at home. The page finds by itself where it is; there is nothing to choose. */
"use strict";
(() => {
const HOME = "http://localhost:8377", CLOUD = "https://trobot-clock.onrender.com", asked = new Map(), $ = (id) => document.getElementById(id); let win = null, last = 0, state = "none", old = 0, clock = 0;
const out = window.fetch.bind(window), KEY = "trobot-pass"; let pass = null, asking = null, proven = false; try { pass = localStorage.getItem(KEY); } catch { /* no memory: then by the window */ } if (pass) state = "opening";
const recall = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, learn = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* for this page only */ } };
let ticket = recall("trobot-cloud-pass"), lives = recall("trobot-lives") === "server", sky = "enter", entering = "", asked1 = 0, stale = null;
const CLOUDY = /^\/api\/(solana|pair)/, TRADE = /^\/api\/(real$|(chart|flow)-real)/;
/* The exchange lives at the server too (the owner, 31.12.2026: "everything must open there, only there"). The page asks several times a second, as it does at home; the server
   is far and small, so one answer serves for a while and one question is never asked twice at once. */
const fresh = new Map(), HOLD = (path) => (window.TROBOT_APP ? navigator.connection?.type === "cellular" ? 40 : 10 : 1) * (path === "/api/real" ? 1500 : path.startsWith("/api/flow") ? 1300 : 6000);   // in the phone more seldom, and by the mobile net more seldom still: the battery and the megabytes are the owner's; a press asks at once
async function trade(path, body) {
  if (body) { fresh.clear(); const r = await cloud(path, body); if (r.status === 200) fresh.set(path, { at: Date.now(), r }); return r; }
  const k = fresh.get(path); if (k?.wait) return k.wait; if (k && Date.now() - k.at < HOLD(path)) return k.r; const wait = cloud(path).finally(() => { if (fresh.get(path)?.wait === wait) fresh.delete(path); }); fresh.set(path, { wait }); const r = await wait;
  if (path === "/api/real" && r.status === 200 && r.body.closed && !r.body.away) return away(path, "move"); if (r.status === 200 && !r.body.away) fresh.set(path, { at: Date.now(), r }); return r;
}
/** Does the real one live at the server? Asked once in a while; when the server is silent, what was known last stands. */
async function find() { if (lives || Date.now() - asked1 < 60000) return lives; asked1 = Date.now(); try { const x = await (await out(CLOUD + "/trobot-watch", { signal: AbortSignal.timeout(6000) })).json(); if (x.robot?.owned) { lives = true; learn("trobot-lives", "server"); } } catch { /* asked again in a minute */ } return lives; }
/** The Trobot at the server. It may have to wake up; nothing is asked of the owner's computer. */
async function cloud(path, body) {
  const key = ticket || (pass !== stale ? pass : null); if (!key) return away(path, sky = "enter");
  try {
    const r = await out(CLOUD + "/site", { method: "POST", headers: { "content-type": "application/json", "x-pass": key }, body: JSON.stringify({ path, body }), signal: AbortSignal.timeout(body ? 90000 : 60000) }), b = await r.json();
    if (r.status === 404) { lives = false; learn("trobot-lives", null); return away(path, state); } if (r.status === 401) { if (key === ticket) { ticket = null; learn("trobot-cloud-pass", null); } else stale = key; return away(path, sky = "enter"); } if (key !== ticket && r.status === 200) { ticket = key; learn("trobot-cloud-pass", key); } if (r.status === 503) return body ? { status: 400, body: b } : away(path, sky = "wakes"); sky = "on"; if (b.robot?.address) learn("galia-trobot-address", b.robot.address); return { status: r.status, body: b };
  } catch { return body ? { status: 400, body: { error: "Сервер не ответил, посмотри через минуту, прошло ли" } } : away(path, sky = "wakes"); }
}
/** In by a signature of Phantom: it proves whose wallet it is, moves nothing and costs nothing. */
async function enter(login) {
  const say = (t) => { entering = t; drawn = ""; skyCard("enter"); }, post = async (o) => { const r = await out(CLOUD + "/site", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o), signal: AbortSignal.timeout(70000) }), b = await r.json(); if (!r.ok) throw Error(b.error || "Сервер не ответил"); return b; };
  try {
    if (login) { say("Вхожу…"); ticket = (await post({ enter: "login", ...login })).pass; learn("trobot-cloud-pass", ticket); entering = ""; return skyCard("opening"); }
    const p = window.trobotPhantom; if (!p?.ready()) return say("Phantom в этом браузере не виден. На компьютере открой страницу в Brave, где он стоит. На телефоне открой её внутри самого Phantom, кнопка ниже."); say("Жду тебя в окне Phantom: разреши подключение…"); const account = await p.account(); if (!account) return say("Phantom не дал адрес. Разблокируй его и нажми ещё раз");
    say("Бужу сервер, это может занять минуту…"); const a = await post({ enter: "ask", account }); say("Подпиши вход в окне Phantom. Это не перевод и ничего не стоит."); const signature = await p.sign(a.text), r = await post({ enter: "sign", account, t: a.t, n: a.n, mark: a.mark, signature }); ticket = r.pass; learn("trobot-cloud-pass", ticket); entering = "";
    skyCard("opening");
  } catch (e) { say(/reject|cancel|denied|User/i.test(String(e?.message)) ? "Ты отказался, ничего не случилось" : "Не вышло: " + String(e?.message || "сервер не ответил").slice(0, 160)); }
}
const forget = () => { pass = null; proven = false; try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } };
const call = (path, body) => out(HOME + "/site", { method: "POST", headers: { "content-type": "application/json", "x-pass": pass }, body: JSON.stringify({ path, body }) }).then(async (r) => ({ status: r.status, body: await r.json() }));
/** Straight to the Trobot. The first time the browser itself asks whether the site may; until it is answered nothing else is asked. */
async function direct(path, body) {
  if (!proven) { asking ||= call("/api/solana").finally(() => { asking = null; }); const first = await Promise.race([asking.catch(() => "no"), new Promise((k) => setTimeout(() => k("asks"), 1800))]); if (first === "asks") return away(path, state = "asks"); if (first === "no") return away(path, state = "denied"); if (first.status === 401) { forget(); return away(path, state = "none"); } proven = true; }
  try { const r = await call(path, body); if (r.status === 401) { forget(); return away(path, state = "none"); } state = "on"; if (r.body.robot?.address) try { localStorage.setItem("galia-trobot-address", r.body.robot.address); } catch { /* the Safe will not count them */ } if (r.body.robot?.moved) { lives = true; learn("trobot-lives", "server"); return cloud(path, body); } if (path === "/api/real" && r.body.closed) return away(path, "key"); return r; } catch { if (body) return { status: 400, body: { error: "Тробот не ответил" } }; return away(path, state = "lost"); }
}
const alive = () => !!win && !win.closed;
function ask(o, wait) { return new Promise((ok, no) => { if (!alive()) return no(Error("away")); const id = ++last, t = setTimeout(() => { asked.delete(id); no(Error("silent")); }, wait); asked.set(id, (x) => { clearTimeout(t); asked.delete(id); ok(x); }); win.postMessage({ trobot: "ask", id, ...o }, HOME); }); }
addEventListener("message", (e) => { if (e.origin !== HOME || !e.source) return; const m = e.data; if (m?.trobot === "hello") { win = e.source; old = 0; if (state === "none" || state === "lost") state = "opening"; } else if (m?.trobot === "answer") asked.get(m.id)?.(m); else if (m?.trobot === "pass" && typeof m.pass === "string" && m.pass.length < 100) { pass = m.pass; proven = false; state = "opening"; try { localStorage.setItem(KEY, pass); } catch { /* for this page only */ } } });
const away = (path, why) => ({ status: 200, body: path.startsWith("/api/solana") ? { place: "solana", away: why } : path === "/api/real" ? { place: "real", closed: true, away: why, vault: { open: false } } : { error: "Тробот не подключён" } });
/** The answer of the home Trobot to what its page asks, or the word why there is none. */
async function get(path, options) {
  if (TRADE.test(path) && await find()) return trade(path, options?.method === "POST" ? JSON.parse(options.body) : undefined);
  if (CLOUDY.test(path) && await find()) return cloud(path, options?.method === "POST" ? JSON.parse(options.body) : undefined);
  if (pass) { if (options?.method === "POST" && path !== "/api/solana") return { status: 400, body: { error: "Биржей управляют в программе на твоём компьютере" } }; return direct(path, options?.method === "POST" ? JSON.parse(options.body) : undefined); }
  if (!alive()) { if (state !== "opening" || Date.now() - clock > 9000) state = state === "none" ? "none" : "lost"; return away(path, state); }
  const post = options?.method === "POST"; if (post && path !== "/api/solana") return { status: 400, body: { error: "Биржей управляют в программе на твоём компьютере" } };
  try {
    const r = await ask({ do: "page", direct: true, path, body: post ? JSON.parse(options.body) : undefined }, post ? 90000 : 9000); old = 0;
    if (r.wait) { state = r.wait; return away(path, state); } if (r.error) return { status: 400, body: { error: r.error } }; state = "on"; const b = r.data.body;
    if (b.door) { state = "door"; return away(path, state); } if (path === "/api/real" && b.closed) return away(path, "key"); return { status: r.data.status, body: b };
  } catch { if (++old > 1) state = alive() ? "old" : "lost"; return post ? { status: 400, body: { error: "Тробот не ответил" } } : away(path, state); }
}
const SAY = {
  none: "",
  opening: "Подключаюсь к Троботу на этом компьютере…", allow: "Нажми «ПУСТИТЬ» в окне Тробота.", door: "Войди в окне Тробота: логин и пароль от домашнего робота, не от кабинета сайта.",
  asks: "Браузер спрашивает вверху, слева: можно ли сайту обращаться к программам на этом компьютере. Нажми «Разрешить». Спросит он один раз.",
  denied: "Не дозваться до Тробота. Либо TroBot на компьютере выключен, либо браузер не пускает: нажми значок слева от адреса сайта и разреши доступ к программам на этом устройстве.",
  lost: "Тробот не отвечает. Проверь, что TroBot запущен на этом компьютере, и нажми ещё раз.", old: "На компьютере работает прежняя версия TroBot, она ещё не умеет показывать себя здесь. Закрой его чёрное окно и запусти TroBot снова. Монеты это не тронет.", key: "Тробот подключён, но ключа биржи у него ещё нет, или сейф с ключом заперт.",
};
let drawn = "";
/** The card that stands in place of the real desk until the Trobot answers. */
function card(place, why) {
  if (lives && (place === "solana" || place === "real" && why !== "move")) return skyCard(why, place);
  const box = $("homeDoor"); if (!box) return; box.hidden = !place; const key = place + why; if (!place || key === drawn) { if (!place) drawn = ""; return; } drawn = key;
  const make = (tag, text, name) => { const e = document.createElement(tag); if (text) e.textContent = text; if (name) e.className = name; return e; }, real = place === "real", out = [make("h2", real ? "БИРЖА · НАСТОЯЩИЕ СДЕЛКИ" : "МОИ POLIS ⇄ ATLAS · НАСТОЯЩИЕ МОНЕТЫ")];
  out.push(make("p", real ? "Здесь твой счёт на бирже: сделки, ордера и график. Учебные роботы живут в ОФЛАЙН." : "Здесь твой настоящий робот: сколько ты внёс, сколько сейчас, каждый обмен, история и позиции Orca. Учебные роботы живут в ОФЛАЙН."));
  const go = make("button", why === "none" ? "ПОДКЛЮЧИТЬ МОЕГО ТРОБОТА" : "ПОДКЛЮЧИТЬ ЕЩЁ РАЗ", "key big"); go.type = "button"; go.onclick = () => { if (pass && why !== "none") { proven = false; state = "opening"; card(place, "opening"); return; } const x = (screen.availLeft || 0) + screen.availWidth - 440, y = (screen.availTop || 0) + screen.availHeight - 420; win = null; window.open(HOME + "/pult", "trobot-pult", `popup,width=420,height=360,left=${Math.max(0, x)},top=${Math.max(0, y)}`); state = "opening"; clock = Date.now(); old = 0; card(place, "opening"); };
  if (why === "move") { const a = make("a", "ОТКРЫТЬ ТРОБОТА НА КОМПЬЮТЕРЕ", "key big"); a.href = HOME + "/#real"; a.target = "_blank"; a.rel = "noopener"; out.push(a, make("p", "Биржа работает на сервере, но ключа там ещё нет. В Троботе на компьютере войди в «Вход и биржа» и нажми «ПЕРЕНЕСТИ». Ключ уедет запертым прямо на сервер, эта страница его не увидит. Потом управляй биржей здесь.")); box.replaceChildren(...out); return; } else if (why === "key") { const a = make("a", "ВВЕСТИ КЛЮЧ API В ПРОГРАММЕ", "key big"); a.href = HOME + "/#real"; a.target = "_blank"; a.rel = "noopener"; out.push(a, make("p", "Откроется твой Тробот на этом компьютере: там БИРЖА, раздел «Вход и биржа». Ключ останется у тебя, сайт его не увидит. Вернись сюда, и сделки появятся сами.")); } else out.push(go);
  if (SAY[why]) { const p = make("p", SAY[why], "say"); p.setAttribute("role", "status"); out.push(p); }
  out.push(make("p", "Робот с настоящими монетами работает на твоём компьютере, и ключи остаются там. Закроешь эту страницу, он продолжит.", "small")); box.replaceChildren(...out);
}
let skyPlace = "solana";
function skyCard(why, place) {
  if (place) skyPlace = place; const trades = skyPlace === "real";
  const box = $("homeDoor"); if (!box) return; box.hidden = false; const key = "cloud" + skyPlace + why + entering; if (key === drawn) return; drawn = key; const make = (tag, text, name) => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; }, list = [make("h2", trades ? "БИРЖА · НАСТОЯЩИЕ СДЕЛКИ" : "МОИ POLIS ⇄ ATLAS · НАСТОЯЩИЕ МОНЕТЫ")];
  if (why === "enter") {
    list.push(make("p", "Твой Тробот работает на сервере: компьютер и свет ему не нужны. Логин и пароль те же, что в кабинете POLIS/ATLAS. Введи один раз, этот браузер запомнит.")); const was = [...box.querySelectorAll("input")].map((x) => x.value), form = make("form", "", "skyForm"), field = (label, type, name, auto) => { const l = make("label", label), i = document.createElement("input"); i.type = type; i.name = name; i.autocomplete = auto; l.append(i); return [l, i]; }, [l1, name] = field("Логин", "text", "name", "username"), [l2, word] = field("Пароль", "password", "password", "current-password"), go = make("button", "ВОЙТИ", "key big"); [name.value, word.value] = [was[0] || "", was[1] || ""];
    form.append(l1, l2, go); form.onsubmit = (e) => { e.preventDefault(); enter({ name: name.value, password: word.value }); }; const sign = make("button", "ИЛИ ПОДПИСЬЮ В PHANTOM", "key"); sign.type = "button"; sign.onclick = () => enter(); list.push(form); if (!trades) list.push(sign); if (!trades && !window.trobotPhantom?.ready()) { const a = make("a", "ОТКРЫТЬ В ПРИЛОЖЕНИИ PHANTOM (ТЕЛЕФОН)", "key"); a.href = "https://phantom.app/ul/browse/" + encodeURIComponent(location.origin + location.pathname + "#solana") + "?ref=" + encodeURIComponent(location.origin); list.push(a); }
  }
  const say = entering || (why === "wakes" ? "Сервер просыпается, это до минуты. Страница подключится сама, монеты на месте." : why === "opening" ? "Вошёл. Подключаюсь…" : ""); if (say) { const p = make("p", say, "say"); p.setAttribute("role", "status"); list.push(p); } if (why === "enter" && !trades) list.push(make("p", "Подпись ничего не переводит и ничего не стоит: она только показывает, что кошелёк твой.", "small")); box.replaceChildren(...list);
}
/** A login without a password was good at home; to come in from anywhere it needs one. */
async function word(fresh) { const r = await out(CLOUD + "/site", { method: "POST", headers: { "content-type": "application/json", "x-pass": ticket }, body: JSON.stringify({ enter: "password", fresh }) }), b = await r.json(); if (!r.ok) throw Error(b.error); }
function strip(s) {
  const el = $("homeWhere"); if (!el) return; el.hidden = !(s?.cloud); if (el.hidden) return; const v = String(s.cloud.blank) + s.cloud.trades; if (el.dataset.v === v) return; el.dataset.v = v; const p = document.createElement("p"); p.textContent = "Работает на сервере, компьютер и свет не нужны." + (s.cloud.trades ? "" : " Сервер только что проснулся, начнёт через минуту."); el.replaceChildren(p);
  if (s.cloud.blank) { const f = document.createElement("form"), i = document.createElement("input"), b = document.createElement("button"); i.type = "password"; i.autocomplete = "new-password"; i.placeholder = "придумай пароль, от 6 знаков"; i.setAttribute("aria-label", "Новый пароль для входа"); b.className = "key"; b.textContent = "ПОСТАВИТЬ ПАРОЛЬ"; f.append(i, b); f.onsubmit = async (e) => { e.preventDefault(); try { await word(i.value); p.textContent = "Пароль поставлен. Теперь можно войти с любого устройства: логин " + s.who + " и этот пароль."; f.remove(); } catch (x) { p.textContent = x.message; } }; el.append(f); p.textContent += " У твоего входа нет пароля: с другого устройства войти можно только подписью в Phantom."; }
}
window.trobotHome = { get, card, strip, get state() { return state; } };
})();
