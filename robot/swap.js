"use strict";
/* All in a room of its own: Phantom nails the names phantom and solana to the page, and a script that takes one of them at the
   top does not start at all (27.12.2026: the button did nothing). Only drawSwap goes out. */
(() => {
/* The window of a real exchange. The bot prepares and shows; Phantom asks the owner and signs. This page never sees a key.
   Phantom is found the common way of the wallets of Solana (Wallet Standard): it takes the record as bytes. */
let real = null;   // what the bot has said last
const wallets = [], walletApi = { register: (...l) => { wallets.push(...l); setTimeout(wake, 0); return () => {}; }, get: () => wallets, on: () => () => {} };
addEventListener("wallet-standard:register-wallet", (e) => { try { e.detail(walletApi); } catch { /* a foreign wallet with its own ways */ } });
const phantom = () => wallets.find((w) => w.name === "Phantom" && w.features?.["standard:connect"] && w.features["solana:signAndSendTransaction"]);
/* The wallet of the page: connected or not, and is it the one the bot looks at. The first time Phantom asks the owner; after
   that it is remembered by Phantom itself, and only "disconnect" makes it forget. */
const Wallet = { account: null, busy: false, tried: false, error: "", installed: () => !!phantom() };
const short = (a) => a.slice(0, 4) + "…" + a.slice(-4);
async function wake() {
  const w = phantom(); if (!w || Wallet.tried) { drawWallet(); return; } Wallet.tried = true;
  w.features["standard:events"]?.on?.("change", (x) => { if (x.accounts) { Wallet.account = x.accounts[0] || null; drawWallet(); } });
  try { const r = await w.features["standard:connect"].connect({ silent: true }); Wallet.account = r?.accounts?.[0] || null; } catch { /* not connected before */ } drawWallet();
}
async function connectWallet() {
  const w = phantom(); if (!w || Wallet.busy && Date.now() - Wallet.busy < 12000) { drawWallet(); return null; } const mine = Wallet.busy = Date.now(); Wallet.error = ""; drawWallet();
  try { const r = await w.features["standard:connect"].connect(); Wallet.account = r?.accounts?.[0] || w.accounts?.[0] || null; if (!Wallet.account) Wallet.error = "Phantom не дал адрес"; else if (real && !real.address) await askSwap({ do: "address", address: Wallet.account.address }); }
  catch (e) { Wallet.error = sayWhy(e) ? "Ты отказался подключать" : "Phantom не открылся. Разблокируй его и нажми ещё раз"; } finally { if (Wallet.busy === mine) Wallet.busy = false; drawWallet(); } return Wallet.account;
}
function drawWallet() {
  const here = phantom(), a = Wallet.account, same = a && real?.address === short(a.address), bar = $("walletBar"), go = $("walletGo"), say = (cls, text, help, key, on = true) => { bar.className = cls; $("walletSay").textContent = text; $("walletHelp").textContent = help; go.hidden = !key; if (key && go.textContent !== key) go.textContent = key; go.disabled = !on; }; $("walletOff").hidden = !a || !here?.features["standard:disconnect"];
  if (!here) say("odd", "Phantom не виден", "Открой эту страницу в Brave, где стоит Phantom. Если он там: в меню расширений разреши ему работать на этом сайте и обнови страницу.", "ОБНОВИТЬ СТРАНИЦУ");
  else if (Wallet.busy && Date.now() - Wallet.busy >= 12000) say("odd", "Phantom ждёт тебя, но окно спряталось", "Нажми на значок Phantom справа от адреса страницы (или на значок-пазл), введи там свой пароль и разреши подключение.", "ПОЗВАТЬ ЕЩЁ РАЗ");
  else if (Wallet.busy) say("", "Жду тебя в окне Phantom", "Окно могло открыться справа вверху, у значка расширений.", "ЖДУ…", false);
  else if (!a) say(Wallet.error ? "odd" : "", Wallet.error || "Кошелёк не подключён", "Подключение только показывает боту адрес. Деньги без твоей подписи не двигаются.", "ПОДКЛЮЧИТЬ PHANTOM");
  else if (!real?.address) say("", "Подключён " + short(a.address), "Бот ещё не смотрит этот кошелёк.", "СМОТРЕТЬ ЭТОТ КОШЕЛЁК");
  else if (!same) say("odd", "В Phantom другой кошелёк: " + short(a.address), "Бот смотрит " + real.address + ". Переключи счёт в Phantom или смотри этот.", "СМОТРЕТЬ ЭТОТ КОШЕЛЁК", !real.swap?.order || real.swap.order.state === "shown");
  else say("good", "Кошелёк подключён: " + short(a.address), "Запросы на подпись приходят только после твоей кнопки ниже.", "");
}
$("walletGo").onclick = () => { if (!phantom()) location.reload(); else if (Wallet.account && real && real.address !== short(Wallet.account.address)) askSwap({ do: "address", address: Wallet.account.address }).then(drawWallet); else connectWallet(); };
$("walletOff").onclick = async () => { try { await phantom()?.features["standard:disconnect"]?.disconnect(); } catch { /* it forgets anyway */ } Wallet.account = null; Wallet.error = ""; drawWallet(); };
/** For the door of the Trobot at the server (site/bridge.js): whose wallet it is, and a signature under words, not under money. */
window.trobotPhantom = { ready: () => !!phantom()?.features["solana:signMessage"], account: async () => (Wallet.account || await connectWallet())?.address || null, sign: async (text) => { const w = phantom(), account = (await w.features["standard:connect"].connect())?.accounts?.[0] || Wallet.account, [r] = await w.features["solana:signMessage"].signMessage({ account, message: new TextEncoder().encode(text) }); return btoa(String.fromCharCode(...r.signature)); } };
const SIGNS = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function base58(bytes) { let n = 0n, s = ""; for (const b of bytes) n = n * 256n + BigInt(b); while (n) { s = SIGNS[Number(n % 58n)] + s; n /= 58n; } for (const b of bytes) { if (b) break; s = "1" + s; } return s; }
const coins = (x, name) => (x ? num(x, x >= 1000 || Number.isInteger(x) ? 0 : x >= 1 ? 2 : 6) : "0") + " " + name;
let signing = false;
// ATLAS and POLIS only in whole numbers, and a little always stays.
const can = (n) => { const x = real?.purse?.[n] || 0, s = real?.stay?.[n] || 0; return n === "USDC" ? x : Math.max(0, Math.floor(x - s)); };
function drawSwap(s) {
  real = s; drawWallet(); drawRobot(s); drawCabinet(s); window.drawLive?.(s, { start: () => $("botGo").click(), ask: askSwap, ways: WAYNAME });   const w = s.swap; $("swapWin").hidden = !w || !s.address; if (!w || !s.address) return; const free = s.purse || {}, o = w.order, from = $("swapFrom").value, busy = (id) => document.activeElement === $(id);
  $("swapFree").textContent = "Свободно на кошельке: " + ["POLIS", "ATLAS", "USDC"].map((n) => coins(free[n] || 0, n)).join(", ") + ". 10 POLIS и 100 ATLAS не трогаю, меняю только целыми. То, что лежит в Orca, сюда не входит."; for (const k of ["one", "day", "loss"]) if (!busy("lim-" + k)) $("lim-" + k).value = w.limits[k] >= 1e9 ? "" : String(w.limits[k]).replace(".", ",");
  $("swapShow").disabled = w.busy || !!o && o.state !== "shown"; $("swapShow").textContent = w.busy ? "ГОТОВЛЮ…" : "ПОКАЗАТЬ ОБМЕН"; $("swapHalf").textContent = "взять, сколько можно: " + coins(can(from), from); if (w.note) $("swapMsg").textContent = w.note;
  const card = $("swapCard"); card.hidden = !o; if (o) {
    const row = (a, b, name) => { const r = box("div", "row"); r.append(box("span", "", a), box("b", name || "", b)); return r; }, say = { shown: o.wait > 0 ? `цена держится ещё ${Math.ceil(o.wait / 1000)} с` : "цена устарела, покажи заново", signing: "ЖДУ ПОДПИСИ В PHANTOM", sent: "ОТПРАВЛЕНО, ЖДУ ОТВЕТА СЕТИ", lost: "НЕ ЗНАЮ, УШЛО ЛИ. Спрашиваю сеть, новый обмен пока не начать" }[o.state];
    $("swapRows").replaceChildren(row("Отдаёшь", coins(o.give, o.from) + " (" + usd(o.value) + ")"), row("Получишь примерно", coins(o.get, o.to), "good"), row("Не меньше, иначе обмена не будет", coins(o.min, o.to)), row("Теряется на обмене", num(o.loss, 2) + "%"), row("Плата сети", num(o.sol, 6) + " SOL"), row("Останется на комиссии", num(o.left, 4) + " SOL"), row("Через", o.route || "Jupiter"), row("Сейчас", say)); $("swapSign").textContent = Wallet.account ? "ПОДПИСАТЬ В PHANTOM" : "ПОДКЛЮЧИТЬ PHANTOM"; $("swapSign").hidden = o.state !== "shown"; $("swapSign").disabled = signing || !(o.wait > 0); $("swapNo").hidden = o.state !== "shown";
  }
  const v = JSON.stringify(w.list); if ($("swapList").dataset.v === v) return; $("swapList").dataset.v = v;
  $("swapList").replaceChildren(...(w.list.length ? [box("b", "", "ЖУРНАЛ НАСТОЯЩИХ ОБМЕНОВ")] : []), ...w.list.map(deal));
}
function deal(x) {
  return box("p", x.state === "done" ? "" : "bad", new Date(x.t).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + " · " + (x.state === "done" ? `отдал ${coins(x.gave, x.from)}, получил ${coins(x.got, x.to)}; обещано ${coins(x.get, x.to)} (${x.got >= x.get ? "+" : "−"}${num(Math.abs(x.got / x.get - 1) * 100, 2)}%), сеть ${num(x.sol, 6)} SOL` : `${coins(x.give, x.from)} → ${x.to}: не прошёл`));
}
/* What the bot would do now with the free tokens, by the settings copied from the play account. One key does all: the exchange is
   prepared and rehearsed, and the request goes to Phantom at once; the numbers stand on the card meanwhile. */
const WAYNAME = { hold: "ДЕРЖИ", auto: "АВТОПИЛОТ", wide: "ШИРОКИЙ ХОД", limit: "У ПРЕДЕЛА", swing: "МЕЛКИЕ КАЧЕЛИ", range: "БОКОВИК", up: "ВВЕРХ", down: "ВНИЗ", contra: "ПРОТИВ ТОЛПЫ", break: "ПРОБОЙ", figure: "ФИГУРЫ", knife: "НОЖИ" };
let going = false; const title = document.title;
function drawCabinet(s) {
  const x = s.cabinet, w = Wallet.account && s.address === short(Wallet.account.address); $("cab").hidden = !s.address; if (!x) return; const c = x.config, o = s.swap?.order, open = o && o.state !== "shown", ready = !!x.from;
  $("cabWay").textContent = c ? `${WAYNAME[c.mode] || c.mode}, шаг ${num(c.step * 100, 0)}%, перенесено ${new Date(c.at).toLocaleDateString("ru-RU")}` : ""; $("cabCashBox").hidden = !c; if (c) $("cabCash").checked = c.cash; $("cabCopy").textContent = c ? "ПЕРЕНЕСТИ ЗАНОВО" : "ПЕРЕНЕСТИ НАСТРОЙКИ С УЧЕБНОГО"; $("cabCopy").classList.toggle("big", !c);
  $("cabSay").textContent = !c ? "Настройки ещё не перенесены. Нажми кнопку: возьму режим и шаг из ОФЛАЙНА и скажу, что сделал бы сейчас с твоими свободными монетами." : (x.parts ? `Свободно на ${usd(x.all)}. По этим настройкам сейчас надо держать: POLIS ${num(x.parts[0] * 100, 0)}%, ATLAS ${num(x.parts[1] * 100, 0)}%${x.parts[2] ? `, USDC ${num(x.parts[2] * 100, 0)}%` : ""}. ` : "") + (ready ? `Поменять ${coins(x.amount, x.from)} (${usd(x.value)}) на ${x.to}.` + (x.rest > 0.05 ? ` Ещё ${usd(x.rest)} потом: на один обмен стоит предел.` : "") : x.why || "");
  const bot = !!s.robot?.address, aim = s.robot?.told?.parts || x.parts; $("cabName").textContent = bot ? "НАСТРОЙКИ ТРОБОТА" : "БОТ ПРЕДЛАГАЕТ"; if (bot && c) $("cabSay").textContent = aim ? `По ним сейчас надо держать: POLIS ${num(aim[0] * 100, 0)}%, ATLAS ${num(aim[1] * 100, 0)}%${aim[2] ? `, USDC ${num(aim[2] * 100, 0)}%` : ""}.` : x.why || "";
  const go = $("cabGo"); go.hidden = bot || !c || !ready && !open; go.disabled = going || !!open; go.textContent = open ? "ЖДУ ОТВЕТА СЕТИ…" : going ? "ГОТОВЛЮ, ЖДИ ОКНО PHANTOM…" : w ? `ПРИСЛАТЬ ЗАПРОС В PHANTOM: ${coins(x.amount || 0, x.from || "")} → ${x.to || ""}` : "СНАЧАЛА ПОДКЛЮЧИ PHANTOM"; document.title = s.robot?.on ? "▶ " + title : ready && !open && !bot ? "● ЕСТЬ ОБМЕН · " + title : title;
}
async function request(from, to, amount) {
  if (going || signing) return; going = true; $("cabMsg").textContent = "Готовлю обмен и репетирую в сети…"; if (real) drawCabinet(real);
  try { if (!Wallet.account && !await connectWallet()) { $("cabMsg").textContent = Wallet.error || "Кошелёк не подключён"; return; } if (!await askSwap({ do: "swap-show", from, to, amount })) { $("cabMsg").textContent = $("swapMsg").textContent; return; } $("cabMsg").textContent = "Запрос отправлен в Phantom. Окно не видно? Нажми на его значок справа от адреса страницы."; await signSwap(); $("cabMsg").textContent = $("swapMsg").textContent; } finally { going = false; if (real) drawCabinet(real); }
}
$("cabGo").onclick = () => { const x = real?.cabinet; if (!(Wallet.account && real.address === short(Wallet.account.address))) { connectWallet(); return; } if (x?.from) request(x.from, x.to, x.amount); };
$("cabCopy").onclick = async () => { if (await askSwap({ do: "cabinet-copy" })) $("cabMsg").textContent = "Перенёс режим и шаг. Продажа обеих в USDC здесь выключена, включи галочкой, если хочешь"; else $("cabMsg").textContent = $("swapMsg").textContent; };
$("cabCash").onchange = () => askSwap({ do: "cabinet-set", cash: $("cabCash").checked });
/* From the time machine: the settings are copied and the cabinet is opened. */
window.toCabinet = async () => { document.querySelector("[data-place=solana]").click(); await askSwap({ do: "cabinet-copy" }); $("cabMsg").textContent = "Настройки перенесены из ОФЛАЙНА"; scrollTo(0, 0); };
/* The door of the cabinet. Behind it each has his own wallet and his own Trobot; the Trobots work on when it is shut. */
window.drawDoor = (s) => {
  const shut = !!s.door; $("sol").classList.toggle("locked", shut); $("whoForm").hidden = !shut; if (!shut) { $("whoAmI").textContent = s.who ? "Кабинет: " + s.who : ""; return false; } real = null; document.title = title;
  $("whoTitle").textContent = s.door.first ? "ПРИДУМАЙ ВХОД В КАБИНЕТ" : "ВХОД В КАБИНЕТ"; $("whoText").textContent = s.door.first ? "Логин любой, пароль можно простой или пустой. Кошелёк и Тробот, которые уже есть, останутся за этим входом." : "У каждого свой вход, свой кошелёк и свой Тробот. Работающие Троботы продолжают и без входа."; $("whoGo").hidden = s.door.first; $("whoMake").classList.toggle("big", s.door.first); return true;
};
async function door(what) {
  $("whoMsg").textContent = "…"; const keep = $("whoKeep").checked, r = await fetch("/api/solana", { method: "POST", headers: { "content-type": "application/json", "x-trobot": token }, body: JSON.stringify({ do: what, name: $("whoName").value, password: $("whoPass").value, keep }) }).catch(() => null), j = await r?.json().catch(() => null); if (r?.status === 403) { location.reload(); return; } if (!r?.ok) { $("whoMsg").textContent = j?.error || "Бот не отвечает"; return; }
  $("whoPass").value = ""; $("whoMsg").textContent = ""; try { localStorage.removeItem("trobot-who"); sessionStorage.removeItem("trobot-who"); (keep ? localStorage : sessionStorage).setItem("trobot-who", j.session); } catch { $("whoMsg").textContent = "Браузер не даёт запомнить вход"; } delete j.session; draw(j);
}
$("whoForm").onsubmit = (e) => { e.preventDefault(); door($("whoGo").hidden ? "make" : "enter"); }; $("whoMake").onclick = () => door("make");
$("whoOut").onclick = async () => { await askSwap({ do: "leave" }); try { localStorage.removeItem("trobot-who"); sessionStorage.removeItem("trobot-who"); } catch { /* nothing was kept */ } load(); };
/* The robot: its own small wallet, one signature to fill it, one key to start it. */
let wrong = "", tries = 0, making = false, sureKey = 0, sureBack = 0, sureClose = 0;
function drawRobot(s) {
  const r = s.robot; $("bot").hidden = !s.address || !r; if (!r || !s.address) return; if (r.broken) { $("botSay").textContent = r.broken; for (const id of ["botMake", "botFund", "botRun", "botMore"]) $(id).hidden = true; return; } const p = r.purse, some = p && r.worth > 0.4, need = !!r.address && !r.back && p && (!some || p.sol < r.rules.floor), busy = (id) => document.activeElement === $(id), o = r.order;
  $("botSay").textContent = r.moved ? "переехал на сервер" : !r.address ? "сам меняет ATLAS и POLIS, без окон Phantom" : r.back ? "возвращаю монеты" : r.on ? "РАБОТАЕТ САМ" : "стоит"; $("bot").className = r.on ? "good" : "";
  $("botText").textContent = !r.address ? "У Тробота будет свой маленький кошелёк. Ключ от него создаст и запрёт этот компьютер. К твоему основному кошельку и к позициям Orca Тробот доступа не имеет: у него есть только то, что ты ему дашь." : p ? `${r.proved ? "Возврат проверен. " : some ? "Возврат ещё не проверен: сначала дай немного и нажми ПРОВЕРИТЬ ВОЗВРАТ. " : ""}Твои деньги у Тробота: ${coins(p.POLIS, "POLIS")}, ${coins(p.ATLAS, "ATLAS")}${p.USDC > 0.001 ? ", " + coins(p.USDC, "USDC") : ""}, всего ${usd(r.worth)}; на комиссии ${num(p.sol, 4)} SOL. Обменов сделано: ${r.count}.` : "Смотрю, что у Тробота в кошельке…";
  $("botMake").hidden = !!r.address; $("botMake").disabled = making; $("botFund").hidden = !r.address || !!r.moved; $("botHome").hidden = !some; const give = fits(r, can("POLIS"), can("ATLAS")), orca = (s.list || []).filter((x) => x.names[0] === "POLIS").reduce((a, x) => a + (x.worth || 0), 0); $("botCan").textContent = `ДАТЬ. Свободно на твоём кошельке, можно дать до ${coins(give[0], "POLIS")} и ${coins(give[1], "ATLAS")}.` + (orca > 1 ? ` Ещё ${usd(orca)} лежит в Orca: чтобы дать и их, сначала сними там часть позиции на сайте orca.so.` : ""); if (some) $("botCanOut").textContent = `ВЗЯТЬ ОБРАТНО. Можно до ${coins(Math.max(0, Math.floor(p.POLIS - s.stay.POLIS)), "POLIS")} и ${coins(Math.max(0, Math.floor(p.ATLAS - s.stay.ATLAS)), "ATLAS")}.`; $("botFill").disabled = $("botOut").disabled = making || r.back; if (need && !$("botPolis").dataset.set && s.purse) { $("botPolis").dataset.set = 1; const f = fits(r, can("POLIS"), can("ATLAS")); $("botPolis").value = f[0]; $("botAtlas").value = f[1]; }
  $("botRun").hidden = !r.address || !!r.moved || !some && !r.on; $("botGo").textContent = r.on ? "СТОП" : "СТАРТ: ТОРГОВАТЬ САМОМУ"; $("botGo").classList.toggle("stop", r.on); $("botGo").disabled = r.back; $("botTry").hidden = !!r.proved || !some; $("botTry").disabled = r.back || making; $("botGiveBox").hidden = !r.proved; if (!busy("botGive")) $("botGive").value = r.give ? String(r.give).replace(".", ",") : ""; $("botMore").hidden = !r.address; $("botAddress").textContent = r.address ? "Адрес Тробота: " + r.address : "";
  $("botMsg").classList.toggle("wrong", !!wrong); if (wrong && !making) $("botMsg").textContent = wrong; else if (!making) $("botMsg").textContent = o && ["signing", "sent", "lost"].includes(o.state) ? `Меняю ${coins(o.give, o.from)} на ${o.to}, жду ответа сети` : r.note || (r.on ? "Смотрю рынок" : need ? "Впиши, сколько дать, и нажми ПОПОЛНИТЬ: одна подпись в Phantom. SOL на комиссии добавлю сам, 0,004" : ""); for (const k of ["one", "day", "loss"]) if (!busy("bot-" + k)) $("bot-" + k).value = r.limits[k] >= 1e9 ? "" : String(r.limits[k]).replace(".", ",");
  if (Date.now() > sureKey) $("botKey").textContent = "СКОПИРОВАТЬ ЗАПАСНОЙ КЛЮЧ"; if (Date.now() > sureBack) $("botBack").textContent = "ВЫВЕСТИ ВСЁ"; if (Date.now() > sureClose) $("botClose").textContent = "ЗАКРЫТЬ ТРОБОТА СОВСЕМ"; $("botBack").disabled = $("botClose").disabled = r.back;
  const v = JSON.stringify([r.list, r.returns]); if ($("botList").dataset.v !== v) { $("botList").dataset.v = v; $("botList").replaceChildren(...(r.list.length ? [box("b", "", "ЧТО СДЕЛАЛ ТРОБОТ")] : []), ...r.list.map(deal), ...(r.returns.length ? [box("b", "", "ЧТО ОН ПРИСЛАЛ ОБРАТНО")] : []), ...r.returns.map((x) => box("p", "", new Date(x.t).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + " · " + { test: "проверка", give: "излишек", back: "вывод всего", out: "вывод", close: "закрытие" }[x.kind] + ": пришло " + ["POLIS", "ATLAS", "USDC", "SOL"].filter((n) => x.came[n] > 0).map((n) => coins(x.came[n], n)).join(", ")))); }
}
const tell = (t, bad = false) => { wrong = bad ? t : ""; $("botMsg").classList.toggle("wrong", bad); $("botMsg").textContent = t; }, act2 = async (body, wait, done) => { if (making) return null; making = true; tell(wait); try { const j = await askSwap(body); if (j) tell(done); else tell($("swapMsg").textContent || "Не вышло", true); return j; } finally { setTimeout(() => { making = false; }, 4000); } };
$("botMake").onclick = () => act2({ do: "robot-create" }, "Создаю кошелёк и запираю ключ…", "Кошелёк Тробота готов. Теперь дай ему монеты");
$("botGo").onclick = () => real?.robot?.on ? act2({ do: "robot-stop" }, "Останавливаю…", "Остановлен") : act2({ do: "robot-start", keep: $("botKeep").checked }, "Запускаю…", "Работает сам");
/* As much as may be given now: before the return is proved only a little, so what is above it is cut, both alike. */
const fits = (r, polis, atlas) => { const p = r.price, most = Infinity, free = [Math.min(polis, can("POLIS")), Math.min(atlas, can("ATLAS"))], short0 = free[0] < Math.floor(polis) || free[1] < Math.floor(atlas); [polis, atlas] = free; const sum = p ? polis * p[0] + atlas * p[1] : 0; if (!(sum > most)) return [Math.floor(polis), Math.floor(atlas), short0, short0]; const k = Math.max(0, most) / sum; return [Math.floor(polis * k), Math.floor(atlas * k), true, false]; };
const fill = async (sol) => {
  if (making) return; const w = phantom(), r0 = real?.robot; if (!w) { tell("Phantom не виден, смотри подсказку наверху", true); return; } making = true; const mine = tries += 1; let given = false;
  const free = () => { if (mine === tries) making = false; };
  try {
    tell("Проверяю кошелёк…"); if (!Wallet.account && !await connectWallet()) { tell(Wallet.error || "Кошелёк не подключён", true); return; } if (real.address !== short(Wallet.account.address)) { tell("В Phantom открыт другой кошелёк: " + short(Wallet.account.address), true); return; }
    if (!sol && !(typed("botPolis") + typed("botAtlas") > 0)) { const m = fits(real.robot, can("POLIS"), can("ATLAS")); $("botPolis").value = m[0]; $("botAtlas").value = m[1]; tell(m[0] + m[1] > 0 ? "Поля были пустые. Вписал, сколько можно: проверь и нажми ПОПОЛНИТЬ ещё раз" : "Свободных монет на твоём кошельке нет: всё у Тробота или в Orca", true); return; }
    const [polis, atlas, cut, less] = sol ? [0, 0] : fits(real.robot, typed("botPolis"), typed("botAtlas")); if (cut) { $("botPolis").value = polis; $("botAtlas").value = atlas; } if (cut && !(polis + atlas > 0)) { tell(less ? "Свободных монет на твоём кошельке нет: всё у Тробота или в Orca" : r0.proved ? "У Тробота уже предел, $" + r0.rules.most : "Больше Тробот пока не примет. Сначала проверь возврат", true); return; }
    tell((cut ? `Взял ${polis} POLIS и ${atlas} ATLAS: ${less ? "больше свободных нет" : r0.proved ? "больше $" + r0.rules.most + " пока нельзя" : "до проверки возврата больше $2 не беру"}. ` : "") + "Готовлю и репетирую в сети…"); const r = await askSwap({ do: "robot-fund", sums: sol ? { polis, atlas, sol } : { polis, atlas } }); if (!r?.tx) { tell($("swapMsg").textContent || "Не вышло подготовить", true); return; }
    // The account is asked anew: Phantom refuses one that it has given long ago.
    const account = (await w.features["standard:connect"].connect())?.accounts?.[0] || Wallet.account; tell(`Окно Phantom: отдаёшь ${sol ? num(sol, 3) + " SOL на комиссии" : polis + " POLIS и " + atlas + " ATLAS"} Троботу. Подпиши. Окна нет? Нажми на значок Phantom справа от адреса страницы`); given = true; const clock = setTimeout(() => { if (mine === tries && making) { making = false; tell("Phantom молчит уже минуту. Нажми на его значок справа от адреса: запрос может ждать там. Если его нет, нажми ПОПОЛНИТЬ ещё раз", true); } }, 60000);
    let signature; try { [{ signature }] = await w.features["solana:signAndSendTransaction"].signAndSendTransaction({ account, chain: "solana:mainnet", transaction: Uint8Array.from(atob(r.tx), (c) => c.charCodeAt(0)) }); } finally { clearTimeout(clock); }
    await askSwap({ do: "robot-funded", signature: typeof signature === "string" ? signature : base58(signature) }); $("botPolis").value = ""; $("botAtlas").value = ""; tell("Подписано. Монеты появятся у Тробота через несколько секунд");
  } catch (e) { tell(sayWhy(e) ? "Ты отказался, ничего не ушло" : given ? "Phantom ответил: «" + String(e?.message || "ничего").slice(0, 120) + "». Посмотри через минуту, пришли ли монеты, и только потом повторяй" : "Не вышло: " + String(e?.message || "").slice(0, 120), true); } finally { setTimeout(free, wrong ? 0 : 5000); }
};
$("botFill").onclick = () => fill(0);
$("fuelGo").onclick = () => $("fuelGo").dataset.own ? fill(0.004) : act2({ do: "robot-fuel" }, "Меняю немного монет на SOL…", "Отправлено, жду, когда сеть покажет SOL"); $("fuelAuto").onchange = () => act2({ do: "robot-fuel-set", auto: $("fuelAuto").checked }, "Записываю…", $("fuelAuto").checked ? "Буду пополнять SOL сам" : "Сам пополнять не буду"); $("fuelWant").onchange = () => { const x = typed("fuelWant"); $("fuelWant").blur(); act2({ do: "robot-fuel-set", want: x }, "Записываю…", "Записал"); };
$("botOut").onclick = () => act2({ do: "robot-out", sums: { polis: typed("outPolis"), atlas: typed("outAtlas") } }, "Отправляю на твой кошелёк…", "Отправлено, жду, когда сеть покажет монеты у тебя").then((j) => { if (j) { $("outPolis").value = ""; $("outAtlas").value = ""; } });
$("botMax").onclick = () => { const r = real?.robot; if (!r) return; const m = fits(r, can("POLIS"), can("ATLAS")); $("botPolis").value = m[0]; $("botAtlas").value = m[1]; };
$("botTry").onclick = () => act2({ do: "robot-try" }, "Отправляю монету домой…", "Отправлено, жду, когда сеть покажет её у тебя");
$("botGive").onchange = () => { const x = typed("botGive"); $("botGive").blur(); act2({ do: "robot-give", give: x }, "Записываю…", x ? "Записал: всё сверх этой суммы буду присылать тебе" : "Присылать не буду"); };
$("botBack").onclick = () => { if (Date.now() > sureBack) { sureBack = Date.now() + 8000; $("botBack").textContent = "ТОЧНО ВСЁ? ЕЩЁ РАЗ"; return; } sureBack = 0; act2({ do: "robot-back" }, "Возвращаю…", "Отправлено, жду сеть"); };
$("botClose").onclick = () => { if (Date.now() > sureClose) { sureClose = Date.now() + 8000; $("botClose").textContent = "ВСЁ ДО КРОШКИ И ЯЧЕЙКИ ЗАКРЫТЬ? ЕЩЁ РАЗ"; return; } sureClose = 0; act2({ do: "robot-back", close: true }, "Закрываю…", "Отправлено, жду сеть"); };
$("botKey").onclick = async () => { if (Date.now() > sureKey) { sureKey = Date.now() + 12000; $("botKey").textContent = "КЛЮЧ ПОПАДЁТ В БУФЕР. НИКОМУ НЕ ШЛИ! ЕЩЁ РАЗ — КОПИРОВАТЬ"; return; } sureKey = 0; making = true; try { const r = await fetch("/api/solana", { method: "POST", headers: { "content-type": "application/json", "x-trobot": token, ...who() }, body: JSON.stringify({ do: "robot-key", sure: true }) }), j = await r.json(); if (!j.key) throw Error(j.error); await navigator.clipboard.writeText(j.key); tell("Скопирован. В Phantom: добавить счёт, импорт закрытого ключа. Потом скопируй что-нибудь другое, чтобы ключ не остался в буфере"); } catch (e) { tell("Не вышло: " + (e?.message || "буфер закрыт")); } finally { setTimeout(() => { making = false; }, 9000); } };
for (const k of ["one", "day", "loss"]) $("bot-" + k).onchange = () => { $("bot-" + k).blur(); askSwap({ do: "robot-limits", limits: { [k]: typed("bot-" + k) || 1e9 } }); };
const sayWhy = (e) => /reject|denied|cancel|declin/i.test((e?.message || "") + (e?.name || "")) || e?.code === 4001;
async function signSwap() {
  const o = real?.swap?.order; if (!o || signing) return; const w = phantom(); if (!w) { $("swapMsg").textContent = "Phantom не виден, смотри подсказку наверху"; return; }
  // The first press only connects: the numbers are read again, then signed.
  if (!Wallet.account) { $("swapMsg").textContent = "Подключаю…"; $("swapMsg").textContent = await connectWallet() ? "Подключено. Проверь числа и нажми ПОДПИСАТЬ" : Wallet.error; if (real) drawSwap(real); return; }
  signing = true; $("swapSign").disabled = true; $("swapMsg").textContent = "Открываю Phantom…"; let given = false;
  try {
    const account = Wallet.account;
    const r = await askSwap({ do: "swap-sign", id: o.id, account: account.address }); if (!r?.tx) return; given = true; $("swapMsg").textContent = "Проверь в окне Phantom те же числа и подпиши, или откажись";
    const [{ signature }] = await w.features["solana:signAndSendTransaction"].signAndSendTransaction({ account, chain: "solana:mainnet", transaction: Uint8Array.from(atob(r.tx), (c) => c.charCodeAt(0)) });
    $("swapMsg").textContent = "Подписано, жду ответа сети"; await askSwap({ do: "swap-sent", id: o.id, signature: typeof signature === "string" ? signature : base58(signature) });
  } catch (e) { const no = sayWhy(e); if (given) await askSwap({ do: "swap-no", id: o.id, sure: no }); $("swapMsg").textContent = no ? "Ты отказался, ничего не ушло" : given ? "Phantom не ответил ясно. Спрашиваю сеть, ушло ли" : "Phantom: " + (e?.message || "не открылся"); } finally { signing = false; }
}
async function askSwap(body) { try { const r = await fetch("/api/solana", { method: "POST", headers: { "content-type": "application/json", "x-trobot": token, ...who() }, body: JSON.stringify(body) }), j = await r.json(); if (r.status === 403) { location.reload(); return null; } if (!r.ok) { $("swapMsg").textContent = j.error; return null; } draw(j); return j; } catch { $("swapMsg").textContent = "Бот не отвечает"; return null; } }
$("swapForm").onsubmit = async (e) => { e.preventDefault(); $("swapMsg").textContent = "Готовлю и репетирую в сети, ничего не отправляю…"; if (await askSwap({ do: "swap-show", from: $("swapFrom").value, to: $("swapTo").value, amount: typed("swapSum") })) $("swapMsg").textContent = "Готово. Проверь числа"; };
$("swapFrom").onchange = () => { if ($("swapTo").value === $("swapFrom").value) $("swapTo").value = $("swapFrom").value === "ATLAS" ? "POLIS" : "ATLAS"; if (real?.swap) drawSwap(real); };
$("swapTo").onchange = () => { if ($("swapTo").value === $("swapFrom").value) $("swapFrom").value = $("swapTo").value === "ATLAS" ? "POLIS" : "ATLAS"; if (real?.swap) drawSwap(real); };
$("swapHalf").onclick = () => { $("swapSum").value = String(can($("swapFrom").value)).replace(".", ","); };
$("swapSign").onclick = signSwap; $("swapNo").onclick = () => real?.swap?.order && askSwap({ do: "swap-no", id: real.swap.order.id });
for (const k of ["one", "day", "loss"]) $("lim-" + k).onchange = () => { $("lim-" + k).blur(); askSwap({ do: "swap-limits", limits: { [k]: typed("lim-" + k) || 1e9 } }); };
dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: walletApi }));
setTimeout(wake, 0);
window.drawSwap = drawSwap;
})();
