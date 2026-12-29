/* ============================================================
   EXPERIENCE LAYER
   1. Boot sequence: "Fire up the clock" -> 4-sided glowing copper CPU traces -> name
   2. Page-wide cursor light (background bloom + ambient sheen + ring/dot + cards)
   3. "Leave a mark" wafer wall (notes + smooth doodle pad, local or Firestore)
   4. Kinetic vertical slot-roll ending line
   ============================================================ */
(function () {
  'use strict';

  const root = document.documentElement;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.__bootReady = true;

  /* ============================================================
     1. BOOT SEQUENCE ("Fire up the clock")
     ============================================================ */
  const boot = document.getElementById('boot');
  let resetBoot = null;

  (function bootSequence() {
    if (!boot) return;

    const canvas = document.getElementById('boot-canvas');
    const ctx = canvas.getContext('2d');
    const trigger = document.getElementById('boot-trigger');
    const skipBtn = document.getElementById('boot-skip');
    const nameLine = document.getElementById('boot-name-line');

    // Split name into word groups -> letters so mobile wraps cleanly between words, never mid-word
    const fullName = nameLine.textContent.trim();
    nameLine.textContent = '';
    const letters = [];
    const words = fullName.split(/\s+/);
    words.forEach((word, wi) => {
      const wSpan = document.createElement('span');
      wSpan.className = 'boot-word';
      for (const c of word) {
        const s = document.createElement('span');
        s.className = 'ch';
        s.textContent = c;
        letters.push(s);
        wSpan.appendChild(s);
      }
      nameLine.appendChild(wSpan);
      if (wi < words.length - 1) {
        const sp = document.createElement('span');
        sp.className = 'sp';
        sp.textContent = ' ';
        nameLine.appendChild(sp);
      }
    });

    let W = 0, H = 0, DPR = 1;
    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.floor(W * DPR); canvas.height = Math.floor(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();

    /* ---------- 8-direction copper trace router from all 4 sides ---------- */
    const CELL = 10;
    const DIRS = [[1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1]]; // E NE N NW W SW S SE
    let cols, rows, occ, diag, traces, die, dieCenter;

    const key = (x, y) => y * cols + x;
    const inGrid = (x, y) => x >= -2 && y >= -2 && x < cols + 2 && y < rows + 2;
    const isOcc = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && occ[key(x, y)];
    const setOcc = (x, y) => { if (x >= 0 && y >= 0 && x < cols && y < rows) occ[key(x, y)] = 1; };

    function canMove(x, y, d) {
      const [dx, dy] = DIRS[d];
      const nx = x + dx, ny = y + dy;
      if (isOcc(nx, ny)) return false;
      if (dx && dy) {
        const a = Math.min(x, nx), b = Math.min(y, ny);
        const crossing = (dx === dy) ? `${a},${b},/` : `${a},${b},\\`;
        if (diag.has(crossing)) return false;
      }
      return true;
    }
    function markDiag(x, y, d) {
      const [dx, dy] = DIRS[d];
      if (!(dx && dy)) return;
      const nx = x + dx, ny = y + dy;
      const a = Math.min(x, nx), b = Math.min(y, ny);
      diag.add((dx === dy) ? `${a},${b},\\` : `${a},${b},/`);
    }
    const dirDelta = (a, b) => { const d = Math.abs(a - b) % 8; return d > 4 ? 8 - d : d; };

    function buildCircuit() {
      cols = Math.ceil(W / CELL); rows = Math.ceil(H / CELL);
      occ = new Uint8Array(cols * rows);
      diag = new Set();
      traces = [];

      const r = trigger.getBoundingClientRect();
      const padX = 14, padY = 20;
      const x0 = Math.floor((r.left - padX) / CELL), x1 = Math.ceil((r.right + padX) / CELL);
      const y0 = Math.floor((r.top - padY) / CELL), y1 = Math.ceil((r.bottom + padY) / CELL);
      die = { x0, y0, x1, y1 };
      dieCenter = [((x0 + x1 + 1) * CELL) / 2, ((y0 + y1 + 1) * CELL) / 2];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setOcc(x, y);

      // Pins on ALL 4 sides of the die. Left & right use denser 1-cell pitch & wider range
      // so the horizontal flanks flood as richly as top and bottom.
      const heads = [];
      const addPin = (x, y, d, normal, range, straight) =>
        heads.push({ x, y, d, normal, range, pts: [[x, y, 0]], born: 0, straight, lastDir: -1 });

      for (let x = x0 + 1; x < x1; x += 2) {
        addPin(x, y0 - 1, 2, 2, 1, 2); // North
        addPin(x, y1 + 1, 6, 6, 1, 2); // South
      }
      for (let y = y0; y <= y1; y += 1) {
        addPin(x0 - 1, y, 4, 4, 2, 3); // West
        addPin(x1 + 1, y, 0, 0, 2, 3); // East
      }
      // Corner diagonal bus traces to immediately carry signal into all 4 quadrants
      addPin(x0 - 1, y0 - 1, 3, 3, 1, 3);
      addPin(x1 + 1, y0 - 1, 1, 1, 1, 3);
      addPin(x0 - 1, y1 + 1, 5, 5, 1, 3);
      addPin(x1 + 1, y1 + 1, 7, 7, 1, 3);

      heads.forEach((h) => setOcc(h.x, h.y));

      const MAX_TRACES = 1150;
      let active = heads.slice();
      traces.push(...heads);
      let step = 0;

      while (active.length && step < 420) {
        step++;
        const next = [];
        for (let i = active.length - 1; i > 0; i--) {
          const j = (Math.random() * (i + 1)) | 0;
          [active[i], active[j]] = [active[j], active[i]];
        }
        for (const h of active) {
          let d = h.d;
          if (h.straight > 0) { h.straight--; }
          else if (Math.random() < 0.14) {
            const nd = (d + (Math.random() < 0.5 ? 1 : 7)) % 8;
            if (dirDelta(nd, h.normal) <= h.range) d = nd;
          }
          const options = [d, (d + 1) % 8, (d + 7) % 8].filter((o) => dirDelta(o, h.normal) <= h.range);
          let moved = false;
          for (const o of options) {
            if (canMove(h.x, h.y, o)) {
              markDiag(h.x, h.y, o);
              h.x += DIRS[o][0]; h.y += DIRS[o][1]; h.d = o;
              setOcc(h.x, h.y);
              if (h.lastDir === o && h.pts.length > 1) {
                const last = h.pts[h.pts.length - 1];
                last[0] = h.x; last[1] = h.y; last[2] = step;
              } else {
                h.pts.push([h.x, h.y, step]);
              }
              h.lastDir = o;
              moved = true;
              break;
            }
          }
          if (!moved) { h.end = 'via'; h.died = step; continue; }
          if (!inGrid(h.x, h.y)) { h.end = 'edge'; h.died = step; continue; }
          if (step > 20 && Math.random() < 0.0055) { h.end = 'via'; h.died = step; continue; }
          next.push(h);

          // Fork a child trace at 45 degrees so the screen fills densely with copper traces
          const isHorizontal = h.normal === 0 || h.normal === 4;
          const branchProb = isHorizontal ? 0.105 : 0.072;
          if (traces.length < MAX_TRACES && step > 3 && Math.random() < branchProb) {
            const bd = (h.d + (Math.random() < 0.5 ? 1 : 7)) % 8;
            if (dirDelta(bd, h.normal) <= 2 && canMove(h.x, h.y, bd)) {
              const b = { x: h.x, y: h.y, d: bd, normal: h.normal, range: 2, pts: [[h.x, h.y, step]], born: step, straight: 1, lastDir: -1 };
              traces.push(b); next.push(b);
            }
          }
        }
        active = next;
      }

      for (const t of traces) {
        t.px = t.pts.map(([x, y]) => [x * CELL + CELL / 2, y * CELL + CELL / 2]);
        t.st = t.pts.map((p) => p[2]);
        t.lastStep = t.st[t.st.length - 1];
        let L = 0; t.cum = [0];
        for (let i = 1; i < t.px.length; i++) {
          L += Math.hypot(t.px[i][0] - t.px[i - 1][0], t.px[i][1] - t.px[i - 1][1]);
          t.cum.push(L);
        }
        t.len = L;
        t.baked = false;
      }
      traces = traces.filter((t) => t.len > 0);
    }

    /* ---------- Offscreen bake + glow sprite ---------- */
    const bake = document.createElement('canvas');
    const bctx = bake.getContext('2d');
    function sizeBake() {
      bake.width = canvas.width; bake.height = canvas.height;
      bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      bctx.clearRect(0, 0, W, H);
    }

    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 56;
    (function () {
      const s = sprite.getContext('2d');
      const g = s.createRadialGradient(28, 28, 0, 28, 28, 28);
      g.addColorStop(0, 'rgba(255,255,244,1)');
      g.addColorStop(0.16, 'rgba(255,204,124,0.95)');
      g.addColorStop(0.42, 'rgba(255,118,26,0.42)');
      g.addColorStop(1, 'rgba(255,86,8,0)');
      s.fillStyle = g; s.fillRect(0, 0, 56, 56);
    })();

    function pointAt(t, dist) {
      if (dist >= t.len) return t.px[t.px.length - 1];
      let i = 1;
      while (i < t.cum.length && t.cum[i] < dist) i++;
      const a = t.px[i - 1], b = t.px[i];
      const f = (dist - t.cum[i - 1]) / (t.cum[i] - t.cum[i - 1] || 1);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    function headAtStep(t, s) {
      let i = 1;
      while (i < t.st.length && t.st[i] < s) i++;
      if (i >= t.st.length) return t.px[t.px.length - 1];
      const a = t.px[i - 1], b = t.px[i];
      const f = (s - t.st[i - 1]) / (t.st[i] - t.st[i - 1] || 1);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    function strokePartial(c, t, dist) {
      c.beginPath();
      c.moveTo(t.px[0][0], t.px[0][1]);
      for (let i = 1; i < t.px.length; i++) {
        if (t.cum[i] <= dist) c.lineTo(t.px[i][0], t.px[i][1]);
        else { const p = pointAt(t, dist); c.lineTo(p[0], p[1]); break; }
      }
    }
    function strokeToStep(c, t, s) {
      c.beginPath();
      c.moveTo(t.px[0][0], t.px[0][1]);
      for (let i = 1; i < t.px.length; i++) {
        if (t.st[i] <= s) c.lineTo(t.px[i][0], t.px[i][1]);
        else { const p = headAtStep(t, s); c.lineTo(p[0], p[1]); break; }
      }
    }
    function drawTrace(c, t, dist) {
      strokePartial(c, t, dist);
      c.strokeStyle = 'rgba(255, 96, 12, 0.12)'; c.lineWidth = 6.5; c.stroke();
      c.strokeStyle = 'rgba(255, 132, 42, 0.78)'; c.lineWidth = 1.45; c.stroke();
    }
    function drawTraceStep(c, t, s) {
      strokeToStep(c, t, s);
      c.strokeStyle = 'rgba(255, 96, 12, 0.12)'; c.lineWidth = 6.5; c.stroke();
      c.strokeStyle = 'rgba(255, 132, 42, 0.78)'; c.lineWidth = 1.45; c.stroke();
    }
    function drawEndCap(c, t) {
      const p = t.px[t.px.length - 1];
      if (t.end === 'via') {
        c.beginPath(); c.arc(p[0], p[1], 3.1, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255, 156, 76, 0.85)'; c.lineWidth = 1.2; c.stroke();
        c.fillStyle = 'rgba(0,0,0,0.92)'; c.fill();
      }
      const s = t.px[0];
      if (t.born === 0) {
        c.fillStyle = 'rgba(255, 174, 104, 0.92)';
        c.fillRect(s[0] - 1.5, s[1] - 1.5, 3, 3);
      }
    }
    function drawDie(c, p, fadeOut) {
      if (!die) return;
      const x = die.x0 * CELL + 2, y = die.y0 * CELL + 2;
      const w = (die.x1 - die.x0 + 1) * CELL - 4, h = (die.y1 - die.y0 + 1) * CELL - 4;
      const per = 2 * (w + h);
      const alpha = Math.max(0, 1 - fadeOut);
      if (alpha <= 0.01) return;
      c.save();
      c.globalAlpha = alpha;
      const g = c.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, `rgba(48, 22, 8, ${0.9 * p})`);
      g.addColorStop(1, `rgba(18, 9, 4, ${0.9 * p})`);
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
      c.setLineDash([per * p, per]);
      c.strokeStyle = 'rgba(255, 148, 66, 0.98)';
      c.lineWidth = 1.3;
      c.shadowColor = 'rgba(255, 112, 20, 0.95)'; c.shadowBlur = 16;
      c.strokeRect(x, y, w, h);
      c.restore();
    }

    let running = false, finished = false, t0 = 0, packets = [], lastPacket = 0;
    let namedAt = 0, nameStarted = false, timers = [];
    const STEP_MS = 16;
    const DIE_MS = 340;

    function clearTimers() { timers.forEach(clearTimeout); timers = []; }

    function finish(fast) {
      if (finished) return;
      finished = true;
      clearTimers();
      try { sessionStorage.setItem('aks-booted', '1'); } catch (_) {}
      boot.classList.add('leaving');
      setTimeout(() => {
        boot.classList.add('gone');
        root.classList.remove('booting');
        running = false;
        window.dispatchEvent(new Event('boot:done'));
      }, fast ? 420 : 950);
    }

    function frame(now) {
      if (!running) return;
      const t = Math.max(0, now - t0);
      ctx.clearRect(0, 0, W, H);

      // Clock-edge shockwave pulse expanding outward on ignition
      if (t > 0 && t < 950 && dieCenter) {
        const k = t / 950;
        const eased = 1 - Math.pow(1 - k, 3);
        const rad = eased * Math.hypot(W, H) * 0.58;
        ctx.save();
        ctx.beginPath();
        ctx.arc(dieCenter[0], dieCenter[1], rad, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 138, 52, ${(1 - k) * 0.34})`;
        ctx.lineWidth = 2.2 * (1 - k * 0.6);
        ctx.stroke();
        ctx.restore();
      }

      const dieFade = nameStarted ? Math.min(1, (t - DIE_MS - 980) / 500) : 0;
      drawDie(ctx, Math.min(1, t / DIE_MS), dieFade);

      const gt = t - DIE_MS;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(bake, 0, 0, W, H);

      if (gt > 0) {
        const sNow = gt / STEP_MS;
        for (const tr of traces) {
          if (tr.baked) continue;
          if (sNow < tr.born) continue;
          if (sNow >= tr.lastStep) {
            drawTrace(bctx, tr, tr.len);
            bctx.globalCompositeOperation = 'source-over';
            drawEndCap(bctx, tr);
            bctx.globalCompositeOperation = 'lighter';
            tr.baked = true;
            continue;
          }
          drawTraceStep(ctx, tr, sNow);
          const p = headAtStep(tr, sNow);
          ctx.drawImage(sprite, p[0] - 11, p[1] - 11, 22, 22);
        }
      }

      // Luminous data pulses streaming outward from the CPU along completed copper traces
      if (gt > 260 && now - lastPacket > 22) {
        lastPacket = now;
        const done = traces.filter((x) => x.baked && x.len > 70);
        for (let k = 0; k < 4 && done.length; k++) {
          packets.push({ tr: done[(Math.random() * done.length) | 0], d: 0, v: 0.62 + Math.random() * 0.55 });
        }
      }
      for (let i = packets.length - 1; i >= 0; i--) {
        const pk = packets[i];
        pk.d += pk.v * 16;
        if (pk.d > pk.tr.len) { packets.splice(i, 1); continue; }
        for (let k = 0; k < 4; k++) {
          const p = pointAt(pk.tr, Math.max(0, pk.d - k * 7));
          const sz = 16 - k * 3.2;
          ctx.globalAlpha = 1 - k * 0.22;
          ctx.drawImage(sprite, p[0] - sz / 2, p[1] - sz / 2, sz, sz);
        }
        ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = 'source-over';

      // Once orange traces flood the screen, reveal ADARSH KUMAR SINGH over a soft central dark well
      if (!nameStarted && gt > 980) {
        nameStarted = true;
        boot.classList.add('naming');
        letters.forEach((el, i) => timers.push(setTimeout(() => el.classList.add('on'), 90 + i * 52)));
        namedAt = now + 90 + letters.length * 52;
        timers.push(setTimeout(() => boot.classList.add('named'), 90 + letters.length * 52));
      }
      if (nameStarted) {
        const k = Math.min(1, (t - DIE_MS - 980) / 680);
        const rad = Math.max(W, H) * 0.44;
        const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, rad);
        g.addColorStop(0, `rgba(0,0,0,${0.84 * k})`);
        g.addColorStop(0.55, `rgba(0,0,0,${0.56 * k})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      if (nameStarted && now > namedAt + 1450 && !finished) finish(false);

      requestAnimationFrame(frame);
    }

    function powerOn() {
      if (boot.classList.contains('powered')) {
        if (nameStarted) finish(true);
        return;
      }
      boot.classList.add('powered');
      resize(); sizeBake();
      buildCircuit();
      packets = []; lastPacket = 0; nameStarted = false; finished = false;
      running = true;
      t0 = performance.now();
      requestAnimationFrame(frame);
    }

    resetBoot = function () {
      clearTimers();
      running = false; finished = false; nameStarted = false; packets = [];
      letters.forEach((el) => el.classList.remove('on'));
      boot.classList.remove('powered', 'naming', 'named', 'leaving', 'gone');
      root.classList.add('booting');
      resize(); sizeBake();
      ctx.clearRect(0, 0, W, H);
    };

    skipBtn.addEventListener('click', (e) => { e.stopPropagation(); finish(true); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && root.classList.contains('booting')) finish(true);
    });
    trigger.addEventListener('click', powerOn);
    boot.addEventListener('click', (e) => { if (e.target === boot || e.target === canvas) powerOn(); });
    window.addEventListener('resize', () => { if (!running && root.classList.contains('booting')) resize(); });

    if (!root.classList.contains('booting')) {
      boot.classList.add('gone');
    }

    // Footer "Fire up the clock" replay button
    const replayBtn = document.getElementById('replay-intro');
    replayBtn?.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'auto' });
      resetBoot();
    });
  })();

  /* ============================================================
     2. PAGE-WIDE CURSOR LIGHT (works across whole viewport + cards)
     ============================================================ */
  (function cursorLight() {
    if (prefersReduced || !window.matchMedia('(pointer: fine)').matches) return;
    const glow = document.getElementById('cursor-glow');
    const sheen = document.getElementById('cursor-sheen');
    const dot = document.getElementById('cursor-dot');
    const ring = document.getElementById('cursor-ring');
    if (!glow || !ring) return;

    let tx = innerWidth / 2, ty = innerHeight / 2;
    let gx = tx, gy = ty, rx = tx, ry = ty;
    let raf = 0;
    const HOVER_SEL = 'a, button, [role="tab"], input, textarea, select, label, summary, .project-card, .mark, .mark-ghost';

    const visibleCards = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? visibleCards.add(en.target) : visibleCards.delete(en.target)));
    }, { rootMargin: '160px' });
    const observeCards = () => document.querySelectorAll('.surface-card, .liquid-glass, .mark').forEach((c) => {
      if (!c.dataset.lightBound) { c.dataset.lightBound = '1'; io.observe(c); }
    });
    observeCards();
    new MutationObserver(observeCards).observe(document.body, { childList: true, subtree: true });

    function tick() {
      gx += (tx - gx) * 0.14; gy += (ty - gy) * 0.14;
      rx += (tx - rx) * 0.28; ry += (ty - ry) * 0.28;

      glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
      if (sheen) sheen.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
      if (dot) dot.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;

      visibleCards.forEach((c) => {
        const r = c.getBoundingClientRect();
        const lx = gx - r.left, ly = gy - r.top;
        c.style.setProperty('--gx', `${lx.toFixed(0)}px`);
        c.style.setProperty('--gy', `${ly.toFixed(0)}px`);
        if (c.classList.contains('glass-interactive')) {
          c.style.setProperty('--mx', `${((lx / r.width) * 100).toFixed(1)}%`);
          c.style.setProperty('--my', `${((ly / r.height) * 100).toFixed(1)}%`);
        }
      });

      if (Math.abs(tx - gx) + Math.abs(ty - gy) + Math.abs(tx - rx) + Math.abs(ty - ry) > 0.35) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      root.classList.add('cursor-on');
      root.classList.toggle('cursor-hover', !!(e.target.closest && e.target.closest(HOVER_SEL)));
      kick();
    }, { passive: true });
    window.addEventListener('scroll', kick, { passive: true });
    document.addEventListener('pointerleave', () => root.classList.remove('cursor-on'));
    document.documentElement.addEventListener('mouseleave', () => root.classList.remove('cursor-on'));
    window.addEventListener('pointerdown', () => root.classList.add('cursor-down'));
    window.addEventListener('pointerup', () => root.classList.remove('cursor-down'));
  })();

  /* ============================================================
     3. LEAVE A MARK: WAFER WALL (Firebase Auth + Firestore)
     Connected to portfolio-wafer-db via wafer-firebase.js.
     Publicly readable without login; Google Sign-In on pin.
     ============================================================ */
  (function wall() {
    const grid = document.getElementById('wall-grid');
    if (!grid) return;
    const dlg = document.getElementById('mark-dialog');
    const form = document.getElementById('mark-form');
    const openBtn = document.getElementById('wall-open-btn');
    const nameIn = document.getElementById('mark-name');
    const noteIn = document.getElementById('mark-note');
    const noteCount = document.getElementById('mark-note-count');
    const errEl = document.getElementById('mark-error');
    const submitBtn = document.getElementById('mark-submit');
    const authText = document.getElementById('mark-auth-text');
    const authBtn = document.getElementById('mark-auth-btn');
    const countEl = document.getElementById('wall-count');
    const latestEl = document.getElementById('wall-latest');
    const modeEl = document.getElementById('wall-mode');
    const pad = document.getElementById('mark-pad');
    const pctx = pad.getContext('2d');

    /* Two authentic hand-drawn hardware doodles by Adarsh so the wall looks alive immediately */
    function makeDoodle(drawFn) {
      const c = document.createElement('canvas');
      c.width = 560; c.height = 340;
      const g = c.getContext('2d');
      g.fillStyle = '#fbfaf7';
      g.fillRect(0, 0, 560, 340);
      g.lineCap = 'round'; g.lineJoin = 'round';
      drawFn(g);
      return c.toDataURL('image/png');
    }

    const DOODLE_DFF = makeDoodle((g) => {
      g.strokeStyle = '#18181c'; g.lineWidth = 4.2;
      g.beginPath();
      g.moveTo(192, 66); g.lineTo(366, 62); g.lineTo(368, 256); g.lineTo(188, 260); g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(108, 114); g.lineTo(190, 114);
      g.moveTo(108, 214); g.lineTo(190, 214);
      g.moveTo(368, 114); g.lineTo(454, 114);
      g.moveTo(368, 214); g.lineTo(454, 214);
      g.stroke();
      g.strokeStyle = '#e8590c'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(190, 198); g.lineTo(222, 214); g.lineTo(190, 230); g.stroke();
      g.fillStyle = '#18181c'; g.font = '600 32px "IBM Plex Mono", monospace';
      g.fillText('D', 208, 126);
      g.fillText('Q', 324, 126);
      g.fillText('Q̅', 322, 226);
      g.fillStyle = '#e8590c'; g.font = '600 22px "IBM Plex Mono", monospace';
      g.fillText('@(posedge clk)', 176, 306);
      g.beginPath(); g.moveTo(64, 228); g.lineTo(82, 228); g.lineTo(82, 194); g.lineTo(100, 194); g.stroke();
    });

    const DOODLE_CHIP = makeDoodle((g) => {
      g.strokeStyle = '#e8590c'; g.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const p = 212 + i * 44;
        g.beginPath(); g.moveTo(p, 58); g.lineTo(p, 96); g.stroke();
        g.beginPath(); g.moveTo(p, 230); g.lineTo(p, 268); g.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const p = 128 + i * 38;
        g.beginPath(); g.moveTo(144, p); g.lineTo(184, p); g.stroke();
        g.beginPath(); g.moveTo(376, p); g.lineTo(416, p); g.stroke();
      }
      g.strokeStyle = '#18181c'; g.lineWidth = 4.6;
      g.beginPath();
      g.roundRect(184, 96, 192, 134, 18);
      g.stroke();
      g.fillStyle = '#18181c';
      g.beginPath(); g.arc(246, 150, 7, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(314, 150, 7, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#e8590c'; g.lineWidth = 4.5;
      g.beginPath(); g.arc(280, 168, 26, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke();
      g.fillStyle = '#18181c'; g.font = '600 22px "IBM Plex Mono", monospace';
      g.fillText('timing closed ✓', 176, 308);
    });

    const SEED_MARKS = [
      {
        id: 'owner-welcome', kind: 'note', owner: true,
        name: 'Adarsh',
        text: 'First mark on the wafer. Say hi, drop a doodle, or tell me your favourite flip-flop.',
        createdAt: '2026-12-29T00:00:00Z'
      },
      {
        id: 'owner-dff', kind: 'draw', owner: true,
        name: 'Adarsh',
        image: DOODLE_DFF,
        createdAt: '2026-12-29T00:01:00Z'
      },
      {
        id: 'owner-chip', kind: 'draw', owner: true,
        name: 'Adarsh',
        image: DOODLE_CHIP,
        createdAt: '2026-12-29T00:02:00Z'
      }
    ];

    const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
    const fmtDate = (iso) => {
      const d = new Date(iso);
      return isNaN(d) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    };

    let fb = null;
    let liveReady = false;
    let marks = [];
    let currentUser = null;

    function showAuthError(err) {
      const code = err && err.code ? String(err.code) : '';
      const msg = err && err.message ? String(err.message) : 'Could not complete sign-in.';
      errEl.textContent = '';
      const isPopupIssue =
        window.self !== window.top ||
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain';
      if (isPopupIssue) {
        const span = document.createElement('span');
        span.textContent = code === 'auth/popup-closed-by-user'
          ? 'Sign-in window closed before completing.'
          : 'Browser blocked the sign-in popup.';
        const a = document.createElement('a');
        a.href = window.location.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Open in Browser to Sign In';
        errEl.append(span, a);
      } else {
        errEl.textContent = msg;
      }
    }

    function updateAuthUI() {
      if (!authText || !authBtn) return;
      if (currentUser) {
        const label = currentUser.displayName || currentUser.email || 'Signed in';
        authText.textContent = `Signed in as ${label}`;
        authBtn.textContent = 'Sign out';
        if (!nameIn.value.trim() && currentUser.displayName) {
          nameIn.value = currentUser.displayName.slice(0, 32);
        }
        submitBtn.textContent = 'Pin it';
      } else {
        authText.textContent = 'Sign in with Google when you pin — keeps the wafer spam-free.';
        authBtn.textContent = 'Sign in with Google';
        submitBtn.textContent = 'Sign in & Pin';
      }
    }

    function canDelete(m) {
      if (m.owner || !fb || !currentUser) return false;
      return m.authorUid === currentUser.uid || fb.isAdmin(currentUser);
    }

    function markEl(m) {
      const h = hash(m.id + m.name);
      const el = document.createElement('article');
      el.className = 'mark' + (m.owner ? ' is-owner' : '');
      el.style.setProperty('--tilt', `${((h % 260) / 100 - 1.3).toFixed(2)}deg`);
      const pin = document.createElement('span'); pin.className = 'mark-pin'; pin.setAttribute('aria-hidden', 'true');
      el.appendChild(pin);

      if (canDelete(m)) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'mark-del';
        del.setAttribute('aria-label', 'Remove mark');
        del.title = 'Remove mark';
        del.textContent = '×';
        del.addEventListener('click', async () => {
          del.disabled = true;
          try { await fb.deleteMark(m.id); } catch (_) { del.disabled = false; }
        });
        el.appendChild(del);
      }

      const GIF_RE = /^https:\/\/[a-zA-Z0-9.-]+\/[a-zA-Z0-9._\/%-]+(\.gif|\.webp)(\?[a-zA-Z0-9._=&%-]*)?$/;
      if (m.kind === 'draw' && m.image && /^data:image\/(png|webp|jpeg);base64,/.test(m.image)) {
        const paper = document.createElement('div'); paper.className = 'mark-paper';
        const img = document.createElement('img'); img.src = m.image; img.alt = `Drawing by ${m.name}`; img.loading = 'lazy';
        paper.appendChild(img); el.appendChild(paper);
      } else if (m.kind === 'gif' && m.gifUrl && GIF_RE.test(m.gifUrl)) {
        const wrap = document.createElement('div'); wrap.className = 'mark-gif-wrap';
        const img = document.createElement('img'); img.src = m.gifUrl; img.alt = m.caption || `GIF pinned by ${m.name}`; img.loading = 'lazy';
        wrap.appendChild(img); el.appendChild(wrap);
        if (m.caption) {
          const cap = document.createElement('p'); cap.className = 'mark-gif-caption'; cap.textContent = m.caption;
          el.appendChild(cap);
        }
      } else {
        const p = document.createElement('p'); p.className = 'mark-note'; p.textContent = m.text;
        el.appendChild(p);
      }
      const foot = document.createElement('div'); foot.className = 'mark-foot';
      const who = document.createElement('span'); who.className = 'mark-who';
      const av = document.createElement('i'); av.className = 'mark-avatar'; av.style.setProperty('--h', String(h % 360));
      av.textContent = (m.name.trim()[0] || '?').toUpperCase();
      const nm = document.createElement('span'); nm.textContent = m.name;
      who.append(av, nm);
      const dt = document.createElement('time'); dt.className = 'mark-date'; dt.dateTime = m.createdAt; dt.textContent = fmtDate(m.createdAt);
      foot.append(who, dt);
      el.appendChild(foot);
      return el;
    }

    function ghostEl() {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mark-ghost';
      btn.innerHTML = '<span class="mark-ghost-plus" aria-hidden="true">+</span><strong>Pin your mark</strong><span>Note, doodle, or reaction GIF</span>';
      btn.addEventListener('click', openDialog);
      return btn;
    }

    function render() {
      grid.textContent = '';
      const all = [...marks, ...SEED_MARKS];
      all.forEach((m, i) => {
        const el = markEl(m);
        el.style.animationDelay = `${Math.min(i, 12) * 40}ms`;
        grid.appendChild(el);
      });
      grid.appendChild(ghostEl());
      countEl.textContent = `${all.length} ${all.length === 1 ? 'mark' : 'marks'}`;
      latestEl.textContent = marks.length ? `latest ${fmtDate(marks[0].createdAt)}` : 'be the next one';
      modeEl.textContent = liveReady ? 'Live · Firestore' : 'Connecting…';
      modeEl.classList.toggle('local', !liveReady);
    }

    function attachFirebase(api) {
      if (fb) return;
      fb = api;
      fb.onAuth((user) => {
        currentUser = user;
        updateAuthUI();
        render();
      });
      fb.subscribe(
        (list) => {
          marks = list;
          liveReady = true;
          render();
        },
        () => {
          liveReady = false;
          modeEl.textContent = 'Offline';
          modeEl.classList.add('local');
        }
      );
    }

    render();
    updateAuthUI();
    if (window.__waferFirebase) attachFirebase(window.__waferFirebase);
    else window.addEventListener('wafer:firebase-ready', (e) => attachFirebase(e.detail), { once: true });
    window.addEventListener('wafer:firebase-error', () => {
      modeEl.textContent = 'Unavailable';
      modeEl.classList.add('local');
    }, { once: true });

    authBtn?.addEventListener('click', async () => {
      errEl.textContent = '';
      if (!fb) { errEl.textContent = 'Still connecting to Firebase — try again in a moment.'; return; }
      authBtn.disabled = true;
      try {
        if (currentUser) await fb.signOut();
        else await fb.signIn();
      } catch (err) {
        showAuthError(err);
      } finally {
        authBtn.disabled = false;
      }
    });

    /* ---------- Dialog & smooth quadratic drawing pad ---------- */
    let mode = 'note';
    const tabs = Array.from(form.querySelectorAll('.mark-tab'));
    const gifPicksEl = document.getElementById('mark-gif-picks');
    const gifUrlIn = document.getElementById('mark-gif-url');
    const gifCapIn = document.getElementById('mark-gif-caption');
    const capCount = document.getElementById('mark-caption-count');
    const gifPrevWrap = document.getElementById('mark-gif-preview');
    const gifPrevImg = document.getElementById('mark-gif-preview-img');
    const GIF_URL_RE = /^https:\/\/[a-zA-Z0-9.-]+\/[a-zA-Z0-9._\/%-]+(\.gif|\.webp)(\?[a-zA-Z0-9._=&%-]*)?$/;

    const QUICK_GIFS = [
      { label: 'Itachi', url: 'https://media.giphy.com/media/CchzkJJ6UrQmQ/giphy.gif' },
      { label: 'Coding', url: 'https://media.giphy.com/media/13HgwGsXF0aiGY/giphy.gif' },
      { label: 'Mind blown', url: 'https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif' },
      { label: 'This is fine', url: 'https://media.giphy.com/media/QMHoU66sBXqqLqYvGO/giphy.gif' },
      { label: 'Say hi', url: 'https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/giphy.gif' },
      { label: 'Cat typing', url: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif' },
      { label: 'Nice!', url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif' },
      { label: 'Matrix', url: 'https://media.giphy.com/media/MC6eSuC3yypCU/giphy.gif' }
    ];

    function updateGifPreview(url) {
      const clean = (url || '').trim();
      gifPicksEl?.querySelectorAll('.mark-gif-pick').forEach((b) => b.classList.toggle('active', b.dataset.url === clean));
      if (GIF_URL_RE.test(clean) && gifPrevWrap && gifPrevImg) {
        gifPrevImg.src = clean;
        gifPrevWrap.hidden = false;
      } else if (gifPrevWrap) {
        gifPrevWrap.hidden = true;
      }
    }

    if (gifPicksEl) {
      QUICK_GIFS.forEach((g) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mark-gif-pick';
        b.dataset.url = g.url;
        b.innerHTML = `<img src="${g.url}" alt="${g.label}" loading="lazy"><span>${g.label}</span>`;
        b.addEventListener('click', () => {
          if (gifUrlIn) gifUrlIn.value = g.url;
          updateGifPreview(g.url);
          errEl.textContent = '';
        });
        gifPicksEl.appendChild(b);
      });
    }
    gifUrlIn?.addEventListener('input', () => updateGifPreview(gifUrlIn.value));
    gifCapIn?.addEventListener('input', () => {
      if (capCount) capCount.textContent = `${gifCapIn.value.length} / 80`;
    });

    function setMode(m) {
      mode = m;
      tabs.forEach((t) => { const on = t.dataset.mode === m; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
      document.getElementById('mark-pane-note').hidden = m !== 'note';
      document.getElementById('mark-pane-draw').hidden = m !== 'draw';
      const gifPane = document.getElementById('mark-pane-gif');
      if (gifPane) gifPane.hidden = m !== 'gif';
      errEl.textContent = '';
    }
    tabs.forEach((t) => t.addEventListener('click', () => setMode(t.dataset.mode)));

    let ink = '#16161a';
    let brushSize = 3.2;
    let strokes = [];
    let current = null;

    function paintPad() {
      pctx.fillStyle = '#fbfaf7';
      pctx.fillRect(0, 0, pad.width, pad.height);
      pctx.lineCap = 'round'; pctx.lineJoin = 'round';
      for (const s of strokes) {
        pctx.strokeStyle = s.ink;
        pctx.lineWidth = s.size || 3.2;
        pctx.beginPath();
        const pts = s.pts;
        pctx.moveTo(pts[0][0], pts[0][1]);
        if (pts.length === 1) {
          pctx.lineTo(pts[0][0] + 0.1, pts[0][1]);
        } else if (pts.length === 2) {
          pctx.lineTo(pts[1][0], pts[1][1]);
        } else {
          for (let i = 1; i < pts.length - 1; i++) {
            const mx = (pts[i][0] + pts[i + 1][0]) / 2;
            const my = (pts[i][1] + pts[i + 1][1]) / 2;
            pctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
          }
          pctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
        }
        pctx.stroke();
      }
    }
    const padPos = (e) => {
      const r = pad.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * pad.width, ((e.clientY - r.top) / r.height) * pad.height];
    };
    pad.addEventListener('pointerdown', (e) => {
      pad.setPointerCapture(e.pointerId);
      current = { ink, size: brushSize, pts: [padPos(e)] };
      strokes.push(current);
      paintPad();
    });
    pad.addEventListener('pointermove', (e) => { if (!current) return; current.pts.push(padPos(e)); paintPad(); });
    const endStroke = () => { current = null; };
    pad.addEventListener('pointerup', endStroke);
    pad.addEventListener('pointercancel', endStroke);

    document.getElementById('mark-undo').addEventListener('click', () => { strokes.pop(); paintPad(); });
    document.getElementById('mark-clear').addEventListener('click', () => { strokes = []; paintPad(); });
    form.querySelectorAll('.mark-ink').forEach((b) => b.addEventListener('click', () => {
      ink = b.dataset.ink;
      form.querySelectorAll('.mark-ink').forEach((x) => x.classList.toggle('active', x === b));
    }));
    form.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => {
      brushSize = parseFloat(b.dataset.size) || 3.2;
      form.querySelectorAll('[data-size]').forEach((x) => x.classList.toggle('active', x === b));
    }));

    noteIn.addEventListener('input', () => { noteCount.textContent = `${noteIn.value.length} / 160`; });

    function openDialog() {
      errEl.textContent = '';
      if (!nameIn.value.trim() && currentUser?.displayName) {
        nameIn.value = currentUser.displayName.slice(0, 32);
      }
      updateAuthUI();
      paintPad();
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      setTimeout(() => (nameIn.value ? (mode === 'note' ? noteIn : pad) : nameIn).focus(), 50);
    }
    const closeDialog = () => (dlg.close ? dlg.close() : dlg.removeAttribute('open'));
    openBtn.addEventListener('click', openDialog);
    document.getElementById('mark-close').addEventListener('click', closeDialog);
    document.getElementById('mark-cancel').addEventListener('click', closeDialog);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';
      if (!fb) { errEl.textContent = 'Still connecting to Firestore — try again in a second.'; return; }

      const name = nameIn.value.trim().slice(0, 32);
      if (!name) { errEl.textContent = 'Add a name so people know who left it.'; nameIn.focus(); return; }

      const payload = { name, kind: mode };
      if (mode === 'note') {
        payload.text = noteIn.value.trim().slice(0, 160);
        if (!payload.text) { errEl.textContent = 'Write a line first.'; noteIn.focus(); return; }
      } else if (mode === 'draw') {
        if (!strokes.length) { errEl.textContent = 'Draw something first.'; return; }
        let url = pad.toDataURL('image/webp', 0.80);
        if (!url.startsWith('data:image/webp')) url = pad.toDataURL('image/jpeg', 0.82);
        if (url.length > 180000) url = pad.toDataURL('image/jpeg', 0.65);
        payload.image = url;
      } else {
        const gUrl = (gifUrlIn?.value || '').trim();
        if (!GIF_URL_RE.test(gUrl)) {
          errEl.textContent = 'Pick a GIF above or paste a direct https://...gif / .webp URL.';
          gifUrlIn?.focus();
          return;
        }
        payload.gifUrl = gUrl.slice(0, 500);
        const cap = (gifCapIn?.value || '').trim().slice(0, 80);
        if (cap) payload.caption = cap;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = currentUser ? 'Pinning…' : 'Signing in…';
      try {
        await fb.addMark(payload);
        noteIn.value = ''; noteCount.textContent = '0 / 160'; strokes = [];
        if (gifUrlIn) gifUrlIn.value = '';
        if (gifCapIn) gifCapIn.value = '';
        if (capCount) capCount.textContent = '0 / 80';
        updateGifPreview('');
        closeDialog();
        grid.firstElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (err) {
        if (err && err.code && String(err.code).startsWith('auth/')) {
          showAuthError(err);
        } else {
          errEl.textContent = err && err.message ? err.message : 'Could not pin that right now. Try again in a moment.';
        }
      } finally {
        submitBtn.disabled = false;
        updateAuthUI();
      }
    });
  })();

  /* ============================================================
     4. SMOOTH NON-OVERLAPPING ENDING LINE
     Exits current word cleanly up & out, smoothly morphs width,
     then glides the next word up from below — zero text collision.
     ============================================================ */
  (function endingLine() {
    const slots = Array.from(document.querySelectorAll('.ending-slot'));
    if (!slots.length) return;

    const state = slots.map((el) => {
      const words = el.dataset.words.split('|');
      el.textContent = '';
      const span = document.createElement('span');
      span.className = 'ending-word in';
      span.textContent = words[0];
      el.appendChild(span);
      return { el, span, words, idx: 0 };
    });

    let visible = false, busy = false, lastSlot = -1, timer = 0;

    function measureWidth(slotEl, text) {
      const probe = document.createElement('span');
      probe.className = 'ending-word';
      probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;';
      probe.textContent = text;
      slotEl.appendChild(probe);
      const w = Math.ceil(probe.getBoundingClientRect().width);
      probe.remove();
      return w;
    }

    function swap() {
      if (busy || !visible) return;
      busy = true;

      let si;
      do { si = (Math.random() * state.length) | 0; } while (si === lastSlot && state.length > 1);
      lastSlot = si;
      const s = state[si];
      let ni;
      do { ni = (Math.random() * s.words.length) | 0; } while (ni === s.idx);
      s.idx = ni;
      const nextWord = s.words[ni];

      if (prefersReduced) {
        s.span.textContent = nextWord;
        busy = false;
        return;
      }

      const startW = Math.ceil(s.el.getBoundingClientRect().width);
      const targetW = measureWidth(s.el, nextWord);

      // Phase 1: lock width & glide current word cleanly up and out of the clip window
      s.el.style.width = `${startW}px`;
      void s.el.offsetWidth;
      s.span.classList.remove('in');
      s.span.classList.add('out');

      // Smoothly morph slot width slightly after exit begins
      setTimeout(() => {
        s.el.style.width = `${targetW}px`;
      }, 90);

      // Phase 2: once outgoing word is completely invisible, swap text below the window and glide in
      setTimeout(() => {
        s.span.classList.remove('out');
        s.span.classList.add('pre');
        s.span.textContent = nextWord;
        void s.span.offsetWidth;
        s.span.classList.remove('pre');
        s.span.classList.add('in');
      }, 260);

      // Phase 3: release fixed width so responsive reflow remains fluid
      setTimeout(() => {
        s.el.style.width = '';
        busy = false;
      }, 660);
    }

    function loop() {
      clearTimeout(timer);
      if (!visible) return;
      swap();
      timer = setTimeout(loop, 2400 + Math.random() * 800);
    }

    const line = slots[0].closest('.ending-line');
    new IntersectionObserver((en) => {
      visible = en[0].isIntersecting;
      if (visible) timer = setTimeout(loop, 900);
      else clearTimeout(timer);
    }, { threshold: 0.15 }).observe(line);
  })();

  /* ============================================================
     5. CHAPTER HUB CONTROLLER (eliminates endless vertical scroll)
     ============================================================ */
  (function chapterHubs() {
    const paneMap = new Map();
    document.querySelectorAll('.hub-pane[data-pane]').forEach((pane) => {
      paneMap.set(pane.dataset.pane, { hub: pane.dataset.hub, pane });
    });

    function activateHubPane(paneId, shouldScroll) {
      const info = paneMap.get(paneId);
      if (!info) return false;
      const hubRoot = document.querySelector(`.hub-chapter[data-hub-root="${info.hub}"]`);
      if (!hubRoot) return false;

      hubRoot.querySelectorAll('.hub-tab').forEach((btn) => {
        const on = btn.dataset.paneTarget === paneId;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', String(on));
      });

      hubRoot.querySelectorAll('.hub-pane').forEach((p) => {
        const on = p.dataset.pane === paneId;
        p.hidden = !on;
        p.classList.toggle('active', on);
        if (on) {
          p.querySelectorAll('.reveal, .stagger-group').forEach((el) => {
            el.classList.remove('pending');
            el.classList.add('visible');
          });
          if (paneId === 'education') {
            p.querySelectorAll('.edu-meter-fill').forEach((bar) => bar.classList.add('animated'));
          }
        }
      });

      // Notify canvases (Waveform Explorer), Experience indicator rail, and scroll-spy nav
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
        window.dispatchEvent(new Event('scroll'));
      });

      if (shouldScroll) {
        hubRoot.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
      }
      return true;
    }

    window.activateHubPane = activateHubPane;

    document.querySelectorAll('.hub-tab[data-pane-target]').forEach((btn) => {
      btn.addEventListener('click', () => activateHubPane(btn.dataset.paneTarget, false));
    });

    // Intercept anchor clicks pointing to any tabbed pane (#about, #experience, #explorer, #projects, #capstone, etc.)
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      const targetId = (a.dataset.jumpPane || a.getAttribute('href').slice(1)).toLowerCase();
      if (paneMap.has(targetId)) {
        e.preventDefault();
        activateHubPane(targetId, true);
        history.replaceState(null, '', `#${targetId}`);
      }
    });

    // Handle initial hash or hashchange targeting a tabbed pane
    function syncHash() {
      const raw = (location.hash || '').slice(1).toLowerCase();
      if (paneMap.has(raw)) activateHubPane(raw, true);
    }
    if (location.hash) setTimeout(syncHash, 80);
    window.addEventListener('hashchange', syncHash);
  })();
})();
