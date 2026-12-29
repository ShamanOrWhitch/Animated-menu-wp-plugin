"use strict";
/* Under the chart of ATLAS and POLIS: above, what the dollars put in are worth, against simply holding; below, how many
   times more tokens these dollars are. Where the ground is green, all waits in dollars. */
function drawTrack(list, s) {
  const el = $("track"), w = s.couple; el.hidden = !w; if (!w) return; const { g, W, H } = sized(el);
  if (!w.dollars || !list || list.length < 2) { g.fillStyle = COLOR.text; g.fillText(w.dollars ? "…" : "Здесь будет видно, сколько стоят деньги и сколько стало монет. Нажми СТАРТ", 14, 22); return; }
  g.translate(74, 0); const right = W - 74, mid = Math.round(H * 0.6), X = (t) => (t - list[0][0]) / (list.at(-1)[0] - list[0][0] || 1) * right;
  // Where it waited in dollars.
  g.fillStyle = "#0c3a22"; list.forEach((p, i) => { if (p[3] && i) g.fillRect(X(list[i - 1][0]), 0, Math.max(1, X(p[0]) - X(list[i - 1][0])) + 0.5, H - 18); });
  const panel = (top, bottom, lines, mark, name, left) => {
    const all = lines.flatMap((l) => l.v).filter((x) => x > 0), lo = Math.log(Math.min(...all, mark)), hi = Math.log(Math.max(...all, mark)), span = hi - lo || 1, Y = (x) => bottom - 6 - (Math.log(Math.max(x, 1e-9)) - lo) / span * (bottom - top - 34);
    for (let k = Math.ceil(lo / Math.LN10); k <= hi / Math.LN10; k += 1) { const y = Y(10 ** k); g.fillStyle = COLOR.grid; g.fillRect(0, Math.round(y), right, 1); g.fillStyle = COLOR.text; g.fillText(name(10 ** k), -68, y); }
    g.strokeStyle = "#e8dfae"; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, Y(mark)); g.lineTo(right, Y(mark)); g.stroke(); g.setLineDash([]);
    for (const l of lines) { g.strokeStyle = l.color; g.lineWidth = l.wide || 2; g.beginPath(); l.v.forEach((x, i) => i ? g.lineTo(X(list[i][0]), Y(x)) : g.moveTo(X(list[i][0]), Y(x))); g.stroke(); g.lineWidth = 1; }
    let at = 8; for (const [text, color] of left) { g.fillStyle = "#061014cc"; g.fillRect(at - 3, top + 3, g.measureText(text).width + 6, 17); g.fillStyle = color; g.fillText(text, at, top + 12); at += g.measureText(text).width + 16; }
  };
  const cash = (x) => "$" + (x >= 1000 ? num(x, 0) : x >= 1 ? num(x, x < 10 ? 2 : 0) : x.toPrecision(2).replace(".", ","));
  panel(0, mid, [{ v: list.map((p) => p[2]), color: "#8a7a6a" }, { v: list.map((p) => p[1]), color: COLOR.up, wide: 2.5 }], w.dollars, cash, [["ВСЕГО В ДОЛЛАРАХ", COLOR.bright], ["у нас " + cash(w.now), COLOR.up], ["просто держать " + cash(w.hold), "#c0ad97"], ["вложили " + cash(w.dollars), COLOR.bright]]);
  // Each payment into the box is a gold coin.
  let coin = -99; for (const q of w.pays || []) { const x = X(q.t); if (x - coin < 9) continue; coin = x; g.fillStyle = "#ffd84a"; g.beginPath(); g.arc(x, mid - 12, 5, 0, 7); g.fill(); g.fillStyle = "#5a3a00"; g.fillRect(x - 0.5, mid - 15, 1.5, 6); }
  if (w.box) { const t = "● в копилке " + cash(w.box) + ", выплат " + w.paid; g.fillStyle = "#061014cc"; g.fillRect(5, mid - 40, g.measureText(t).width + 8, 17); g.fillStyle = "#ffd84a"; g.fillText(t, 9, mid - 31); }
  g.fillStyle = "#1c4a47"; g.fillRect(-74, mid, W, 2); panel(mid, H - 18, [{ v: list.map((p) => p[1] / (p[4] ?? p[2])), color: COLOR.ma, wide: 2.5 }], 1, (x) => "×" + (x >= 1 ? num(x, 0) : num(x, 2)), [["СТАЛО МОНЕТ", COLOR.bright], ["×" + num(w.grown, w.grown < 10 ? 2 : 0), COLOR.ma]]);
  g.fillStyle = COLOR.text; let last = -99; list.forEach((p, i) => { const y = new Date(p[0]).getUTCFullYear(); if (i && y !== new Date(list[i - 1][0]).getUTCFullYear() && X(p[0]) - last > 40) { last = X(p[0]); g.fillStyle = COLOR.grid; g.fillRect(last, 0, 1, H - 18); g.fillStyle = COLOR.text; g.fillText(String(y), last + 3, H - 8); } });
}

/* Beside the pair, each of the two in dollars over the same days: when both go down, the pair alone does not show it. */
const cent = (x) => "$" + (x >= 1 ? num(x, 2) : x.toPrecision(3).replace(/(\.\d*?)0+$/, "$1").replace(".", ","));
function drawDollars(two, s, from, to) {
  const w = s.couple; if (!w || !two) return;
  ["polisUsd", "atlasUsd"].forEach((id, n) => {
    const { g, W, H } = sized($(id)), name = ["POLIS", "ATLAS"][n], ks = two[n].filter((k) => k[0] >= from && k[0] <= to); if (ks.length < 2) return;
    g.translate(78, 0); const right = W - 78, bottom = H - 20, start = w.dollars ? [w.from.P, w.from.A][n] : 0, now = ks.at(-1)[4], hi = Math.max(...ks.map((k) => k[2])), lo = Math.min(...ks.map((k) => k[3])), Y = (p) => 44 + (hi - p) / (hi - lo || hi) * (bottom - 50), c = right / ks.length;
    for (let i = 0; i <= 3; i += 1) { const p = lo + (hi - lo) * i / 3; g.fillStyle = COLOR.grid; g.fillRect(0, Math.round(Y(p)), right, 1); if (Math.abs(Y(p) - Y(now)) > 14) { g.fillStyle = COLOR.text; g.fillText(cent(p), -73, Y(p)); } }
    ks.forEach((k, i) => { g.fillStyle = k[4] >= k[1] ? COLOR.rise : COLOR.fall; const x = i * c; g.fillRect(Math.round(x + c / 2), Y(k[2]), 1, Math.max(1, Y(k[3]) - Y(k[2]))); g.fillRect(x + c * 0.15, Math.min(Y(k[1]), Y(k[4])), Math.max(1, c * 0.7), Math.max(1, Math.abs(Y(k[1]) - Y(k[4])))); });
    if (start && start <= hi && start >= lo) { g.strokeStyle = "#e8dfae"; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, Y(start)); g.lineTo(right, Y(start)); g.stroke(); g.setLineDash([]); }
    g.fillStyle = COLOR.up; g.fillRect(-78, Y(now) - 9, 77, 18); g.fillStyle = "#061014"; g.fillText(cent(now), -73, Y(now));
    g.fillStyle = COLOR.bright; g.fillText(name + " / USDC", 8, 13); if (start) { const d = (now / start - 1) * 100; g.fillText("в первый день " + cent(start), 118, 13); g.fillStyle = d < 0 ? COLOR.down : COLOR.up; g.fillText((d > 0 ? "+" : "") + num(d, d > -99 ? 0 : 2) + "% с первого дня", 8, 31); }
    // Where all went into dollars and where it came back.
    for (const d of (w.trips || []).flatMap((x) => [{ kind: "in", t: x.t }, ...(x.end ? [{ kind: "out", t: x.end }] : [])])) if (d.t >= from) { const i = ks.findIndex((k) => k[0] >= d.t); if (i < 0) continue; const x = i * c, y = Math.max(52, Y(ks[i][4])); g.fillStyle = d.kind === "out" ? COLOR.sell : "#ffffff"; g.beginPath(); if (d.kind === "out") { g.moveTo(x - 6, y - 16); g.lineTo(x + 6, y - 16); g.lineTo(x, y - 6); } else { g.moveTo(x - 6, y + 16); g.lineTo(x + 6, y + 16); g.lineTo(x, y + 6); } g.fill(); }
    let last = -99; ks.forEach((k, i) => { const a = new Date(k[0]), m = a.getUTCMonth(); if (i && m !== new Date(ks[i - 1][0]).getUTCMonth() && i * c - last > 44) { last = i * c; g.fillStyle = COLOR.text; g.fillText(MONTH[m] + (m ? "" : " " + a.getUTCFullYear()), last, H - 9); } });
  });
}
