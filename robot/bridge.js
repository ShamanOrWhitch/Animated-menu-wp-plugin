/* ONLINE on the site is the real thing (the owner, 30.12.2026: "a robot to practise with is OFFLINE; ONLINE is my POLIS and ATLAS, my deals, my history
   and the exchange, and here it is only a shell"). The page of the home Trobot is shown here whole. What it asks goes through the little window the Trobot
   itself opens (ui/pult.js): it decides who is let in and what may be asked; no key of a wallet or of an exchange ever comes to this page.
   The window is needed once. It gives a pass and closes, and from then on the page speaks to the Trobot by itself (core/site.mjs): the owner closed the
   window that shut everything from them, and the robot was gone from the page two seconds later.
   There may be two of them: the one at home and the one at the server, that needs nobody's computer (core/cloud.mjs, 30.12.2026: "we have no light, everything
   must work independently"). Each has a wallet of its own; the switch above shows the money of both, so that neither is ever lost from sight. */
"use strict";
(() => {
const HOME = "http://localhost:8377", CLOUD = "https://trobot-clock.onrender.com", asked = new Map(), $ = (id) => document.getElementById(id); let win = null, last = 0, state = "none", old = 0, clock = 0;
const out = window.fetch.bind(window), KEY = "trobot-pass"; let pass = null, asking = null, proven = false; try { pass = localStorage.getItem(KEY); } catch { /* no memory: then by the window */ } if (pass) state = "opening";
const recall = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, learn = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* for this page only */ } };
let where = recall("trobot-where") === "cloud" ? "cloud" : "home", ticket = recall("trobot-cloud-pass"), sky = "enter", entering = "", poor = false;
/** The Trobot at the server. It may have to wake up; nothing is asked of the owner's computer. */
async function cloud(path, body) {
  if (!ticket) return away(path, sky = "enter");
  try {
    const r = await out(CLOUD + "/site", { method: "POST", headers: { "content-type": "application/json", "x-pass": ticket }, body: JSON.stringify({ path, body }), signal: AbortSignal.timeout(body ? 90000 : 60000) }), b = await r.json();
    if (r.status === 401) { ticket = null; learn("trobot-cloud-pass", null); return away(path, sky = "enter"); } if (r.status === 503) return body ? { status: 400, body: b } : away(path, sky = "wakes"); sky = "on"; if (b.robot?.address) { learn("galia-trobot-cloud", b.robot.address); note("cloud", b.robot); } return { status: r.status, body: b };
  } catch { return body ? { status: 400, body: { error: "Сервер не ответил, посмотри через минуту, прошло ли" } } : away(path, sky = "wakes"); }
}
const note = (at, robot) => { if (typeof robot.worth === "number") learn("trobot-worth-" + at, String(robot.worth)); if (at === where) poor = !(robot.worth > 0.4); };
/** In by a signature of Phantom: it proves whose wallet it is, moves nothing and costs nothing. */
async function enter(place) {
  const say = (t) => { entering = t; drawn = ""; card(place, "enter", place); }, post = async (o) => { const r = await out(CLOUD + "/site", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o), signal: AbortSignal.timeout(70000) }), b = await r.json(); if (!r.ok) throw Error(b.error || "Сервер не ответил"); return b; };
  try {
    const p = window.trobotPhantom; if (!p?.ready()) return say("Phantom в этом браузере не виден. На компьютере открой страницу в Brave, где он стоит. На телефоне открой её внутри самого Phantom, кнопка ниже."); say("Жду тебя в окне Phantom: разреши подключение…"); const account = await p.account(); if (!account) return say("Phantom не дал адрес. Разблокируй его и нажми ещё раз");
    say("Бужу сервер, это может занять минуту…"); const a = await post({ enter: "ask", account }); say("Подпиши вход в окне Phantom. Это не перевод и ничего не стоит."); const signature = await p.sign(a.text), r = await post({ enter: "sign", account, t: a.t, n: a.n, mark: a.mark, signature }); ticket = r.pass; learn("trobot-cloud-pass", ticket); entering = "";
    // The settings of the one at home go with the owner, if it can be asked now.
    if (pass) try { const mine = (await call("/api/solana")).body?.cabinet?.config, there = (await cloud("/api/solana")).body; if (mine && there?.cabinet && (!there.cabinet.config || there.cabinet.config.first)) await cloud("/api/solana", { do: "cabinet-way", ...Object.fromEntries(["mode", "step", "shape", "least", "mid", "canal", "bars", "extra", "sight", "leap", "double", "fade"].filter((k) => mine[k] !== undefined && mine[k] !== null).map((k) => [k, mine[k]])) }); } catch { /* they are set there by hand */ }
    drawn = ""; card(place, "opening", place);
  } catch (e) { say(/reject|cancel|denied|User/i.test(String(e?.message)) ? "Ты отказался, ничего не случилось" : "Не вышло: " + String(e?.message || "сервер не ответил").slice(0, 160)); }
}
const forget = () => { pass = null; proven = false; try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } };
const call = (path, body) => out(HOME + "/site", { method: "POST", headers: { "content-type": "application/json", "x-pass": pass }, body: JSON.stringify({ path, body }) }).then(async (r) => ({ status: r.status, body: await r.json() }));
/** Straight to the Trobot. The first time the browser itself asks whether the site may; until it is answered nothing else is asked. */
async function direct(path, body) {
  if (!proven) { asking ||= call("/api/solana").finally(() => { asking = null; }); const first = await Promise.race([asking.catch(() => "no"), new Promise((k) => setTimeout(() => k("asks"), 1800))]); if (first === "asks") return away(path, state = "asks"); if (first === "no") return away(path, state = "denied"); if (first.status === 401) { forget(); return away(path, state = "none"); } proven = true; }
  try { const r = await call(path, body); if (r.status === 401) { forget(); return away(path, state = "none"); } state = "on"; if (r.body.robot?.address) try { localStorage.setItem("galia-trobot-address", r.body.robot.address); } catch { /* the Safe will not count them */ } if (r.body.robot && path === "/api/solana") note("home", r.body.robot); if (path === "/api/real" && r.body.closed) return away(path, "key"); return r; } catch { if (body) return { status: 400, body: { error: "Тробот не ответил" } }; return away(path, state = "lost"); }
}
const alive = () => !!win && !win.closed;
function ask(o, wait) { return new Promise((ok, no) => { if (!alive()) return no(Error("away")); const id = ++last, t = setTimeout(() => { asked.delete(id); no(Error("silent")); }, wait); asked.set(id, (x) => { clearTimeout(t); asked.delete(id); ok(x); }); win.postMessage({ trobot: "ask", id, ...o }, HOME); }); }
addEventListener("message", (e) => { if (e.origin !== HOME || !e.source) return; const m = e.data; if (m?.trobot === "hello") { win = e.source; old = 0; if (state === "none" || state === "lost") state = "opening"; } else if (m?.trobot === "answer") asked.get(m.id)?.(m); else if (m?.trobot === "pass" && typeof m.pass === "string" && m.pass.length < 100) { pass = m.pass; proven = false; state = "opening"; try { localStorage.setItem(KEY, pass); } catch { /* for this page only */ } } });
const away = (path, why) => ({ status: 200, body: path.startsWith("/api/solana") ? { place: "solana", away: why } : path === "/api/real" ? { place: "real", closed: true, away: why, vault: { open: false } } : { error: "Тробот не подключён" } });
/** The answer of the home Trobot to what its page asks, or the word why there is none. */
async function get(path, options) {
  if (where === "cloud" && /^\/api\/(solana|pair)/.test(path)) return cloud(path, options?.method === "POST" ? JSON.parse(options.body) : undefined);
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
/** Which of the two is shown, with the money of both. */
function bar(place) {
  const el = $("homeWhere"); if (!el) return; el.hidden = place !== "solana"; if (el.hidden) return; const sum = (at) => { const x = recall("trobot-worth-" + at); return x === null ? "" : " · $" + Number(x).toFixed(2).replace(".", ","); }, text = [where, sum("home"), sum("cloud"), poor && sky === "on"].join(); if (el.dataset.v === text) return; el.dataset.v = text;
  const key = (at, name) => { const b = document.createElement("button"); b.type = "button"; b.className = "key sw" + (where === at ? " on" : ""); b.setAttribute("aria-pressed", String(where === at)); b.textContent = name + sum(at); b.onclick = () => { if (where === at) return; where = at; learn("trobot-where", at); drawn = ""; poor = false; location.reload(); }; return b; }, p = document.createElement("p");
  p.textContent = where === "cloud" ? "Этот Тробот живёт на сервере и торгует сам: компьютер и свет ему не нужны. У него свой кошелёк." + (poor && sky === "on" ? " Он ещё пустой. Переезд: 1) переключись на компьютер и нажми там «ВЫВЕСТИ ВСЁ», монеты придут в твой Phantom; 2) вернись сюда и нажми ПОПОЛНИТЬ; 3) нажми СТАРТ." : "") : "Этот Тробот живёт на твоём компьютере: без света он стоит."; el.replaceChildren(key("home", "НА КОМПЬЮТЕРЕ"), key("cloud", "НА СЕРВЕРЕ"), p);
}
/** The card that stands in place of the real desk until the Trobot answers. */
function card(place, why, at = place) {
  bar(at); if (place === "solana" && where === "cloud") return skyCard(why);
  const box = $("homeDoor"); if (!box) return; box.hidden = !place; const key = place + why; if (!place || key === drawn) { if (!place) drawn = ""; return; } drawn = key;
  const make = (tag, text, name) => { const e = document.createElement(tag); if (text) e.textContent = text; if (name) e.className = name; return e; }, real = place === "real", out = [make("h2", real ? "БИРЖА · НАСТОЯЩИЕ СДЕЛКИ" : "МОИ POLIS ⇄ ATLAS · НАСТОЯЩИЕ МОНЕТЫ")];
  out.push(make("p", real ? "Здесь твой счёт на бирже: сделки, ордера и график. Учебные роботы живут в ОФЛАЙН." : "Здесь твой настоящий робот: сколько ты внёс, сколько сейчас, каждый обмен, история и позиции Orca. Учебные роботы живут в ОФЛАЙН."));
  const go = make("button", why === "none" ? "ПОДКЛЮЧИТЬ МОЕГО ТРОБОТА" : "ПОДКЛЮЧИТЬ ЕЩЁ РАЗ", "key big"); go.type = "button"; go.onclick = () => { if (pass && why !== "none") { proven = false; state = "opening"; card(place, "opening"); return; } const x = (screen.availLeft || 0) + screen.availWidth - 440, y = (screen.availTop || 0) + screen.availHeight - 420; win = null; window.open(HOME + "/pult", "trobot-pult", `popup,width=420,height=360,left=${Math.max(0, x)},top=${Math.max(0, y)}`); state = "opening"; clock = Date.now(); old = 0; card(place, "opening"); };
  if (why === "key") { const a = make("a", "ВВЕСТИ КЛЮЧ API В ПРОГРАММЕ", "key big"); a.href = HOME + "/#real"; a.target = "_blank"; a.rel = "noopener"; out.push(a, make("p", "Откроется твой Тробот на этом компьютере: там БИРЖА, раздел «Вход и биржа». Ключ останется у тебя, сайт его не увидит. Вернись сюда, и сделки появятся сами.")); } else out.push(go);
  if (SAY[why]) { const p = make("p", SAY[why], "say"); p.setAttribute("role", "status"); out.push(p); }
  out.push(make("p", "Робот с настоящими монетами работает на твоём компьютере, и ключи остаются там. Закроешь эту страницу, он продолжит.", "small")); box.replaceChildren(...out);
}
function skyCard(why) {
  const box = $("homeDoor"); if (!box) return; box.hidden = false; const key = "cloud" + why + entering; if (key === drawn) return; drawn = key; const make = (tag, text, name) => { const e = document.createElement(tag); e.textContent = text; if (name) e.className = name; return e; }, list = [make("h2", "ТРОБОТ НА СЕРВЕРЕ · НАСТОЯЩИЕ МОНЕТЫ")];
  if (why === "enter") { list.push(make("p", "Он работает, когда у тебя нет света и компьютер выключен. У него свой кошелёк, а вернуть монеты он может только на твой адрес.")); const go = make("button", "ВОЙТИ ПОДПИСЬЮ В PHANTOM", "key big"); go.type = "button"; go.onclick = () => enter("solana"); list.push(go); if (!window.trobotPhantom?.ready()) { const a = make("a", "ОТКРЫТЬ В ПРИЛОЖЕНИИ PHANTOM (ТЕЛЕФОН)", "key big"); a.href = "https://phantom.app/ul/browse/" + encodeURIComponent(location.origin + location.pathname + "#solana") + "?ref=" + encodeURIComponent(location.origin); list.push(a); } }
  const say = entering || (why === "wakes" ? "Сервер просыпается, это до минуты. Страница подключится сама." : why === "opening" ? "Вошёл. Подключаюсь…" : ""); if (say) { const p = make("p", say, "say"); p.setAttribute("role", "status"); list.push(p); } list.push(make("p", "Подпись ничего не переводит и ничего не стоит: она только показывает серверу, что кошелёк твой.", "small")); box.replaceChildren(...list);
}
window.trobotHome = { get, card, get state() { return state; } };
})();
