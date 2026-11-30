/* Inference Lab site shell: Sentinel orb, command palette, theme wipe, SFX & Overclock, micro-physics. */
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
  const local = store(window.localStorage);
  const el = (tag, cls, html) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (html) n.innerHTML = html; return n; };

  let indexPromise = null;
  const loadIndex = () => indexPromise || (indexPromise = fetch('/site-index.json').then(r => r.json()).catch(() => []));

  /* ---------- futuristic phosphor sentinel probe ---------- */
  const sentinelSVG = () => `<svg class="bot__svg" viewBox="0 0 64 64" aria-hidden="true">
    <line x1="32" y1="13" x2="32" y2="5" class="bot__line"/>
    <circle cx="32" cy="4.5" r="3.5" class="bot__bulb"/>
    <rect x="8" y="13" width="48" height="39" rx="14" class="bot__head"/>
    <rect x="14" y="21" width="36" height="20" rx="8" class="bot__visor"/>
    <circle cx="24" cy="31" r="4.5" class="bot__pupil"/>
    <circle cx="40" cy="31" r="4.5" class="bot__pupil"/>
    <path d="M25 46 Q32 49.5 39 46" class="bot__mouth"/>
  </svg>`;

  let lookQueued = false, px = innerWidth / 2, py = innerHeight / 2;
  const look = () => {
    lookQueued = false;
    $$('.bot__svg').forEach(svg => {
      const r = svg.getBoundingClientRect();
      const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 140) * 3.8;
      $$('.bot__pupil', svg).forEach(p => { p.style.transform = `translate(${(dx / d * k).toFixed(1)}px, ${(dy / d * k).toFixed(1)}px)`; });
    });
  };
  doc.addEventListener('pointermove', e => {
    px = e.clientX; py = e.clientY;
    if (!lookQueued) { lookQueued = true; requestAnimationFrame(look); }
  }, { passive: true });

  /* ---------- day / night lab ---------- */
  const shiftLabel = () => {
    const dark = root.getAttribute('data-theme') === 'dark';
    $$('[data-shift-label]').forEach(n => { n.textContent = dark ? 'Night lab' : 'Day lab'; });
    $$('[data-shift-toggle]').forEach(b => b.setAttribute('aria-pressed', String(dark)));
  };
  const setShift = t => { root.setAttribute('data-theme', t); local.set('shift', t); shiftLabel(); };
  const toggleShift = origin => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    window.InferenceSynth?.tick(next === 'dark' ? 0.35 : 0.8);
    if (!doc.startViewTransition || reduce) return setShift(next);
    const r = origin && origin.getBoundingClientRect ? origin.getBoundingClientRect() : null;
    root.style.setProperty('--vx', (r ? r.left + r.width / 2 : innerWidth / 2) + 'px');
    root.style.setProperty('--vy', (r ? r.top + r.height / 2 : 0) + 'px');
    root.classList.add('shifting');
    doc.startViewTransition(() => setShift(next)).finished.finally(() => root.classList.remove('shifting'));
  };

  /* ---------- SFX toggle ---------- */
  const syncSfx = () => {
    const on = Boolean(window.InferenceSynth?.isEnabled());
    $$('[data-sfx-toggle]').forEach(b => b.setAttribute('aria-pressed', String(on)));
    $$('[data-sfx-label]').forEach(n => { n.textContent = on ? 'SFX On' : 'SFX Off'; });
  };
  const toggleSfx = () => {
    window.InferenceSynth?.toggle();
    syncSfx();
  };

  /* ---------- Overclock mode ---------- */
  let overclockOn = false;
  const setOverclock = (next) => {
    overclockOn = Boolean(next);
    root.dataset.overclock = overclockOn ? 'on' : 'off';
    const btn = $('#overclock-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(overclockOn));
      btn.classList.toggle('is-active', overclockOn);
    }
    window.InferenceSynth?.overclock(overclockOn);
    window.InferenceBus?.emit('overclock', { on: overclockOn });
  };
  const toggleOverclock = () => setOverclock(!overclockOn);

  /* ---------- command palette ---------- */
  let palette = null;
  const openPalette = () => {
    if (!palette) palette = buildPalette();
    if (!palette.open) {
      window.InferenceSynth?.tick(0.6);
      palette.showModal();
      palette.reset();
    }
  };
  function buildPalette() {
    const dlg = el('dialog', 'palette');
    dlg.setAttribute('aria-label', 'Search and commands');
    dlg.innerHTML = `<input class="palette__in" type="text" placeholder="Search posts, notes, tags, or commands" aria-label="Search" autocomplete="off" spellcheck="false">
      <ul class="palette__list" role="listbox"></ul>
      <div class="palette__foot label"><span>↑↓ move</span><span>↵ run / open</span><span>esc close</span></div>`;
    doc.body.appendChild(dlg);
    const input = $('.palette__in', dlg), list = $('.palette__list', dlg);
    let items = [], active = 0, data = [];
    const commands = () => {
      const cmds = [
        { t: root.getAttribute('data-theme') === 'dark' ? 'Switch to day lab' : 'Switch to night lab', k: 'Command', run: () => toggleShift() },
        { t: window.InferenceSynth?.isEnabled() ? 'Mute synth sound effects (SFX)' : 'Enable synth sound effects (SFX)', k: 'Command', run: () => toggleSfx() },
        { t: overclockOn ? 'Disable Overclock mode' : 'Activate Overclock mode ⚡', k: 'Command', run: () => toggleOverclock() },
        { t: 'Open a random post', k: 'Command', run: () => { const p = data.filter(d => d.k === 'Post'); if (p.length) location.href = p[Math.floor(Math.random() * p.length)].u; } }
      ];
      if ($('.sampler')) {
        cmds.unshift({ t: 'Sample next token in Inference Lab', k: 'Lab', run: () => window.InferenceBus?.emit('command-sample') });
      }
      return cmds;
    };
    const render = () => {
      const q = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const match = d => q.every(w => (d.t + ' ' + d.k + ' ' + (d.tags || []).join(' ')).toLowerCase().includes(w));
      items = q.length
        ? commands().concat(data).filter(match).slice(0, 14)
        : commands().concat(data.filter(d => d.k === 'Page'), data.filter(d => d.k === 'Post').slice(0, 5));
      active = 0;
      list.innerHTML = '';
      if (!items.length) { list.appendChild(el('li', 'palette__empty', 'Nothing matches that query.')); return; }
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

  /* ---------- Sentinel mascot (reacts to inference & reading progress) ---------- */
  function initMascot() {
    const m = el('button', 'mascot', sentinelSVG() + '<span class="mascot__say">Press <kbd>/</kbd> to search</span>');
    m.type = 'button';
    m.setAttribute('aria-label', 'Open search and commands');
    m.addEventListener('click', openPalette);
    doc.body.appendChild(m);

    const say = $('.mascot__say', m);
    let quipTimer = 0;
    const speak = (text, ms = 2400) => {
      say.textContent = text;
      m.classList.add('cheer');
      clearTimeout(quipTimer);
      quipTimer = setTimeout(() => {
        m.classList.remove('cheer');
        say.innerHTML = 'Press <kbd>/</kbd> to search';
      }, ms);
    };

    if (window.InferenceBus) {
      window.InferenceBus.on('token-sampled', d => {
        if (d.done) speak('Sequence complete. Click a chip to branch.', 2800);
        else if (d.forced) speak(`Steered → "${d.word}"`, 1800);
        else if (d.wild) speak(`High entropy! Sampled "${d.word}"`, 2000);
      });
      window.InferenceBus.on('constellation-toss', () => speak('Nice orbital velocity.', 1800));
      window.InferenceBus.on('overclock', d => speak(d.on ? 'Overclock active · 2.0x' : 'Nominal clock restored.', 2200));
      window.InferenceBus.on('sfx', d => speak(d.enabled ? 'Web Audio synth online.' : 'Synth muted.', 1800));
    }

    const article = $('.note-page-section:not(.static-page) .content');
    if (!article) return;
    let done = false;
    const update = () => {
      const r = article.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (innerHeight * 0.6 - r.top) / Math.max(1, r.height)));
      m.style.setProperty('--p', p.toFixed(3));
      if (p >= 0.99 && !done && r.height > innerHeight) {
        done = true;
        window.InferenceSynth?.cheer();
        speak('End of sequence. Thanks for reading.', 3400);
      }
    };
    addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ---------- small interactive details ---------- */
  function initName() {
    const h = $('.home-hero__name'); if (!h) return;
    const text = h.textContent.trim();
    h.setAttribute('aria-label', text);
    h.innerHTML = text.split(' ').map(w => `<span class="hero-word" aria-hidden="true">${[...w].map(ch => `<span class="hero-char">${ch}</span>`).join('')}</span>`).join(' ');
    if (reduce) return;
    $$('.hero-char', h).forEach((ch, idx) => {
      ch.addEventListener('pointerenter', () => window.InferenceSynth?.tick(0.35 + (idx % 7) * 0.08));
    });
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
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
    nodes.forEach(n => io.observe(n));
  }

  function initSpotlightAndTilt() {
    if (reduce || !matchMedia('(hover: hover)').matches) return;
    $$('.garden-card, .notelist-feed, .related-group').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        card.style.setProperty('--mx', `${x.toFixed(0)}px`);
        card.style.setProperty('--my', `${y.toFixed(0)}px`);
        card.style.setProperty('--ry', ((x / r.width - 0.5) * 8).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - y / r.height) * 8).toFixed(2) + 'deg');
      });
      card.addEventListener('pointerleave', () => {
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
      });
    });
    $$('.writing-item').forEach(row => {
      row.addEventListener('pointermove', e => {
        const r = row.getBoundingClientRect();
        row.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
      });
    });
  }

  function initBack() {
    $$('a[data-back]').forEach(a => a.addEventListener('click', e => {
      let same = false;
      try { same = doc.referrer && new URL(doc.referrer).origin === location.origin; } catch (err) { same = false; }
      if (same && history.length > 1) { e.preventDefault(); history.back(); }
    }));
  }

  /* Secret keyboard easter egg: type "overclock" anywhere outside inputs */
  let keyBuf = '';
  doc.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey)) {
      e.preventDefault(); openPalette(); return;
    }
    if (!typing && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      keyBuf = (keyBuf + e.key.toLowerCase()).slice(-9);
      if (keyBuf === 'overclock') {
        keyBuf = '';
        toggleOverclock();
      }
    }
  });

  const start = () => {
    shiftLabel();
    syncSfx();
    $$('[data-shift-toggle]').forEach(b => b.addEventListener('click', () => toggleShift(b)));
    $$('[data-sfx-toggle]').forEach(b => b.addEventListener('click', toggleSfx));
    $$('[data-open-palette]').forEach(b => b.addEventListener('click', openPalette));
    $('#overclock-btn')?.addEventListener('click', toggleOverclock);
    initName(); initMascot(); initFilter(); initReveal(); initSpotlightAndTilt(); initBack();
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
