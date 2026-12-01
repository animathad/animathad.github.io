/* Living Attention-Field background canvas: spatial lattice, cursor rays, click impulses. */
(() => {
  'use strict';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'attention-field';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let nodes = [];
  let pulses = [];
  let packets = [];
  let overclock = false;
  let rafId = 0;
  let hidden = document.hidden;

  const pointer = { x: -9999, y: -9999, active: false };

  const palette = () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (dark) {
      return {
        node: 'rgba(168, 166, 158, 0.24)',
        nodeHot: 'rgba(224, 131, 101, 0.72)',
        spectrum: ['rgba(224, 131, 101, 0.32)', 'rgba(123, 161, 189, 0.28)', 'rgba(111, 163, 126, 0.28)', 'rgba(212, 164, 89, 0.28)', 'rgba(168, 166, 158, 0.24)'],
        edge: 'rgba(250, 249, 245, ',
        ray: 'rgba(224, 131, 101, ',
        amber: 'rgba(224, 131, 101, ',
        label: 'rgba(224, 131, 101, 0.65)'
      };
    }
    return {
      node: 'rgba(20, 20, 19, 0.16)',
      nodeHot: 'rgba(217, 119, 87, 0.72)',
      spectrum: ['rgba(217, 119, 87, 0.32)', 'rgba(82, 115, 140, 0.24)', 'rgba(78, 122, 91, 0.24)', 'rgba(184, 134, 59, 0.24)', 'rgba(20, 20, 19, 0.16)'],
      edge: 'rgba(20, 20, 19, ',
      ray: 'rgba(217, 119, 87, ',
      amber: 'rgba(217, 119, 87, ',
      label: 'rgba(194, 94, 62, 0.68)'
    };
  };

  const seedNodes = () => {
    const area = width * height;
    const count = Math.max(22, Math.min(62, Math.round(area / 26000)));
    nodes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      r: 1.5 + (i % 3) * 0.65,
      energy: 0,
      phase: Math.random() * Math.PI * 2
    }));
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!nodes.length || Math.abs(nodes.length - Math.round((width * height) / 26000)) > 12) {
      seedNodes();
    }
  };

  const spawnPulse = (x, y, warm = false, strength = 1) => {
    pulses.push({ x, y, r: 8, maxR: Math.max(width, height) * (0.28 + strength * 0.14), alpha: 0.72, warm });
    nodes.forEach(n => {
      const dx = n.x - x;
      const dy = n.y - y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < 280) {
        const push = (1 - dist / 280) * 1.45 * strength;
        n.vx += (dx / dist) * push;
        n.vy += (dy / dist) * push;
        n.energy = Math.min(1, n.energy + (1 - dist / 280) * 1.1);
      }
    });
    for (let i = 0; i < (overclock ? 8 : 4); i++) {
      const target = nodes[Math.floor(Math.random() * nodes.length)];
      if (!target) continue;
      packets.push({ sx: x, sy: y, tx: target.x, ty: target.y, t: 0, speed: 0.025 + Math.random() * 0.02, warm });
    }
  };

  /* Click on open background space sends an attention wave */
  document.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (e.target.closest('a, button, input, select, textarea, dialog, .sampler, .constellation, .note-page-section')) return;
    spawnPulse(e.clientX, e.clientY, true, 1);
    window.InferenceSynth?.ripple();
  }, { passive: true });

  document.addEventListener('pointermove', e => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = e.pointerType !== 'touch';
  }, { passive: true });

  document.addEventListener('pointerleave', () => { pointer.active = false; });

  if (window.InferenceBus) {
    window.InferenceBus.on('token-sampled', data => {
      const x = data?.x ?? width * 0.72;
      const y = data?.y ?? height * 0.36;
      spawnPulse(x, y, Boolean(data?.wild), data?.wild ? 1.25 : 0.9);
    });
    window.InferenceBus.on('constellation-pulse', data => {
      spawnPulse(data?.x ?? width * 0.5, data?.y ?? height * 0.55, false, 1.15);
    });
    window.InferenceBus.on('overclock', data => {
      overclock = Boolean(data?.on);
      spawnPulse(width * 0.5, height * 0.3, overclock, 1.4);
    });
  }

  let frame = 0;
  const draw = () => {
    if (hidden) return;
    frame++;
    ctx.clearRect(0, 0, width, height);

    const p = palette();
    const speedMult = overclock ? 2.15 : 1;
    const linkDist = overclock ? 165 : 138;
    const pointerDist = overclock ? 230 : 185;

    /* Update node positions with gentle spring damping */
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.x += n.vx * speedMult;
      n.y += n.vy * speedMult;
      n.vx *= 0.992;
      n.vy *= 0.992;

      /* Keep gentle organic drift alive */
      if (Math.hypot(n.vx, n.vy) < 0.16) {
        n.vx += Math.cos(n.phase + frame * 0.008) * 0.012;
        n.vy += Math.sin(n.phase + frame * 0.008) * 0.012;
      }
      if (n.x < -20) n.x = width + 20;
      if (n.x > width + 20) n.x = -20;
      if (n.y < -20) n.y = height + 20;
      if (n.y > height + 20) n.y = -20;
      n.energy *= 0.965;
    }

    /* Draw inter-node lattice edges */
    ctx.lineWidth = 0.8;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < linkDist * linkDist) {
          const d = Math.sqrt(d2);
          const energyBoost = Math.max(a.energy, b.energy) * 0.25;
          const alpha = (1 - d / linkDist) * (overclock ? 0.19 : 0.13) + energyBoost;
          ctx.strokeStyle = `${p.edge}${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    /* Cursor attention rays + top-2 attention weight labels */
    if (pointer.active) {
      const nearby = [];
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const dx = pointer.x - n.x;
        const dy = pointer.y - n.y;
        const d = Math.hypot(dx, dy);
        if (d < pointerDist) {
          const w = 1 - d / pointerDist;
          n.vx += (dx / (d || 1)) * w * 0.018;
          n.vy += (dy / (d || 1)) * w * 0.018;
          n.energy = Math.max(n.energy, w * 0.55);
          nearby.push({ n, w });
        }
      }
      nearby.sort((a, b) => b.w - a.w);
      ctx.lineWidth = 1;
      nearby.slice(0, 6).forEach(({ n, w }, idx) => {
        ctx.strokeStyle = `${idx === 0 ? p.amber : p.ray}${(w * 0.36).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pointer.x, pointer.y);
        ctx.lineTo(n.x, n.y);
        ctx.stroke();
        if (idx < 2 && w > 0.24) {
          ctx.font = '500 9.5px "IBM Plex Mono", monospace';
          ctx.fillStyle = p.label;
          ctx.fillText(w.toFixed(2), n.x + 6, n.y - 5);
        }
      });
    }

    /* Expanding radial pulses */
    for (let i = pulses.length - 1; i >= 0; i--) {
      const ring = pulses[i];
      ring.r += overclock ? 9 : 6.2;
      ring.alpha *= 0.952;
      if (ring.alpha < 0.02 || ring.r > ring.maxR) {
        pulses.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `${ring.warm ? p.amber : p.ray}${ring.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    /* Traveling data packets */
    for (let i = packets.length - 1; i >= 0; i--) {
      const pk = packets[i];
      pk.t += pk.speed * speedMult;
      if (pk.t >= 1) {
        packets.splice(i, 1);
        continue;
      }
      const ease = 1 - Math.pow(1 - pk.t, 3);
      const x = pk.sx + (pk.tx - pk.sx) * ease;
      const y = pk.sy + (pk.ty - pk.sy) * ease;
      ctx.fillStyle = `${pk.warm ? p.amber : p.ray}${(1 - pk.t).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    /* Draw nodes */
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      ctx.fillStyle = n.energy > 0.45 ? p.nodeHot : (p.spectrum ? p.spectrum[i % p.spectrum.length] : p.node);
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r + n.energy * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    rafId = requestAnimationFrame(draw);
  };

  document.addEventListener('visibilitychange', () => {
    hidden = document.hidden;
    if (hidden) {
      cancelAnimationFrame(rafId);
    } else {
      rafId = requestAnimationFrame(draw);
    }
  });

  window.addEventListener('resize', resize, { passive: true });
  resize();
  rafId = requestAnimationFrame(draw);
})();
