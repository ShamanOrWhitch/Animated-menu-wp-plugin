(function () {
  'use strict';

  /*
   * 0.5.0 layout: the menu orbits the EYES, not the picture.
   *
   * Origin (0,0) is the stage centre, and the media is placed so that its
   * pivot (eye point) sits exactly there. The head is treated as a circle
   * (the round mask) whose centre is offset from the eyes by the pivot.
   * Every menu box must stay outside that circle (plus a gap that covers
   * the floating wobble), must not overlap other boxes and must stay inside
   * the stage. The smallest radius that satisfies all of this wins; if the
   * stage is too small, the head shrinks before anything covers the face.
   */

  const WOBBLE = 5;      // max float offset used by animated-menu.js (px)
  const GAP = 10 + WOBBLE;
  const EDGE = 8;

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function num(v, d) { const n = parseFloat(v); return Number.isFinite(n) ? n : d; }

  function boxClearsCircle(b, cx, cy, r) {
    const nx = clamp(cx, b.l, b.r), ny = clamp(cy, b.t, b.b);
    const dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy >= r * r;
  }

  function boxesOverlap(a, b, gap) {
    return !(a.r + gap <= b.l || b.r + gap <= a.l || a.b + gap <= b.t || b.b + gap <= a.t);
  }

  function angles(mode, count, arc, start) {
    const out = [];
    if (mode === 'full-ring') {
      const step = 360 / count;
      for (let i = 0; i < count; i++) out.push(-90 + step / 2 + step * i + start);
      return out;
    }
    // side arcs: right side top→bottom, then left side top→bottom
    const right = Math.ceil(count / 2), left = count - right;
    for (let i = 0; i < right; i++) out.push((right > 1 ? -arc / 2 + arc / (right - 1) * i : 0) + start);
    for (let i = 0; i < left; i++) out.push((left > 1 ? 180 + arc / 2 - arc / (left - 1) * i : 180) + start);
    return out;
  }

  function measure(item) {
    // offset sizes ignore transforms (focus scale), which is what we want
    return { w: item.offsetWidth || 90, h: item.offsetHeight || 52 };
  }

  /*
   * Narrow stages (phones): rows above and below the head, one or two
   * items per row. Order: first half above (nearest row first), rest below.
   */
  function solveRows(o, force) {
    const R = o.head / 2;
    const hy = (0.5 - o.pivotY / 100) * o.head;
    const halfW = o.stageW / 2 - EDGE, halfH = o.stageH / 2 - EDGE;
    const all = [];
    o.rings.forEach(function (g) { g.items.forEach(function (it) { all.push({ item: it, ring: g.ring, s: measure(it) }); }); });

    function rows(list) {
      const out = [];
      for (let i = 0; i < list.length;) {
        const a = list[i], b = list[i + 1];
        if (b && a.s.w + b.s.w + GAP <= halfW * 2) { out.push([a, b]); i += 2; }
        else { out.push([a]); i += 1; }
      }
      return out;
    }
    const upCount = Math.floor(all.length / 2);
    const up = rows(all.slice(0, upCount)), down = rows(all.slice(upCount));
    const placed = [];

    function place(rowList, dir) {
      let edge = dir < 0 ? hy - R - GAP : hy + R + GAP;
      rowList.forEach(function (row) {
        const h = Math.max.apply(null, row.map(function (e) { return e.s.h; }));
        const cy = edge + dir * h / 2;
        const totalW = row.reduce(function (sum, e) { return sum + e.s.w; }, 0) + GAP * (row.length - 1);
        let x = -totalW / 2;
        row.forEach(function (e) {
          const cx = x + e.s.w / 2;
          placed.push({ item: e.item, ring: e.ring, x: cx, y: cy, l: cx - e.s.w / 2, r: cx + e.s.w / 2, t: cy - h / 2, b: cy + h / 2 });
          x += e.s.w + GAP;
        });
        edge += dir * (h + GAP * 0.6);
      });
    }
    place(up, -1);
    place(down, 1);
    if (!force && placed.some(function (b) { return b.l < -halfW || b.r > halfW || b.t < -halfH || b.b > halfH; })) return null;
    return placed;
  }

  function solve(o) {
    const R = o.head / 2;
    const hx = (0.5 - o.pivotX / 100) * o.head;   // head centre relative to the eyes
    const hy = (0.5 - o.pivotY / 100) * o.head;
    const halfW = o.stageW / 2 - EDGE, halfH = o.stageH / 2 - EDGE;
    if (Math.abs(hx) + R > halfW || Math.abs(hy) + R > halfH) return null;
    if (o.mode === 'rows') return solveRows(o, false);

    const placed = [];
    for (const group of o.rings) {
      const list = group.items;
      const degs = angles(o.mode, list.length, o.arc, o.start);
      const sizes = list.map(measure);
      // outer rings start where the previous ring ended
      const rStart = placed.length ? placed.minNextR : R * 0.5;
      let found = null, foundR = 0;

      function placeAt(r) {
        const boxes = [];
        for (let i = 0; i < list.length; i++) {
          const rad = degs[i] * Math.PI / 180;
          const x = Math.cos(rad) * r * o.ex;
          const y = Math.sin(rad) * r * o.ey;
          const s = sizes[i];
          const b = { x, y, l: x - s.w / 2, r: x + s.w / 2, t: y - s.h / 2, b: y + s.h / 2 };
          if (b.l < -halfW || b.r > halfW || b.t < -halfH || b.b > halfH) return null;
          if (!boxClearsCircle({ l: b.l - GAP, r: b.r + GAP, t: b.t - GAP, b: b.b + GAP }, hx, hy, R)) return null;
          for (const p of boxes.concat(placed)) if (boxesOverlap(p, b, GAP)) return null;
          boxes.push(b);
        }
        return boxes;
      }

      for (let r = rStart; r < Math.max(halfW, halfH) * 1.8; r += 3) {
        found = placeAt(r);
        if (found) { foundR = r; break; }
      }
      if (!found) return null;
      // breathing room: push the orbit out a little when the stage allows it
      for (let extra = R * 0.35; extra > 2; extra *= 0.6) {
        const wider = placeAt(foundR + extra);
        if (wider) { found = wider; foundR += extra; break; }
      }
      found.forEach(function (b, i) { b.item = list[i]; b.ring = group.ring; });
      placed.push.apply(placed, found);
      placed.minNextR = foundR + o.ringGap * 0.5;
    }
    return placed;
  }

  function layout(root) {
    const stage = root.querySelector('.wya-menu__stage');
    const items = Array.from(root.querySelectorAll('.wya-menu__item'));
    if (!stage || !items.length) return;

    const stageW = stage.clientWidth, stageH = stage.clientHeight;
    if (!stageW || !stageH) return;

    const mobile = window.matchMedia('(max-width:900px)').matches;
    const wantedHead = num(root.dataset[mobile ? 'headMobile' : 'headDesktop'], 0) || (mobile ? 130 : 190);
    const opts = {
      stageW, stageH,
      pivotX: num(root.dataset.pivotX, 50),
      pivotY: num(root.dataset.pivotY, 50),
      ex: num(root.dataset.ellipseX, 1.15),
      ey: num(root.dataset.ellipseY, 0.8),
      start: num(root.dataset.startAngle, 0),
      arc: clamp(num(root.dataset.arcRange, 110), 30, 180),
      ringGap: num(root.dataset.ringGap, 64)
    };
    const preferred = root.dataset.layoutMode === 'full-ring' ? 'full-ring' : 'side-balance';

    const byRing = new Map();
    items.slice().sort(function (a, b) {
      const r = (parseInt(a.dataset.ring || '0', 10) || 0) - (parseInt(b.dataset.ring || '0', 10) || 0);
      return r || ((parseInt(a.dataset.order || '0', 10) || 0) - (parseInt(b.dataset.order || '0', 10) || 0));
    }).forEach(function (item) {
      const ring = clamp(parseInt(item.dataset.ring || '0', 10) || 0, 0, 3);
      if (!byRing.has(ring)) byRing.set(ring, []);
      byRing.get(ring).push(item);
    });
    opts.rings = Array.from(byRing.entries()).sort(function (a, b) { return a[0] - b[0]; })
      .map(function (e) { return { ring: e[0], items: e[1] }; });

    // the head never takes more than ~half of the stage
    // 0.6.4: предел размера головы, даже если в настройках стоит больше:
    // ПК до 210 px, телефон до 150 px и не больше ~40% сцены — пунктам нужен воздух
    const headCap = mobile ? 150 : 210;
    let head = Math.min(wantedHead, headCap, stageH * 0.4, stageW * 0.42);
    const minHead = Math.min(72, head);
    const modes = preferred === 'full-ring' ? ['full-ring', 'rows'] : ['side-balance', 'full-ring', 'rows'];
    let result = null, usedMode = preferred;

    // prefer the configured arrangement, but rather change the arrangement
    // than shrink the head below ~80% of its configured size
    const softMin = Math.max(minHead, head * 0.8);
    function attempt(list, floor) {
      for (let h = head; h >= floor; h *= 0.94) {
        for (const mode of list) {
          opts.head = h; opts.mode = mode;
          const r = solve(opts);
          if (r) { head = h; usedMode = mode; return r; }
        }
      }
      return null;
    }
    const radial = modes.filter(function (m) { return m !== 'rows'; });
    result = attempt(radial, softMin) || attempt(['rows'], softMin) || attempt(modes, minHead);

    if (!result) {
      // nothing fits: smallest head, rows above/below even if they overflow
      head = minHead; opts.head = head;
      result = solveRows(opts, true);
      usedMode = 'rows';
    }

    root.style.setProperty('--wya-head-size', head.toFixed(1) + 'px');
    root.dataset.layoutUsed = usedMode;
    result.forEach(function (b) {
      b.item.style.setProperty('--wya-x', b.x.toFixed(2) + 'px');
      b.item.style.setProperty('--wya-y', b.y.toFixed(2) + 'px');
      b.item.style.setProperty('--wya-z', (b.ring * 14).toFixed(2) + 'px');
      b.item.dataset.side = b.x < -1 ? 'left' : (b.x > 1 ? 'right' : 'center');
    });
  }

  window.WYARadialLayout = { layout: layout, wobble: WOBBLE };
})();
