/* ONLINE on the site is the real thing (the owner, 30.12.2026: "a robot to practise with is OFFLINE; ONLINE is my POLIS and ATLAS, my deals, my history
   and the exchange, and here it is only a shell"). The page of the home Trobot is shown here whole. What it asks goes through the little window the Trobot
   itself opens (ui/pult.js): it decides who is let in and what may be asked; no key of a wallet or of an exchange ever comes to this page.
   The window is needed once. It gives a pass and closes, and from then on the page speaks to the Trobot by itself (core/site.mjs): the owner closed the
   window that shut everything from them, and the robot was gone from the page two seconds later. */
"use strict";
(() => {
const HOME = "http://localhost:8377", asked = new Map(), $ = (id) => document.getElementById(id); let win = null, last = 0, state = "none", old = 0, clock = 0;
const out = window.fetch.bind(window), KEY = "trobot-pass"; let pass = null, asking = null, proven = false; try { pass = localStorage.getItem(KEY); } catch { /* no memory: then by the window */ } if (pass) state = "opening";
const forget = () => { pass = null; proven = false; try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } };
const call = (path, body) => out(HOME + "/site", { method: "POST", headers: { "content-type": "application/json", "x-pass": pass }, body: JSON.stringify({ path, body }) }).then(async (r) => ({ status: r.status, body: await r.json() }));
/** Straight to the Trobot. The first time the browser itself asks whether the site may; until it is answered nothing else is asked. */
async function direct(path, body) {
  if (!proven) { asking ||= call("/api/solana").finally(() => { asking = null; }); const first = await Promise.race([asking.catch(() => "no"), new Promise((k) => setTimeout(() => k("asks"), 1800))]); if (first === "asks") return away(path, state = "asks"); if (first === "no") return away(path, state = "denied"); if (first.status === 401) { forget(); return away(path, state = "none"); } proven = true; }
  try { const r = await call(path, body); if (r.status === 401) { forget(); return away(path, state = "none"); } state = "on"; if (r.body.robot?.address) try { localStorage.setItem("galia-trobot-address", r.body.robot.address); } catch { /* the Safe will not count them */ } if (path === "/api/real" && r.body.closed) return away(path, "key"); return r; } catch { if (body) return { status: 400, body: { error: "Тробот не ответил" } }; return away(path, state = "lost"); }
}
const alive = () => !!win && !win.closed;
function ask(o, wait) { return new Promise((ok, no) => { if (!alive()) return no(Error("away")); const id = ++last, t = setTimeout(() => { asked.delete(id); no(Error("silent")); }, wait); asked.set(id, (x) => { clearTimeout(t); asked.delete(id); ok(x); }); win.postMessage({ trobot: "ask", id, ...o }, HOME); }); }
addEventListener("message", (e) => { if (e.origin !== HOME || !e.source) return; const m = e.data; if (m?.trobot === "hello") { win = e.source; old = 0; if (state === "none" || state === "lost") state = "opening"; } else if (m?.trobot === "answer") asked.get(m.id)?.(m); else if (m?.trobot === "pass" && typeof m.pass === "string" && m.pass.length < 100) { pass = m.pass; proven = false; state = "opening"; try { localStorage.setItem(KEY, pass); } catch { /* for this page only */ } } });
const away = (path, why) => ({ status: 200, body: path.startsWith("/api/solana") ? { place: "solana", away: why } : path === "/api/real" ? { place: "real", closed: true, away: why, vault: { open: false } } : { error: "Тробот не подключён" } });
/** The answer of the home Trobot to what its page asks, or the word why there is none. */
async function get(path, options) {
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
  const box = $("homeDoor"); if (!box) return; box.hidden = !place; const key = place + why; if (!place || key === drawn) { if (!place) drawn = ""; return; } drawn = key;
  const make = (tag, text, name) => { const e = document.createElement(tag); if (text) e.textContent = text; if (name) e.className = name; return e; }, real = place === "real", out = [make("h2", real ? "БИРЖА · НАСТОЯЩИЕ СДЕЛКИ" : "МОИ POLIS ⇄ ATLAS · НАСТОЯЩИЕ МОНЕТЫ")];
  out.push(make("p", real ? "Здесь твой счёт на бирже: сделки, ордера и график. Учебные роботы живут в ОФЛАЙН." : "Здесь твой настоящий робот: сколько ты внёс, сколько сейчас, каждый обмен, история и позиции Orca. Учебные роботы живут в ОФЛАЙН."));
  const go = make("button", why === "none" ? "ПОДКЛЮЧИТЬ МОЕГО ТРОБОТА" : "ПОДКЛЮЧИТЬ ЕЩЁ РАЗ", "key big"); go.type = "button"; go.onclick = () => { if (pass && why !== "none") { proven = false; state = "opening"; card(place, "opening"); return; } const x = (screen.availLeft || 0) + screen.availWidth - 440, y = (screen.availTop || 0) + screen.availHeight - 420; win = null; window.open(HOME + "/pult", "trobot-pult", `popup,width=420,height=360,left=${Math.max(0, x)},top=${Math.max(0, y)}`); state = "opening"; clock = Date.now(); old = 0; card(place, "opening"); };
  if (why === "key") { const a = make("a", "ВВЕСТИ КЛЮЧ API В ПРОГРАММЕ", "key big"); a.href = HOME + "/#real"; a.target = "_blank"; a.rel = "noopener"; out.push(a, make("p", "Откроется твой Тробот на этом компьютере: там БИРЖА, раздел «Вход и биржа». Ключ останется у тебя, сайт его не увидит. Вернись сюда, и сделки появятся сами.")); } else out.push(go);
  if (SAY[why]) { const p = make("p", SAY[why], "say"); p.setAttribute("role", "status"); out.push(p); }
  out.push(make("p", "Робот с настоящими монетами работает на твоём компьютере, и ключи остаются там. Закроешь эту страницу, он продолжит.", "small")); box.replaceChildren(...out);
}
window.trobotHome = { get, card, get state() { return state; } };
})();
