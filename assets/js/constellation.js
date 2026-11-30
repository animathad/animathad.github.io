/* Interactive force-directed physics Embedding Space built from real /site-index.json entries. */
(() => {
  'use strict';

  const wrap = document.querySelector('#constellation');
  if (!wrap) return;

  const canvas = wrap.querySelector('.constellation__canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const kindEl = document.querySelector('#constellation-kind');
  const nameEl = document.querySelector('#constellation-name');
  const tagsEl = document.querySelector('#constellation-tags');
  const linkEl = document.querySelector('#constellation-link');
  const pulseBtn = document.querySelector('#constellation-pulse');
  const scatterBtn = document.querySelector('#constellation-scatter');
  const clusterBtns = [...document.querySelectorAll('.cluster-btn')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const AI_RE = /\b(ai|ml|llm|onnx|yolo|gradio|transformer|gan|facefusion|openai|chatgpt|machine-learning|artificial-intelligence|agent|factories)\b/i;
  const SYS_RE = /\b(aws|docker|go|gin|java|graalvm|opentelemetry|serverless|lambda|devops|microservices|swagger|containers|security|eclipse|systems|adobe|ci\/cd)\b/i;

  const classify = (item) => {
    const blob = `${item.t} ${(item.tags || []).join(' ')}`;
    if (item.k === 'Note' || (item.tags || []).includes('garden')) return 'garden';
    if (AI_RE.test(blob)) return 'ai';
    if (SYS_RE.test(blob) || item.u === '/projects') return 'systems';
    return 'craft';
  };

  const CLUSTER_META = {
    ai:      { label: 'AI & ML',      ax: 0.28, ay: 0.36 },
    systems: { label: 'Systems',      ax: 0.72, ay: 0.36 },
    garden:  { label: 'Garden',       ax: 0.50, ay: 0.72 },
    craft:   { label: 'Craft & Life', ax: 0.50, ay: 0.44 }
  };

  let W = 0, H = 0, dpr = 1;
  let nodes = [];
  let edges = [];
  let activeCluster = 'all';
  let hovered = null;
  let selected = null;
  let dragging = null;
  let dragStart = { x: 0, y: 0, moved: false };
  let lastPointer = { x: 0, y: 0, t: 0 };
  let visible = true;
  let rafId = 0;

  const colors = () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return dark ? {
      bg: '#141129',
      grid: 'rgba(167, 139, 250, 0.08)',
      ai: '#ff5c8a',
      systems: '#38bdf8',
      garden: '#2ee6a6',
      craft: '#ffb703',
      text: '#f8f6ff',
      muted: 'rgba(193, 186, 224, 0.32)',
      edge: 'rgba(167, 139, 250, ',
      pulse: '#ffb703'
    } : {
      bg: '#141129',
      grid: 'rgba(167, 139, 250, 0.08)',
      ai: '#ff5c8a',
      systems: '#38bdf8',
      garden: '#2ee6a6',
      craft: '#ffb703',
      text: '#f8f6ff',
      muted: 'rgba(193, 186, 224, 0.3)',
      edge: 'rgba(56, 189, 248, ',
      pulse: '#ff5c8a'
    };
  };

  const updateHud = (node) => {
    if (!node) return;
    kindEl.textContent = `${node.kind} · ${node.year || ''}`.replace(/ · $/, '');
    nameEl.textContent = node.title;
    tagsEl.textContent = node.tags.slice(0, 3).map(t => `#${t}`).join(' ');
    linkEl.href = node.url;
    linkEl.textContent = 'Open →';
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    W = Math.max(280, rect.width);
    H = Math.max(260, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const buildGraph = (data) => {
    /* Prioritize notes, pages (excluding home), AI/systems posts, and recent essays up to ~28 crisp nodes */
    const filtered = data.filter(d => d.u !== '/');
    const featured = [];
    const seen = new Set();
    const push = (item) => {
      if (seen.has(item.u)) return;
      seen.add(item.u);
      featured.push(item);
    };

    filtered.filter(d => d.k === 'Note' || d.u === '/projects').forEach(push);
    filtered.filter(d => classify(d) === 'ai').slice(0, 8).forEach(push);
    filtered.filter(d => classify(d) === 'systems').slice(0, 8).forEach(push);
    filtered.filter(d => classify(d) === 'craft').slice(0, 8).forEach(push);

    nodes = featured.slice(0, 28).map((item, idx) => {
      const cluster = classify(item);
      const anchor = CLUSTER_META[cluster];
      const angle = (idx / Math.max(1, featured.length)) * Math.PI * 2;
      const spread = 60 + (idx % 4) * 26;
      const isLandmark = item.k === 'Note' || item.u === '/projects' || idx < 6;
      return {
        id: idx,
        title: item.t,
        short: item.t.length > 26 ? item.t.slice(0, 24).trim() + '…' : item.t,
        url: item.u,
        kind: item.k,
        year: item.y || '',
        tags: Array.isArray(item.tags) ? item.tags : [],
        cluster,
        landmark: isLandmark,
        r: isLandmark ? 8.5 : 5.8,
        x: W * anchor.ax + Math.cos(angle) * spread,
        y: H * anchor.ay + Math.sin(angle) * spread,
        vx: (Math.random() - 0.5) * 1.2,
        vy: (Math.random() - 0.5) * 1.2,
        glow: 0
      };
    });

    /* Build semantic edges by shared tags or same cluster */
    edges = [];
    for (let i = 0; i < nodes.length; i++) {
      let deg = 0;
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const sharedTag = a.tags.some(t => b.tags.includes(t));
        const sameCluster = a.cluster === b.cluster;
        if (sharedTag || (sameCluster && deg < 2 && ((i + j) % 3 === 0))) {
          edges.push({ a, b, strength: sharedTag ? 1 : 0.55, signal: 0 });
          deg++;
          if (deg >= 3) break;
        }
      }
    }

    if (nodes.length) {
      selected = nodes[0];
      updateHud(selected);
    }
  };

  const firePulse = (originNode) => {
    const startNode = originNode || selected || nodes[Math.floor(Math.random() * nodes.length)];
    if (!startNode) return;
    startNode.glow = 1.2;
    const visited = new Set([startNode.id]);
    let frontier = [startNode];
    let hop = 0;

    const step = () => {
      const next = [];
      frontier.forEach(curr => {
        edges.forEach(e => {
          const other = e.a === curr ? e.b : e.b === curr ? e.a : null;
          if (!other) return;
          if (!visited.has(other.id)) {
            visited.add(other.id);
            e.signal = 1;
            other.glow = 1;
            const dx = other.x - curr.x, dy = other.y - curr.y, d = Math.hypot(dx, dy) || 1;
            other.vx += (dx / d) * 2.2;
            other.vy += (dy / d) * 2.2;
            next.push(other);
          }
        });
      });
      if (next.length) {
        window.InferenceSynth?.ping(hop++);
        frontier = next;
        setTimeout(step, 120);
      }
    };
    window.InferenceSynth?.ping(0);
    step();

    const rect = canvas.getBoundingClientRect();
    window.InferenceBus?.emit('constellation-pulse', {
      title: startNode.title,
      x: rect.left + startNode.x,
      y: rect.top + startNode.y
    });
  };

  const scatter = () => {
    const cx = W / 2, cy = H / 2;
    nodes.forEach((n, i) => {
      const angle = (i / Math.max(1, nodes.length)) * Math.PI * 2 + Math.random() * 0.4;
      const force = 7 + Math.random() * 6;
      n.vx = Math.cos(angle) * force;
      n.vy = Math.sin(angle) * force;
      n.glow = 0.85;
    });
    window.InferenceSynth?.ripple();
    window.InferenceBus?.emit('constellation-toss', { count: nodes.length });
    const rect = canvas.getBoundingClientRect();
    window.InferenceBus?.emit('constellation-pulse', { x: rect.left + cx, y: rect.top + cy });
  };

  const hitTest = (x, y) => {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (Math.hypot(n.x - x, n.y - y) <= n.r + 10) return n;
    }
    return null;
  };

  const getLocalPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  canvas.addEventListener('pointerdown', e => {
    const pos = getLocalPos(e);
    const hit = hitTest(pos.x, pos.y);
    if (!hit) return;
    dragging = hit;
    selected = hit;
    updateHud(hit);
    dragStart = { x: pos.x, y: pos.y, moved: false };
    lastPointer = { x: pos.x, y: pos.y, t: performance.now() };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    hit.glow = 1;
    window.InferenceSynth?.tick(0.75);
  });

  canvas.addEventListener('pointermove', e => {
    const pos = getLocalPos(e);
    if (dragging) {
      const now = performance.now();
      const dt = Math.max(8, now - lastPointer.t);
      const dx = pos.x - lastPointer.x;
      const dy = pos.y - lastPointer.y;
      if (Math.hypot(pos.x - dragStart.x, pos.y - dragStart.y) > 4) dragStart.moved = true;
      dragging.x = Math.max(18, Math.min(W - 18, pos.x));
      dragging.y = Math.max(18, Math.min(H - 18, pos.y));
      dragging.vx = (dx / dt) * 14;
      dragging.vy = (dy / dt) * 14;
      lastPointer = { x: pos.x, y: pos.y, t: now };
      return;
    }
    const hit = hitTest(pos.x, pos.y);
    if (hit !== hovered) {
      hovered = hit;
      canvas.style.cursor = hit ? 'grab' : 'default';
      if (hit) {
        updateHud(hit);
        hit.glow = Math.max(hit.glow, 0.7);
      }
    }
  });

  const endDrag = () => {
    if (!dragging) return;
    const speed = Math.hypot(dragging.vx, dragging.vy);
    if (dragStart.moved && speed > 5) {
      window.InferenceBus?.emit('constellation-toss', { title: dragging.title, speed });
      window.InferenceSynth?.ping(Math.round(speed));
    } else if (!dragStart.moved) {
      firePulse(dragging);
    }
    dragging = null;
    canvas.style.cursor = hovered ? 'grab' : 'default';
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('dblclick', e => {
    const pos = getLocalPos(e);
    const hit = hitTest(pos.x, pos.y);
    if (hit && hit.url) window.location.href = hit.url;
  });

  clusterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      activeCluster = btn.dataset.cluster;
      clusterBtns.forEach(b => b.classList.toggle('is-active', b === btn));
      nodes.forEach(n => {
        if (activeCluster === 'all' || n.cluster === activeCluster) {
          n.glow = 0.9;
        }
      });
      window.InferenceSynth?.tick(0.55);
    });
  });

  pulseBtn?.addEventListener('click', () => firePulse(selected));
  scatterBtn?.addEventListener('click', scatter);

  const stepPhysics = () => {
    const pad = 26;
    /* Repulsion between nodes */
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy + 25;
        const force = 520 / d2;
        const d = Math.sqrt(d2);
        const fx = (dx / d) * force;
        const fy = (dy / d) * force;
        if (a !== dragging) { a.vx += fx; a.vy += fy; }
        if (b !== dragging) { b.vx -= fx; b.vy -= fy; }
      }
    }

    /* Spring attraction along semantic edges */
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const dx = e.b.x - e.a.x;
      const dy = e.b.y - e.a.y;
      const d = Math.hypot(dx, dy) || 1;
      const rest = 84;
      const pull = (d - rest) * 0.0045 * e.strength;
      const fx = (dx / d) * pull;
      const fy = (dy / d) * pull;
      if (e.a !== dragging) { e.a.vx += fx; e.a.vy += fy; }
      if (e.b !== dragging) { e.b.vx -= fx; e.b.vy -= fy; }
      e.signal *= 0.93;
    }

    /* Cluster gravity & viewport boundary bounce */
    const overclock = document.documentElement.dataset.overclock === 'on';
    const damping = overclock ? 0.94 : 0.90;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n !== dragging) {
        const matches = activeCluster === 'all' || n.cluster === activeCluster;
        const anchor = CLUSTER_META[n.cluster];
        const tx = matches && activeCluster !== 'all' ? W * 0.5 : W * anchor.ax;
        const ty = matches && activeCluster !== 'all' ? H * 0.5 : H * anchor.ay;
        const gravity = matches ? 0.009 : 0.0025;
        n.vx += (tx - n.x) * gravity;
        n.vy += (ty - n.y) * gravity;

        /* Push unmatched nodes softly toward edges when filtering */
        if (!matches) {
          const dx = n.x - W * 0.5;
          const dy = n.y - H * 0.5;
          const d = Math.hypot(dx, dy) || 1;
          if (d < Math.min(W, H) * 0.36) {
            n.vx += (dx / d) * 0.45;
            n.vy += (dy / d) * 0.45;
          }
        }

        n.vx *= damping;
        n.vy *= damping;
        n.x += n.vx;
        n.y += n.vy;

        if (n.x < pad) { n.x = pad; n.vx *= -0.65; }
        if (n.x > W - pad) { n.x = W - pad; n.vx *= -0.65; }
        if (n.y < pad) { n.y = pad; n.vy *= -0.65; }
        if (n.y > H - pad) { n.y = H - pad; n.vy *= -0.65; }
      }
      n.glow *= 0.95;
    }
  };

  const render = () => {
    if (!visible || document.hidden) {
      rafId = 0;
      return;
    }
    if (!reduce) stepPhysics();

    const c = colors();
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, W, H);

    /* Subtle instrument grid */
    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 1;
    const step = 36;
    ctx.beginPath();
    for (let x = step; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = step; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    const focus = hovered || selected;

    /* Draw edges */
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const linked = focus && (e.a === focus || e.b === focus);
      const dimmed = activeCluster !== 'all' && e.a.cluster !== activeCluster && e.b.cluster !== activeCluster;
      const alpha = e.signal > 0.05
        ? 0.25 + e.signal * 0.7
        : linked ? 0.55 : dimmed ? 0.06 : 0.17;
      ctx.strokeStyle = e.signal > 0.12 ? c.pulse : `${c.edge}${alpha.toFixed(2)})`;
      ctx.lineWidth = linked || e.signal > 0.12 ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(e.a.x, e.a.y);
      ctx.lineTo(e.b.x, e.b.y);
      ctx.stroke();
    }

    /* Draw nodes & labels */
    ctx.font = '500 10px "Martian Mono", monospace';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const matches = activeCluster === 'all' || n.cluster === activeCluster;
      const isFocus = n === hovered || n === selected;
      const fill = matches ? c[n.cluster] : c.muted;

      if (n.glow > 0.08 || isFocus) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r + 7 + n.glow * 5, 0, Math.PI * 2);
        ctx.fillStyle = isFocus ? 'rgba(255, 188, 131, 0.2)' : 'rgba(154, 244, 202, 0.16)';
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r + (isFocus ? 2.5 : 0), 0, Math.PI * 2);
      ctx.fillStyle = isFocus ? c.pulse : fill;
      ctx.fill();

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#101c20';
      ctx.stroke();

      if (isFocus || (matches && n.landmark && W > 520)) {
        ctx.fillStyle = isFocus ? '#ffbc83' : 'rgba(237, 245, 242, 0.82)';
        const lx = n.x + n.r + 7;
        const alignRight = lx > W - 150;
        ctx.textAlign = alignRight ? 'right' : 'left';
        ctx.fillText(n.short, alignRight ? n.x - n.r - 7 : lx, n.y);
      }
    }

    rafId = requestAnimationFrame(render);
  };

  const startLoop = () => {
    if (!rafId && visible && !document.hidden) rafId = requestAnimationFrame(render);
  };

  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) startLoop();
  }, { rootMargin: '80px' }).observe(wrap);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) startLoop();
  });

  window.addEventListener('resize', resize, { passive: true });
  resize();

  fetch('/site-index.json')
    .then(r => r.json())
    .then(data => {
      buildGraph(data);
      /* Warm-start physics so layout settles immediately even on reduced motion */
      for (let k = 0; k < 70; k++) stepPhysics();
      startLoop();
    })
    .catch(() => {
      nameEl.textContent = 'Graph index unavailable — use Blog or Garden above to explore.';
    });
})();
