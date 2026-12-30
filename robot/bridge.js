/* ONLINE on the site is the real thing (the owner, 30.12.2026: "a robot to practise with is OFFLINE; ONLINE is my POLIS and ATLAS, my deals, my history
   and the exchange, and here it is only a shell"). The page of the home Trobot is shown here whole. What it asks goes through the little window the Trobot
   itself opens (ui/pult.js): it decides who is let in and what may be asked; no key of a wallet or of an exchange ever comes to this page. */
"use strict";
(() => {
const HOME = "http://localhost:8377", asked = new Map(), $ = (id) => document.getElementById(id); let win = null, last = 0, state = "none", old = 0, clock = 0;
const alive = () => !!win && !win.closed;
function ask(o, wait) { return new Promise((ok, no) => { if (!alive()) return no(Error("away")); const id = ++last, t = setTimeout(() => { asked.delete(id); no(Error("silent")); }, wait); asked.set(id, (x) => { clearTimeout(t); asked.delete(id); ok(x); }); win.postMessage({ trobot: "ask", id, ...o }, HOME); }); }
addEventListener("message", (e) => { if (e.origin !== HOME || !e.source) return; const m = e.data; if (m?.trobot === "hello") { win = e.source; if (state === "none" || state === "lost") state = "opening"; } else if (m?.trobot === "answer") asked.get(m.id)?.(m); });
const away = (path, why) => ({ status: 200, body: path.startsWith("/api/solana") ? { place: "solana", away: why } : path === "/api/real" ? { place: "real", closed: true, away: why, vault: { open: false } } : { error: "Тробот не подключён" } });
/** The answer of the home Trobot to what its page asks, or the word why there is none. */
async function get(path, options) {
  if (!alive()) { if (state !== "opening" || Date.now() - clock > 9000) state = state === "none" ? "none" : "lost"; return away(path, state); }
  const post = options?.method === "POST"; if (post && path !== "/api/solana") return { status: 400, body: { error: "Биржей управляют в программе на твоём компьютере" } };
  try {
    const r = await ask({ do: "page", path, body: post ? JSON.parse(options.body) : undefined }, post ? 90000 : 9000); old = 0;
    if (r.wait) { state = r.wait; return away(path, state); } if (r.error) return { status: 400, body: { error: r.error } }; state = "on"; const b = r.data.body;
    if (b.door) { state = "door"; return away(path, state); } if (path === "/api/real" && b.closed) return away(path, "key"); return { status: r.data.status, body: b };
  } catch { if (++old > 1) state = alive() ? "old" : "lost"; return post ? { status: 400, body: { error: "Тробот не ответил" } } : away(path, state); }
}
const SAY = {
  none: "", opening: "Открываю окно Тробота на этом компьютере…", allow: "Нажми «ПУСТИТЬ» в окне Тробота.", door: "Войди в окне Тробота: логин и пароль от домашнего робота, не от кабинета сайта.",
  lost: "Тробот не отвечает. Проверь, что TroBot запущен на этом компьютере, и нажми ещё раз.", old: "На компьютере работает прежняя версия TroBot, она ещё не умеет показывать себя здесь. Закрой его чёрное окно и запусти TroBot снова. Монеты это не тронет.", key: "Тробот подключён, но ключа биржи у него ещё нет, или сейф с ключом заперт.",
};
let drawn = "";
/** The card that stands in place of the real desk until the Trobot answers. */
function card(place, why) {
  const box = $("homeDoor"); if (!box) return; box.hidden = !place; const key = place + why; if (!place || key === drawn) { if (!place) drawn = ""; return; } drawn = key;
  const make = (tag, text, name) => { const e = document.createElement(tag); if (text) e.textContent = text; if (name) e.className = name; return e; }, real = place === "real", out = [make("h2", real ? "БИРЖА · НАСТОЯЩИЕ СДЕЛКИ" : "МОИ POLIS ⇄ ATLAS · НАСТОЯЩИЕ МОНЕТЫ")];
  out.push(make("p", real ? "Здесь твой счёт на бирже: сделки, ордера и график. Учебные роботы живут в ОФЛАЙН." : "Здесь твой настоящий робот: сколько ты внёс, сколько сейчас, каждый обмен, история и позиции Orca. Учебные роботы живут в ОФЛАЙН."));
  const go = make("button", why === "none" ? "ПОДКЛЮЧИТЬ МОЕГО ТРОБОТА" : "ПОДКЛЮЧИТЬ ЕЩЁ РАЗ", "key big"); go.type = "button"; go.onclick = () => { win = window.open(HOME + "/pult", "trobot-pult", "popup,width=460,height=460"); state = "opening"; clock = Date.now(); old = 0; card(place, "opening"); };
  if (why === "key") { const a = make("a", "ВВЕСТИ КЛЮЧ API В ПРОГРАММЕ", "key big"); a.href = HOME + "/"; a.target = "_blank"; a.rel = "noopener"; out.push(a, make("p", "Откроется твой Тробот на этом компьютере: там БИРЖА, раздел «Вход и биржа». Ключ останется у тебя, сайт его не увидит. Вернись сюда, и сделки появятся сами.")); } else out.push(go);
  if (SAY[why]) { const p = make("p", SAY[why], "say"); p.setAttribute("role", "status"); out.push(p); }
  out.push(make("p", "Робот с настоящими монетами работает на твоём компьютере, и ключи остаются там. Закроешь эту страницу, он продолжит.", "small")); box.replaceChildren(...out);
}
window.trobotHome = { get, card, get state() { return state; } };
})();
