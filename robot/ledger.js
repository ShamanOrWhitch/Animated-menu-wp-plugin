"use strict";
/* Where the money lies and where it came from. A name means one thing only: what LIES in the purse; what one COULD BUY for
   it; and what there WOULD BE if the tokens of the first day had been kept. */
const dollar = (x) => "$" + (Math.abs(x) < 1e-6 ? "0" : x > 0 && x < 1 ? x.toPrecision(2).replace(".", ",") : num(x)), date = (t) => new Date(t).toLocaleDateString("ru-RU", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "2-digit" });
const percent = (x) => { const d = (x - 1) * 100; return [(d > 0 ? "+" : "") + num(d, Math.abs(d) < 10 || d < -99 ? 1 : 0) + "%", d < 0 ? "i" : "span"]; };
const PAIRWAY = {
  hold: "Держишь, что вложено.", auto: "Сетка от середины, а у предела всё в отставшую.", swing: "Ловит болтанку: середина 40 дней, по 10% на каждом шаге туда и обратно.", limit: "Ждёт предела, берёт отставшую целиком и держит до середины.", wide: "Сетка от середины всех лет. Отданное берёт обратно только у середины.", range: "Сетка от середины 90 дней, туда и обратно на каждом шаге.",
  up: "POLIS дорожает к ATLAS — всё в POLIS, иначе пополам.", down: "POLIS дешевеет к ATLAS — всё в ATLAS, иначе пополам.", contra: "Берёт ту, что перепродана (RSI 30 и 70), у 50 — снова пополам.", break: "Пробой 20 дней: всё в ту, что пошла вверх.",
  figure: "Фигура на дневном графике: 20 дней в ту сторону.", knife: "Одна рванула на 15% за день — берёт отставшую, до половины отката.", buyer: "Нужны объёмы, а в истории этой пары только цены."
};
// What was put in, and in brackets what it was worth in dollars on that day.
const sum = (x, q) => [[x.atlas, "ATLAS"], [x.polis, "POLIS"]].filter((y) => y[0] > 0).map((y) => many(y[0]) + " " + y[1]).join(" + ") + (q ? " (" + dollar(x.atlas * q.A + x.polis * q.P) + ")" : ""), typed = (id) => { const t = $(id).value.replace(/\s/g, "").replace(",", "."); return t ? Number(t) : 0; };
/* What an exchange of so many dollars loses in the pools of today: measured on 27.12.2026, docs/LAB.md. */
const spoils = (x) => { const lost = x / (x + 50000) * 100; return lost < 1 ? " Обмен такой суммы цену почти не портит." : ` Обмен половины такой суммы потерял бы в нынешних пулах ${num(lost, 0)}%${last.config.thin ? ", это учтено" : ", сейчас это не учтено"}.`; };
/* Under the fields and on the top board: how many of each coin, what one cost on that day, and all together (the owner, 29.12.2026: "сколько
   стоят они на тот момент… одни и другие, значит, у нас есть общее количество в долларах"). The picture shows another thing: ATLAS for one POLIS. */
function worthOf() {
  const w = last?.couple, q = w?.quote, box = $("worthOf"); if (!q) { box.replaceChildren(); return; }
  const n = [typed("atlas"), typed("polis")].map((x) => x > 0 ? x : 0), a = n[0] * q.A, p = n[1] * q.P, rows = [["", "сколько", "цена " + date(q.t), "сумма"], ["ATLAS", many(n[0]), cent(q.A), dollar(a)], ["POLIS", many(n[1]), cent(q.P), dollar(p)], ["ИТОГО", "", "", dollar(a + p)]];
  const table = document.createElement("table"); for (const [k, r] of rows.entries()) { const tr = document.createElement("tr"); r.forEach((t, c) => { const e = document.createElement(k && c ? "td" : "th"); e.textContent = t; tr.append(e); }); table.append(tr); }
  const say = (t) => { const e = document.createElement("p"); e.textContent = t; return e; };
  box.replaceChildren(table, say(`Курс на графике: 1 POLIS = ${num(q.P / q.A, 1)} ATLAS.`), ...(a + p > 0 ? [say((q.today ? `Сегодня эти же монеты стоят ${dollar(n[1] * q.today[0] + n[0] * q.today[1])}.` : "") + spoils((a + p) / 2))] : []));
  if (!w.dollars) show($("net"), [[[n[0], "ATLAS"], [n[1], "POLIS"]].filter((x) => x[0]).map((x) => many(x[0]) + " " + x[1]).join(" + ") || "Впиши монеты", a + p > 0 ? "= " + dollar(a + p) + " на " + date(q.t) : "и нажми СТАРТ"]);
}
/* The savings box. farm: a part of what the exchanges have brought, the rest is added to the work; sum: so many dollars when
   all that works has reached the mark. */
function drawSpit(s, moving) {
  const c = s.config, w = s.couple, store = c.take === "coins", farm = c.take !== "sum", busy = (id) => document.activeElement === $(id), put = (id, v) => { if (!busy(id)) $(id).value = v; }; put("take", c.take); put("jump", String(c.jump)); put("mark", c.mark ? many(c.mark) : ""); put("give", many(c.give)); if (!moving) put("spit", c.spit);
  $("storeBox").hidden = !store; $("jumpBox").hidden = store; $("ownLines").hidden = c.line > 1; put("line", String(c.line)); put("low", many(c.low)); put("high", many(c.high)); $("swap").checked = c.swap; put("when", c.when);
  $("markName").textContent = farm ? "Нафармил, $" : "Счёт дошёл до, $"; $("spitBar").hidden = !farm; $("giveBox").hidden = farm; const part = Number($("spit").value), left = 1 - part; $("spitText").textContent = Math.round(part * 100) + "%";
  const when = c.jump ? ` Продаст, когда обе подскочат на ${Math.round(c.jump * 100)}% над своей средней.` : " Продаст сразу.";
  $("spitHint").textContent = (!c.mark ? "Копилка выключена: впиши число." : (farm ? `Нафармил ${dollar(c.mark)} сверх своих монет: ${dollar(c.mark * part)} в копилку` + (left > 0.001 ? `, ${dollar(c.mark * left)} в работу.` : ".") : `Счёт дошёл до ${dollar(c.mark)}: ${dollar(c.give)} в копилку, остальное работает.`) + when) + (w.dollars && farm ? ` Сейчас нафармлено ${w.farmed > 0 ? dollar(w.farmed) : "$0"}.` : "");
  if (store) {
    const l = Chart.data?.lines?.store, two = c.line > 1 ? l : [c.low, c.high]; $("spitHint").textContent = (c.mark ? `Нафармил ${dollar(c.mark)}: ${Math.round(part * 100)}% в запас, в тех же монетах. ` : "Впиши число, и урожай пойдёт в запас. ") + (two ? `POLIS выше ${num(two[1], 1)} ATLAS — вкидывает ATLAS, ниже ${num(two[0], 1)} — вкидывает POLIS${c.when === "wait" ? ", и только на пике: ход на 20% за 3 дня" : c.when === "both" ? ". На пиках, ход на 20% за 3 дня, вкидывает и внутри" : ""}.` : "") + (w.dollars ? ` Сейчас нафармлено ${w.farmed > 0 ? dollar(w.farmed) : "$0"}.` : "");
    const text = "ВКИНУТЬ ЗАПАС СЕЙЧАС" + (w.kept > 0.01 ? " " + dollar(w.kept) : ""); if ($("payNow").textContent !== text) $("payNow").textContent = text; $("payNow").disabled = !(w.kept > 0.01); return;
  }
  const take = !w.dollars ? 0 : farm ? Math.max(0, w.farmed) * part : Math.min(c.give, w.work), text = "ЗАБРАТЬ СЕЙЧАС" + (take > 0.01 ? " " + dollar(take) : ""); if ($("payNow").textContent !== text) $("payNow").textContent = text; $("payNow").disabled = !(take > 0.01);
}
function coupleAccount(s) {
  const w = s.couple, c = s.config; if (!w.dollars) { show($("account"), [["ВЛОЖИМ"], ["  ", [sum(c, w.quote), "b"]], (c.even ? "Уравняю их пополам в долларах. " : "") + "Нажми СТАРТ"]); return; }
  const f = w.from, since = w.trips.at(-1), at = (k) => dollar((w.coins[0] * w.prices[0] + w.coins[1] * w.prices[1]) * k + w.usd), has = w.usd ? w.equal : w.coins.map((x, i) => x + w.store[i]);
  // The tokens first: how many there were, how many there are. Then the dollars.
  show($("account"), [["ВЛОЖИЛИ " + date(f.t)], ["  ", [sum(f, f), "b"]], "",
    ["МОНЕТ БЫЛО"], `  POLIS  ${many(f.coins[0])}`, `  ATLAS  ${many(f.coins[1])}`, [["МОНЕТ СТАЛО ", "b"], ["×" + num(w.grown, w.grown < 10 ? 2 : 0), w.grown < 1 ? "i" : "span"]], ["  POLIS  ", [many(has[0]), "b"]], ["  ATLAS  ", [many(has[1]), "b"]],
    ...(w.kept > 0 || w.stored ? [["  из них в запасе ", [`${many(w.store[0])} POLIS + ${many(w.store[1])} ATLAS`, "b"], `, вкидывал ${w.stored} раз`]] : []),
    ...(!w.usd ? ["  Лежат в кошельке."] : w.coins[0] + w.coins[1] > 0 ? [`  Это если всё вернуть в монеты. В кошельке с ${date(since.end)}: ${many(w.coins[0])} POLIS, ${many(w.coins[1])} ATLAS и ${dollar(w.usd)} USDC.`] : [`  Сейчас они проданы: в кошельке ${dollar(w.usd)} USDC с ${date(since.end)}. Это столько монет, сколько на них можно выкупить.`]), "",
    ...(w.box ? [[["В КОПИЛКЕ " + dollar(w.box), "b"]], `  выплат ${w.paid}, последняя ${date(w.pays.at(-1).t)}`, ""] : []),
    ["В ДОЛЛАРАХ"], ["  было " + dollar(w.dollars) + (w.box ? ", работают " : ", стало "), [dollar(w.now), "b"]], ...(w.box ? [["  вместе с копилкой ", [dollar(w.now + w.box), "b"]]] : []), `  POLIS ${cent(f.P)} → ${cent(w.prices[0])}`, `  ATLAS ${cent(f.A)} → ${cent(w.prices[1])}`, ...(w.inside ? ["  обе +10%: " + at(1.1) + ", −10%: " + at(0.9)] : []), "",
    ["ЕСЛИ БЫ НЕ ТРОГАЛИ"], `  ${sum(f)} сейчас стоят ` + dollar(w.hold), "", `Обменов ${w.swaps}, комиссии ${dollar(w.spent)}`]);
}
function grid(head, rows) {
  const table = document.createElement("table"), top = document.createElement("tr"); for (const t of head) { const e = document.createElement("th"); e.textContent = t; top.append(e); }
  table.append(top, ...rows.map(({ cells, best }) => { const r = document.createElement("tr"); if (best) r.className = "best"; r.append(...cells.map((c) => { const e = document.createElement("td"), [t, good] = Array.isArray(c) ? c : [c]; e.textContent = t; if (good !== undefined) e.className = good ? "good" : "bad"; return e; })); return r; })); return table;
}
/* Each stay in the tokens on its own line: the money at the end of one is the money at the beginning of the next. */
function drawLedger(s) {
  const w = s.couple; $("ledger").hidden = !w; if (!w) return; const mark = JSON.stringify([s.now, w.now, w.dollars, s.table?.from, s.table?.atlas, s.table?.polis, s.table?.list?.length, s.table?.step, s.table?.shape, s.table?.sense, s.table?.thin, s.table?.away, s.table?.rules]); if ($("ledger").dataset.v === mark) return; $("ledger").dataset.v = mark;
  { const lone = !w.exits; for (const id of ["trips", "tripsNote"]) { $(id).hidden = lone; const t = $(id).previousElementSibling; if (id === "tripsNote" && t && /^H/.test(t.tagName)) t.hidden = lone; } }
  const trips = w.trips || [], gain = (x) => (x.result ?? w.work) / x.money, most = trips.length > 1 ? Math.max(...trips.map(gain)) : 0, pct = (x) => { const [t, tag] = percent(x); return [t, tag === "span"]; };
  $("tripsNote").textContent = !trips.length ? "Нажми СТАРТ, здесь появится каждая поездка" : most > 1.5 ? `Продаёт в USDC, когда обе падают, и выкупает дешевле: монет больше. В долларах больше всего дала одна поездка, ×${num(most, 2)}.` : s.config.away < 1 ? "Между поездками часть ждёт в USDC, остальное работает в монетах." : "Деньги в конце одной поездки — начало следующей.";
  $("trips").replaceChildren(grid(["Купили", "Продали в USDC", "Монет к прошлой покупке", "POLIS, цена", "ATLAS, цена", "Обменов внутри", "Долларов было", "Стало"], trips.map((x, i) => ({ ...x, more: i ? (x.money + (trips[i - 1].taken || 0)) / Math.sqrt(x.P * x.A) / (trips[i - 1].money / Math.sqrt(trips[i - 1].P * trips[i - 1].A)) : null })).reverse().map((x) => ({ best: gain(x) === most, cells: [date(x.t), x.end ? date(x.end) : "ещё в монетах", x.more ? ["×" + num(x.more, 2), x.more >= 1] : "первая", cent(x.P) + " → " + cent(x.P2 ?? w.prices[0]), cent(x.A) + " → " + cent(x.A2 ?? w.prices[1]), String(x.swaps), dollar(x.money), dollar(x.result ?? w.work)] }))));
  const t = s.table; if (!t) { $("contestList").replaceChildren(); return; } const list = [...t.list].sort((a, b) => b.end - a.end);
  $("contestNote").textContent = `С ${date(t.from)}, вложено ${sum(t)} (${dollar(list[0].start)}), шаг ${num(t.step * 100, 0)}%, средняя за ${Math.round(200 * 0.1 ** t.sense)} дн. Обмен ${num(t.fee * 100, 1)}%. ${t.thin ? "Порча цены учтена. " : ""}Это прошлое, не обещание.`;
  $("contestList").replaceChildren(grid(["Стратегия", "Где ждёт падение", "Монет стало", "Долларов всего", "Из них в копилке", "Обменов", "Лучшая поездка", "Без неё"], list.map((x, i) => ({ best: !i, cells: [NAME[x.mode] || "АВТОПИЛОТ", x.cash ? "в USDC" + (t.away < 1 ? " " + t.away * 100 + "%" : "") : "в монетах", ["×" + num(x.grown, x.grown < 10 ? 2 : 0), x.grown >= 1], dollar(x.end), x.box ? dollar(x.box) + ", выплат " + x.paid : "—", String(x.swaps), x.trips > 1 ? `×${num(x.best.gain, 2)}, ${date(x.best.t)} – ${x.best.end ? date(x.best.end) : "сейчас"}` : "—", x.trips > 1 ? dollar(x.rest) : "—"] }))));
}
