/* A deal in the owner's own words (31.12.2026: "надо быстро входить в сделки, которые я говорю"): he dictates or types it in one line, the page shows what it has understood,
   one press lays it out, СТАРТ opens it. Nothing is made up here: what he has not named is said to be missing. */
"use strict";
const Ticket = (() => {
  const COINS = { "рипл": "XRP", "риппл": "XRP", "хрп": "XRP", "биткоин": "BTC", "биток": "BTC", "битка": "BTC", "эфир": "ETH", "эфира": "ETH", "солана": "SOL", "соль": "SOL", "сол": "SOL", "додж": "DOGE", "доги": "DOGE", "кардано": "ADA", "ада": "ADA", "классик": "ETC", "суи": "SUI", "линк": "LINK", "лайт": "LTC" };
  const KEYS = [["stop", /стоп[а-яё]*|stop/], ["goals", /цел[а-яё]*|тейк[а-яё]*|снима[а-яё]*|фикс[а-яё]*|tp/], ["adds", /ступен[а-яё]*|лесенк[а-яё]*|добор[а-яё]*|добира[а-яё]*|набира[а-яё]*|докуп[а-яё]*|лимитк[а-яё]*/], ["lever", /плеч[а-яё]*|икс[а-яё]*|lever/], ["risk", /риск[а-яё]*|потер[а-яё]*|убыт[а-яё]*|предел[а-яё]*/], ["entry", /вход[а-яё]*|зайти|захо[а-яё]*|войти/]];
  /** near: the price of now. "0,75 33", "75 33" and "0.7533" are one price when it is about there; a number that cannot be a price is left out and named. */
  function read(text, near) {
    const s = " " + String(text).toLowerCase().replace(/ё/g, "е").replace(/(\d),(?=\d)/g, "$1.").replace(/(\d)\s*процент[а-я]*/g, "$1%") + " ", out = { side: 0, coin: null, stop: null, goals: [], adds: [], lever: null, risk: null, odd: [], none: /без\s+стоп/.test(s), stopPct: null, goalPct: [] };
    if (/шорт|вниз|продат|продаем|падени|short/.test(s)) out.side = -1; if (/лонг|вверх|купит|покупаем|рост|long/.test(s)) out.side = out.side ? 0 : 1;
    const c = /\b([a-z]{2,10})(?:usdt)?\b/g; for (let m; (m = c.exec(s));) if (!["stop", "tp", "lever", "long", "short", "x"].includes(m[1])) { out.coin = m[1].toUpperCase(); break; } if (!out.coin) for (const [w, k] of Object.entries(COINS)) if (s.includes(" " + w)) { out.coin = k; break; }
    const words = s.match(/[xх×]\s*\d+|[a-zа-я]+|\d+(?:\.\d+)?\s*%?/g) || []; let key = null;
    const priced = (n, raw) => { if (!near) return n; const ok = (p) => p > near * 0.4 && p < near * 2.5, l = [n, /^\d{2,7}$/.test(raw) ? Number("0." + raw) : NaN].filter(ok); return l.length ? l[0] : null; };
    for (const w of words) {
      const lev = /^[xх×]\s*(\d+)/.exec(w); if (lev) { out.lever = Number(lev[1]); continue; } if (!/\d/.test(w)) { const k = KEYS.find(([, re]) => new RegExp("^(?:" + re.source + ")$").test(w)); if (k) key = k[0]; continue; }
      const pct = /%/.test(w), raw = w.replace(/[%\s]/g, ""), n = Number(raw); if (pct && key === "stop") { if (n > 0 && n < 100) out.stopPct = n / 100; else out.odd.push(w); continue; } if (pct && key === "goals") { if (n > 0) out.goalPct.push(n / 100); continue; } if (pct || key === "risk") { if (n > 0 && n <= 90) out.risk = n / 100; else out.odd.push(w); continue; } if (key === "lever") { out.lever = n; key = null; continue; }
      const p = priced(n, raw); if (p === null) { out.odd.push(raw); continue; } if (key === "stop") { if (out.stop === null) out.stop = p; else out.odd.push(raw); } else if (key === "goals") out.goals.push(p); else if (key === "adds") out.adds.push(p); else if (key === "entry") out.adds.push(p); else out.odd.push(raw);
    }
    return check(out, near);
  }
  /** What stands on the wrong side of the price is not turned over in silence: it is said. */
  function check(o, near) {
    if (near && o.side) { if (o.stopPct && !o.stop) o.stop = near * (1 - o.side * o.stopPct); for (const g of o.goalPct || []) if (o.side > 0 || g < 1) o.goals.push(near * (1 + o.side * g)); o.goalPct = []; } if (o.stop) o.none = false;
    const miss = [], bad = []; if (!o.side) miss.push("шорт или лонг"); if (!o.stop && !o.none && !o.stopPct) miss.push("стоп (или скажи «без стопа»)"); if (!o.goals.length && !(o.goalPct || []).length) miss.push("цели");
    if (o.side && near) { if (o.stop && (near - o.stop) * o.side <= 0) bad.push("стоп " + o.stop + " не с той стороны от цены"); for (const g of o.goals) if ((g - near) * o.side <= 0) bad.push("цель " + g + " цена уже прошла"); for (const a of o.adds) if ((near - a) * o.side <= 0) bad.push("ступенька " + a + " не с той стороны от цены"); else if (o.stop && (a - o.stop) * o.side <= 0) bad.push("ступенька " + a + " за стопом"); }
    o.goals = [...new Set(o.goals)].filter((g) => !near || !o.side || (g - near) * o.side > 0).sort((a, b) => (a - b) * (o.side || 1)); o.adds = [...new Set(o.adds)].filter((a) => !near || !o.side || (near - a) * o.side > 0 && (!o.stop || (a - o.stop) * o.side > 0)).sort((a, b) => (b - a) * (o.side || 1)); return { ...o, miss, bad };
  }
  /** What is given to the robot. */
  /** beside: the deal that stands already, its side and the lines of both; then only the new one is added and nothing of the first is touched. */
  function patch(o, symbol, now, beside = null) {
    const mine = { up: o.side, stop: o.stop, goals: o.goals, ...(o.adds.length ? { adds: o.adds } : {}), ...(o.none ? { none: true } : {}), once: true, t: now, since: null };
    if (beside) { const slot = beside.lines?.[symbol]?.up === beside.side ? "lines2" : beside.lines2?.[symbol]?.up === beside.side ? "lines" : "lines2"; return { twin: true, longs: true, shorts: true, [slot]: { ...beside[slot], [symbol]: mine } }; }
    return { symbol, coins: symbol.replace(/USDT$/, ""), mode: "auto", longs: o.side > 0, shorts: o.side < 0, rule: true, enter: "average", ...(o.lever ? { lever: o.lever } : {}), ...(o.risk ? { maxLoss: o.risk } : {}), outof: Math.max(1, Math.min(6, o.goals.length)), ...(o.adds.length ? {} : { into: 4 }), lines: { [symbol]: mine }, lines2: {} };
  }
  return { read, check, patch };
})();
if (typeof module !== "undefined") module.exports = Ticket;
