/* Agent Factory: belt, bots, command palette, shift toggle, small interactions. */
(() => {
  'use strict';
  const doc = document, root = doc.documentElement;
  const $ = (s, c = doc) => c.querySelector(s);
  const $$ = (s, c = doc) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = (area) => ({
    get(k) { try { return area.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { area.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  });
  const local = store(window.localStorage), session = store(window.sessionStorage);
  const el = (tag, cls, html) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (html) n.innerHTML = html; return n; };

  let indexPromise = null;
  const loadIndex = () => indexPromise || (indexPromise = fetch('/site-index.json').then(r => r.json()).catch(() => []));

  /* ---------- bots ---------- */
  const botSVG = () => `<svg class="bot__svg" viewBox="0 0 64 64" aria-hidden="true">
    <line x1="32" y1="14" x2="32" y2="6" class="bot__line"/><circle cx="32" cy="5" r="4" class="bot__bulb"/>
    <rect x="8" y="14" width="48" height="40" rx="11" class="bot__head"/>
    <circle cx="23" cy="32" r="8" class="bot__eye"/><circle cx="41" cy="32" r="8" class="bot__eye"/>
    <circle cx="23" cy="32" r="3.5" class="bot__pupil"/><circle cx="41" cy="32" r="3.5" class="bot__pupil"/>
    <path d="M25 45 Q32 50 39 45" class="bot__mouth"/></svg>`;

  let lookQueued = false, px = innerWidth / 2, py = innerHeight / 2;
  const look = () => {
    lookQueued = false;
    $$('.bot__svg').forEach(svg => {
      const r = svg.getBoundingClientRect();
      const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 140) * 3.6;
      $$('.bot__pupil', svg).forEach(p => { p.style.transform = `translate(${dx / d * k}px, ${dy / d * k}px)`; });
    });
  };
  doc.addEventListener('pointermove', e => {
    px = e.clientX; py = e.clientY;
    if (!lookQueued) { lookQueued = true; requestAnimationFrame(look); }
  }, { passive: true });

  /* ---------- day / night shift ---------- */
  const shiftLabel = () => {
    const dark = root.getAttribute('data-theme') === 'dark';
    $$('[data-shift-label]').forEach(n => { n.textContent = dark ? 'Night shift' : 'Day shift'; });
    $$('[data-shift-toggle]').forEach(b => b.setAttribute('aria-pressed', String(dark)));
  };
  const setShift = t => { root.setAttribute('data-theme', t); local.set('shift', t); shiftLabel(); };
  const toggleShift = origin => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    if (!doc.startViewTransition || reduce) return setShift(next);
    const r = origin && origin.getBoundingClientRect ? origin.getBoundingClientRect() : null;
    root.style.setProperty('--vx', (r ? r.left + r.width / 2 : innerWidth / 2) + 'px');
    root.style.setProperty('--vy', (r ? r.top + r.height / 2 : 0) + 'px');
    root.classList.add('shifting');
    doc.startViewTransition(() => setShift(next)).finished.finally(() => root.classList.remove('shifting'));
  };

  /* ---------- command palette ---------- */
  let palette = null;
  const openPalette = () => {
    if (!palette) palette = buildPalette();
    if (!palette.open) { palette.showModal(); palette.reset(); }
  };
  function buildPalette() {
    const dlg = el('dialog', 'palette');
    dlg.setAttribute('aria-label', 'Search and commands');
    dlg.innerHTML = `<input class="palette__in" type="text" placeholder="Search posts, notes and pages" aria-label="Search" autocomplete="off" spellcheck="false">
      <ul class="palette__list" role="listbox"></ul>
      <div class="palette__foot label"><span>↑↓ move</span><span>↵ open</span><span>esc close</span></div>`;
    doc.body.appendChild(dlg);
    const input = $('.palette__in', dlg), list = $('.palette__list', dlg);
    let items = [], active = 0, data = [];
    const commands = () => [
      { t: root.getAttribute('data-theme') === 'dark' ? 'Switch to day shift' : 'Switch to night shift', k: 'Command', run: () => toggleShift() },
      { t: 'Open a random post', k: 'Command', run: () => { const p = data.filter(d => d.k === 'Post'); if (p.length) location.href = p[Math.floor(Math.random() * p.length)].u; } }
    ];
    const render = () => {
      const q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const match = d => q.every(w => (d.t + ' ' + d.k).toLowerCase().includes(w));
      items = q.length
        ? commands().concat(data).filter(match).slice(0, 14)
        : commands().concat(data.filter(d => d.k === 'Page'), data.filter(d => d.k === 'Post').slice(0, 5));
      active = 0;
      list.innerHTML = '';
      if (!items.length) { list.appendChild(el('li', 'palette__empty', 'Nothing matches that.')); return; }
      items.forEach((d, i) => {
        const li = el('li');
        const a = el(d.u ? 'a' : 'button', 'palette__item');
        if (d.u) a.href = d.u; else a.type = 'button';
        a.setAttribute('role', 'option');
        const kind = el('span', 'palette__kind'); kind.textContent = d.k;
        const title = el('span'); title.textContent = d.t;
        a.append(kind, title);
        a.addEventListener('click', e => { if (d.run) { e.preventDefault(); dlg.close(); d.run(); } });
        a.addEventListener('pointermove', () => mark(i));
        li.appendChild(a); list.appendChild(li);
      });
      mark(0);
    };
    const mark = i => {
      active = i;
      $$('.palette__item', list).forEach((n, j) => {
        n.classList.toggle('active', j === i);
        n.setAttribute('aria-selected', String(j === i));
        if (j === i) n.scrollIntoView({ block: 'nearest' });
      });
    };
    input.addEventListener('input', render);
    dlg.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (items.length) mark((active + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const n = $$('.palette__item', list)[active]; if (n) n.click();
      }
    });
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.reset = () => { input.value = ''; render(); input.focus(); loadIndex().then(d => { data = d; render(); }); };
    return dlg;
  }

  /* ---------- mascot (every page) ---------- */
  function initMascot() {
    const m = el('button', 'mascot', botSVG() + '<span class="mascot__say">Press <kbd>/</kbd> to search</span>');
    m.type = 'button';
    m.setAttribute('aria-label', 'Open search and commands');
    m.addEventListener('click', openPalette);
    doc.body.appendChild(m);
    const article = $('.note-page-section:not(.static-page) .content');
    if (!article) return;
    const say = $('.mascot__say', m);
    let done = false;
    const update = () => {
      const r = article.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (innerHeight * 0.6 - r.top) / Math.max(1, r.height)));
      m.style.setProperty('--p', p.toFixed(3));
      if (p >= 0.99 && !done && r.height > innerHeight) {
        done = true; say.textContent = 'End of the line. Thanks for reading.'; m.classList.add('cheer');
        setTimeout(() => m.classList.remove('cheer'), 3200);
      }
    };
    addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ---------- factory floor (home) ---------- */
  function initFloor() {
    const floor = $('#floor'); if (!floor) return;
    const svg = $('.floor__svg', floor), paths = $$('.belt', floor), holder = $('.floor__crates', floor);
    const readK = $('.readout__k', floor), readV = $('.readout__v', floor), counter = $('.counter__n', floor);
    const pauseBtn = $('#belt-pause'), speedIn = $('#belt-speed'), dispBtn = $('#belt-dispense');
    const BASE = 46, QUIPS = ['LGTM', 'Ship it', 'Approved', 'No nits'];

    const bot = el('button', 'bot', botSVG() + '<span class="bot__say" aria-hidden="true"></span>');
    bot.type = 'button'; bot.setAttribute('aria-label', 'Review bot');
    floor.appendChild(bot);
    const botSay = $('.bot__say', bot);
    let quip = 0, sayTimer = 0;
    bot.addEventListener('click', () => {
      botSay.textContent = QUIPS[quip++ % QUIPS.length];
      botSay.classList.add('on');
      bot.classList.remove('jump'); void bot.offsetWidth; bot.classList.add('jump');
      clearTimeout(sayTimer); sayTimer = setTimeout(() => botSay.classList.remove('on'), 1500);
    });

    let crates = $$('.crate', holder);
    let len = 1, botS = 0, off = 0, v = 0, boost = 0, last = 0, visible = true;
    let paused = reduce, hold = false, touch = false;
    let count = Number(session.get('reviewed')) || 0;
    const prev = new Map();
    const showCount = () => { counter.textContent = String(count).padStart(4, '0'); };
    showCount();

    const stamp = c => {
      c.classList.add('ok'); count++; session.set('reviewed', String(count)); showCount();
      bot.classList.remove('bop'); void bot.offsetWidth; bot.classList.add('bop');
    };
    const place = () => {
      const n = crates.length;
      crates.forEach((c, i) => {
        const s = (((off + i * len / n) % len) + len) % len;
        const p = paths[0].getPointAtLength(s);
        c.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
        const before = prev.get(c);
        if (before !== undefined && before < botS && s >= botS) stamp(c);
        prev.set(c, s);
      });
      paths[1].style.strokeDashoffset = (-off).toFixed(1);
    };
    const layout = () => {
      const W = floor.clientWidth, H = floor.clientHeight, mobile = W < 700;
      const bw = mobile ? 30 : 44, m = bw / 2 + 2;
      const h = mobile ? 112 : H, x = m, y = m, w = W - 2 * m, hh = h - 2 * m;
      const r = mobile ? hh / 2 : 36;
      const d = `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + hh - r}A${r},${r} 0 0 1 ${x + w - r},${y + hh}H${x + r}A${r},${r} 0 0 1 ${x},${y + hh - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      paths.forEach(p => p.setAttribute('d', d));
      floor.style.setProperty('--bw', bw + 'px');
      len = paths[0].getTotalLength();
      const bx = W * (mobile ? 0.74 : 0.8);
      botS = bx - (x + r);
      bot.style.left = bx + 'px'; bot.style.top = (y - bw / 2) + 'px';
      prev.clear(); place();
    };
    new ResizeObserver(layout).observe(floor);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(floor);

    const select = c => {
      $$('.crate.sel', holder).forEach(n => n.classList.remove('sel'));
      if (!c) return;
      c.classList.add('sel');
      readK.textContent = c.dataset.kind; readV.textContent = c.dataset.title; readV.setAttribute('href', c.getAttribute('href'));
    };
    const wire = c => {
      c.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; });
      c.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { hold = true; select(c); } });
      c.addEventListener('pointerleave', () => { hold = false; });
      c.addEventListener('focus', () => { hold = true; select(c); });
      c.addEventListener('blur', () => { hold = false; });
      c.addEventListener('click', e => { if (touch && !c.classList.contains('sel')) { e.preventDefault(); select(c); } });
    };
    crates.forEach(wire);

    const syncPause = () => { pauseBtn.textContent = paused ? 'Start belt' : 'Pause belt'; pauseBtn.setAttribute('aria-pressed', String(paused)); };
    pauseBtn.addEventListener('click', () => { paused = !paused; syncPause(); });
    syncPause();

    dispBtn.addEventListener('click', () => loadIndex().then(data => {
      const onBelt = new Set(crates.map(c => c.getAttribute('href')));
      const pool = data.filter(d => d.k === 'Post' && !onBelt.has(d.u));
      if (!pool.length) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const extras = crates.filter(c => c.dataset.extra);
      if (crates.length >= 14 && extras.length) extras[0].remove();
      const c = el('a', 'crate crate--post pop', '<span>+</span>');
      c.href = pick.u; c.dataset.title = pick.t; c.dataset.kind = 'Post'; c.dataset.extra = '1';
      c.setAttribute('aria-label', 'Post: ' + pick.t);
      holder.appendChild(c); wire(c);
      crates = $$('.crate', holder); prev.clear(); place(); select(c);
    }));

    let lastY = scrollY;
    addEventListener('scroll', () => { boost = Math.min(900, boost + Math.abs(scrollY - lastY) * 6); lastY = scrollY; }, { passive: true });

    const tick = t => {
      const dt = Math.min(50, t - last) / 1000; last = t;
      if (visible) {
        const stopped = paused || hold;
        const target = stopped ? 0 : BASE * Number(speedIn.value) + (reduce ? 0 : boost);
        v += (target - v) * Math.min(1, dt * 7);
        boost *= 0.9;
        if (Math.abs(v) > 0.05) { off += v * dt; place(); }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(t => { last = t; tick(t); });
  }

  /* ---------- small interactions ---------- */
  function initName() {
    const h = $('.home-hero__name'); if (!h) return;
    const text = h.textContent.trim();
    h.setAttribute('aria-label', text);
    h.innerHTML = text.split(' ').map(w => `<span style="white-space:nowrap" aria-hidden="true">${[...w].map(ch => `<span>${ch}</span>`).join('')}</span>`).join(' ');
  }
  function initFilter() {
    const input = $('#post-filter'); if (!input) return;
    const rows = $$('.writing-item'), out = $('#post-filter-count');
    input.placeholder = `Filter ${rows.length} posts`;
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      rows.forEach(r => { const hit = q.every(w => r.textContent.toLowerCase().includes(w)); r.hidden = !hit; if (hit) shown++; });
      out.textContent = q.length ? `${shown} of ${rows.length} posts` : '';
    });
  }
  function initReveal() {
    const nodes = $$('.reveal');
    if (reduce || !('IntersectionObserver' in window)) return nodes.forEach(n => n.classList.add('in'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    nodes.forEach(n => io.observe(n));
  }
  function initTilt() {
    if (reduce || !matchMedia('(hover: hover)').matches) return;
    $$('.garden-card, .notelist-feed, .related-group').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 9).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - (e.clientY - r.top) / r.height) * 9).toFixed(2) + 'deg');
      });
      card.addEventListener('pointerleave', () => { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); });
    });
  }
  function initBack() {
    $$('a[data-back]').forEach(a => a.addEventListener('click', e => {
      let same = false;
      try { same = doc.referrer && new URL(doc.referrer).origin === location.origin; } catch (err) { same = false; }
      if (same && history.length > 1) { e.preventDefault(); history.back(); }
    }));
  }

  doc.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey)) {
      e.preventDefault(); openPalette();
    }
  });

  const start = () => {
    shiftLabel();
    $$('[data-shift-toggle]').forEach(b => b.addEventListener('click', () => toggleShift(b)));
    $$('[data-open-palette]').forEach(b => b.addEventListener('click', openPalette));
    initName(); initFloor(); initMascot(); initFilter(); initReveal(); initTilt(); initBack();
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
