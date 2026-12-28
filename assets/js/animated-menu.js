(function () {
  'use strict';

  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function targetFor(root) {
    const selector = root.dataset.targetSelector;
    if (!selector) return null;
    try { return document.querySelector(selector); } catch(e) { return null; }
  }

  /*
   * 0.5.0: the host (.cover in the WalkingYog theme) keeps its page position,
   * but its size now comes from CSS (.wya-menu-host in animated-menu.css,
   * which the theme may override). The old version forced 180x180 inline
   * with !important, which squeezed the whole menu onto the face.
   */
  function mount(root) {
    if (root.dataset.replaceTarget !== '1') return;
    const target = targetFor(root);
    if (!target) return;

    if (!target.contains(root)) target.appendChild(root);
    target.classList.add('wya-menu-host');
    target.style.setProperty('background-image','none','important');
    if (target.getAttribute('role') === 'img') target.removeAttribute('role');
  }

  function preview(root,item) {
    const box = root.querySelector('.wya-menu__preview');
    const mediaBox = root.querySelector('.wya-menu__preview-media');
    const titleBox = root.querySelector('.wya-menu__preview-title');
    if (!box || !mediaBox) return;

    const enabled = root.dataset.previewEnabled === '1';
    const url = enabled && item ? item.dataset.preview : '';
    if (!url || window.matchMedia('(max-width:900px)').matches) {
      box.hidden = true;
      mediaBox.innerHTML = '';
      return;
    }

    mediaBox.innerHTML = '';
    const media = /\.(mp4|webm|ogg)(?:$|\?)/i.test(url) ? document.createElement('video') : document.createElement('img');
    media.src = url;
    if (media.tagName === 'VIDEO') {
      media.muted = true; media.loop = true; media.autoplay = true; media.playsInline = true; media.preload = 'metadata';
      media.play().catch(function(){});
    } else {
      media.alt = ''; media.draggable = false;
    }
    mediaBox.appendChild(media);

    const title = item.querySelector('.wya-menu__item-title');
    titleBox.textContent = title ? title.textContent : '';
    box.style.width = (parseFloat(root.dataset.previewWidth || '210') || 210) + 'px';

    const stage = root.querySelector('.wya-menu__stage');
    const ir = item.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const width = parseFloat(box.style.width) || 210;
    // 0.7.0: у нижних пунктов превью стоит под пунктом, а где снизу нет места, сбоку: лицо остаётся открытым.
    const low = ir.top + ir.height / 2 > sr.top + sr.height / 2, tall = width * 0.5625 + 44;
    const under = low && ir.bottom + 14 + tall < window.innerHeight;
    let left = ir.left - sr.left + ir.width / 2;
    let top = under ? ir.bottom - sr.top + 14 : low ? ir.bottom - sr.top : ir.top - sr.top - 14;
    if (low && !under) left += (ir.left + ir.width / 2 < sr.left + sr.width / 2 ? -1 : 1) * (ir.width / 2 + width / 2 + 14);
    left = clamp(left,width/2+8,sr.width-width/2-8);
    top = under ? top : Math.max(8,top);
    box.style.left = left + 'px';
    box.style.top = top + 'px';
    box.style.transform = under ? 'translate(-50%,0)' : 'translate(-50%,-100%)';
    box.hidden = false;
  }

  function init(root) {
    if (!root || root.dataset.wyaReady === '1') return;
    root.dataset.wyaReady = '1';
    mount(root);

    const stage = root.querySelector('.wya-menu__stage');
    const wrap = root.querySelector('.wya-menu__media-wrap');
    const items = Array.from(root.querySelectorAll('.wya-menu__item'));
    const status = root.querySelector('.wya-menu__sr-status');
    if (!stage || !wrap || !items.length) return;

    const pivotX = parseFloat(root.dataset.pivotX || '50');
    const pivotY = parseFloat(root.dataset.pivotY || '50');
    const yawMax = Math.max(0, parseFloat(root.dataset.maxYaw || '12'));
    const pitchMax = Math.max(0, parseFloat(root.dataset.maxPitch || '8'));
    const smoothing = clamp(parseFloat(root.dataset.lookatSmoothing || '0.14') || 0.14, 0.02, 1);

    root.style.setProperty('--wya-pivot-x',pivotX+'%');
    root.style.setProperty('--wya-pivot-y',pivotY+'%');
    root.style.setProperty('--wya-label-size',(parseFloat(root.dataset.labelSize||'13'))+'px');
    root.style.setProperty('--wya-label-width',(parseFloat(root.dataset.labelWidth||'140'))+'px');
    root.style.setProperty('--wya-item-size',(parseFloat(root.dataset.itemSize||'58'))+'px');

    // gaze: a soft ray from the eye point to the focused item
    const gaze = document.createElement('span');
    gaze.className = 'wya-menu__gaze';
    gaze.setAttribute('aria-hidden','true');
    stage.insertBefore(gaze, stage.querySelector('.wya-menu__items'));

    let active = null, targetYaw = 0, targetPitch = 0, yaw = 0, pitch = 0;
    let lastTouchItem = null, lastTouchTime = 0, suppressUntil = 0;
    let mouseX = null, mouseY = null;

    function headSize() {
      return parseFloat(getComputedStyle(root).getPropertyValue('--wya-head-size')) || 150;
    }

    // the eyes sit at the stage centre; dx/dy are relative to them
    function lookAt(dx, dy) {
      const reach = headSize() * 1.6;
      targetYaw = clamp(dx / reach * yawMax, -yawMax, yawMax);
      targetPitch = clamp(dy / reach * pitchMax, -pitchMax, pitchMax);
    }

    function setLookFromMouse() {
      if (mouseX === null) { targetYaw = 0; targetPitch = 0; return; }
      const sr = stage.getBoundingClientRect();
      if (!sr.width || !sr.height) return;
      const dx = mouseX - (sr.left + sr.width / 2);
      const dy = mouseY - (sr.top + sr.height / 2);
      // only follow the pointer while it is near the menu
      if (Math.abs(dx) > sr.width || Math.abs(dy) > sr.height) { targetYaw = 0; targetPitch = 0; return; }
      lookAt(dx * 0.6, dy * 0.6);
    }

    function focus(item) {
      active = item;
      items.forEach(function(x){ if(x !== item) x.classList.remove('is-focused'); });
      item.classList.add('is-focused');
      root.classList.add('has-focus');
      lookAt(parseFloat(item.dataset.baseX || '0'), parseFloat(item.dataset.baseY || '0'));

      const title = item.querySelector('.wya-menu__item-title');
      if (status) status.textContent = title ? title.textContent : '';
      preview(root, item.dataset.branch ? null : item);   // у пункта с ветками вместо превью — дерево
      openBranch(item);
    }

    function clear() {
      closeBranch();
      active = null;
      items.forEach(function(x){x.classList.remove('is-focused');});
      root.classList.remove('has-focus');
      if (status) status.textContent = '';
      preview(root,null);
      setLookFromMouse();
    }

    // ---------- 0.6.0: ветки (дерево страниц) под пунктом ----------
    const branches = Array.from(root.querySelectorAll('.wya-menu__branch'));
    const coarse = window.matchMedia('(hover: none)');
    let openB = null, closeTimer = 0;

    function branchOf(item) {
      return item && item.dataset.branch ? document.getElementById(item.dataset.branch) : null;
    }

    function placeBranch(item, b) {
      const sr = stage.getBoundingClientRect(), ir = item.getBoundingClientRect();
      const pad = 8;
      b.classList.remove('is-flip', 'is-sheet', 'is-stack');
      b.style.left = '0px'; b.style.top = '0px';
      const bw = b.offsetWidth;
      // высота с учётом самой длинной раскрытой колонки, чтобы ничего не обрезалось
      b.classList.add('is-measure');
      const top0 = b.getBoundingClientRect().top;
      let bh = b.offsetHeight;
      b.querySelectorAll('.wya-tree .wya-tree').forEach(function(ul){   // все уровни веток
        bh = Math.max(bh, ul.getBoundingClientRect().bottom - top0);
      });
      b.classList.remove('is-measure');
      const deep = (b.querySelector('.wya-tree--2') ? 2 : b.querySelector('.wya-tree--1') ? 1 : 0) * 220;   // место под колонки веток
      const iL = ir.left - sr.left, iR = ir.right - sr.left, iT = ir.top - sr.top;
      let left, top = Math.max(pad, Math.min(iT, sr.height - bh - pad));
      let stackLimit = 0;
      if (sr.width < 560) {
        // узкий экран: лист снизу на всю ширину, ветки раскрываются внутри
        b.classList.add('is-sheet');
        left = pad;
        top = Math.max(pad, sr.height - b.offsetHeight - pad);
      } else {
        // 0.6.5: дерево всегда наружу — в сторону от головы, никогда не на лицо и не на пункт.
        const cx = sr.width / 2, cy = sr.height / 2;
        const hs = headSize(), hR = hs / 2 + 12;
        const hx = cx + (0.5 - pivotX / 100) * hs, hy = cy + (0.5 - pivotY / 100) * hs;
        const itemMidX = (iL + iR) / 2;
        const outRight = itemMidX >= cx;
        const iB = ir.bottom - sr.top;
        function hitsHead(x, y, w, h) {
          const nx = Math.max(x, Math.min(hx, x + w)), ny = Math.max(y, Math.min(hy, y + h));
          return (hx - nx) * (hx - nx) + (hy - ny) * (hy - ny) < hR * hR;
        }
        function hitsItem(x, y, w, h) {
          return !(x + w <= iL - 12 || x >= iR + 12 || y + h <= iT - 12 || y >= iB + 12);   // запас: пункт растёт при наведении
        }
        function clampX(x, w) { return Math.max(pad, Math.min(x, sr.width - pad - w)); }
        function clampY(y, h) { return Math.max(pad, Math.min(y, sr.height - pad - h)); }
        // 1) колонки сбоку наружу, если хватает места
        const sideRoom = outRight ? sr.width - pad - iR : iL - pad;
        let placed = false;
        if (sideRoom >= bw + deep + pad) {
          left = outRight ? iR + 16 : iL - 16 - bw;
          if (!outRight) b.classList.add('is-flip');
          top = clampY(iT, bh);
          placed = !hitsHead(left, top, bw + deep, bh);
          if (!placed) b.classList.remove('is-flip');
        }
        if (!placed) {
          // 2) компактная панель (ветки раскрываются внутри) — первое место без лица и пункта
          b.classList.add('is-stack');
          const bw = b.offsetWidth;   // в этом режиме ширина постоянная (CSS), панель не растёт при раскрытии
          const h = Math.min(b.offsetHeight, sr.height - 2 * pad);   // высота закрытой панели
          const gap = 16;
          const sideX = outRight ? iR + gap : iL - gap - bw;
          const edgeX = outRight ? iR - bw : iL;
          const cands = [
            [sideX, iT],                    // сбоку наружу
            [sideX, iB - h],
            [edgeX, iB + gap],              // под пунктом
            [edgeX, iT - gap - h],          // над пунктом
            [outRight ? sr.width - pad - bw : pad, pad],   // в наружный угол сцены
            [outRight ? sr.width - pad - bw : pad, sr.height - pad - h]
          ];
          // другие пункты меню тоже по возможности не закрываем
          const others = items.filter(function (o) { return o !== item; }).map(function (o) {
            const r = o.getBoundingClientRect();
            return { l: r.left - sr.left - 6, r: r.right - sr.left + 6, t: r.top - sr.top - 6, b: r.bottom - sr.top + 6 };
          });
          function overOthers(x, y, w, hh) {
            let area = 0;
            others.forEach(function (o) {
              const ow = Math.min(x + w, o.r) - Math.max(x, o.l), oh = Math.min(y + hh, o.b) - Math.max(y, o.t);
              if (ow > 0 && oh > 0) area += ow * oh;
            });
            return area;
          }
          // ещё варианты: вдоль наружного края сцены по высоте
          for (let yy = pad; yy + h <= sr.height - pad; yy += 40) {
            cands.push([outRight ? sr.width - pad - bw : pad, yy]);
          }
          let best = null, bestArea = Infinity;
          for (const c of cands) {
            const x = clampX(c[0], bw), y = clampY(c[1], h);
            const area = overOthers(x, y, bw, h);
            if (hitsHead(x, y, bw, h) || hitsItem(x, y, bw, h)) continue;
            if (area < bestArea) { best = [x, y]; bestArea = area; if (area === 0) break; }
          }
          if (!best) best = [clampX(sideX, bw), clampY(iT, h)];
          left = best[0]; top = best[1];
          // раскрытые ветки растут вниз, но не налезают на свой пункт и на лицо: дальше — прокрутка
          let limit = sr.height - pad - top;
          if (left < iR + 12 && left + bw > iL - 12 && top < iT) limit = Math.min(limit, iT - 12 - top);
          if (left < hx + hR && left + bw > hx - hR && top < hy - hR) limit = Math.min(limit, hy - hR - top);
          stackLimit = Math.max(h, limit);
        }
      }
      // панель никогда не уходит ниже сцены (и не налезает на пункт): остаток прокручивается внутри
      b.style.maxHeight = (stackLimit || Math.max(120, sr.height - top - pad)) + 'px';
      b.style.left = left + 'px';
      b.style.top = top + 'px';
    }

    function openBranch(item) {
      clearTimeout(closeTimer);
      const b = branchOf(item);
      if (openB && openB !== b) { openB.hidden = true; openB.classList.remove('is-open'); }
      openB = b;
      if (!b) return;
      // первая строка листа на телефоне — сам пункт (лист закрывает его кнопку)
      if (!b.querySelector('.wya-tree__self')) {
        const ul = b.querySelector('.wya-tree--0');
        const t = item.querySelector('.wya-menu__item-title');
        if (ul && t) {
          const li = document.createElement('li');
          li.className = 'wya-tree__node wya-tree__self';
          const a = document.createElement('a');
          a.className = 'wya-tree__link';
          a.href = item.href;
          a.innerHTML = '<span class="wya-tree__title"></span>';
          a.firstChild.textContent = t.textContent.replace(/s*›s*$/, '') + ' → открыть';
          li.appendChild(a);
          ul.insertBefore(li, ul.firstChild);
        }
      }
      b.hidden = false;
      placeBranch(item, b);
      requestAnimationFrame(function(){ b.classList.add('is-open'); });
    }

    function closeBranch() {
      clearTimeout(closeTimer);
      if (!openB) return;
      openB.classList.remove('is-open');
      openB.hidden = true;
      openB.querySelectorAll('.is-expanded').forEach(function(n){ n.classList.remove('is-expanded'); });
      openB = null;
    }

    // курсор ушёл с пункта — даём время дойти до ветки
    function leaveSoon() {
      clearTimeout(closeTimer);
      closeTimer = setTimeout(function(){ if (active) clear(); }, 320);
    }

    branches.forEach(function(b){
      b.addEventListener('pointerenter', function(e){ if (e.pointerType !== 'touch') clearTimeout(closeTimer); });
      b.addEventListener('pointerleave', function(e){ if (e.pointerType !== 'touch') leaveSoon(); });
      b.addEventListener('focusin', function(){ clearTimeout(closeTimer); });
      b.addEventListener('focusout', function(e){ if (!b.contains(e.relatedTarget)) leaveSoon(); });
      // касание: ветка с детьми сначала раскрывается, второе касание — переход
      b.addEventListener('click', function(e){
        const link = e.target.closest('.wya-tree__link');
        const node = link && link.parentElement;
        if (!node || !node.classList.contains('has-kids')) return;
        if (coarse.matches && !node.classList.contains('is-expanded')) {
          e.preventDefault();
          e.stopPropagation();
          node.parentElement.querySelectorAll(':scope > .is-expanded').forEach(function(n){ n.classList.remove('is-expanded'); });
          node.classList.add('is-expanded');
          if (openB && active) placeBranch(active, openB);
        }
      });
    });

    // касание вне меню закрывает ветку
    document.addEventListener('pointerdown', function(e){
      if (!openB || root.contains(e.target)) return;
      clear();
    });

    window.addEventListener('pointermove', function(e) {
      if (e.pointerType === 'touch') return;
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!active) setLookFromMouse();
    }, {passive:true});

    items.forEach(function(item, index){
      item.dataset.floatI = String(index);
      item.addEventListener('pointerenter',function(e){
        clearTimeout(closeTimer);
        if (e.pointerType !== 'touch') focus(item);
      });
      item.addEventListener('focusin',function(){ focus(item); });
      item.addEventListener('focusout',function(e){
        if (active !== item) return;
        const b = branchOf(item);
        if (b && b.contains(e.relatedTarget)) return;
        if (b) leaveSoon(); else clear();
      });
      item.addEventListener('pointerup',function(e){
        if (e.pointerType !== 'touch') return;
        const now = Date.now();
        const second = lastTouchItem === item && now-lastTouchTime < 900;
        lastTouchItem = item;
        lastTouchTime = now;
        suppressUntil = now + 850;
        focus(item);
        item.dataset.allowTouchClick = second ? '1' : '0';
      });
      item.addEventListener('click',function(e){
        if (Date.now() < suppressUntil) {
          if (item.dataset.allowTouchClick === '1') {
            item.dataset.allowTouchClick = '0';
            suppressUntil = 0;
            return;
          }
          e.preventDefault();
          e.stopPropagation();
        }
      });
      item.addEventListener('pointerleave',function(e){
        if (e.pointerType !== 'touch' && active === item) {
          if (branchOf(item)) leaveSoon(); else clear();
        }
      });
    });

    function cacheBases() {
      items.forEach(function(item){
        item.dataset.baseX = String(parseFloat(item.style.getPropertyValue('--wya-x')) || 0);
        item.dataset.baseY = String(parseFloat(item.style.getPropertyValue('--wya-y')) || 0);
      });
    }

    function updateGaze(t) {
      if (!active) return;
      const i = parseInt(active.dataset.floatI || '0', 10);
      const x = parseFloat(active.dataset.baseX || '0') + (reduceMotion ? 0 : Math.sin(t * 0.65 + i * 0.9) * 5);
      const y = parseFloat(active.dataset.baseY || '0') + (reduceMotion ? 0 : Math.cos(t * 0.5 + i * 0.7) * 4);
      // stop the ray at the edge of the item box
      const hw = active.offsetWidth / 2, hh = active.offsetHeight / 2;
      const len = Math.hypot(x, y);
      const k = Math.min(Math.abs(x) > 0 ? hw / Math.abs(x) : Infinity, Math.abs(y) > 0 ? hh / Math.abs(y) : Infinity);
      const end = Math.max(0, len * (1 - Math.min(1, k)));
      // start just outside the face: where the ray leaves the head circle
      const R = headSize() / 2;
      const hx = (0.5 - pivotX / 100) * R * 2, hy = (0.5 - pivotY / 100) * R * 2;
      const ux = len ? x / len : 1, uy = len ? y / len : 0;
      const proj = -(hx * ux + hy * uy);
      const disc = proj * proj - (hx * hx + hy * hy - R * R);
      const start = disc > 0 ? Math.max(0, -proj + Math.sqrt(disc)) + 4 : 0;
      gaze.style.width = Math.max(0, end - start).toFixed(1) + 'px';
      gaze.style.transform = 'rotate(' + Math.atan2(y, x).toFixed(4) + 'rad) translateX(' + start.toFixed(1) + 'px)';
    }

    function loop() {
      yaw += (targetYaw-yaw)*smoothing;
      pitch += (targetPitch-pitch)*smoothing;
      wrap.style.setProperty('--wya-yaw',yaw.toFixed(2)+'deg');
      wrap.style.setProperty('--wya-pitch',(-pitch).toFixed(2)+'deg');
      const t = performance.now() / 1000;
      if (!reduceMotion) {
        items.forEach(function(item){
          const i = parseInt(item.dataset.floatI || '0', 10);
          const bx = parseFloat(item.dataset.baseX || '0');
          const by = parseFloat(item.dataset.baseY || '0');
          const ox = Math.sin(t * 0.65 + i * 0.9) * 5;
          const oy = Math.cos(t * 0.5 + i * 0.7) * 4;
          item.style.setProperty('--wya-x', (bx + ox).toFixed(2) + 'px');
          item.style.setProperty('--wya-y', (by + oy).toFixed(2) + 'px');
        });
      }
      updateGaze(t);
      requestAnimationFrame(loop);
    }

    let relayoutQueued = false;
    function relayout() {
      if (relayoutQueued) return;
      relayoutQueued = true;
      requestAnimationFrame(function(){
        relayoutQueued = false;
        if (window.WYARadialLayout) window.WYARadialLayout.layout(root);
        cacheBases();
        if (active) focus(active);
      });
    }

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(relayout);
      ro.observe(stage);
    }
    window.addEventListener('resize',relayout,{passive:true});
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
    relayout();
    loop();
  }

  function boot() {
    document.querySelectorAll('.wya-menu').forEach(init);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',boot);
  else boot();
})();
