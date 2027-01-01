"use strict";
/* The picture: candles with prices and time, the indicators under them, and the order book with the tape beside them.
   The scale of the picture is the owner's; the candles the bot decides by are set apart, in the fine settings. */
/* How the picture looks is everybody's own affair (the owner, 29.12.2026: "some panel of settings, so that each one presses for himself"). */
const LOOKS = { price: ["right", "left"], words: ["left", "right", "off"], sky: ["on", "off"], grid: ["on", "off"], timer: ["on", "off"], trades: ["on", "off"] };
const Chart = { look: { price: "right", words: "left", sky: "on", grid: "on", timer: "on", trades: "on" }, rule: null, sc: 74, fit: true, aim: true, v: null, flip: false, tf: 60, parts: { ma: true, marks: true, figs: true, vol: true, rsi: true, cmo: false, walls: true, flow: true, cells: false, poc: true }, step: 1, count: 120, off: 0, data: null, flow: null, state: null, at: null, busy: false, error: "" };
try { const k = JSON.parse(localStorage.getItem("trobot-chart")); if (k) { if ([1, 5, 15, 60, 240, 720, 1440, 10080, 43200, 525600].includes(k.tf)) Chart.tf = k.tf; if ([0, 1, 5, 10, 25, 50].includes(k.step)) Chart.step = k.step; Chart.flip = k.flip === true; for (const n in LOOKS) if (LOOKS[n].includes(k.look?.[n])) Chart.look[n] = k.look[n]; for (const p in Chart.parts) if (typeof k.parts?.[p] === "boolean") Chart.parts[p] = k.parts[p]; } } catch { /* the first time */ }
// rise, fall: the candles, violet and gold as the owner wants them; up, down: good and bad everywhere else.
const COLOR = { rise: "#a866ff", fall: "#ffc62e", sell: "#ff5a36", up: "#3dff7c", down: "#ff5a36", grid: "#12302f", text: "#8fb8a8", bright: "#e8dfae", ma: "#6ff0c0", slow: "#5cc8ff", back: "#061014" };
const MONTH = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

// A round step for the axis: 1, 2 or 5 of some power of ten.
function niceStep(span, count) { const raw = span / Math.max(1, count), ten = 10 ** Math.floor(Math.log10(raw)); return ten * ([1, 2, 5].find((x) => x * ten >= raw) || 10); }
// Round prices of a scale by shares, about as far from each other as the eye wants them.
function rounds(hi, lo, n) { const out = [], one = (hi - lo) / Math.max(1, n); if (hi - lo < 0.5) { const a = Math.exp(lo), b = Math.exp(hi), step = niceStep(b - a, n); for (let p = Math.ceil(a / step) * step; p <= b; p += step) out.push(p); return out; } let last = -Infinity; for (let i = 0; i < n; i += 1) { const p = Math.exp(lo + (i + 0.5) * one), step = niceStep(p * one, 1), q = Math.round(p / step) * step, l = Math.log(q); if (q > 0 && l >= lo && l <= hi && l - last >= one * 0.6) { out.push(q); last = l; } } return out; }
/* The words at the side (the owner, 31.12.2026: "цены должны быть на своём месте, стопы на своём, все уровни должно быть видно"). Each stands at the height of its price. Where two would lie on one
   another they part as little as they can, in the order of their prices, and a thin line leads from each to its true height. The first given is the most important: when there are more words than
   room, the last ones go. What is out of the picture is not written at all, only the stop and the goal are, with an arrow. */
function spread(at, gap, from, to) {   // sorted heights in, heights not nearer than gap out, moved as little as possible
  const out = []; at.forEach((a, i) => { out.push({ s: a - i * gap, n: 1 }); while (out.length > 1 && out.at(-2).s / out.at(-2).n > out.at(-1).s / out.at(-1).n) { const z = out.pop(); out.at(-1).s += z.s; out.at(-1).n += z.n; } });
  const most = to - gap * (at.length - 1), l = []; for (const z of out) for (let k = 0; k < z.n; k += 1) l.push(Math.max(from, Math.min(Math.max(from, most), z.s / z.n)) + l.length * gap); return l;
}
function wordsOf(g, { plate, XP, col, to, bottom }) {
  const top = 28, end = bottom - 8, gap = 15, list = [], seen = new Set();
  for (const p of plate) { const out = p.at < 18 ? " ↑" : p.at > bottom + 2 ? " ↓" : ""; if (out && !p.chief || seen.has(p.text)) continue; if (!p.chief && list.some((q) => Math.abs(q.at - p.at) < 1.2 && q.text.split(" ").some((x) => /^\d/.test(x) && p.text.includes(x)))) continue; seen.add(p.text); list.push({ ...p, at: Math.max(20, Math.min(bottom, p.at)), text: p.text + out }); }
  list.splice(Math.max(1, Math.floor((end - top) / gap) + 1)); list.sort((a, b) => a.at - b.at); const put = spread(list.map((p) => p.at), gap, top, end);
  list.forEach((p, i) => { const at = put[i]; g.fillStyle = p.full ? p.color : "#0b1d1f"; g.fillRect(XP, at - 7, col, 14); g.fillStyle = p.color; if (!p.full) g.fillRect(XP, at - 7, 3, 14); g.strokeStyle = p.color; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(XP + col, Math.round(at) + 0.5); g.lineTo(to, Math.round(p.at) + 0.5); g.stroke(); g.globalAlpha = 1; g.fillStyle = p.full ? "#061014" : p.color; g.fillText(p.text, XP + 6, at, col - 8); });
}
/* The stop and the goals are taken by the hand and moved (the owner, 29.12.2026). grips: where they stand now; pull: the one in the hand. */
const goalsOf = (o) => o?.outs?.length ? [...o.outs] : o?.goal ? [o.goal] : [];
const ratioOf = (o) => { const st = o.trail ?? o.stop; return st && o.goal ? { ...o, ratio: Math.abs(Math.log(o.goal / o.avg)) / Math.max(1e-6, Math.abs(Math.log(st / o.avg))) } : o; };
function moved(o) { const q = Chart.pull; if (!o || !q) return o; if (q.kind === "stop") return ratioOf({ ...o, stop: q.p, trail: null, hand: true }); const l = goalsOf(o); l[q.i] = q.p; l.sort((x, y) => (x - y) * o.up); return ratioOf({ ...o, outs: l, goal: l.at(-1), hand: true }); }
/** The lines of a coin that still hold: when the deal they were drawn for is over, they are spent, and a new touch must not bring the old stop back. */
const living = (l, s, sym) => l && !s.position && (s.fills || []).some((f) => f.symbol === sym && f.profit !== null && f.time > (l.t || 0)) ? null : l;
/* The steps of the entry: the prices of the owner, by the field or by a press in the book. They belong to a deal that has not begun. */
async function setAdds(list) {
  const o = Chart.data?.out, s = last, sym = s?.config.symbol; if (!sym) return; if (!s.config.rule || !o) { $("msg").textContent = "Сначала включи «ЦЕЛЬ И СТОПЫ: свои»"; return; } if (s.position) { $("msg").textContent = "Сделка уже открыта. Ступеньки ставятся до входа"; return; }
  const have = { ...s.config, ...draft }.lines, was = living(have?.[sym], s, sym), cur = was && was.up === o.up && !was.since ? { ...was } : { up: o.up, stop: null, goals: [] }; if (list.length) cur.adds = list; else delete cur.adds; const all = { ...have, [sym]: { ...cur, t: s.now ?? Date.now(), since: null } };
  if (draft) return turn({ lines: all }); await set({ lines: all }); await fetchChart(true);
}
/* A price is chosen in the book: on the way to the stop it is a step of the entry, on the way we go it is a goal. The same price once more takes it off. */
async function pickPrice(p) {
  const o = Chart.data?.out, s = last; if (!o || !s) return; if (s.config.running) { $("msg").textContent = "Робот работает. Чтобы ставить цены щелчком, нажми ПАУЗА до входа в сделку"; return; } if (s.position) return setAdds([]);
  const near = (x) => Math.abs(x / p - 1) < 0.0004, mine = living(s.config.lines?.[s.config.symbol], s, s.config.symbol), adds = mine?.adds || [], goals = mine?.goals || [];
  if ((s.price - p) * o.up > 0) { if ((o.stop && (p - o.stop) * o.up <= 0)) { $("msg").textContent = "Эта цена за стопом"; return; } return setAdds(adds.some(near) ? adds.filter((x) => !near(x)) : [...adds, p]); }
  await setLines({ goals: () => goals.some(near) ? goals.filter((x) => !near(x)) : [...goals, p].sort((x, y) => (x - y) * o.up) });
}
async function setLines(change) {
  const o = Chart.data?.out, s = last, sym = s?.config.symbol; if (!o || !sym) return; const since = o.held ? o.since0 : null, have = { ...s.config, ...draft }.lines, was = living(have?.[sym], s, sym), cur = was && was.up === o.up && (was.since || null) === since ? { ...was, goals: [...was.goals] } : { up: o.up, stop: null, goals: [] };
  if (!cur.goals.length && (o.held || change.goals)) cur.goals = goalsOf(o); if (change.stop) cur.stop = change.stop; if (change.goals) cur.goals = change.goals(cur.goals); const all = { ...have }; if (change.off) delete all[sym]; else all[sym] = { ...cur, t: s.now ?? Date.now(), since }; if (draft) return turn({ lines: all }); await set({ lines: all }); await fetchChart(true);   // while a slider waits for ПРИМЕНИТЬ, the lines wait with it
}
const places = (step) => Math.max(0, Math.min(8, -Math.floor(Math.log10(step) + 1e-9)));
function smaLine(c, n) { const out = []; let sum = 0; for (let i = 0; i < c.length; i += 1) { sum += c[i]; if (i >= n) sum -= c[i - n]; out.push(i >= n - 1 ? sum / n : null); } return out; }
function rsiLine(c, n = 14) { const out = [null]; let up = 0, down = 0; for (let i = 1; i < c.length; i += 1) { const d = c[i] - c[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0); if (i <= n) { up += u / n; down += w / n; } else { up = (up * (n - 1) + u) / n; down = (down * (n - 1) + w) / n; } out.push(i < n ? null : down ? 100 - 100 / (1 + up / down) : up ? 100 : 50); } return out; }
function cmoLine(c, n = 9) { return c.map((_, i) => { if (i < n) return null; let u = 0, w = 0; for (let j = i - n + 1; j <= i; j += 1) { const d = c[j] - c[j - 1]; if (d > 0) u += d; else w -= d; } return u + w ? 100 * (u - w) / (u + w) : 0; }); }
// The history is told in the time of the exchange, the live market in the owner's.
function clockOf(t, off) { const d = new Date(t), g = off ? "getUTC" : "get"; return { y: d[g + "FullYear"](), m: d[g + "Month"](), d: d[g + "Date"](), hm: String(d[g + "Hours"]()).padStart(2, "0") + ":" + String(d[g + "Minutes"]()).padStart(2, "0") }; }

function sized(el) { const k = Math.min(2, devicePixelRatio || 1), W = Math.max(200, Math.round(el.clientWidth)), H = Math.max(200, Math.round(el.clientHeight)); if (el.width !== W * k || el.height !== H * k) { el.width = W * k; el.height = H * k; } const g = el.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = COLOR.back; g.fillRect(0, 0, W, H); g.font = "700 12px Consolas,monospace"; g.textBaseline = "middle"; g.textAlign = "left"; return { g, W, H }; }
function closedChart(text) { Chart.data = Chart.flow = null; $("side").hidden = true; const { g } = sized($("crt")); g.fillStyle = COLOR.up; g.fillText(text, 20, 28); }

/* The point of control: the price at which the crowd was the busiest in the candles in sight, and the place around it where
   seven tenths of all was done. The volume of a candle is laid evenly between its low and its high; where the history has no
   volume, the time spent at a price is counted instead. rows: [[price from, to, sum], ...] of the clusters, when they are there. */
function pocOf(ks, rows = null) {
  let list = rows, time = false; if (!list) {
    const lo = Math.min(...ks.map((k) => k[3])), hi = Math.max(...ks.map((k) => k[2])), n = 60, step = (hi - lo) / n; if (!(step > 0)) return null; time = !ks.some((k) => k[5] > 0); const sum = new Array(n).fill(0);
    for (const k of ks) { const a = Math.max(0, Math.min(n - 1, Math.floor((k[3] - lo) / step))), b = Math.max(a, Math.min(n - 1, Math.ceil((k[2] - lo) / step) - 1)), x = (time ? 1 : k[5] * (k[2] + k[3]) / 2) / (b - a + 1); for (let i = a; i <= b; i += 1) sum[i] += x; } list = sum.map((x, i) => [lo + i * step, lo + (i + 1) * step, x]);
  }
  if (list.length < 3) return null; list = [...list].sort((a, b) => a[0] - b[0]); const whole = list.reduce((a, x) => a + x[2], 0); if (!(whole > 0)) return null; let top = 0; list.forEach((x, i) => { if (x[2] > list[top][2]) top = i; });
  let a = top, b = top, got = list[top][2]; while (got < whole * 0.7 && (a > 0 || b < list.length - 1)) { const down = a > 0 ? list[a - 1][2] : -1, up = b < list.length - 1 ? list[b + 1][2] : -1; if (up >= down) got += list[b += 1][2]; else got += list[a -= 1][2]; }
  return { price: (list[top][0] + list[top][1]) / 2, low: list[a][0], high: list[b][1], part: list[top][2] / whole, sum: list[top][2], time };
}

function paintChart(s) {
  Chart.state = s;
  each("[data-tf]", (b) => { const on = Number(b.dataset.tf) === Chart.tf; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.disabled = s.place === "offline" && Number(b.dataset.tf) < 15; });
  each("[data-part]", (b) => { const on = Chart.parts[b.dataset.part]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.hidden = s.place === "offline" && ["flow", "walls", "cells"].includes(b.dataset.part); });
  each("[data-step]", (b) => { const on = Number(b.dataset.step) === Chart.step; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  drawHand(s);
  $("side").hidden = s.place === "offline" || !!s.couple || !Chart.parts.flow;
  const { g, W, H } = sized($("crt")), off = s.place === "offline", d = Chart.data, fits = d && d.place === s.place && d.symbol === s.config.symbol && d.tf === Chart.tf, all = fits ? d.candles : [];
  $("dollars").hidden = !s.couple; document.body.classList.toggle("couple", !!s.couple);
  if (all.length < 2) { g.fillStyle = COLOR.up; g.fillText(Chart.error || s.error || (off ? !fits ? "ОТКРЫВАЮ ИСТОРИЮ…" : "НЕТ ИСТОРИИ: нажми ОБНОВИТЬ ИСТОРИЮ" : "ЖДУ РЫНОК…"), 20, 28); if (!$("side").hidden) paintFlow(); return; }
  Chart.count = Math.max(4, Math.min(all.length * 1.6, Chart.count)); Chart.off = Math.max(-Chart.count * 0.7, Math.min(Math.max(0, all.length - Chart.count), Chart.off));
  if (Chart.fit && Chart.tf >= 1440 && d.out && Chart.off < 1) { Chart.fit = false; fitTo(all, d.out); }
  // off below nothing: empty room on the right, where the price has not been yet.
  const lead = Math.max(0, Math.round(-Chart.off)), end = Math.min(all.length, all.length - Math.round(Chart.off)), start = Math.max(0, Math.min(end - 3, end + lead - Math.round(Chart.count))), ks = all.slice(start, end), closes = all.map((k) => k[4]);
  /* The prices stand on the right, beside the last candle, as everywhere. All the rest that is written - levels, stop, goal, names - stands in a band
     on the left, and on the candles there are lines and shapes, but not one word (the owner, 29.12.2026: "prices on the right as it was, all the
     words about stops and goals on the left, so that every little candle is seen"). */
  const low = ["rsi", "cmo"].filter((p) => Chart.parts[p]), band = Math.min(96, Math.round(H * 0.17)), bottom = H - 22 - low.length * band, o = Chart.parts.marks && moved(d.out) || null, deal = !!o && Chart.off < 1 && !(o.waits && !o.held), said = Chart.look.words !== "off", one = said && Chart.look.words === Chart.look.price,
    // On one side with the prices the words lie on the very scale, in one column, as on any exchange; not in a second one behind it.
    ahead = one ? 0 : W < 500 ? 22 : 28, stripe = W < 500 ? 11 : 14, col = one ? 0 : W < 500 ? 92 : W < 620 ? 112 : 126,   // the words in one column, each beside the price it speaks of; between them and the candles only a thin stripe with the way to the goal and to the stop
     sc = one ? (W < 500 ? 84 : 108) : W < 500 ? 58 : 74, band2 = said ? col + ahead : 0, O = (Chart.look.price === "left" ? sc : 0) + (Chart.look.words === "left" ? band2 : 0), right = W - sc - band2,
    // PX: where the prices stand; WS: the right edge of the band of words.
    PX = Chart.look.price === "left" ? -O : right, WS = Chart.look.words === "right" ? right + (Chart.look.price === "right" ? sc : 0) + band2 : 0, w = right / (ks.length + lead), X = (i) => i * w + w / 2, notes = []; g.translate(O, 0); Chart.left = O; Chart.wide = w; Chart.sc = sc; Chart.right = right;
  // The price scale is made by the candles; the bot's own lines may widen it a little, never squeeze them.
  let top = -Infinity, base = Infinity; for (const k of ks) { top = Math.max(top, k[2]); base = Math.min(base, k[3]); } const tall = top - base || top * 0.001; const high = top, deep = base;
  for (const p of [s.position?.avg, ...s.orders.map((o) => o.price)]) if (p && p < top + tall * 0.35 && p > base - tall * 0.35) { top = Math.max(top, p); base = Math.min(base, p); }
  // The goal and the stop are always seen whole and in their true measure: cut off, one to three down looked like three to one up (29.12.2026).
  const own = Math.log(high) - Math.log(Math.max(deep, high * 1e-7));   // the height of the candles themselves
  if (deal && Chart.aim) for (const p of [...(d.marks || []).filter((l) => l.n > 0 && l.n < 4).sort((x, q) => x.n - q.n).map((l) => [l.price, 0.75]), [o.goal, 5], [o.trail ?? o.stop, 5], ...(o.adds || []).map((x) => [x, 1])].filter(([p, far]) => p && p < high + tall * far && p > deep - tall * far).map((x) => x[0])) { top = Math.max(top, p); base = Math.min(base, p); }
  /* The scale goes by shares, not by dollars: from 1500 to 750 is as far as from 750 to 375, as the price itself goes, and one to three is three
     times as long on the glass. Before a deal and in it the greater part of the height lies where we are going (the owner, 29.12.2026: "most of
     the way must be seen there, where we are heading"); what is far behind is cut and is found again by hand or by the key "ВСЁ". */
  let hi = Math.log(top), lo = Math.log(Math.max(base, top * 1e-7)); if (hi - lo < 1e-3) { hi += 5e-4; lo -= 5e-4; }
  if (Chart.aim && !Chart.v && o?.goal && deal) { const at = Math.log(o.avg), way = Math.abs(Math.log(o.goal) - at), back = Math.abs(Math.log(o.trail ?? o.stop ?? o.avg) - at), all = Math.max(Math.min(Math.max(way * 1.1 / 0.6, back * 1.12 / 0.4), own / 0.4), own * 0.55), down = o.goal < o.avg; lo = at - all * (down ? 0.6 : 0.4); hi = lo + all; const cur = Math.log(s.price ?? closes.at(-1)); lo = Math.min(lo, cur - all * 0.05); hi = Math.max(hi, cur + all * 0.05, Math.log(high) + own * 0.03); lo = Math.min(lo, Math.log(Math.max(deep, high * 1e-7)) - own * 0.02); }   // and not one candle is cut off
  if (Chart.v) ({ hi, lo } = Chart.v); top = Math.exp(hi); base = Math.exp(lo); Chart.scale = { hi, lo }; Chart.grips = [];
  const room = bottom - 46, span = top - base, y = Chart.flip ? (p) => 26 + (Math.log(p) - lo) / (hi - lo) * room : (p) => 26 + (hi - Math.log(p)) / (hi - lo) * room, value = Chart.flip ? (py) => Math.exp(lo + (py - 26) / room * (hi - lo)) : (py) => Math.exp(hi - (py - 26) / room * (hi - lo)), tip = (p, q) => Math.min(y(p), y(q)), tallOf = (p, q, least) => Math.max(least, Math.abs(y(p) - y(q))); Chart.value = value;
  // Prices.
  const fix = (p) => price(p), now = s.price ?? closes.at(-1), nowY = Math.max(10, Math.min(bottom - 8, y(now)));
  const ruler = []; g.lineWidth = 1; for (const p of rounds(hi, lo, room / 34)) { if (Chart.look.grid === "on") { g.fillStyle = COLOR.grid; g.fillRect(0, Math.round(y(p)), right, 1); } if (Math.abs(y(p) - nowY) > 16) { ruler.push([y(p), fix(p)]); } }   // the price of this moment is never covered
  // What the clusters are asked for: the candles in sight, in rows as high as a line of text.
  const cells = Chart.parts.cells && !off && s.tape, tick = Chart.flow?.symbol === s.config.symbol && Chart.flow.tick || 0;
  Chart.want = cells ? { from: ks[0][0], to: ks.at(-1)[0], step: Math.max(tick, niceStep(span, room / 13)) } : null;
  const shown = cells && w >= 12 && Chart.cells?.place === s.place && Chart.cells.symbol === s.config.symbol && Chart.cells.tf === Chart.tf ? new Map(Chart.cells.candles.map((c) => [c[0], c])) : null, thin = Math.max(3, w * 0.1);
  // Time: a new day is said with its date, a new month in the big scales.
  const years = ks.at(-1)[0] - ks[0][0] > 700 * 864e5; let last = -1e9, was = start > 0 ? clockOf(all[start - 1][0], off) : null;
  ks.forEach((k, i) => {
    const c = clockOf(k[0], off), day = !was || c.d !== was.d || c.m !== was.m, big = Chart.tf >= 240, month = !was || c.m !== was.m; was = c;
    const strong = big ? month : day; if (X(i) - last < (strong ? years ? 84 : 46 : 78) || X(i) > right - 24 || (!strong && years) || (!strong && !(big ? day : Math.floor(k[0] / 6e4) % (Chart.tf * Math.max(1, Math.round(80 / w))) < Chart.tf))) return;
    last = X(i); g.fillStyle = COLOR.grid; g.fillRect(Math.round(X(i)), 8, 1, H - 30); g.fillStyle = strong ? COLOR.bright : COLOR.text; g.textAlign = "center";
    g.fillText(big ? month ? MONTH[c.m] + (c.m === 0 || i === 0 || years ? " " + c.y : "") : String(c.d) : day ? `${c.d} ${MONTH[c.m]}` : c.hm, Math.max(22, X(i)), H - 10); g.textAlign = "left";
  });
  // Volume is the hills.
  if (Chart.parts.vol) {
    const most = Math.max(...ks.map((k) => k[5])) || 1, hill = (k) => Math.max(2, Math.round(k[5] / most * room * 0.17 / 3) * 3);
    ks.forEach((k, i) => { g.fillStyle = k[4] >= k[1] ? "#7a3510" : "#5a250d"; g.fillRect(i * w, bottom - hill(k), Math.max(1, Math.ceil(w)), hill(k)); });
  }
  const path = (vals, color, Y) => { g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath(); let pen = false; for (let i = start; i < end; i += 1) { const v = vals[i]; if (v === null) { pen = false; continue; } if (pen) g.lineTo(X(i - start), Y(v)); else g.moveTo(X(i - start), Y(v)); pen = true; } g.stroke(); g.lineWidth = 1; };
  g.save(); g.beginPath(); g.rect(0, 21, right, bottom - 21); g.clip(); g.globalAlpha = 0.6; if (Chart.look.sky === "on") paintSigns(g, { d, ks, w, right, bottom }); g.globalAlpha = 1;
  const ma = smaLine(closes, 50), slow = smaLine(closes, 200);
  if (shown) paintCells(g, { ks, y, w, thin, shown, step: Chart.cells.step, bottom });
  // A candle with clusters stands aside, thin, at the left of its place.
  ks.forEach((k, i) => { const up = k[4] >= k[1]; g.fillStyle = up ? COLOR.rise : COLOR.fall; if (shown?.has(k[0])) { g.fillRect(i * w + 1 + thin / 2 - 0.5, tip(k[2], k[3]), 1, tallOf(k[2], k[3], 1)); g.fillRect(i * w + 1, tip(k[1], k[4]), thin, Math.max(1.5, Math.abs(y(k[1]) - y(k[4])))); return; } g.fillRect(Math.round(X(i)) - (w > 6 ? 1 : 0), tip(k[2], k[3]), w > 6 ? 2 : 1, tallOf(k[2], k[3], 1)); g.fillRect(i * w + w * 0.14, tip(k[1], k[4]), Math.max(1, w * 0.72), Math.max(1.5, Math.abs(y(k[1]) - y(k[4])))); });
  if (Chart.parts.ma) { path(ma, COLOR.ma, y); path(slow, COLOR.slow, y); }
  // Where the crowd was: out of the clusters when they are on, else out of the candles.
  let poc = null; if (Chart.parts.poc) { let rows = null; if (shown) { const m = new Map(), st = Chart.cells.step; for (const k of ks) for (const [q, b1, s1] of shown.get(k[0])?.[2] || []) m.set(q, (m.get(q) || 0) + b1 + s1); if (m.size > 2) rows = [...m].map(([q, x]) => [q * st, (q + 1) * st, x]); } poc = pocOf(ks, rows); if (poc) { const a = Math.max(20, tip(poc.high, poc.low)), b = Math.min(bottom, Math.max(y(poc.high), y(poc.low))); g.fillStyle = "#ff4fd81c"; g.fillRect(0, a, right, b - a); } }
  // The icebergs: from the moment one was noticed to its end, at its own price.
  if (Chart.parts.walls && s.tape) for (const e of s.tape.here) {
    const to = e.end || Date.now(); if (to < ks[0][0] || e.t > ks.at(-1)[0] + Chart.tf * 6e4) continue; const spot = (t) => Math.max(0, Math.min(right, (ks.findLastIndex((k) => k[0] <= t) + 0.5) * w)), a = spot(e.t), b = Math.max(a + 3, spot(to)), q = y(e.price);
    g.fillStyle = e.side > 0 ? "#7de8ff" : "#ffb3e6"; g.fillRect(a, q - 1.5, b - a, 3); g.beginPath(); g.moveTo(a, q - 6); g.lineTo(a + 6, q); g.lineTo(a, q + 6); g.lineTo(a - 6, q); g.closePath(); g.fill(); g.strokeStyle = "#000"; g.stroke();
  }
  if (d.runs) paintRuns(g, { d, ks, y, w, bottom }); paintPuts(g, { s, ks, y, w, right, bottom });
  if (Chart.parts.figs && d.ways) paintEyes(g, { d, ks, X, y, w, right, bottom });
  // What the bot has done: a triangle at its candle.
  if (Chart.look.trades === "on") for (const f of s.fills) if (f.symbol === s.config.symbol) { const i = ks.findIndex((k, j) => f.time >= k[0] && (j === ks.length - 1 ? f.time < k[0] + Chart.tf * 6e4 : f.time < ks[j + 1][0])); if (i < 0) continue; const up = f.side === "Buy", py = y(f.price), q = up === !Chart.flip ? 1 : -1; g.fillStyle = up ? "#fff" : COLOR.sell; g.strokeStyle = "#000"; g.beginPath(); g.moveTo(X(i), py); g.lineTo(X(i) - 6, py + 11 * q); g.lineTo(X(i) + 6, py + 11 * q); g.closePath(); g.fill(); g.stroke(); }
  g.restore();
  // Lines of the bot. One that is out of the picture is named at its edge with an arrow.
  const tags = [], line = (p, color, text, dash) => {
    const at = y(p), out = at < 18 ? -1 : at > bottom - 4 ? 1 : 0; if (!out) { g.strokeStyle = color; g.setLineDash(dash); g.beginPath(); g.moveTo(0, at); g.lineTo(right, at); g.stroke(); g.setLineDash([]); }
    if (text) tags.push({ at: out ? out < 0 ? 18 : bottom - 10 : at, color, text: text + " " + price(p) + (out ? out < 0 ? " ↑" : " ↓" : "") });
  };
  if (d.lines) { line(d.lines.high, "#ff8a5c", "предел, POLIS дорогой", [10, 4]); line(d.lines.mid, "#e8dfae", "середина", [2, 4]); line(d.lines.low, "#6be3a0", "предел, POLIS дешёвый", [10, 4]); if (d.lines.store && Math.abs(d.lines.store[1] / d.lines.high - 1) > 0.005) { line(d.lines.store[1], "#37d3ff", "выше: вкинуть ATLAS", [3, 3]); line(d.lines.store[0], "#37d3ff", "ниже: вкинуть POLIS", [3, 3]); } }
  /* The way out, as a picture. A standing deal is drawn from its own candle and does not move; what is only thought of lies in the empty room
     to the right of the candles. No word stands on the candles: the numbers are on the scale (the owner: "график закрывают тупо циферки"). */
  Chart.drawn = null; const plate = [], plates = (p, color, text, chief = false, full = false) => plate.push({ at: y(p), p, color, text, chief, full }), when = (t) => { const k = ks.findLastIndex((c) => c[0] <= t); return k < 0 ? 0 : X(k); };
  if (Chart.parts.marks) for (const e of d.done || []) {
    if (e.end < ks[0][0] || e.t > ks.at(-1)[0] + Chart.tf * 6e4) continue; const a = when(e.t), z = Math.max(a + 5, when(e.end)), from = y(e.avg), end = Math.max(22, Math.min(bottom, y(e.price))), won = e.profit > 0, color = won ? "#3dff7c" : "#ff5a36";
    for (const [p, c] of [[e.goal, "#3dff7c"], [e.stop, "#ff5a36"]]) if (p) { const at = Math.max(22, Math.min(bottom, y(p))); g.fillStyle = c + "1c"; g.fillRect(a, Math.min(at, from), z - a, Math.abs(at - from)); }
    g.strokeStyle = color; g.lineWidth = 2; g.beginPath(); g.moveTo(a, from); g.lineTo(z, end); g.stroke(); g.lineWidth = 1;
  }
  if (deal && (!said || one)) { const e = Math.max(22, Math.min(bottom, y(o.avg))); for (const [p, c, name] of [[o.goal, "#3dff7c", "ЦЕЛЬ"], [o.trail ?? o.stop, "#ff5a36", o.trail ? "ВСЛЕД" : "СТОП"]]) if (p) { line(p, c, "", []); if (!one) continue; const at = Math.max(22, Math.min(bottom, y(p))); g.fillStyle = c + "99"; g.fillRect(Chart.look.price === "right" ? PX + sc - 4 : PX, Math.min(at, e), 4, Math.abs(at - e)); plates(p, c, name + " " + price(p)); }
    if (one) notes.unshift([(o.held ? o.up < 0 ? "ПРОДАЛИ" : "КУПИЛИ" : o.up < 0 ? "ПРОДАТЬ" : "КУПИТЬ") + (o.ratio ? ", 1 к " + num(o.ratio, o.ratio % 1 > 0.05 ? 1 : 0) : ""), o.up < 0 ? "#ff9a6b" : "#3dff7c", true]); Chart.drawn = { up: o.up, entry: y(o.avg), goal: o.goal ? y(o.goal) : null, stop: o.stop ? y(o.stop) : null, from: 22, to: bottom }; }
  if (deal && said && !one) {
    const from = y(o.avg), stop = o.trail ?? o.stop, far = (p) => " " + (p >= o.avg ? "+" : "−") + num(Math.abs(p / o.avg - 1) * 100, 0) + "%", sell = o.up < 0, c = sell ? "#ff9a6b" : "#3dff7c", edge = (at) => Math.max(22, Math.min(bottom, at));
    const zone = (p, color, name) => { const at = edge(y(p)), t = Math.min(at, edge(from)), h = Math.abs(at - edge(from)); g.fillStyle = color + "4d"; g.fillRect(WS - stripe, t, stripe - 1, h); if (o.held && o.since) { const a = when(o.since); g.fillStyle = color + "16"; g.fillRect(a, t, right - a, h); } line(p, color, "", []); plates(p, color, name + " " + price(p) + far(p), true); };
    plates(o.avg, c, (o.held ? (sell ? "ПРОДАЛИ " : "КУПИЛИ ") : sell ? "ПРОДАТЬ " : "КУПИТЬ ") + price(o.avg), true, true);
    Chart.drawn = { up: o.up, entry: from, goal: o.goal ? y(o.goal) : null, stop: stop ? y(stop) : null, from: 22, to: bottom };   // for the check in test/guest-side.mjs
    if (stop) zone(stop, "#ff5a36", o.trail ? "ВСЛЕД" : "СТОП"); if (o.goal) { zone(o.goal, "#3dff7c", "ЦЕЛЬ"); const to = edge(y(o.goal)), e = edge(from), dir = to > e ? 1 : -1, x = WS - stripe / 2; if (Math.abs(to - e) > 22) { g.strokeStyle = g.fillStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(x, e + dir * 3); g.lineTo(x, to - dir * 9); g.stroke(); g.lineWidth = 1; g.beginPath(); g.moveTo(x - 5, to - dir * 10); g.lineTo(x + 5, to - dir * 10); g.lineTo(x, to - dir); g.closePath(); g.fill(); } }
    if (o.ratio && !o.trail) notes.push(["РИСК К ЦЕЛИ 1 : " + num(o.ratio, o.ratio % 1 > 0.05 ? 1 : 0), COLOR.bright]);
    // The parts: where it buys more, where it sells the next piece.
    for (const [l, color, sign] of [[(o.outs || []).slice(0, -1), "#3dff7c", "−"], [o.adds || [], "#ffd166", "+"]]) l.forEach((p) => { const at = y(p); if (at < 24 || at > bottom - 4) return; g.fillStyle = color; g.beginPath(); g.arc(WS - stripe / 2, at, 5, 0, 7); g.fill(); g.fillStyle = "#061014"; g.fillText(sign, WS - stripe / 2 - 3, at); });
  }
  // The other goals, and the handles by which every line is taken.
  if (deal && s.place !== "real") { const l = goalsOf(o), st = o.trail ?? o.stop; l.slice(0, -1).forEach((p, i) => { line(p, "#3dff7c", "", [3, 3]); plates(p, "#3dff7c", "Ц" + (i + 1) + " " + price(p)); }); if (st) Chart.grips.push({ kind: "stop", y: y(st), p: st }); l.forEach((p, i) => Chart.grips.push({ kind: "goal", i, y: y(p), p })); for (const q of Chart.grips) if (q.y > 24 && q.y < bottom - 2) { const hot = Chart.pull && Chart.pull.kind === q.kind && (q.kind === "stop" || Math.abs(Chart.pull.p - q.p) < 1e-12); g.fillStyle = q.kind === "stop" ? "#ff5a36" : "#3dff7c"; g.fillRect(3, q.y - 6, 16, 12); g.fillStyle = "#061014"; for (const z of [-3, 0, 3]) g.fillRect(6, q.y + z - 0.5, 10, 1); if (hot) { g.strokeStyle = "#ffffff"; g.strokeRect(2.5, q.y - 6.5, 17, 13); } } }
  /* Real money: every order that lies at the exchange stands on the picture with its sum; before the entry, what will be laid there. */
  if (s.place === "real" && Chart.look.words !== "off") {
    const sum = (q) => " · " + num(q.qty * q.price, 0) + "$", laid = s.orders.filter((q) => q.price), end = o?.held ? [o.goal, o.trail ?? o.stop] : [], shown = (p) => end.some((x) => x && Math.abs(x / p - 1) < 2e-4);
    for (const q of laid) { const goal = /^TP/.test(q.role), step = /^A\d/.test(q.role), c = goal ? "#3dff7c" : step ? "#ffd166" : q.reduce ? "#ff5a36" : "#ffc14a", name = goal ? "цель " : step ? "вход " : q.role === "SL" ? "стоп " : q.reduce ? "выход " : "вход "; if (deal && said && shown(q.price)) continue; line(q.price, c, "", [6, 3]); plates(q.price, c, name + price(q.price) + sum(q)); }
    if (s.position?.guard) { line(s.position.guard, "#ff9a6b", "", [2, 4]); plates(s.position.guard, "#ff9a6b", "запас " + price(s.position.guard)); }
    if (deal && !o.held && !laid.length) { for (const p of (o.outs || []).slice(0, -1)) { line(p, "#3dff7c", "", [2, 6]); plates(p, "#3dff7c", "цель " + price(p)); } for (const p of o.adds || []) { line(p, "#ffd166", "", [2, 6]); plates(p, "#ffd166", "вход " + price(p)); } }
  }
  if (deal && o.near && Chart.look.words !== "off") { line(o.near, "#ff9a6b", "", [6, 3]); plates(o.near, "#ff9a6b", "−" + Math.round((o.shed || 0) * 100) + "% " + price(o.near)); }   // the near stop: what it lets go
  // The other side of the same coin, when a long and a short stand at once: its entry, stop and goal, thinner.
  if (s.second && Chart.look.words !== "off") { const z = s.second, u = z.qty > 0 ? "▲" : "▼"; for (const [p, color, name] of [[z.avg, "#ffc14a", "ВХОД"], [z.stop, "#ff5a36", "СТОП"], [z.goal, "#3dff7c", "ЦЕЛЬ"]]) if (p > 0) { line(p, color, "", [2, 5]); plates(p, color, u + " " + name + " " + price(p)); } }
  // The levels the bot counts by, numbered from the entry, or from the price of now: the first above, the first below.
  if (Chart.parts.marks && d.marks?.length) { const from = s.position?.avg || now; g.save(); g.setLineDash([6, 5]); for (const l of [...d.marks].sort((p, q) => Math.abs(Math.log(p.price / now)) - Math.abs(Math.log(q.price / now)))) { const at = y(l.price); if (at < 20 || at > bottom - 4) continue; g.strokeStyle = l.mine ? "#ffd166" : l.tail ? "#37d3ff" : "#7f9cff"; g.globalAlpha = 0.55; g.beginPath(); g.moveTo(l.tail ? Math.max(0, when(l.t)) : 0, Math.round(at) + 0.5); g.lineTo(right, Math.round(at) + 0.5); g.stroke(); plates(l.price, l.mine ? "#ffd166" : l.tail ? "#37d3ff" : "#a9bcff", (l.tail ? "◇ " : l.n ? (l.price > from === !Chart.flip ? "▲" : "▼") + Math.abs(l.n) + " " : "") + price(Number(l.price.toPrecision(5)))); } g.restore(); }
  if (poc) { line(poc.price, "#ff4fd8", "", []); plates(poc.price, "#ff4fd8", "ПОК " + Number(poc.price.toPrecision(4))); notes.push(["ПОК: " + (poc.time ? "тут цена стояла дольше всего" : brief(poc.sum) + "$"), "#ff4fd8"]); }
  const v = s.view;
  if (Chart.parts.walls && v && !off) for (const [l, color] of [[v.walls.a, "#b8442c"], [v.walls.b, "#1f9e52"]]) for (const x of [...l].filter((p) => y(p.price) > 18 && y(p.price) < bottom).sort((p, q) => !!q.iceberg - !!p.iceberg || q.times - p.times).filter((p, i, a) => !a.slice(0, i).some((q) => Math.abs(y(q.price) - y(p.price)) < 15)).slice(0, 4)) line(x.price, color, x.iceberg ? "айсберг" : "плотн ×" + Math.round(x.times), [2, 5]);
  for (const q of s.orders) if (!(deal && /^(TP|SL|A\d)/.test(q.role))) line(q.price, COLOR.ma, { TP: "цель", SL: "стоп" }[q.role] || q.role, [10, 3]);
  if (s.position) { line(s.position.avg, "#ffffff", o?.held ? "" : one ? "вход" : "", []); if (!(deal && o.held && said && !one)) plates(s.position.avg, "#ffffff", "вход " + price(s.position.avg)); }
  if (cells) { const text = Chart.cellsError || (w < 12 ? "КЛАСТЕРЫ: сделай крупнее, кнопка +" : Chart.cells?.left ? "КЛАСТЕРЫ: читаю запись, осталось файлов " + Chart.cells.left : shown && !ks.some((k) => shown.has(k[0])) ? "КЛАСТЕРОВ НЕТ: эти свечи не записаны" + (s.tape.on ? "" : ", нажми ЗАПИСЫВАТЬ СТАКАН") : ""); if (text) notes.unshift([text, COLOR.bright]); }
  if (o?.waits && !o.held) notes.unshift([o.up < 0 ? "ЖДЁМ ВХОДА ВНИЗ ▼" : "ЖДЁМ ВХОДА ВВЕРХ ▲", o.up < 0 ? "#ff9a6b" : "#3dff7c"]);
  if (Chart.flip) notes.unshift(["ПЕРЕВЁРНУТ: низкая цена сверху", "#ffd166"]);
  if (said && !one) wordsOf(g, { plate: [...plate, ...tags.map((t) => ({ ...t, p: null }))], XP: WS - ahead - col, col, to: WS - stripe, bottom });
  { const taken = one ? [nowY, ...(Chart.look.timer === "on" && !off ? [nowY + 15] : [])] : [], XP = one ? PX : WS - ahead - col, wide = one ? sc : col; if (one) for (const t of tags) plate.push({ at: t.at, color: t.color, text: t.text.replace("предел, POLIS ", "").replace("плотн ", "") }); const chief = (p) => /^(СТОП|ЦЕЛЬ|ВСЛЕД)/.test(p.text); if (one) plate.sort((x, q) => chief(q) - chief(x)); for (const p of said && one ? plate : []) { let at = Math.max(26, Math.min(bottom - 8, p.at)); if (one && chief(p)) { const under = p.at >= nowY ? (taken.length > 1 ? 33 : 18) : -18; if (Math.abs(at - nowY) < 17 || under > 18 && at > nowY && at - nowY < 32) at = nowY + under; } if (at < 18 || at > bottom + 2 || taken.some((q) => Math.abs(q - at) < 15)) continue; taken.push(at); g.fillStyle = "#0b1d1f"; g.fillRect(XP + (one ? 1 : 0), at - 8, wide - 1, 16); g.fillStyle = p.color; g.fillRect(XP, at - 8, 3, 16); g.fillText(p.text, XP + 6, at, wide - 9); } g.fillStyle = COLOR.text; for (const [at, text] of ruler) if (!one || !taken.some((q) => Math.abs(q - at) < 14)) g.fillText(text, PX + 6, at, sc - 8); }
  g.strokeStyle = COLOR.up; g.setLineDash([1, 3]); g.beginPath(); g.moveTo(0, y(now)); g.lineTo(right, y(now)); g.stroke(); g.setLineDash([]);
  g.fillStyle = COLOR.up; g.fillRect(PX, nowY - 9, sc, 18); g.fillStyle = COLOR.back; g.fillText(price(now), PX + 6, nowY, sc - 8);
  // How long this candle still lives, under its price, as every trader is used to.
  if (Chart.look.timer === "on" && !off && Chart.tf <= 10080) { const ms = Chart.tf * 6e4, left = Math.max(0, all.at(-1)[0] + ms - Date.now()), z = (x) => String(Math.floor(x)).padStart(2, "0"), t = left / 1000; if (left > 0) { const text = t >= 86400 ? Math.floor(t / 86400) + "д " + z(t % 86400 / 3600) + "ч" : t >= 3600 ? z(t / 3600) + ":" + z(t % 3600 / 60) + ":" + z(t % 60) : z(t / 60) + ":" + z(t % 60); g.fillStyle = "#0b2f22"; g.fillRect(PX, nowY + 9, sc, 15); g.fillStyle = COLOR.up; g.fillText(text, PX + 6, nowY + 17, sc - 8); } }
  // The indicators, each in its own band.
  const lines = { rsi: Chart.parts.rsi ? rsiLine(closes) : null, cmo: Chart.parts.cmo ? cmoLine(closes) : null };
  low.forEach((name, i) => {
    const t = bottom + i * band, [a, b, marks] = name === "rsi" ? [0, 100, [30, 50, 70]] : [-100, 100, [-50, 0, 50]], Y = (q) => t + 8 + (b - q) / (b - a) * (band - 14); g.fillStyle = "#1c4a47"; g.fillRect(-O, t, W, 1);
    g.fillStyle = "#0b2320"; g.fillRect(0, Y(marks[2]), right, Y(marks[0]) - Y(marks[2])); for (const m of marks) { g.fillStyle = COLOR.grid; g.fillRect(0, Math.round(Y(m)), right, 1); g.fillStyle = COLOR.text; if (!(one || !said) || Math.abs(Y(m) - t - 11) > 13) g.fillText(String(m), PX + 6, Y(m)); }
    path(lines[name], name === "rsi" ? "#e8dfae" : "#5cc8ff", Y); const q = lines[name][end - 1]; g.fillStyle = COLOR.bright; g.fillText((name === "rsi" ? "RSI " : "CMO ") + num(q, 0), one || !said ? PX + 6 : WS - ahead - col + 6, t + 11);
  });
  g.fillStyle = "#1c4a47"; g.fillRect(-1, 20, 1, H - 40); g.fillRect(right, 20, 1, H - 40); if (ahead && said) g.fillRect(WS - ahead - 1, 20, 1, bottom - 20); g.fillRect(-O, H - 21, W, 1);
  // The words above: of the candle under the pointer, or of the last one.
  const ax = Chart.at ? Chart.at.x - O : -1, over = Chart.at && ax >= 0 && ax < right && Chart.at.y < H - 21 ? Math.max(0, Math.min(ks.length - 1, Math.floor(ax / w))) : null, k = ks[over ?? ks.length - 1], j = start + (over ?? ks.length - 1), c = clockOf(k[0], off), chg = (k[4] / k[1] - 1) * 100;
  let at = 6 - O; const say = (text, color) => { g.fillStyle = color; if (at + g.measureText(text).width > W - O) return; g.fillText(text, at, 10); at += g.measureText(text).width + 10; }; g.fillStyle = "#061014"; g.fillRect(-O, 0, W, 20);
  say(`${c.d} ${MONTH[c.m]}${Chart.tf < 1440 ? " " + c.hm : " " + c.y}`, COLOR.bright); for (const [text, color, early] of notes) if (early) say(text, color); say(`${chg >= 0 ? "+" : ""}${num(chg)}%`, chg >= 0 ? COLOR.rise : COLOR.fall); for (const [name, q] of [["откр", k[1]], ["макс", k[2]], ["мин", k[3]], ["закр", k[4]]]) say(name + " " + price(q), COLOR.text); if (Chart.parts.vol) say("объём " + money(k[5] * k[4]), COLOR.text); const mineCells = shown?.get(k[0]); if (mineCells) { const [b, q] = mineCells[2].reduce((x, r) => [x[0] + r[1], x[1] + r[2]], [0, 0]); say("куплено " + money(b), COLOR.up); say("продано " + money(q), COLOR.down); } if (Chart.parts.ma) { if (ma[j]) say("ср50 " + price(ma[j]), COLOR.ma); if (slow[j]) say("ср200 " + price(slow[j]), COLOR.slow); }
  // What the shapes on the candles mean is told here, for the candle under the pointer; without a pointer, of the last one.
  if (over !== null) { const t = k[0], f = Chart.parts.figs && (d.figures || []).findLast((x) => x.kind !== "cross" && x.marks?.length && x.marks[0].t <= t && t <= x.t); if (f) say((f.side > 0 ? "▲ " : "▼ ") + f.name, f.side > 0 ? COLOR.up : COLOR.down); const e = (d.done || []).findLast((x) => x.t <= t + Chart.tf * 6e4 && t <= x.end); if (e) say("сделка " + (e.profit > 0 ? "+" : "−") + num(Math.abs(e.price / e.avg - 1) * 100, 0) + "%", e.profit > 0 ? "#3dff7c" : "#ff5a36"); const r = (d.runs || []).find((x) => x.a <= t && t <= x.b); if (r) say((r.way > 0 ? "ATLAS → POLIS +" : "POLIS → ATLAS −") + num(Math.abs(r.q / r.p - 1) * 100, 0) + "%", r.way > 0 ? "#3dff7c" : "#ff8a5c"); }
  for (const [text, color, early] of notes) if (!early) say(text, color);
  if (over !== null) {
    g.strokeStyle = "#7d8a70"; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(over), 20); g.lineTo(X(over), H - 21); g.moveTo(0, Chart.at.y); g.lineTo(right, Chart.at.y); g.stroke(); g.setLineDash([]);
    if (Chart.at.y < bottom) { g.fillStyle = COLOR.bright; g.fillRect(PX, Chart.at.y - 9, sc, 18); g.fillStyle = COLOR.back; g.fillText(fix(value(Chart.at.y)), PX + 6, Chart.at.y, sc - 8); }
    const t = `${c.d} ${MONTH[c.m]}${Chart.tf < 1440 ? " " + c.hm : ""}`, wide = g.measureText(t).width + 12, x = Math.max(0, Math.min(right - wide, X(over) - wide / 2)); g.fillStyle = COLOR.bright; g.fillRect(x, H - 20, wide, 19); g.fillStyle = COLOR.back; g.fillText(t, x + 6, H - 10);
  }
  // The ruler: Shift and drag. How far, how many candles, how long.
  if (Chart.rule?.b) { const { a, b } = Chart.rule, p = value(a.y), q = value(b.y), up = q >= p, x = Math.min(a.x, b.x) - O, n = Math.round(Math.abs(b.x - a.x) / w), days = n * Chart.tf / 1440, text = (up ? "+" : "−") + num(Math.abs(q / p - 1) * 100, 1) + "%, свечей " + n + ", " + (days >= 1 ? num(days, 0) + " дн" : num(days * 24, 0) + " ч"); g.fillStyle = up ? "#3dff7c33" : "#ff5a3633"; g.fillRect(x, Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); g.fillStyle = up ? "#3dff7c" : "#ff5a36"; const wide = g.measureText(text).width + 10, tx = Math.max(0, Math.min(right - wide, x)), ty = Math.max(34, Math.min(bottom - 12, b.y + (up ? -14 : 14))); g.fillRect(tx, ty - 9, wide, 18); g.fillStyle = "#061014"; g.fillText(text, tx + 5, ty); }
  $("last").hidden = Chart.off < 1;
  if (!$("side").hidden) paintFlow();
  drawTrack(d.track, s); drawDollars(d.dollars, s, ks[0][0], ks.at(-1)[0]);
}

/* The clusters: at each price of a candle, how much was bought (green) and sold (red) there. The longest row of the candle
   is framed. A candle that was not recorded whole says so: its rows are only a part of the truth. */
const brief = (x) => x >= 1e6 ? num(x / 1e6, 1) + "м" : x >= 1e3 ? num(x / 1e3, x < 1e4 ? 1 : 0) + "т" : num(x, 0);
function paintCells(g, { ks, y, w, thin, shown, step, bottom }) {
  const most = Math.max(1, ...ks.flatMap((k) => (shown.get(k[0])?.[2] || []).map((r) => r[1] + r[2]))), room = w - thin - 5; g.save(); g.font = "700 10px Consolas,monospace";
  ks.forEach((k, i) => {
    const c = shown.get(k[0]); if (!c) return; const x = i * w + thin + 3, top = c[2].reduce((a, r) => r[1] + r[2] > a[1] + a[2] ? r : a, [0, 0, 0]);
    for (const r of c[2]) {
      const [q, b, s] = r, at = Math.min(y((q + 1) * step), y(q * step)), high = Math.max(1, Math.abs(y(q * step) - y((q + 1) * step)) - 1), wide = Math.max(1, (b + s) / most * room), green = wide * b / (b + s || 1);
      g.fillStyle = "#1f9e52"; g.fillRect(x, at, green, high); g.fillStyle = "#b8442c"; g.fillRect(x + green, at, wide - green, high);
      if (r === top) { g.strokeStyle = COLOR.bright; g.strokeRect(x - 0.5, at - 0.5, room + 1, high + 1); }
      if (high >= 10) { const text = brief(b + s); if (g.measureText(text).width + 4 <= room) { g.fillStyle = "#f2f7ea"; g.fillText(text, x + 2, at + high / 2 + 0.5); } }
    }
    if (c[1] < 0.95) { const text = Math.max(1, Math.round(c[1] * 100)) + "%", size = g.measureText(text).width; if (size <= w) { g.fillStyle = "#061014dd"; g.fillRect(i * w + (w - size) / 2 - 2, bottom - 22, size + 4, 13); g.fillStyle = COLOR.ma; g.fillText(text, i * w + (w - size) / 2, bottom - 15); } }
  });
  // All the clusters in sight put together: the levels as they grow. The three strongest are named by their sum.
  const sum = new Map(); for (const k of ks) for (const [q, b, s] of shown.get(k[0])?.[2] || []) { const r = sum.get(q) || [0, 0]; r[0] += b; r[1] += s; sum.set(q, r); }
  if (sum.size > 2) {
    const right = ks.length * w, rows = [...sum].map(([q, [b, s]]) => ({ q, b, s, all: b + s })), top = Math.max(...rows.map((r) => r.all)), long = Math.min(130, right * 0.22), strong = []; for (const r of [...rows].sort((a, b) => b.all - a.all)) if (strong.length < 3 && strong.every((x) => Math.abs(y(x.q * step) - y(r.q * step)) > 16)) strong.push(r);
    for (const r of rows) { const at = Math.min(y((r.q + 1) * step), y(r.q * step)), high = Math.max(1, Math.abs(y(r.q * step) - y((r.q + 1) * step)) - 1), wide = r.all / top * long, green = wide * r.b / (r.all || 1); g.globalAlpha = strong.includes(r) ? 0.75 : 0.3; g.fillStyle = "#1f9e52"; g.fillRect(right - wide, at, green, high); g.fillStyle = "#b8442c"; g.fillRect(right - wide + green, at, wide - green, high); }
    g.globalAlpha = 1;
  }
  g.restore();
}

/* The straight ways of POLIS against ATLAS, from one turn to the next: where the money was flowing, how far, how long. The
   last one is still going. */
function paintRuns(g, { d, ks, y, w, bottom }) {
  const X = (t) => (t - ks[0][0]) / (Chart.tf * 6e4) * w, end = ks.length * w; for (const r of d.runs) {
    const a = X(r.a + 864e5), b = X(r.b + 864e5); if (b < 0 || a > end) continue; const color = r.way > 0 ? "#3dff7c" : "#ff8a5c", p = y(r.p), q = y(r.q);
    g.strokeStyle = color; g.globalAlpha = 0.55; g.lineWidth = 5; if (!r.over) g.setLineDash([12, 7]); g.beginPath(); g.moveTo(a, p); g.lineTo(b, q); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; g.lineWidth = 1;
  }
}
/* Where the store was thrown in: a blue gem and what it was. */
function paintPuts(g, { s, ks, y, w, right, bottom }) {
  for (const e of s.couple?.puts || []) { if (e.t < ks[0][0] || e.t > ks.at(-1)[0] + Chart.tf * 6e4) continue; const x = Math.max(8, Math.min(right - 8, (e.t - ks[0][0]) / (Chart.tf * 6e4) * w)), at = Math.max(64, Math.min(bottom - 40, y(e.price))); g.fillStyle = "#37d3ff"; g.strokeStyle = "#000"; g.beginPath(); g.moveTo(x, at - 8); g.lineTo(x + 7, at); g.lineTo(x, at + 8); g.lineTo(x - 7, at); g.closePath(); g.fill(); g.stroke(); }
}
/* A palm at the foot where it is time to go up, a storm cloud at the top where it is time to go down. For the pair these are
   its limits: a palm - POLIS is cheap, a cloud - POLIS is dear. For the others - the beginning of a way. */
function paintSigns(g, { d, ks, w, right, bottom }) {
  const list = d.signs || (d.ways || []).filter((x) => x.way).map((x) => ({ t: x.t, side: x.way })), box = (c, l) => { g.fillStyle = c; for (const r of l) g.fillRect(...r); }; let before = [-99, -99];
  for (const s of list) {
    if (s.t < ks[0][0] || s.t > ks.at(-1)[0] + Chart.tf * 6e4) continue; const x = Math.max(16, Math.min(right - 18, (s.t - ks[0][0]) / (ks.at(-1)[0] - ks[0][0] || 1) * (ks.length - 1) * w)), n = s.side > 0 ? 0 : 1; if (x - before[n] < 36) continue; before[n] = x;
    if (!n) { const h = bottom - 6; box("#8a3c12", [[x, h - 20, 4, 20]]); box("#1d9a4c", [[x - 10, h - 24, 24, 4], [x - 6, h - 28, 16, 4], [x - 14, h - 20, 6, 4], [x + 12, h - 20, 6, 4]]); }
    else { box("#56687c", [[x - 15, 32, 32, 9], [x - 9, 26, 20, 8]]); box("#8296ab", [[x - 7, 26, 11, 3], [x - 13, 32, 8, 3]]); box("#ffd84a", [[x + 1, 42, 5, 5], [x - 3, 46, 8, 3], [x - 2, 49, 4, 6]]); }
  }
}
/* The last figure that is still to be played: the double ones before the rest. */
function figureNow(d) { const p = typeof last === "object" && last?.config?.symbol === d?.symbol ? last.price : null, l = (d?.figures || []).filter((f) => f.alive && f.kind !== "cross" && !(p && ((p - f.stop) * f.side <= 0 || (f.goal - p) * f.side <= 0)));   // the candle is not closed yet, but the price is through already: it is over
  return l.findLast((f) => f.kind === "double" || f.kind === "head") || l.at(-1) || null; }
/* Where the market went, as the eye reads it: a strip under the candles, green up, red down, grey neither. And the figures
   with their names; those the bot trades are bright. */
function paintEyes(g, { d, ks, X, y, w, right, bottom }) {
  const at = (t) => { let lo = 0, hi = ks.length; while (lo < hi) { const m = lo + hi >> 1; if (ks[m][0] < t) lo = m + 1; else hi = m; } return lo; }, first = ks[0][0];
  let j = 0; ks.forEach((k, i) => { while (j + 1 < d.ways.length && d.ways[j + 1].t <= k[0]) j += 1; const way = d.ways[j].way; g.fillStyle = way > 0 ? "#8a4ae0" : way < 0 ? "#d9a21b" : "#40524e"; g.fillRect(i * w, bottom - 6, Math.ceil(w), 6); });
  for (const f of [...d.figures].reverse()) {
    if (f.kind === "cross" || f.t < first || f.t > ks.at(-1)[0]) continue; const color = f.traded ? "#ffffff" : "#8fb8a8", pts = f.marks.filter((m) => m.t >= first).map((m) => [X(at(m.t)), y(m.price)]), end = [X(at(f.t)), y(ks[at(f.t)][4])];
    g.strokeStyle = color; g.lineWidth = f.traded ? 2 : 1; g.setLineDash(f.quiet ? [5, 4] : []); g.beginPath(); pts.forEach(([x, q], i) => i && f.kind !== "break" ? g.lineTo(x, q) : g.moveTo(x, q)); if (pts.length) { if (f.kind === "break") g.lineTo(...pts.at(-1)); g.lineTo(...end); } g.stroke(); g.lineWidth = 1; for (const [x, q] of pts) { g.fillStyle = color; g.fillRect(x - 2, q - 2, 5, 5); }
    g.setLineDash([]);
    // Which way it looks: an arrow from the candle that proved it to its goal. Only while it is alive.
    if (f === figureNow(d)) { const up = f.side > 0, [x, q] = end, aim = Math.max(8, Math.min(bottom - 14, y(f.goal))), ink = up ? COLOR.up : COLOR.down; g.strokeStyle = g.fillStyle = ink; g.lineWidth = 2; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x, q); g.lineTo(x, aim); g.stroke(); g.setLineDash([]); g.lineWidth = 1; g.beginPath(); g.moveTo(x, aim - (up ? 7 : -7)); g.lineTo(x - 6, aim + (up ? 3 : -3)); g.lineTo(x + 6, aim + (up ? 3 : -3)); g.fill(); }
  }
}

/* What has happened to the big orders since the last look: a new one stood up, one was eaten by trades, one was taken away.
   Big is five times the usual row; it stays big until it is under two and a half, so the edge does not blink. A price that
   has only come into sight is not news, nor is one that has stood less than two seconds: on BTC those come every second.
   Where most rows are nearly empty, the usual one says little: a big order is also three times the mean of the rows. rows: {k, ask, q}; best: the nearest rows {a, b}; trades: [time, , , up] with k and v. */
const NEWS = { fresh: "новая", eaten: "съели", gone: "сняли" }, NEWS_MS = 4000, STOOD_MS = 2000;
function watchWalls(old, { key, rows, best, usual, trades, now }) {
  const start = !old || old.key !== key || now - old.now > 5000, w = start ? { key, seen: new Map(), news: new Map(), t: 0 } : old, id = (k, ask) => (ask ? "a" : "b") + k, here = new Map(), mean = rows.reduce((x, r) => x + r.q, 0) / (rows.length || 1);
  if (!start) for (const x of trades) if (x.t > w.t) { const o = w.seen.get(id(x.k, x.up)); if (o?.wall) o.hit += x.v; }
  for (const x of trades) w.t = Math.max(w.t, x.t);
  const end = (o, left) => o.told && w.news.set(o.k, { kind: o.hit >= (o.peak - left) / 2 ? "eaten" : "gone", at: now, ask: o.ask });
  for (const { k, ask, q } of rows) {
    const o = w.seen.get(id(k, ask)), wall = q > Math.max(usual * 5, mean * 3) * (o?.wall ? 0.5 : 1), n = wall && o?.wall ? { ...o, peak: Math.max(o.peak, q) } : { k, ask, wall, peak: q, hit: 0, since: now, quiet: !o, told: false };
    if (wall && !n.told && now - n.since >= STOOD_MS) { n.told = true; if (!n.quiet) w.news.set(k, { kind: "fresh", at: now, ask }); } else if (o?.wall && !wall && q < o.peak / 2) end(o, q);
    here.set(id(k, ask), n);
  }
  // The price has gone through a big order: its row is not on that side any more.
  for (const [i, o] of w.seen) if (o.wall && !here.has(i) && (o.ask ? o.k < best.a : o.k > best.b)) end(o, 0);
  for (const [k, x] of w.news) if (now - x.at > NEWS_MS) w.news.delete(k);
  return Object.assign(w, { seen: here, now });
}

/* The order book as a ladder of prices. Left of a price: what was bought and sold there by the last trades (the cluster);
   right: what stands there. Below, the tape: the newest trade on top. */
function paintFlow() {
  const { g, W, H } = sized($("ladder")), f = Chart.flow, s = Chart.state;
  if (!f || !f.b.length || !f.a.length || f.symbol !== s.config.symbol) { g.fillStyle = COLOR.up; g.fillText("ЖДУ СТАКАН…", 12, 20); return; }
  const tick = f.tick || f.a[1]?.[0] - f.a[0][0] || f.a[0][0] * 1e-4, row = 15, mid = (f.b[0][0] + f.a[0][0]) / 2, half = Math.max(5, Math.floor((H * 0.74 - 44) / 2 / row)), n = places(tick), step = tick * Math.max(1, Math.min(Chart.step || Math.ceil(Math.max(f.a.at(-1)[0] - f.a[0][0], f.b[0][0] - f.b.at(-1)[0]) / tick / half) || 1, Math.floor(f.b[0][0] / tick / (half + 1))));   // never so coarse that the rows go under nothing: of CHZ they did drawBigs(f, tick, n);
  // Buyers are put down to the step under them, sellers up to the one above: the gap between them stays seen.
  const sum = (list, how) => { const m = new Map(); for (const [p, q] of list) { const k = how(p / step + (how === Math.floor ? 1e-6 : -1e-6)); m.set(k, (m.get(k) || 0) + p * q); } return m; };
  const B = sum(f.b, Math.floor), A = sum(f.a, Math.ceil), bought = new Map(), sold = new Map();
  for (const [, p, q, up] of f.trades) { const m = up ? bought : sold, k = up ? Math.ceil(p / step - 1e-6) : Math.floor(p / step + 1e-6); m.set(k, (m.get(k) || 0) + p * q); }
  const topA = Math.ceil(f.a[0][0] / step - 1e-6), topB = Math.floor(f.b[0][0] / step + 1e-6), rows = [...Array.from({ length: half }, (_, i) => [topA + half - 1 - i, 1]), null, ...Array.from({ length: half }, (_, i) => [topB - i, 0])];
  const stands = rows.filter(Boolean).map(([k, a]) => (a ? A : B).get(k) || 0), big = Math.max(...stands, 1), usual = [...stands].filter(Boolean).sort((a, b) => a - b)[Math.floor(stands.filter(Boolean).length / 2)] || 1, most = Math.max(1, ...rows.filter(Boolean).map(([k]) => (bought.get(k) || 0) + (sold.get(k) || 0)));
  const x1 = Math.round(W * 0.27), x2 = x1 + Math.max(58, g.measureText((mid).toFixed(n)).width + 12), short = (x) => x >= 1e6 ? num(x / 1e6, 1) + "м" : x >= 1e3 ? num(x / 1e3, x < 1e4 ? 1 : 0) + "т" : num(x, 0);
  g.fillStyle = COLOR.text; g.font = "700 11px Consolas,monospace"; g.fillText("сделки", 4, 9); g.fillText("цена", x1 + 6, 9); g.fillText("стоит, $", x2 + 4, 9);
  Chart.rows = []; const now = Date.now();
  Chart.big = watchWalls(Chart.big, { key: f.symbol + step, now, usual, best: { a: topA, b: topB }, rows: rows.filter(Boolean).map(([k, a]) => ({ k, ask: !!a, q: (a ? A : B).get(k) || 0 })), trades: f.trades.map(([t, p, q, up]) => ({ t, v: p * q, up: !!up, k: up ? Math.ceil(p / step - 1e-6) : Math.floor(p / step + 1e-6) })) });
  rows.forEach((r, i) => {
    const y = 20 + i * row, m = y + row / 2;
    if (!r) { g.fillStyle = "#1c4a47"; g.fillRect(0, y, W, row); g.fillStyle = COLOR.bright; g.fillText("разница " + num((f.a[0][0] / f.b[0][0] - 1) * 100, 3) + "%", 6, m); return; }
    const [k, ask] = r, q = (ask ? A : B).get(k) || 0, wall = q > usual * 5, u = bought.get(k) || 0, d = sold.get(k) || 0, wide = (u + d) / most * (x1 - 4);
    if (u + d) { g.fillStyle = "#1f9e52"; g.fillRect(x1 - 2 - wide, y + 1, wide * u / (u + d), row - 2); g.fillStyle = "#b8442c"; g.fillRect(x1 - 2 - wide + wide * u / (u + d), y + 1, wide * d / (u + d), row - 2); if (x1 > 60) { g.fillStyle = "#dfe8d3"; g.fillText(short(u + d), 3, m); } }
    g.fillStyle = ask ? wall ? "#d8401f" : "#6a2618" : wall ? "#1fbf5c" : "#145a32"; g.fillRect(x2, y + 1, Math.sqrt(q / big) * (W - x2 - 2), row - 2);
    g.fillStyle = ask ? "#ff9a80" : "#8dffb4"; g.fillText((k * step).toFixed(n), x1 + 6, m); if (q) { g.fillStyle = wall ? "#fff" : "#c8d8c8"; g.fillText(short(q), x2 + 4, m); }
    const over = (Chart.share || s.place === "real") && Chart.hover && Chart.hover >= y && Chart.hover < y + row; if (over) { g.strokeStyle = COLOR.bright; g.strokeRect(0.5, y + 0.5, W - 1, row - 1); }
    const mine = s.orders.filter((o) => o.price && (ask ? Math.ceil(o.price / step - 1e-6) : Math.floor(o.price / step + 1e-6)) === k); Chart.rows.push({ y, row, ask, price: Number((k * step).toFixed(n)), hand: mine.filter((o) => o.hand) }); const o2 = Chart.data?.symbol === f.symbol && !s.position && !s.orders.length ? Chart.data.out : null, here = (p) => p && (ask ? Math.ceil(p / step - 1e-6) : Math.floor(p / step + 1e-6)) === k, will = o2 ? (o2.adds || []).some(here) ? "ступенька" : (o2.outs || []).some(here) ? "цель" : here(o2.stop) ? "стоп" : "" : ""; if (will && !mine.length) { g.textAlign = "right"; g.fillStyle = "#ffd166"; g.fillText("◁ " + will, W - 3, m); g.textAlign = "left"; } if (mine.length) { g.textAlign = "right"; g.fillStyle = COLOR.ma; g.fillText("◄ " + [...new Set(mine.map(roleOf))].map((r) => { const k = mine.filter((q) => roleOf(q) === r).length; return k > 1 ? r + " ×" + k : r; }).join(", "), W - 3, m); g.textAlign = "left"; }
    // The news of a big order: a frame that fades, and a word. It does not blink.
    const news = Chart.big.news.get(k); if (news) { const color = news.kind === "fresh" ? COLOR.bright : news.kind === "eaten" ? "#ffffff" : COLOR.text; g.globalAlpha = Math.max(0.25, 1 - (now - news.at) / NEWS_MS); g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(x2 + 1, y + 1, W - x2 - 2, row - 2); g.lineWidth = 1; if (!mine.length) { const text = NEWS[news.kind], wide = g.measureText(text).width + 6; g.fillStyle = COLOR.back; g.fillRect(W - wide - 3, y + 2, wide, row - 4); g.fillStyle = color; g.fillText(text, W - wide, m); } g.globalAlpha = 1; }
  });
  let y = 20 + rows.length * row + 8; g.fillStyle = COLOR.text; g.fillText("ЛЕНТА", 4, y); let up = 0, down = 0; for (const [, p, q, b] of f.trades) if (b) up += p * q; else down += p * q;
  g.fillStyle = "#b8442c"; g.fillRect(52, y - 4, W - 58, 8); g.fillStyle = "#1f9e52"; g.fillRect(52, y - 4, (W - 58) * up / (up + down || 1), 8); y += 15;
  // One big order comes as many small trades: the same moment, side and price are put together.
  const tape = []; for (const [t, p, q, b] of [...f.trades].sort((a, c) => c[0] - a[0])) { const l = tape.at(-1); if (l && l.t === t && l.b === b && l.p === p) l.v += p * q; else tape.push({ t, p, b, v: p * q }); }
  const heavy = [...tape].sort((a, b) => b.v - a.v)[Math.floor(tape.length * 0.05)]?.v || Infinity;
  for (const x of tape) { if (y > H - 6) break; if (x.v >= heavy) { g.fillStyle = x.b ? "#0e3b22" : "#3f160d"; g.fillRect(0, y - 7, W, 14); } g.fillStyle = COLOR.text; g.fillText(new Date(x.t).toLocaleTimeString("ru-RU"), 4, y); g.fillStyle = x.b ? COLOR.up : COLOR.down; g.fillText(x.p.toFixed(n), 68, y); g.textAlign = "right"; g.fillText(short(x.v) + " $", W - 4, y); g.textAlign = "left"; y += 14; }
}

const roleOf = (o) => /^TP/.test(o.role) ? "цель" : /^A\d/.test(o.role) ? "ступенька" : { SL: "стоп" }[o.role] || o.role;
/* Where the most lies in the whole book, not only in the rows that are seen: three above, three below. A press takes the price. */
function drawBigs(f, tick, n) {
  const box = $("bigs"); if (!box) return; const now = Date.now(); if (now - (drawBigs.at || 0) < 1500) return; drawBigs.at = now;
  const most = (list) => { const m = new Map(); for (const [p, q] of list) { const k = Math.round(p / tick / 5), x = m.get(k) || { sum: 0, top: 0, price: p }; x.sum += p * q; if (p * q > x.top) { x.top = p * q; x.price = p; } m.set(k, x); } return [...m.values()].sort((a, b) => b.sum - a.sum).slice(0, 3).sort((a, b) => b.price - a.price); };
  const up = most(f.a), down = most(f.b), top = Math.max(1, ...up.concat(down).map((x) => x.sum)), money = (x) => x >= 1e6 ? num(x / 1e6, 1) + " млн" : num(x / 1e3, 0) + " тыс"; box.replaceChildren(...[...up.map((x) => [x, "ask"]), ...down.map((x) => [x, "bid"])].map(([x, side]) => { const b = document.createElement("button"); b.type = "button"; b.className = "big " + side; b.style.setProperty("--w", Math.round(x.sum / top * 100) + "%"); b.textContent = x.price.toFixed(n) + "  " + money(x.sum) + "$"; b.onclick = () => pickPrice(x.price); return b; }));
}
/* An order by hand: the sum is chosen first, then a price in the book is pressed. Without a sum a press does nothing. */
function drawHand(s) {
  const h = s.hand; $("hand").hidden = !h; if (!h) { Chart.share = null; $("ladder").style.cursor = s.place === "real" ? "pointer" : ""; return; } if (h.total < h.min) Chart.share = null;
  each("[data-share]", (b) => { const x = Number(b.dataset.share), on = Chart.share === x; b.textContent = x === 1 ? "ВСЁ" : num(Math.max(h.min, h.total * x), 0) + "$"; b.disabled = h.total < h.min; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  $("ladder").style.cursor = Chart.share ? "pointer" : ""; const left = s.orders.filter((o) => o.hand).length;
  $("handText").textContent = h.total < h.min ? `На монету отдано ${num(h.total)} USDT, а наименьший ордер ${num(h.min, 0)}.` : Chart.share ? "Щёлкни цену: ниже рынка покупка, выше продажа. По своему ордеру: снять." : left ? "Чтобы снять ручной ордер, щёлкни по нему в стакане." : `Ордер рукой: выбери сумму. Свободно ${num(h.free)} USDT.`;
}
async function pressLadder(e) {
  const el = $("ladder"), at = e.clientY - el.getBoundingClientRect().top - el.clientTop, r = Chart.rows?.find((x) => at >= x.y && at < x.y + x.row), h = last?.hand; if (r && !h && last && Chart.flow?.symbol === last.config.symbol) return pickPrice(r.price); if (!r || !h || Chart.flow?.symbol !== last.config.symbol) return;
  if (r.hand.length) { for (const o of r.hand) await act({ do: "unhand", id: o.id }); return; }
  if (Chart.share) await act({ do: "hand", side: r.ask ? "Sell" : "Buy", price: r.price, share: Chart.share });
}

const again = () => { if (Chart.state && last && !last.closed && Chart.state.place === place) paintChart(last); };
// p: what stays in its place, 0 the left edge, 1 the right one.
/* A goal far away means nothing while the picture shows the last months only (the owner, 29.12.2026: "move it back, further there are days lower
   down"). Once, when the page opens or the side is turned, the picture steps back to where the price was at the goals; five years at most. */
function fitTo(all, o) { const goals = o.outs?.length ? o.outs : o.goal ? [o.goal] : []; let need = 0; for (const p of goals) { const i = all.findLastIndex((k) => k[3] <= p && k[2] >= p); if (i >= 0 && all.length - i < 1826 * 1440 / Chart.tf) need = Math.max(need, all.length - i); } if (need) Chart.count = Math.min(all.length, Math.max(Chart.count, Math.ceil(need * 1.06) + 3)); }
function zoom(k, p = 1) { const old = Chart.count; Chart.fit = false; Chart.count = Math.max(4, Math.min((Chart.data?.candles.length || 300) * 1.6, old * k)); Chart.off += (old - Chart.count) * (1 - p); if (Chart.off < 1 && Chart.off > 0) Chart.off = 0; again(); }
const slide = (way) => { Chart.off += way * Chart.count / 8; again(); };
const remember = () => { try { localStorage.setItem("trobot-chart", JSON.stringify({ tf: Chart.tf, step: Chart.step, flip: Chart.flip, look: Chart.look, parts: Chart.parts })); } catch { /* no memory, no matter */ } };
async function fetchChart(now) {
  if (Chart.busy) { if (now === true) Chart.next = true; return; } if (!last || last.closed || document.hidden) return; Chart.busy = true; const from = place;
  if (from === "offline" && Chart.tf < 15) Chart.tf = 15;
  try { const r = await fetch(`/api/chart-${from}?tf=${Chart.tf}`), j = await r.json(); if (from === place) { Chart.error = r.ok ? "" : j.error; if (r.ok) { const old = Chart.data, more = Chart.off >= 1 && old && old.tf === j.tf && old.symbol === j.symbol ? j.candles.filter((k) => k[0] > old.candles.at(-1)[0]).length : 0; Chart.off += more; Chart.data = { ...j, place: from }; const less = { 525600: 43200, 43200: 10080, 10080: 1440, 1440: 240 }[Chart.tf]; if (j.candles.length < 12 && less) { const name = document.querySelector(`[data-tf="${Chart.tf}"]`)?.textContent; Chart.tf = less; Chart.count = 120; Chart.v = null; Chart.next = true; $("msg").textContent = "На «" + name + "» тут пока всего свечей: " + j.candles.length + ". Показываю помельче."; } } if (last?.config) drawRule(last.config, last); again(); } } catch { /* the page says it itself */ } finally { Chart.busy = false; if (Chart.next) { Chart.next = false; fetchChart(); } }
}
async function fetchFlow() { if (!last || last.closed || place === "offline" || !Chart.parts.flow || document.hidden) return; const from = place; try { const r = await fetch("/api/flow-" + from); if (r.ok && from === place) { Chart.flow = await r.json(); if (!$("side").hidden && last.config.symbol === Chart.flow.symbol) paintFlow(); } } catch { /* the next one */ } }
async function fetchCells() {
  const q = Chart.want; if (!q || !last || last.closed || document.hidden) return; const from = place, tf = Chart.tf;
  try { const r = await fetch(`/api/cells-${from}?tf=${tf}&from=${q.from}&to=${q.to}&step=${q.step}`), j = await r.json(); if (from !== place || tf !== Chart.tf) return; Chart.cellsError = r.ok ? "" : r.status === 404 ? "КЛАСТЕРЫ: перезапусти TroBot.cmd" : j.error; if (r.ok) Chart.cells = { ...j, place: from }; again(); } catch { /* the next one */ }
}
addEventListener("DOMContentLoaded", () => {
  const turned = () => { $("flip").classList.toggle("on", Chart.flip); $("flip").setAttribute("aria-pressed", Chart.flip); }; turned(); $("flip").onclick = () => { Chart.flip = !Chart.flip; turned(); remember(); again(); };
  each("[data-tf]", (b) => { b.onclick = () => { { const was = Chart.tf; Chart.tf = Number(b.dataset.tf); Chart.off = 0; Chart.v = null; Chart.count = Math.max(24, Math.min(400, Chart.count * was / Chart.tf)); } remember(); again(); fetchChart(); }; });
  each("[data-part]", (b) => { b.onclick = () => { const p = b.dataset.part, on = Chart.parts[p] = !Chart.parts[p]; remember(); if (p === "cells" && on) { Chart.count = Math.min(Chart.count, Math.max(6, Math.floor(($("crt").clientWidth - 108) / 62))); Chart.off = 0; } again(); if (p === "cells" && on) fetchCells(); }; });
  each("[data-step]", (b) => { b.onclick = () => { Chart.step = Number(b.dataset.step); remember(); again(); }; });
  each("[data-share]", (b) => { b.onclick = () => { const x = Number(b.dataset.share); Chart.share = Chart.share === x ? null : x; again(); }; });
  $("ladder").addEventListener("click", pressLadder); $("ladder").addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; Chart.hover = e.clientY - $("ladder").getBoundingClientRect().top - $("ladder").clientTop; if (Chart.share) paintFlow(); }); $("ladder").addEventListener("pointerleave", () => { Chart.hover = null; });
  const el = $("crt"); let drag = null; const hands = new Map(), spot = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left - el.clientLeft, y: e.clientY - r.top - el.clientTop }; };
  /* Free as in TradingView (the owner, 29.12.2026): the picture is taken by the hand and moved to any side, the prices at the right are pulled to
     stretch the height, the dates below to stretch the time, two fingers do both. A double press brings everything back. */
  const onPrice = (p) => Chart.look.price === "left" ? p.x < Chart.sc : p.x >= Chart.left + Chart.right && p.x < Chart.left + Chart.right + Chart.sc;
  const gripAt = (p, e) => p.y < el.clientHeight - 24 && !onPrice(p) ? (Chart.grips || []).map((q) => [Math.abs(q.y - p.y) + (p.x < Chart.left + 24 && p.x > Chart.left - 4 ? -6 : 0), q]).filter(([d]) => d <= (e.pointerType === "touch" ? 14 : 5)).sort((a, b) => a[0] - b[0])[0]?.[1] : null;
  const grab = (e) => { const p = spot(e), q = !e.shiftKey && gripAt(p, e); if (q) { document.activeElement?.blur?.(); drag = { line: true }; Chart.pull = { ...q }; return; } if (e.shiftKey) { drag = { rule: true }; Chart.rule = { a: p, b: null }; return; } Chart.rule = null; drag = { x: e.clientX, y: e.clientY, off: Chart.off, count: Chart.count, v: Chart.v, scale: { ...Chart.scale }, part: onPrice(p) ? "price" : p.y > el.clientHeight - 24 ? "time" : "all" }; };
  const free = () => { $("auto").classList.toggle("on", !Chart.v && Chart.aim); }; const stretch = (s, k) => { const mid = (s.hi + s.lo) / 2, half = Math.max(0.002, Math.min(12, (s.hi - s.lo) / 2 * k)); Chart.v = { hi: mid + half, lo: mid - half }; free(); };
  const pair = () => { const [a, b] = [...hands.values()]; return { dx: Math.max(30, Math.abs(a.x - b.x)), dy: Math.max(30, Math.abs(a.y - b.y)), wide: Math.abs(a.x - b.x) > 50, tall: Math.abs(a.y - b.y) > 50 }; };
  el.addEventListener("pointerdown", (e) => { hands.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch { /* a finger already gone */ } if (hands.size === 2) drag = { two: pair(), count: Chart.count, scale: { ...Chart.scale } }; else grab(e); });
  el.addEventListener("pointermove", (e) => {
    Chart.at = spot(e); if (hands.has(e.pointerId)) hands.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag?.line) { if (Chart.pull) { Chart.pull.p = Number(Chart.value(spot(e).y).toPrecision(6)); Chart.pull.went = true; drawRule(last.config, last); } }
    else if (drag?.rule) Chart.rule.b = spot(e);
    else if (drag?.two && hands.size === 2) { const now = pair(); Chart.fit = false; if (drag.two.wide) zoom(drag.count * drag.two.dx / now.dx / Chart.count, 1); if (drag.two.tall) stretch(drag.scale, drag.two.dy / now.dy); }
    else if (drag && !drag.two) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (drag.part === "price") stretch(drag.scale, Math.exp(dy / 180));
      else if (drag.part === "time") { Chart.fit = false; Chart.count = drag.count; Chart.off = drag.off; zoom(Math.exp(-dx / 260), 1); }
      else { Chart.off = drag.off + dx / (Chart.wide || 5); if (drag.v || drag.up || Math.abs(dy) > 14) { if (!drag.up) { drag.up = true; if (!drag.v) drag.y = e.clientY; } const s = drag.scale, by = (e.clientY - drag.y) / Math.max(60, el.clientHeight - 90) * (s.hi - s.lo) * (Chart.flip ? -1 : 1); Chart.v = { hi: s.hi + by, lo: s.lo + by }; free(); } }
    }
    const p = spot(e); el.style.cursor = onPrice(p) || drag?.line || !drag && gripAt(p, e) ? "ns-resize" : p.y > el.clientHeight - 24 ? "ew-resize" : drag ? "grabbing" : "crosshair"; again();
  });
  $("auto").onclick = () => { Chart.v = null; Chart.aim = true; if (Chart.off < 0) Chart.off = 0; free(); again(); }; free();
  for (const n of ["pointerup", "pointercancel"]) el.addEventListener(n, (e) => { hands.delete(e.pointerId); const q = drag?.line ? Chart.pull : null; drag = null; if (!q) return; if (!q.went || e.type === "pointercancel") { Chart.pull = null; return; }
    const o = Chart.data?.out, now = Chart.state?.price ?? o.avg, at = o.held ? now : o.avg, right = q.kind === "stop" ? (at - q.p) * o.up > 0 : (q.p - at) * o.up > 0; if (!right) { Chart.pull = null; $("msg").textContent = q.kind === "stop" ? "Стоп должен стоять с убыточной стороны от цены" : "Цель должна стоять с той стороны, куда идём"; again(); return; }
    setLines(q.kind === "stop" ? { stop: q.p } : { goals: (l) => { l[q.i] = q.p; return l; } }).finally(() => { Chart.pull = null; again(); }); }); el.addEventListener("pointerleave", () => { Chart.at = null; again(); });
  el.addEventListener("wheel", (e) => { e.preventDefault(); if (e.shiftKey || e.ctrlKey || onPrice(spot(e))) { stretch({ ...Chart.scale }, (e.deltaY || e.deltaX) > 0 ? 1.12 : 1 / 1.12); again(); return; } zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15, Math.max(0, Math.min(1, (spot(e).x - Chart.left) / Math.max(1, Chart.right || 1)))); }, { passive: false });
  $("whole").onclick = () => { Chart.fit = false; Chart.aim = false; Chart.v = null; free(); Chart.off = 0; Chart.count = Chart.data?.candles.length || Chart.count; again(); };
  each("[data-zoom]", (b) => { b.onclick = () => zoom(b.dataset.zoom === "in" ? 1 / 1.3 : 1.3); });
  // The same without a wheel: plus and minus make it bigger and smaller, the arrows go through the time.
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input,select,textarea,dialog") || !Chart.data) return;
    const go = e.key === "+" || ["Equal", "NumpadAdd"].includes(e.code) ? () => zoom(1 / 1.15) : e.key === "-" || ["Minus", "NumpadSubtract"].includes(e.code) ? () => zoom(1.15) : e.key === "ArrowLeft" ? () => slide(1) : e.key === "ArrowRight" ? () => slide(-1) : null;
    if (go) { e.preventDefault(); go(); }
  });
  // Twice on the prices - the height by the candles, whatever lies far beyond; the key АВТО shows the way to the goal as well; twice on the dates - the time; twice on the picture - both. As on Bybit.
  el.addEventListener("dblclick", (e) => { const grip = gripAt(spot(e), e); if (grip) { if (grip.kind === "goal" && goalsOf(Chart.data?.out).length > 1) setLines({ goals: (l) => l.filter((_, i) => i !== grip.i) }); return; } const p = spot(e), dates = p.y > el.clientHeight - 24, prices = !dates && onPrice(p); if (!dates) { Chart.v = null; Chart.aim = !prices; free(); } if (!prices) { Chart.count = 120; Chart.off = 0; } again(); });
  $("goalAdd").onclick = () => { const o = Chart.data?.out; if (!o) return; const l = goalsOf(o), far = l.at(-1) || o.avg * (1 + o.up * 0.1), new1 = Math.sqrt((l[0] || far) * (o.held ? Chart.state?.price || o.avg : o.avg)); setLines({ goals: (x) => [...x, Number(new1.toPrecision(6))].sort((a, b) => (a - b) * o.up).slice(0, 6) }); }; $("linesOff").onclick = () => setLines({ off: true });
  $("last").onclick = () => { Chart.off = 0; again(); }; $("full").onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else $("screens").requestFullscreen?.().catch(() => {}); }; document.addEventListener("fullscreenchange", () => setTimeout(again, 60));
  const looks = () => each("[data-look]", (b) => { const [n, v] = b.dataset.look.split("="), on = Chart.look[n] === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); looks(); each("[data-look]", (b) => { b.onclick = () => { const [n, v] = b.dataset.look.split("="); Chart.look[n] = v; looks(); remember(); again(); }; });
  $("lookBack").onclick = () => { Object.assign(Chart.look, { price: "right", words: "left", sky: "on", grid: "on", timer: "on", trades: "on" }); looks(); remember(); again(); }; addEventListener("pointerdown", (e) => { if ($("look").open && !$("look").contains(e.target)) $("look").open = false; });
  setInterval(() => { if (Chart.look.timer === "on" && place !== "offline" && !document.hidden) again(); }, window.TROBOT_APP ? 10000 : 1000);
  (async function loop() { await fetchChart(); setTimeout(loop, place === "offline" ? last?.config.running ? 400 : 1500 : 2000); })();
  (async function loop() { await fetchCells(); setTimeout(loop, Chart.cells?.left ? 500 : 2000); })();
  (async function loop() { await fetchFlow(); setTimeout(loop, Chart.flow?.wire ? 250 : 700); })();
});
