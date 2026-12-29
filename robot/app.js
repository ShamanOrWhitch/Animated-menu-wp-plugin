"use strict";
const $ = (id) => document.getElementById(id), token = document.querySelector("meta[name=trobot]").content, each = (sel, f) => document.querySelectorAll(sel).forEach(f);
const num = (x, d = 2) => x === null || x === undefined || !Number.isFinite(x) ? "—" : x.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
const price = (x) => x === null || x === undefined ? "—" : String(Number(x.toPrecision(6)));
const money = (x) => x >= 1e9 ? num(x / 1e9, 1) + " млрд" : x >= 1e6 ? num(x / 1e6, 1) + " млн" : num(x / 1e3, 1) + " тыс", sign = (x) => [(x > 0 ? "+" : "") + num(x), x < 0 ? "i" : "span"], coin = (s) => s === "POLISATLAS" ? "POLIS/ATLAS" : s.replace(/USDT$/, ""), unit = (s) => s === "POLISATLAS" ? "ATLAS" : "USDT";
const NAME = { up: "ВВЕРХ", down: "ВНИЗ", range: "БОКОВИК", contra: "ПРОТИВ ТОЛПЫ", break: "ПРОБОЙ", figure: "ФИГУРЫ", hold: "ДЕРЖИ", knife: "НОЖИ", buyer: "ЗА ПОКУПАТЕЛЕМ", wide: "ШИРОКИЙ ХОД", limit: "У ПРЕДЕЛА", swing: "МЕЛКИЕ КАЧЕЛИ", wait: "ЖДЁТ" }, FORM = ["funds", "symbol", "coins", "tf", "levels", "kind", "min", "max", "factor", "before", "maxLoss"];
// What the laboratory has shown for a month in which the coin grew, stood, fell (docs/LAB.md, the exam).
// One short line of what it does, one of what the history gave; how it was counted is in docs/LAB.md.
const HINT = {
  up: "Берёт треть сразу, докупает на падениях.\nИз $20 за 2 года, ×1,5: рост 32 · стоит 20 · падение 14",
  down: "Продаёт на подъёмах, ждёт падения.\nЗа месяц: рост −7,8% · стоит +0,8% · падение +7%",
  range: "Торгует от уровней в обе стороны.\nЗа месяц: рост +0,5% · стоит +2,3% · падение −3,2%",
  contra: "Покупает испуг, продаёт жадность.\nСлабый: −16% в год",
  break: "Входит на пробое уровня.\nОколо нуля: много ложных",
  figure: "Двойное дно на росте, голова и плечи на падении.\nСделки редкие",
  hold: "Купил на всё и держишь.\nИз $20 за год, ×1,5: рост 48 · стоит 16 · падение 11",
  knife: "Лимитки на 5, 8 и 12% ниже, выход на отскоке.\n10 монет: +17…31% в год · 16 чужих: около нуля",
  buyer: "Ждёт падения на 15% и сильного покупателя по объёму, берёт вместе с ним.\n10 монет: +8…16% в год · 16 чужих: +2…14%",
  wide: "Сетка от середины: дальше — больше, обратно — у середины.\nДля боковика. На растущей монете хуже хранения",
  auto: "Идёт за трендом корзиной монет.\nСвои 2 монеты: около +45% в год · чужие: +10%, провалы до половины",
};
let last = null, touched = false, place = "online"; try { place = ["offline", "real", "solana"].find((x) => x === localStorage.getItem("trobot-place")) || "online"; } catch { /* no memory, no matter */ }
// Text from the exchange goes in as text only; a line is a list of [text, tag].
function show(el, lines) { const f = document.createDocumentFragment(); lines.forEach((l, i) => { if (i) f.append("\n"); (Array.isArray(l) ? l : [l]).forEach((p) => { if (Array.isArray(p)) { const n = document.createElement(p[1]); n.textContent = p[0]; f.append(n); } else f.append(p); }); }); el.replaceChildren(f); }
/* How a deal ends (the owner, 29.12.2026: "у бота очень короткие стопы, и они никак не выключаются"): most of them end not at the stop, but
   because the day closes beyond the average. Now it is said beside the deal, and both can be changed. */
const FAR = { up: 30, down: 6, range: 10, contra: 12, break: 2, auto: 12 }, bandWord = (x) => "если день закрылся за средней на " + Math.round(x * 100) + "%";
const why = (f, c) => " " + ({ TURN: c.mode === "auto" ? "средняя" : "смена", SL: "стоп", TP1: "часть 1", TP2: "часть 2", TP3: "часть 3", TP4: "часть 4", TP5: "часть 5", TP6: "часть 6", TP: "цель", "СТОП": "предел", "ЛИКВИД": "сгорела", FLAT: "стоп-кран", "РУКА": "рукой" }[f.role] || "");
/* The way out by levels and candles, in the owner's own words of 29.12.2026: the goal is so many levels away, the first stop lies behind a
   level, and when the price goes our way the stop is drawn after it. Everything here works at once, without the button below. */
const RULED = ["auto", "up", "down", "range", "contra", "break"];
// What is turned and not yet applied. The picture shows it at once, the bot gets it by the button.
let draft = null; // How often the goal was reached: ten coins, 2023 - 2026, the stop drawn under four candles (docs/LAB.md). Between the points a straight line.
const TAKEN = { ratio: { 240: [[1, 38], [2, 13], [3, 6], [4, 4], [6, 2]], 1440: [[1, 47], [2, 25], [3, 14], [4, 10], [6, 5]], 10080: [[1, 50], [2, 28], [3, 18], [4, 14], [6, 6]] }, level: { 240: [[1, 41], [2, 10], [3, 3], [4, 1]], 1440: [[1, 48], [2, 20], [3, 10], [4, 4]] }, down: { ratio: { 1440: [[1, 37], [2, 15], [3, 6]] }, level: { 1440: [[1, 43], [2, 12]] } } };
const taken = (x, up) => { const l = (up < 0 ? TAKEN.down : TAKEN)[x.by]?.[x.frame]; if (!l || x.wave || !x.goals || x.enter !== "average" || !x.under || x.goals < l[0][0] || x.goals > l.at(-1)[0]) return ""; const k = Math.max(1, l.findIndex((p) => p[0] >= x.goals)), [a, b] = [l[k - 1], l[k]], v = a[1] + (b[1] - a[1]) * (x.goals - a[0]) / (b[0] - a[0]); return ". Брала " + Math.round(v) + " из 100 сделок"; };
const TURNED = ["under", "goals", "pull", "into", "outof", "ride", "dip"], FRAME = { 240: ["4 часа", "четырёхчасовых"], 1440: ["день", "дневных"], 10080: ["неделя", "недельных"] };
function drawRule(c, s) {
  const can = RULED.includes(c.mode) && !s.couple, d = Chart.data?.symbol === c.symbol ? Chart.data : null, o = d?.out, list = c.mine?.[c.symbol] || [], x = { ...c, ...draft }; $("ruleBox").hidden = !can; $("ruleForm").hidden = !c.rule; $("rule").checked = c.rule; document.body.classList.toggle("ruled", can && c.rule); $("plainForm").hidden = c.rule; const home = document.querySelector(s.couple ? ".left" : ".bench"); if ($("form").parentNode !== home) { if (s.couple) home.append($("form")); else home.prepend($("form")); }
  each("[data-rule]", (b) => { const [k, v] = b.dataset.rule.split("="), on = String(x[k]) === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); for (const k of TURNED) if (document.activeElement !== $(k)) $(k).value = x[k]; $("goals").step = x.by === "level" ? 1 : 0.5;
  const put = (p) => (o.waits && !o.held ? "" : " · " + price(p)) + " · " + way(p), n = (v) => num(v, v % 1 ? 1 : 0), way = (p) => o ? (p >= o.avg ? "+" : "−") + num(Math.abs(p / o.avg - 1) * 100, 1) + "%" : "";
  $("underText").textContent = !x.under ? "Первый стоп: нет, держу" : "Первый стоп: за " + x.under + "-м уровнем" + (o?.stop ? put(o.stop) : "");
  $("goalsText").textContent = !x.goals ? "Цель: нет, ведёт стоп" : (x.by === "level" ? "Цель: " + n(x.goals) + "-й уровень" : "Цель: 1 к " + n(x.goals)) + (o ? o.far ? (x.by === "level" ? ", столько внизу нет" : " ушла бы ниже нуля") + (o.far === "half" ? ". Ниже цена ещё не была, беру половину" : ". Беру уровни") + ": " + (o.outs?.length ? o.outs : [o.goal]).map(price).join(" · ") : o.goal ? put(o.goal) : x.by === "level" ? " · столько уровней впереди нет" : "" : "") + (!x.under && x.goals && x.by === "ratio" ? " от средней цены" : "") + (o?.far ? "" : taken(x, o?.up));
  const parts = ["одним куском", "двумя частями", "тремя частями", "четырьмя частями", "пятью частями", "шестью частями"], goes = x.goals > 0;
  $("dipBox").hidden = !!x.under; $("dipText").textContent = x.into > 1 ? "Докупать через каждые " + num(x.dip * 100, 0) + "% вниз" : "Шаг цели без стопа: " + num(x.dip * 100, 0) + "%"; $("intoText").textContent = c.mode !== "auto" ? "Заходить: как умеет этот режим" : "Заходить: " + parts[x.into - 1] + (x.into > 1 && x.under ? ", ниже к стопу" : ""); $("into").disabled = c.mode !== "auto";
  $("outofText").textContent = (x.wave ? "Выходить: " : "Выходить к цели: ") + (o?.held && !draft && x.outof > 1 && o.outs.length === 1 && o.least > 0 && !d.done.some((q) => q.t === o.since) && s.position && Math.abs(s.position.qty) * o.avg < o.least * 2 ? "одним куском, меньше " + dollar(o.least) + " не продать" : parts[x.outof - 1]); $("outof").disabled = !goes; $("rideText").textContent = !x.ride ? "После цели: продать всё" : !x.pull ? "После цели остаток: включи «Тащить стоп»" : "После цели " + num(x.ride * 100, 0) + "% едет дальше на стопе"; $("ride").disabled = !goes;
  $("pullText").textContent = !x.pull ? "Тащить стоп: нет" : "Тащить стоп в плюсе: под " + x.pull + " свечами" + (o?.trail ? " · сейчас " + price(o.trail) : ""); $("enterBox").hidden = c.mode !== "auto"; $("alongBox").hidden = x.enter !== "bottom"; $("along").checked = x.along; $("wave").checked = x.wave; $("soft").checked = x.soft; $("flipAuto").checked = x.flip; $("softBox").hidden = x.enter !== "average" || s.place === "real"; $("squeeze").checked = x.squeeze; $("squeezeBox").hidden = !x.wave || x.outof < 2;
  if (document.activeElement !== $("mine")) $("mine").value = list.map((v) => price(v)).join(" "); $("mineTake").hidden = !!list.length || !d?.marks?.length; $("ruleDo").hidden = !draft; $("ruleApply").classList.toggle("on", !!draft);
  $("ruleSay").textContent = !c.rule || !o ? "" : (o.age < 400 ? "Мало истории: " + o.age + " дн. Опереться почти не на что, уровни тут слабые. " : "") + (o.held ? "Вошёл по " + price(o.avg) + ", цель и стоп закреплены." : o.waits ? "Ждёт входа. В миг входа цель и стоп встанут и сами не сдвинутся." : "Если войти сейчас " + (o.up < 0 ? "вниз" : "вверх") + ", по " + price(o.avg) + ".") + (o.held || o.waits ? "" : c.mode === "auto" && c.longs && c.shorts ? " Тренд сейчас " + (o.trend < 0 ? "вниз" : "вверх") + ", туда и играем." : c.mode === "auto" && o.trend !== o.up ? " Но тренд пока " + (o.trend < 0 ? "вниз" : "вверх") + ": бот войдёт, когда он развернётся." : ["range", "contra", "break"].includes(c.mode) ? " Сторону этот режим выбирает сам, здесь показана по тренду." : "") + (o.ratio ? " Риск к цели 1 к " + num(o.ratio, 1) + "." + (o.far && x.by === "ratio" && x.under ? " Для 1 к " + n(x.goals) + " стоп нужен ближе +" + num(95 / x.goals, 0) + "%." : "") : "") + " Всё по " + FRAME[x.frame][1] + " свечах." + (x.wave && x.outof > 1 ? o.held && o.pulls !== null ? " Откатов по 4-часовым: " + o.pulls + "." : " Первый откат терпит, со второго продаёт по части." : "") + (x.under && x.outof > 1 ? " Продал первую часть: стоп в цену входа." : "") + (!x.under ? " Стопа нет: убыток закроет только предел: минус " + num(c.maxLoss * 100, 0) + "% денег." : "") + (draft ? " Пока только рисунок: нажми ПРИМЕНИТЬ." : "");
}
let drafting = 0; async function turn(patch) {
  if (!last?.config) return; draft = { ...draft, ...patch }; for (const k of Object.keys(draft)) if (draft[k] === last.config[k]) delete draft[k]; if (!Object.keys(draft).length) draft = null; drawRule(last.config, last);
  const mark = ++drafting; await new Promise((ok) => setTimeout(ok, 90)); if (mark !== drafting) return; await act({ do: "draft", patch: draft }); await fetchChart(true);
}
/* What will happen after the press (the owner, 29.12.2026: "does it change at once, or go on in the old way and switch some day?"). */
function willSay(c, s) {
  const wake = s.place === "offline" ? "на следующей свече" : window.trobotLive && document.getElementById("guestDoor")?.textContent.startsWith("КАБИНЕТ:") ? "когда робот проснётся, за 15–30 минут" : "сразу";
  if (s.couple) { if (!s.couple.dollars || !["up", "down"].includes(c.mode)) return ""; const n = s.couple.next, to = c.mode === "up" ? "POLIS" : "ATLAS", now = Math.round(s.couple.share * 100), part = (x) => x > 0.99 ? "всё в POLIS" : x < 0.01 ? "всё в ATLAS" : "POLIS и ATLAS поровну"; if (n === null || n === undefined) return ""; const whole = c.mode === "up" ? n > 0.99 : n < 0.01; return (Math.abs(n * 100 - now) < 1 ? "Сейчас " + part(n) + "." : "На следующей свече: " + part(n) + ".") + (whole ? "" : " Целиком в " + to + " перейдёт, когда тренд подтвердится, обычно дней через 10. Галочка ниже: сразу."); }
  const p = s.position, up = p ? Math.sign(p.qty) : 0, want = c.mode === "up" || c.mode === "hold" ? 1 : c.mode === "down" ? -1 : 0; if (!up) return c.running ? "Новая стратегия работает " + wake + "." : ""; if (!want || want === up) return "";
  return "Сделка " + (up > 0 ? "на рост" : "на падение") + " ещё открыта. " + (c.turn === "close" ? "Закроется " + wake + ", по рынку." : c.turn === "even" ? "Бот закроет её, когда цена вернётся ко входу " + price(p.avg) + " или сработает стоп, и только потом сыграет в новую сторону. Нужно сразу: в тонких настройках «Старая позиция при переключении: СРАЗУ»." : "Доживёт до своей цели или стопа, потом бот сыграет в новую сторону.");
}
/* The part that plays by what happens now; the same words for the play robot and for the real one. */
const EXTRAS = [0, 0.1, 0.2, 0.3, 0.5], WHY = { leap: "цена скакнула, играет обратно", double: "двойное дно или вершина", fade: "похоже на ложный пробой", sight: "ты так сказал" };
const extraSay = (part, sight, e) => !part ? "Выключена: весь кошелёк на сетке." : (sight === "polis" || sight === "atlas" ? "Часть держит " + sight.toUpperCase() + ", пока ты не нажмёшь «не знаю, сам». " : e ? "Сейчас держит " + (e.side > 0 ? "POLIS" : "ATLAS") + ": " + WHY[e.why] + (e.at ? ", вошла по " + num(e.at, 1) : "") + ". " : "Сейчас ничего особенного, идёт вместе с сеткой. ") + "Остальные " + num(100 - part * 100, 0) + "% на сетке.";
function drawSide(p, c, e, live = true) { if (document.activeElement !== $(p + "Extra") || !live) $(p + "Extra").value = Math.max(0, EXTRAS.indexOf(c.extra || 0)); const part = EXTRAS[$(p + "Extra").value]; $(p + "ExtraText").textContent = part ? num(part * 100, 0) + "% монет" : "нет"; $(p + "SightBox").hidden = !part; $(p + "ExtraSay").textContent = extraSay(part, c.sight, e); for (const [id, on] of [["Leap", c.leap !== false], ["Double", !!c.double], ["Fade", !!c.fade]]) $(p + id).checked = on; const sees = p === "side" ? "sees" : "tsees"; each("[data-" + sees + "]", (b) => { const on = b.dataset[sees] === (c.sight || "none"); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); }
const Couple1 = {};
function drawExit(c, s) {
  $("sideBox").hidden = !s.couple || c.mode === "hold"; if (s.couple) drawSide("side", c, s.couple.extra);
  $("will").textContent = willSay(c, s); $("boldBox").hidden = !s.couple || !["up", "down"].includes(c.mode); $("bold").checked = c.bold;
  drawRule(c, s); const ruled = c.rule && !$("ruleBox").hidden; $("exitBox").hidden = c.mode !== "auto" || !!s.couple || ruled; if (document.activeElement !== $("band")) { $("band").value = c.band; $("bandText").textContent = bandWord(c.band); } $("patient").checked = c.patient; $("nostop").checked = c.nostop;
  $("nostopBox").hidden = $("stopText").hidden = !FAR[c.mode] || c.iso || ruled; const real = s.place === "real"; $("nostop").disabled = real;
  $("stopText").textContent = real ? "На бирже стоп стоит всегда." : c.nostop ? `Стопа нет. Убыточную сделку закроет только предел: минус ${num(c.maxLoss * 100, 0)}% денег.` : `Стоп: ${c.own ? num(c.stop, 0) : FAR[c.mode]} ходов свечи от входа.` + (c.mode === "auto" ? " Чаще бот выходит раньше, по средней." : "");
}
async function act(body) {
  try { const r = await fetch("/api/" + place, { method: "POST", headers: { "content-type": "application/json", "x-trobot": token }, body: JSON.stringify(body) }), j = await r.json(); if (r.status === 403) { location.reload(); return false; } $("msg").textContent = r.ok ? "" : j.error; if (r.ok) draw(j); return r.ok; }
  catch { $("dead").hidden = false; return false; }
}
const set = async (patch) => { const ok = await act({ do: "set", patch }); fetchChart(true); return ok; };   // the picture follows at once
function draw(s) {
  if (s.place !== place) return;
  document.body.classList.toggle("sol", place === "solana"); $("sol").hidden = place !== "solana";
  if (place === "solana") { last = { place, closed: true }; document.body.classList.remove("real", "off", "closed"); each("[data-place]", (b) => { b.classList.toggle("on", b.dataset.place === place); b.setAttribute("aria-pressed", b.dataset.place === place); }); drawSolana(s); return; }
  last = s; document.body.classList.toggle("real", place === "real"); document.body.classList.toggle("closed", !!s.closed);
  $("badge").textContent = place !== "real" ? "УЧЕБНЫЕ ДЕНЬГИ" : s.closed ? "НУЖЕН ВХОД" : { live: "НАСТОЯЩИЕ ДЕНЬГИ", demo: "ДЕМО-СЧЁТ БИРЖИ", testnet: "ТЕСТОВАЯ БИРЖА" }[s.net];
  if (s.closed) {
    document.body.classList.remove("off"); $("time").hidden = true; $("desert").hidden = true; each("[data-place]", (b) => { b.classList.toggle("on", b.dataset.place === place); b.setAttribute("aria-pressed", b.dataset.place === place); });
    for (const id of ["top", "mode", "net", "account", "orders", "fills", "hint", "lamps"]) $(id).textContent = ""; $("basket").replaceChildren(); $("now").textContent = s.vault.open ? "Введи ключ биржи в разделе «Вход и биржа»." : "Биржа заперта. Войди в разделе «Вход и биржа»."; closedChart($("now").textContent); return;
  }
  if (s.couple?.dollars) Object.assign(s.account, { funds: s.couple.dollars, begun: s.couple.dollars, equity: s.couple.now, bot: s.couple.now, box: 0 }); else if (s.couple) Object.assign(s.account, { funds: s.couple.put, begun: s.couple.put, equity: s.couple.put, bot: s.couple.put, box: 0 });
  const c = s.config, v = s.view, a = s.account, k = v?.s, off = place === "offline";
  $("what").hidden = s.flowing === null || s.flowing === undefined; each("[data-what]", (b) => { const on = (b.dataset.what === "pair") === !!s.flowing; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); $("cashBox").hidden = !s.couple || c.mode === "hold";
  { const p = s.position, q = s.couple; $("overBox").hidden = !(p && s.place !== "real") && !(q && q.dollars); if (q) $("overSay").textContent = "Дополнительная часть перейдёт в " + (c.sight === "polis" ? "ATLAS" : c.sight === "atlas" ? "POLIS" : q.share > 0.5 ? "ATLAS" : "POLIS") + ", сетка останется."; else if (p && s.price) { const l = (s.price - p.avg) * p.qty; $("overSay").textContent = "Признать, что неправ: закрыть " + (p.qty > 0 ? "рост" : "падение") + " и открыть столько же на " + (p.qty > 0 ? "падение" : "рост") + ". " + (l < 0 ? "Цель: отбить " + num(-l) + " и выйти в ноль." : "Плюс " + num(l) + " останется у тебя."); } }
  // What belongs to the coins of an exchange has no meaning where one token is poured into another.
  if (!Couple1.done) { Couple1.done = true; for (const x of [$("orders"), $("basket"), ...document.querySelectorAll("[data-side],[data-set^='turn=']")]) { const box = x.closest(".grid") && !x.id ? x.closest(".grid") : x; box.classList.add("coinsOnly"); const t = box.previousElementSibling; if (t && /^(H2|H3|P)$/.test(t.tagName)) t.classList.add("coinsOnly"); } }
  document.body.classList.toggle("off", off); $("time").hidden = !off; $("desert").hidden = off || place === "real"; $("anew").hidden = place !== "online"; if (!s.couple) $("track").hidden = true; $("autobox").hidden = !["auto", "figure"].includes(c.mode); $("wayBox").hidden = c.mode === "figure"; drawSky(s);
  each("[data-place]", (b) => { b.classList.toggle("on", b.dataset.place === place); b.setAttribute("aria-pressed", b.dataset.place === place); });
  each("[data-set]", (b) => { const [key, val] = b.dataset.set.split("="), on = c[key] === val; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  show($("top"), [[[coin(c.symbol), "b"], " " + price(s.price)], off ? new Date(s.now).toLocaleDateString("ru-RU", { timeZone: "UTC" }) : s.age === null ? "жду рынок…" : num(s.age / 1000, 0) + " с назад"]);
  show($("mode"), [NAME[c.mode] || "АВТОПИЛОТ", s.loading || (s.error ? [[s.error, "i"]] : c.running ? "работает" : "стоит")]);
  const from = a.begun || a.funds, total = a.equity - from; show($("net"), [s.couple?.dollars ? [["Монет ×" + num(s.couple.grown, s.couple.grown < 10 ? 2 : 0), s.couple.grown < 1 ? "i" : "b"]] : s.couple ? "Вложим " + dollar(a.bot) : "У бота " + num(a.bot) + " " + unit(c.symbol), s.couple?.dollars ? dollar(s.couple.dollars) + " → " + dollar(s.couple.now) + (s.couple.box ? " + копилка " + dollar(s.couple.box) : "") : s.couple ? "Нажми СТАРТ" : a.box ? ["Всего " + num(a.equity) + "  ", [(total > 0 ? "+" : "") + num(total / from * 100, 1) + "%", total < 0 ? "i" : "span"]] : [sign(total), " · " + num(total / from * 100, 1) + "%"]]);
  if (c.running || Date.now() - ready > 6000) $("run").textContent = c.running ? "ПАУЗА" : "СТАРТ"; $("run").classList.toggle("on", c.running); $("hint").textContent = c.mode !== "auto" ? HINT[c.mode] : c.longs && c.shorts ? "Идёт за трендом в обе стороны.\n10 монет: рынок рос +76% · падал +28%" : c.longs ? "Идёт за трендом, только на рост.\n10 монет: рынок рос +111% · падал −6%" : "Идёт за трендом, только на падение.\n10 монет: рынок рос −18% · падал +32%";
  if (document.activeElement !== $("sense")) $("sense").value = c.sense; $("days").textContent = "тренд за " + Math.round(200 * 0.1 ** $("sense").value) + " дн."; { const at = c.longs && c.shorts ? "both" : c.longs ? "up" : "down"; each("[data-way]", (b) => { b.classList.toggle("on", b.dataset.way === at); b.setAttribute("aria-pressed", b.dataset.way === at); }); $("second").textContent = at === "both" ? "2-Е ДНО, ВЕРШИНА" : at === "up" ? "2-Е ДНО" : "2-Я ВЕРШИНА"; } drawExit(c, s);
  drawPower(c, s); const pair = c.symbol === "POLISATLAS", grid = c.mode === "wide" || pair && ["range", "auto", "swing"].includes(c.mode); $("power").hidden = grid || pair; $("widebox").hidden = !grid; $("cash").checked = c.cash; $("thinBox").hidden = !s.couple; $("thin").checked = c.thin; $("feeBox").hidden = !s.couple; if (s.couple && document.activeElement !== $("fee")) $("fee").value = String(c.fee); $("toCabinet").hidden = !s.couple; $("spitBox").hidden = !s.couple; if (s.couple) drawSpit(s); $("awayBox").hidden = !s.couple || !c.cash || c.mode === "hold"; if (document.activeElement !== $("away")) $("away").value = String(c.away); if (s.couple) { $("autobox").hidden = !(c.cash && c.mode !== "hold" || c.mode === "up" || c.mode === "down"); $("wayBox").hidden = true; $("hint").textContent = PAIRWAY[c.mode] + (c.mode === "hold" ? "" : c.cash ? "\nОбе падают — " + (c.away < 1 ? { 0.25: "четверть", 0.5: "половина", 0.75: "три четверти" }[c.away] + " ждёт в USDC, остальное работает в монетах." : "ждёт в USDC.") : "\nВсегда в монетах."); }
  each("[data-set^='mode=']", (b) => { b.disabled = s.couple ? b.dataset.set === "mode=buyer" : ["mode=limit", "mode=swing"].includes(b.dataset.set); b.title = !b.disabled ? "" : s.couple ? PAIRWAY.buyer : "Только для POLIS/ATLAS"; }); if (document.activeElement !== $("shape")) $("shape").value = c.shape; if (document.activeElement !== $("step")) $("step").value = String(c.step); drawTries(s);
  if (!touched) { for (const n of FORM) { const el = $("form").elements[n], x =  n === "coins" ? s.coins.map(coin).join(" ") : n === "symbol" ? coin(c.symbol) : c[n]; el.value = x === null ? "" : n === "maxLoss" ? Number((x * 100).toFixed(2)) : x; } $("atlas").value = many(c.atlas); $("polis").value = many(c.polis); $("even").checked = c.even; }
  $("unitBox").hidden = !s.couple; $("fundsBox").hidden = !!s.couple; worthOf();
  // First what the bot has now, then where the rest is, and only at the end how it has come to that.
  const open = s.basket.reduce((x, y) => x + y.open, 0), day = a.days >= 30 ? total / a.days : null;
  drawLedger(s); if (s.couple) coupleAccount(s); else show($("account"), [...(place === "real" ? ["На бирже " + num(s.wealth) + " USD"] : []), ["СЕЙЧАС У БОТА ", [num(a.bot), "b"]], a.worth ? "  из них в сделках " + num(Math.min(a.bot, a.worth / Math.max(1, a.power))) + (a.worth > a.bot * 1.02 ? ", с плечом " + num(a.worth) : "") : "  всё свободно", ...(s.wide ? [`  ${many(s.wide.a)} ${c.symbol === "POLISATLAS" ? "POLIS" : coin(c.symbol)} + ${many(s.wide.b)} ${unit(c.symbol)}`, ["  к хранению обеих ", [(s.wide.more > 0 ? "+" : "") + num(s.wide.more * 100, 1) + "%", s.wide.more < 0 ? "i" : "span"]]] : []),
    ...(a.box || a.taken ? ["В КОПИЛКЕ " + num(a.box) + (a.taken ? ", брал обратно " + num(a.taken) : ""), ["ВСЕГО ", [num(a.equity), "b"]]] : []), ...(open ? [["Открытые сделки ", sign(open)]] : []), ["С начала ", sign(total), ", было " + num(from)], ...(day !== null ? [["В среднем в день ", [(day > 0 ? "+" : "") + num(day, Math.abs(day) < 0.1 ? 3 : 2), day < 0 ? "i" : "span"]]] : []), "Комиссии " + num(a.fees), ...(Math.abs(a.paid) >= 0.01 ? [["Плата за удержание ", sign(-a.paid)]] : [])]);
  $("basket").replaceChildren(...s.basket.map((x) => {
    const b = document.createElement("button"), l = document.createElement("span"), r = document.createElement("span"), way = x.auto?.mode || x.mode; b.className = "key" + (x.symbol === c.symbol ? " on" : "");
    l.textContent = coin(x.symbol) + (x.leaving ? " уходит" : ""); r.textContent = x.halted || (x.qty ? (x.qty > 0 ? "лонг " : "шорт ") + num(Math.abs(x.qty * x.price), 1) + "  " + sign(x.open)[0] : x.poor && way !== "wait" ? "мало денег, надо " + num(x.poor, 0) : (way === "up" ? "▲ " : way === "down" ? "▼ " : "") + (way === "wait" ? "у средней" : x.auto ? "ждёт входа" : c.mode === "figure" ? "ждёт фигуру" : "ждёт уровня")); r.className = x.halted || x.open < 0 ? "down" : x.qty ? "up" : "";
    b.append(l, r); b.onclick = () => { touched = false; if (["auto", "figure", "knife", "buyer"].includes(c.mode)) set({ symbol: x.symbol }); }; return b;
  }));
  $("which").textContent = coin(c.symbol);
  show($("orders"), s.orders.length ? [...s.orders].sort((x, y) => y.price - x.price).map((o) => [[o.role.padEnd(5), "b"], (o.side === "Buy" ? "куп " : "прод ") + price(o.price) + "  " + num(o.qty * o.price) + (o.type === "conditional" ? " жду" : "")]) : [c.running ? "Жду своих условий" : "Нет"]);
  if (s.couple) show($("fills"), s.couple.deals?.length ? s.couple.deals.map((d) => { const when = new Date(d.t).toLocaleDateString("ru-RU", { timeZone: "UTC" }) + " "; return d.kind === "put" ? [when, ["вкинул запас: " + (d.coins[0] ? many(d.coins[0]) + " POLIS" : many(d.coins[1]) + " ATLAS"), "b"]] : d.kind === "pay" ? [when, ["в копилку " + dollar(d.sum), "b"]] : d.kind === "out" ? [when, ["перелил в USDC: " + dollar(d.sum), "b"]] : d.kind === "in" ? [when, ["перелил обратно: " + many(d.coins[0]) + " POLIS + " + many(d.coins[1]) + " ATLAS", "b"]] : d.kind === "buy" ? when + many(d.coins[1]) + " ATLAS → " + many(d.coins[0]) + " POLIS" : when + many(d.coins[0]) + " POLIS → " + many(d.coins[1]) + " ATLAS"; }) : ["Пока нет"]); else show($("fills"), s.fills.length ? s.fills.map((f) => [new Date(f.time).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", ...(off ? { timeZone: "UTC" } : {}) }) + " " + coin(f.symbol) + (f.side === "Buy" ? " куп " : " прод "), f.profit === null ? num(f.qty * f.price) : sign(f.profit), f.profit === null ? "" : why(f, c)]) : ["Пока нет"]);
  const w = s.basket.find((x) => x.symbol === c.symbol)?.auto;
  $("lamps").textContent = k ? `Средняя ${price(k.ma)} · CMO ${num(k.cmo, 0)} · RSI ${num(k.rsi, 0)}${k.bottom ? " · второе дно" : ""}${k.top ? " · вторая вершина" : ""}${w?.avg ? ` · дневная за ${w.n}: ${price(w.avg)} · RSI дня ${num(w.rsi, 0)}${w.cross ? " · 50/200 " + (w.cross > 0 ? "вверх" : "вниз") : ""}` : ""}` : "";
  if (off) { if (document.activeElement !== $("speed")) $("speed").value = Math.log10(s.speed); $("speedText").textContent = num(s.speed, s.speed < 1 ? 2 : 0); if (!$("day").value || $("day").dataset.of !== c.symbol && ($("day").dataset.of = c.symbol)) $("day").value = new Date(s.now).toISOString().slice(0, 10); $("load").textContent = s.loading || (s.scan.history.length ? "СКАЧАТЬ ИСТОРИЮ: " + s.scan.history.map(coin).join(" ") : "ОБНОВИТЬ ИСТОРИЮ"); $("load").disabled = !!s.loading; }
  $("scan").textContent = s.scan.busy ? "СМОТРЮ…" : "ОБНОВИТЬ"; $("scan").disabled = s.scan.busy;
  if (JSON.stringify(s.scan.coins) !== $("coins").dataset.v) {
    $("coins").dataset.v = JSON.stringify(s.scan.coins);
    $("coins").replaceChildren(...s.scan.coins.map((x) => { const b = document.createElement("button"); b.className = "key"; b.textContent = `${coin(x.symbol)}  ${price(x.price)}\nход ${num(x.amplitude * 100, 1)}% · ${num(x.turns, 1)} в день\nровность ${num(x.even * 100, 0)}% · ${money(x.turnover)}`; b.onclick = () => { touched = false; set({ symbol: x.symbol, min: null, max: null }); }; return b; }));
  }
  $("leaders").textContent = s.scan.leaders.length ? "Сильнее всех выросли за сутки: " + s.scan.leaders.map((l) => coin(l.symbol) + " +" + num(l.change * 100, 1) + "%").join(", ") : "";
  // One sentence: what the bot does now.
  const held = s.basket.filter((x) => x.qty), waits = s.basket.filter((x) => !x.qty && !x.halted);
  $("now").textContent = !off && s.age > 45000 ? `Нет связи с рынком уже ${num(s.age / 60000, 0)} мин. Бот ждёт её и сам продолжит.` : !c.running ? s.basket.some((x) => x.halted) ? s.basket.filter((x) => x.halted).map((x) => coin(x.symbol) + ": " + x.halted).join(". ") : place !== "real" ? "Бот стоит. Нажми СТАРТ, деньги учебные." : "Бот стоит, на биржу ничего не отправляет." + (held.length ? " Стопы открытых позиций лежат на бирже." : "") : held.length ? `Держит ${held.map((x) => coin(x.symbol) + (x.qty > 0 ? " на рост" : " на падение")).join(", ")}. Итог ${sign(total)[0]} USDT.${sits(s)}` : waits.length ? s.basket.some((x) => x.halted) && !waits.length ? "" : (c.mode === "buyer" ? "Ждёт падения и сильного покупателя: " : c.mode === "knife" ? s.orders.some((o) => /^K/.test(o.role)) ? "Лимитки стоят далеко внизу, ждёт обвала: " : "Смотрит на цену, лимитки поставит минут через 45: " : c.mode === "figure" ? "Работает и ждёт фигуру, их бывает одна-две в месяц: " : "Работает и ждёт хорошей цены: ") + waits.map((x) => coin(x.symbol)).join(", ") + "." : s.basket.some((x) => x.halted) ? "Отдыхает после убытка: " + s.basket.filter((x) => x.halted).map((x) => coin(x.symbol)).join(", ") + ". Вернётся сам, когда рынок " + (c.mode === "knife" || c.mode === "buyer" ? "сутки отстоится" : c.mode === "up" ? "снова пойдёт вверх" : c.mode === "down" ? "снова пойдёт вниз" : "развернётся") + "." : "Работает, но монет нет.";
  drawIce(s.tape); paintChart(s);
}
const many = (x) => x === null || x === undefined ? "—" : x.toLocaleString("ru-RU", { maximumFractionDigits: x >= 1000 ? 0 : x >= 10 ? 1 : 2 });
/* The coins of this disk and how the owner's runs have ended: the same stretch with other settings, one under another. */
function drawTries(s) {
  $("tries").hidden = !s.tries?.length; if (!s.tries) return; const v = JSON.stringify([s.stock, s.config.symbol, s.tries.length]); if ($("tries").dataset.v === v) return; $("tries").dataset.v = v;
  const pick = $("pick"); pick.replaceChildren(...s.stock.map((x) => { const o = document.createElement("option"); o.value = x; o.textContent = coin(x); return o; })); if (![...s.stock].includes(s.config.symbol)) { const o = document.createElement("option"); o.value = s.config.symbol; o.textContent = coin(s.config.symbol); pick.append(o); } pick.value = s.config.symbol; $("day").min = new Date(s.first).toISOString().slice(0, 10);
  const day = (t) => new Date(t).toLocaleDateString("ru-RU", { timeZone: "UTC" }), good = (x) => x.end / x.start, need = (x) => { const y = (good(x) - 1) / ((x.to - x.from) / 864e5); return x.coins[0] === "POLISATLAS" ? "—" : y > 0 ? "$" + num(30 / y, 0) : "не даёт"; }, best = [...s.tries].sort((a, b) => good(b) - good(a))[0], cell = (t, name) => { const e = document.createElement("td"); e.textContent = t; if (name) e.className = name; return e; }, row = (x) => { const r = document.createElement("tr"); if (x === best) r.className = "best"; r.append(cell((NAME[x.mode] || "АВТОПИЛОТ") + (x.mode === "wide" ? (x.shape === "even" ? ", поровну" : ", у края") + (x.step ? " " + num(x.step * 100, 0) + "%" : "") : "") + (x.times && x.cash ? ", с USDC" + (x.away < 1 ? " " + x.away * 100 + "%" : "") : "") + (x.iso && x.coins[0] !== "POLISATLAS" ? ", по $" + num(x.stake, x.stake % 1 ? 1 : 0) : "") + (x.exit?.way === "down" ? ", вниз" : x.exit?.way === "both" ? ", в обе" : x.exit?.way === "up" ? ", вверх" : "") + (x.exit?.rule ? ", " + (FRAME[x.exit.frame || 240][0]) + ", цель " + (!x.exit.rule[0] ? "нет" : x.exit.by === "ratio" ? "1 к " + num(x.exit.rule[0], x.exit.rule[0] % 1 ? 1 : 0) : x.exit.rule[0]) + ", стоп " + (x.exit.rule[1] || "нет") + ", вслед " + (x.exit.rule[2] || "нет") + (x.exit.into > 1 ? ", вход ×" + x.exit.into : "") + (x.exit.outof > 1 ? ", выход ×" + x.exit.outof : "") + (x.exit.ride ? ", " + num(x.exit.ride * 100, 0) + "% едет" : "") + (!x.exit.rule[1] ? ", шаг " + num(x.exit.dip * 100, 0) + "%" : "") + (x.exit.enter === "bottom" ? ", 2-е дно" + (x.exit.along ? " по тренду" : "") : "") + (x.exit.mine ? ", мои" : "") : "") + (x.exit?.band > 0.011 ? ", выход " + Math.round(x.exit.band * 100) + "%" : "") + (x.exit?.patient ? ", не в минус" : "") + (x.exit?.nostop ? ", без стопа" : "") + (x.mixed ? " *" : "")), cell(x.coins.map(coin).join(" ")), cell(x.mode === "wide" || x.coins[0] === "POLISATLAS" ? "—" : "×" + num(x.lever, x.lever % 1 ? 1 : 0)), cell(day(x.from) + " – " + day(x.to)), cell("×" + num(good(x), good(x) < 0.1 ? 3 : 2) + (x.grown !== undefined ? " · монет ×" + num(x.grown, x.grown < 10 ? 2 : 0) : "") + (x.box ? " · копилка " + dollar(x.box) : "") + (x.times ? `` : ""), (x.grown || good(x)) >= 1 ? "good" : "bad"), cell(x.hold ? "×" + num(x.hold, x.hold < 0.1 ? 3 : 2) : "—"), cell("−" + num(x.fall * 100, 0) + "%"), cell(need(x)), cell(x.why)); return r; };
  const table = document.createElement("table"), head = document.createElement("tr"); for (const t of ["Режим", "Монеты", "Плечо", "Отрезок", "Деньги", "Просто держать", "Провал", "Нужно для $30 в день", "Чем кончилась"]) { const e = document.createElement("th"); e.textContent = t; head.append(e); } const list = s.tries.slice(-12).reverse(); table.append(head, ...(list.includes(best) || !best ? list : [best, ...list]).map(row)); $("triesList").replaceChildren(table);
}
/* A position that waits long is no broken bot; it is said what it waits for. */
function sits(s) {
  const f = s.fills.filter((x) => x.symbol === s.config.symbol).reduce((a, x) => Math.max(a, x.time), 0), days = Math.floor(((s.place === "offline" ? s.now : Date.now()) - f) / 864e5); if (!s.position || !f || days < 7) return "";
  const at = (role) => s.orders.find((o) => o.role === role)?.price, goal = at("TP"), stop = at("SL");
  return ` ${coin(s.config.symbol)} без сделок ${days} дн., ждёт ${goal ? "цель " + price(goal) : "разворота"}${stop ? " или стоп " + price(stop) : ""}.`;
}
/* Icebergs: the recording, the last ones seen, and an honest count of where the price went after them. */
function drawIce(t) {
  $("icebox").hidden = !t; if (!t) return;
  $("tape").textContent = t.on ? "ОСТАНОВИТЬ ЗАПИСЬ" : "ЗАПИСЫВАТЬ СТАКАН"; $("tape").classList.toggle("on", t.on);
  $("tapeText").textContent = t.error || (t.on ? (t.live ? "Пишу " : "Жду связь. Пишу ") + t.coins.map(coin).join(" ") + ". " : "Запись стоит. ") + (t.hours || t.gb ? `Записано ${num(t.hours, 1)} ч, ${num(t.gb, 2)} ГБ.` : "");
  show($("ice"), t.list.length ? t.list.map((e) => [new Date(e.t).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) + " ", [coin(e.symbol), "b"], [e.side > 0 ? " купил " : " продал ", e.side > 0 ? "span" : "i"], money(e.worth) + "$ по " + price(e.price) + (e.kind ? `, вернулся ${e.hits} раз` : "") + (e.m15 !== null ? (e.m15 > 0 ? " ✓" : " ✗") : e.cut ? " не досмотрен" : e.broken ? " пробит" : e.end ? " ушёл" : " стоит")]) : ["Пока не видел"]);
  const o = t.score.find((x) => x.minutes === 15); $("iceOdds").textContent = o.n ? `Через 15 мин: за айсбергом ${o.up}, против ${o.down}.` + (o.n < 200 ? " Случаев мало." : "") : "";
  $("who").textContent = !t.on ? "" : t.who.length ? "Скрытые игроки: " + t.who.map((p) => `${coin(p.symbol)} ${p.side > 0 ? "покупают" : "продают"} по ${money(p.piece)}$, ${p.n} раз, всего ${money(p.worth)}$`).join("; ") + "." : "Скрытых игроков не видно.";
}
$("tape").onclick = () => last?.tape && act({ do: "tape", all: !last.tape.on });
/* On the exchange the money may be real: START asks once more and names the sum. */
let ready = 0;
$("run").onclick = async () => {
  if (!last || last.closed) return;
  // The history is over: START goes from the chosen day once more.
  if (last.couple && !last.config.running && last.error === "История кончилась" && !await act({ do: "restart", day: $("day").value })) return;
  // What is typed is what is put in: nobody has to press the button at the very bottom first (29.12.2026).
  if (last.couple && !last.couple.dollars && !last.config.running) {
    const atlas = typed("atlas"), polis = typed("polis"), even = $("even").checked; if (!(atlas >= 0) || !(polis >= 0) || !(atlas + polis > 0)) { $("msg").textContent = "Введи, сколько ATLAS и сколько POLIS"; return; }
    if ((atlas !== last.config.atlas || polis !== last.config.polis || even !== last.config.even) && !await set({ atlas, polis, even })) return; touched = false;
  }
  if (place !== "real" || last.config.running) { ready = 0; return set({ running: !last.config.running }); }
  if (Date.now() - ready > 6000) { ready = Date.now(); $("run").textContent = `ТОЧНО? ${num(last.config.funds, 0)} USDT`; setTimeout(() => { if (last && !last.closed && !last.config.running) $("run").textContent = "СТАРТ"; }, 6000); return; }
  ready = 0; await act({ do: "set", patch: { running: true }, sure: true });
};
$("flat").onclick = () => last && !last.closed && act({ do: "flat" });
let anew = 0;
$("anew").onclick = async () => {
  if (Date.now() - anew > 6000) { anew = Date.now(); $("anew").textContent = "СЧЁТ С НУЛЯ? ЕЩЁ РАЗ"; setTimeout(() => { $("anew").textContent = "НАЧАТЬ ЗАНОВО"; }, 6000); return; }
  anew = 0; $("anew").textContent = "НАЧАТЬ ЗАНОВО"; const f = Number($("form").elements.funds.value.replace(",", ".")); if (await act({ do: "restart", funds: f })) { touched = false; draw(last); }
};
$("scan").onclick = () => act({ do: "scan" });
$("load").onclick = () => act({ do: "history" });
$("pick").onchange = () => { if ($("pick").value === "POLISATLAS") { $("day").min = "2021-12-08"; $("day").value = "2021-12-08"; } else if ($("day").value < "2022-12-20") $("day").value = "2022-12-20"; act({ do: "coin", symbol: $("pick").value, day: $("day").value }); }; $("shape").onchange = () => set({ shape: $("shape").value }); $("step").onchange = () => set({ step: Number($("step").value) }); { const send = (id, name, key) => { $(id).onchange = () => { const x = typed(id); if (!(x >= 0)) { $("msg").textContent = name + ": нужно число"; return; } $(id).blur(); set({ [key]: x }); }; }; send("mark", "Копилка", "mark"); send("give", "Копилка", "give"); } $("swap").onchange = () => set({ swap: $("swap").checked }); $("when").onchange = () => { set({ when: $("when").value }); $("when").blur(); }; for (const id of ["low", "high"]) $(id).onchange = () => { const x = typed(id); if (!(x > 0)) { $("msg").textContent = "Линия: нужно число"; return; } $(id).blur(); set({ [id]: x }); }; for (const id of ["jump", "fee", "line"]) $(id).onchange = () => { set({ [id]: Number($(id).value) }); $(id).blur(); }; $("take").onchange = () => { set({ take: $("take").value }); $("take").blur(); }; $("spit").oninput = () => { if (last?.couple) drawSpit(last, true); }; $("spit").onchange = () => { set({ spit: Number($("spit").value) }); $("spit").blur(); }; $("toCabinet").onclick = () => window.toCabinet?.(); $("payNow").onclick = () => act({ do: "pay" }); $("away").onchange = () => { set({ away: Number($("away").value) }); $("away").blur(); }; $("thin").onchange = () => set({ thin: $("thin").checked }); $("cash").onchange = () => set({ cash: $("cash").checked }); $("iso").onchange = () => set({ iso: $("iso").checked, ...($("iso").checked ? { lever: 20 } : {}) }); $("stake").onchange = () => { const x = Number($("stake").value.replace(",", ".")); if (x > 0) set({ stake: x }); $("stake").blur(); };
$("add").onclick = async () => { const t = $("other").value.trim().toUpperCase().replace(/USDT$/, ""); if (!t) return; $("add").disabled = true; $("msg").textContent = "Качаю " + t + "…"; if (await act({ do: "coin", symbol: t + "USDT", day: $("day").value })) $("other").value = ""; $("add").disabled = false; };
$("contest").onclick = async () => { $("contest").textContent = "СЧИТАЮ…"; $("contest").disabled = true; await act({ do: "contest", day: $("day").value }); $("contest").textContent = "СРАВНИТЬ ВСЕ"; $("contest").disabled = false; };
$("restart").onclick = () => act({ do: "restart", day: $("day").value });
$("speed").oninput = () => { $("speedText").textContent = num(10 ** $("speed").value, 1); }; $("speed").onchange = () => { act({ do: "speed", speed: 10 ** $("speed").value }); $("speed").blur(); };
$("sense").oninput = () => { $("days").textContent = "тренд за " + Math.round(200 * 0.1 ** $("sense").value) + " дн."; }; $("sense").onchange = () => { set({ sense: Number($("sense").value) }); $("sense").blur(); };
/* Where the days go, what the bot does about it, and how often that has been right: counted on the history, not guessed. */
function drawSky(s) {
  const k = s.view?.sky, way = k?.mode, c = s.config, w = way === "up" ? "ТРЕНД ВВЕРХ ▲" : way === "down" ? "ТРЕНД ВНИЗ ▼" : k?.avg ? "ПЕРЕЛОМ, ЦЕНА У СРЕДНЕЙ" : "ТРЕНД: ЖДУ СВЕЧИ"; $("sky").className = way || ""; $("skyWay").textContent = w;
  if (s.couple) { const g = s.couple; $("sky").className = !g.dollars ? "" : g.inside ? "up" : "down"; $("skyWay").textContent = !g.dollars ? "POLIS ⇄ ATLAS" : g.inside ? "ПЕРЕЛИВАЕМ: СЕЙЧАС " + Math.round(g.share * 100) + "% POLIS, " + Math.round(100 - g.share * 100) + "% ATLAS" : "ОБЕ ПАДАЮТ ▼"; $("skyDo").textContent = !g.dollars ? "Нажми СТАРТ" : g.inside ? PAIRWAY[c.mode] : g.coins[0] + g.coins[1] > 0 ? "часть ждёт в USDC, остальное работает в монетах" : "всё ждёт в USDC, вернёмся, когда обе пойдут вверх"; $("skyOdds").textContent = "График: сколько ATLAS дают за 1 POLIS"; return; }
  const does = { up: "только на рост", down: "только на падение", range: "боковик, в обе стороны", contra: "против толпы", break: "ждём пробоя", hold: "купил и держи", knife: "ждём обвала, лимитки далеко внизу", buyer: "ждём сильного покупателя", wide: "меняем на широком ходе", figure: way === "up" ? "ждём двойное дно, на рост" : way === "down" ? "ждём голову и плечи, на падение" : "ждём тренда", auto: way === "up" && c.longs ? "на рост" : way === "down" && c.shorts ? "на падение" : "ждём" }[c.mode], against = (c.mode === "up" || c.mode === "hold") && way === "down" || c.mode === "down" && way === "up";
  $("skyDo").textContent = "Торгуем: " + (c.symbol === "POLISATLAS" && (c.mode === "range" || c.mode === "wide") ? "сетка от середины" : does) + (against ? ". ПРОТИВ ТРЕНДА!" : ""); const o = c.symbol === "POLISATLAS" ? null : s.odds?.sky?.[way]; $("skyOdds").textContent = o ? `Через неделю сбывалось ${o.hit} раз из 100: ${num(o.win, 1)}% или ${num(o.lose, 1)}%` : "";
}
/* Leverage: what it has done to twenty dollars on the history stands right under it. */
const leverWord = (x) => x === 1 ? "нет, только свои" : "×" + num(x, x % 1 ? 1 : 0), saveWord = (x) => x ? num(x * 100, 0) + "%" : "ничего";
let held = null;
function drawPower(c, s) {
  $("lever").max = c.iso ? 120 : 10; $("lever").step = c.iso ? 1 : 0.5; $("iso").checked = c.iso; $("iso").closest("label").hidden = place === "real"; $("stakeBox").hidden = !c.iso; $("smartBox").hidden = c.iso; if (document.activeElement !== $("stake")) $("stake").value = String(c.stake).replace(".", ",");
  $("risky").hidden = c.mode !== "figure" || c.iso; for (const id of ["lever", "save", "risk"]) if (held !== id) $(id).value = c[id];
  $("riskText").textContent = num($("risk").value * 100, 0) + "% денег, если фигура обманула";
  $("leverText").textContent = leverWord(Number($("lever").value)) + (c.smart && s.account?.power < c.lever - 0.05 && held !== "lever" ? ", сейчас " + leverWord(Math.max(1, Math.round(s.account.power * 10) / 10)) : ""); $("saveText").textContent = saveWord(Number($("save").value)); $("smart").checked = c.smart; $("grow").checked = c.grow; $("boxed").hidden = !c.grow; $("odds").textContent = c.iso ? `Сделка на $${num(c.stake * Number($("lever").value), 0)}. Сгорит, если цена уйдёт на ${num(Math.max(0.05, 100 / Number($("lever").value) - 0.5), 1)}%. Больше ставки не потеряешь` : oddsText(c, s.odds, Number($("lever").value));
}
function oddsText(c, odds, lever) {
  const t = odds?.[c.mode]; if (!t) return "Плечо растит и прибыль, и убыток.";
  // The nearest case that was counted.
  const x = c.mode === "auto" ? lever : Number($("risk").value), rows = c.mode === "auto" && c.smart && t.smart || t.rows, k = Object.keys(rows).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0], o = rows[k];
  const line = (what, o) => `${what}, год с $20, из 100 счетов:\n$100 — ${o.goal} · половина или меньше — ${o.half} · обычно $${o.mid}`;
  if (c.mode === "figure") return line(`Цена ошибки ${num(k * 100, 0)}%`, o);
  return line(`Плечо ×${k}`, o);
}
for (const id of ["lever", "save", "risk"]) { $(id).oninput = () => { held = id; if (last) drawPower(last.config, last); }; $(id).onchange = async () => { await set({ [id]: Number($(id).value) }); held = null; $(id).blur(); if (last) drawPower(last.config, last); }; }
$("smart").onchange = () => set({ smart: $("smart").checked });
$("grow").onchange = () => set({ grow: $("grow").checked });
each("[data-what]", (b) => { b.onclick = async () => { await act({ do: "flowing", all: b.dataset.what === "pair" }); fetchChart(true); }; });
each("[data-way]", (b) => { b.onclick = async () => { Chart.fit = Chart.aim = true; Chart.v = null; await set({ longs: b.dataset.way !== "down", shorts: b.dataset.way !== "up" }); fetchChart(true); }; }); $("rule").onchange = async () => { const on = $("rule").checked; draft = null; await set({ rule: on, own: false }); await act({ do: "draft", patch: null }); fetchChart(true); };
for (const id of TURNED) { $(id).oninput = () => turn({ [id]: Number($(id).value) }); $(id).onchange = () => $(id).blur(); }
each("[data-rule]", (b) => { b.onclick = () => { const [k, v] = b.dataset.rule.split("="), p = { [k]: k === "frame" ? Number(v) : v }; if (k === "by" && v === "level") p.goals = Math.round({ ...last.config, ...draft }.goals); turn(p); }; }); $("sideExtra").oninput = () => { $("sideExtraText").textContent = num(EXTRAS[$("sideExtra").value] * 100, 0) + "% монет"; }; $("sideExtra").onchange = () => set({ extra: EXTRAS[$("sideExtra").value] }); each("[data-sees]", (b) => { b.onclick = () => set({ sight: b.dataset.sees }); }); for (const [id, k] of [["sideLeap", "leap"], ["sideDouble", "double"], ["sideFade", "fade"]]) $(id).onchange = () => set({ [k]: $(id).checked }); $("bold").onchange = () => set({ bold: $("bold").checked }); $("along").onchange = () => turn({ along: $("along").checked }); $("flipAuto").onchange = () => turn({ flip: $("flipAuto").checked }); $("turnover").onclick = () => act({ do: "flip" }); for (const k of ["wave", "squeeze", "soft"]) $(k).onchange = () => turn({ [k]: $(k).checked });
$("ruleApply").onclick = async () => { const p = draft; if (!p) return; draft = null; drafting += 1; await act({ do: "draft", patch: null }); await set(p); fetchChart(true); }; $("ruleBack").onclick = async () => { draft = null; drafting += 1; await act({ do: "draft", patch: null }); if (last) drawRule(last.config, last); fetchChart(true); };
const mineSet = (l) => set({ mine: { ...last.config.mine, [last.config.symbol]: l } });
$("mine").onchange = () => { const l = $("mine").value.replace(/,(?=\d)/g, ".").split(/[^\d.]+/).filter(Boolean).map(Number); if (l.some((x) => !(x > 0))) { $("msg").textContent = "Уровни: цены через пробел, например 2605 3061 3210"; return; } mineSet(l); $("mine").blur(); }; $("mineTake").onclick = () => mineSet(Chart.data.marks.map((x) => Number(price(x.price))));
$("patient").onchange = () => set({ patient: $("patient").checked }); $("nostop").onchange = () => set({ nostop: $("nostop").checked }); $("band").oninput = () => { $("bandText").textContent = bandWord(Number($("band").value)); }; $("band").onchange = () => { set({ band: Number($("band").value) }); $("band").blur(); };
each("[data-place]", (b) => { b.onclick = () => { place = b.dataset.place; try { localStorage.setItem("trobot-place", place); } catch { /* no memory, no matter */ } touched = false; $("msg").textContent = ""; $("coins").dataset.v = ""; ready = 0; load(); }; });
each("[data-set]", (b) => { b.onclick = () => { const [k, v] = b.dataset.set.split("="); if (k === "mode") Chart.fit = Chart.aim = true; Chart.v = null; set({ [k]: v }); }; });
each("[data-side]", (b) => { b.onclick = () => act({ do: "lever", side: b.dataset.side, all: "all" in b.dataset }); });
$("form").oninput = () => { touched = true; worthOf(); };
$("form").onsubmit = async (e) => {
  e.preventDefault();
  const patch = {}, bad = [];
  for (const n of FORM) {
    if (last.couple && n !== "symbol" && n !== "coins") continue;   // the fine settings say nothing to the pair and are not shown
    const el = $("form").elements[n], t = el.value.replace(/\s/g, "").replace(",", ".");
    if (n === "coins") patch.coins = el.value.replace(/POLIS.?ATLAS/gi, "POLISATLAS"); else if (n === "symbol") patch.symbol = /^POLIS.?ATLAS$/i.test(t) ? "POLISATLAS" : coin(t.toUpperCase()) + "USDT"; else if (n === "kind" || n === "levels") patch[n] = t;
    else if ((n === "min" || n === "max") && !t) patch[n] = null; else if (!t || !Number.isFinite(Number(t))) bad.push(el.closest("label").firstChild.textContent); else patch[n] = n === "maxLoss" ? Number(t) / 100 : Number(t);
  }
  if (bad.length) { $("msg").textContent = "Нужно число: " + bad.join(", "); return; }
  // Into the pair both tokens are put; other sums are another beginning.
  const begun = last.couple?.from; if (last.couple) { const two = [typed("atlas"), typed("polis")]; if (two.some((x) => !(x >= 0)) || !(two[0] + two[1] > 0)) { $("msg").textContent = "Введи, сколько ATLAS и сколько POLIS"; return; } Object.assign(patch, { atlas: two[0], polis: two[1], even: $("even").checked }); } const anew = begun && (begun.atlas !== patch.atlas || begun.polis !== patch.polis || begun.even !== patch.even);
  if (await set(patch)) { touched = false; if (anew) await act({ do: "restart", day: $("day").value }); draw(last); }
};
addEventListener("resize", () => last && !last.closed && paintChart(last));
// Who sits at the page: a mark given at the login, kept for this tab or for this computer.
const who = () => { let k = null; try { k = sessionStorage.getItem("trobot-who") || localStorage.getItem("trobot-who"); } catch { /* no memory */ } return k ? { "x-who": k } : {}; };
async function load() { try { const fresh = await fetch("/api/" + place, place === "solana" ? { headers: who() } : undefined); if (!$("dead").hidden) { location.reload(); return; } const s = await fresh.json(); if (s.boot) { if (load.boot && load.boot !== s.boot) { location.reload(); return; } load.boot = s.boot; } draw(s); } catch (e) { if (e instanceof TypeError) $("dead").hidden = false; else throw e; } }
(async function loop() { await load(); setTimeout(loop, place === "offline" && last?.config.running ? 300 : 1000); })();

/* The door: login and password of this computer, behind them the key of the test exchange. */
let door = null, sure = false;
function drawDoor(d) {
  door = d; const step = !d.made ? "new" : !d.open ? "out" : d.key ? "ready" : "key", f = $("door").elements;
  each("#door [data-for]", (el) => { const w = el.dataset.for; el.hidden = !(w === step || (w === "out" && step === "new") || (w === "in" && (step === "ready" || step === "key")) || (w === "lost" && step === "out")); });
  $("drop").hidden = step !== "ready"; f.login.value ||= d.login || ""; f.password.autocomplete = step === "new" ? "new-password" : "current-password";
  $("doorGo").textContent = { new: "СОЗДАТЬ ВХОД", out: "ВОЙТИ", key: "ПРОВЕРИТЬ И ЗАПОМНИТЬ", ready: "ОБНОВИТЬ СЧЁТ" }[step];
  $("doorText").textContent = { new: "Придумай логин и пароль. Они нужны, чтобы запереть ключ биржи на этом компьютере. Учебные деньги работают и без входа.", out: "Ключ биржи заперт. Введи логин и пароль.",
    key: "Вход открыт. Подойдёт ключ твоего счёта Bybit или его Demo Trading, бот сам поймёт какой. Права: чтение и запись, «Контракты» — ордера и позиции. Вывод не включай, такой ключ не приму.",
    ready: d.key && `${{ live: "Настоящий счёт", demo: "Демо-счёт", testnet: "Тестовая биржа" }[d.key.net]}, ключ …${d.key.tail}. ` + (d.balance ? `На счёте ${num(d.balance.equity)} USD. ` + (d.rights?.trade ? "Торговать этим ключом можно." : "Ключ только для чтения.") + " Режим БИРЖА вверху слева." : d.error || "") }[step];
}
async function knock(body) {
  $("doorGo").disabled = true; $("doorMsg").textContent = "Секунду…";
  try {
    const r = await fetch("/api/vault", { method: "POST", headers: { "content-type": "application/json", "x-trobot": token }, body: JSON.stringify(body) }), j = await r.json();
    $("doorMsg").textContent = r.ok ? "" : j.error; if (r.ok && body.do === "key") { place = "real"; try { localStorage.setItem("trobot-place", place); } catch { /* no memory, no matter */ } } if (r.ok) { touched = false; for (const n of ["password", "again", "key", "secret"]) $("door").elements[n].value = ""; drawDoor(j); }
  } catch { $("doorMsg").textContent = "Бот не отвечает"; } finally { $("doorGo").disabled = false; }
}
$("door").onsubmit = (e) => {
  e.preventDefault(); const f = $("door").elements, login = f.login.value, password = f.password.value; if (!door) return;
  if (!door.made) { if (password !== f.again.value) { $("doorMsg").textContent = "Пароли не совпали"; return; } return knock({ do: "create", login, password }); }
  if (!door.open) return knock({ do: "unlock", login, password });
  if (!door.key) return knock({ do: "key", key: f.key.value, secret: f.secret.value });
  knock({ do: "balance" });
};
$("lock").onclick = () => knock({ do: "lock" });
$("drop").onclick = () => knock({ do: "drop" });
$("lost").onclick = () => { if (!sure) { sure = true; $("lost").textContent = "СТЕРЕТЬ ВХОД И КЛЮЧ?"; setTimeout(() => { sure = false; $("lost").textContent = "ЗАБЫЛ ПАРОЛЬ"; }, 5000); return; } sure = false; $("lost").textContent = "ЗАБЫЛ ПАРОЛЬ"; $("door").elements.login.value = ""; knock({ do: "forget" }); };
fetch("/api/vault").then((r) => r.json()).then(drawDoor).catch(() => {});
