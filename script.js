/* ============================================================
   OPTICAL LIQUID GLASS INTERACTION ENGINE
   - Living refractive caustic backdrop canvas
   - Daylight Quartz / Obsidian Wafer optical theme switching
   - Floating dock scroll-spy sliding capsule
   - Pointer specular light tracking on glass surfaces
   - 60fps interactive Hero Logic Analyzer with hover probe
   - Interactive Waveform Explorer with time cursor & sweep
   - Mini signal sparklines on project cards + phase filters
   - Interactive RV32I datapath preview + UVM architecture map
   ============================================================ */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============================================================
   1. THEME MANAGEMENT (Daylight Quartz <-> Obsidian Wafer)
   ============================================================ */
const rootEl = document.documentElement;
const themeToggle = document.getElementById('theme-toggle');
const themeLabel = document.getElementById('theme-label');
const themeListeners = [];

function onThemeChange(fn) {
  themeListeners.push(fn);
}

function getTheme() {
  return rootEl.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme) {
  rootEl.setAttribute('data-theme', theme);
  if (themeLabel) themeLabel.textContent = theme === 'dark' ? 'Dark' : 'Light';
  try { localStorage.setItem('aks-glass-theme', theme); } catch (_) {}
  themeListeners.forEach((fn) => {
    try { fn(theme); } catch (_) {}
  });
}

(function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem('aks-glass-theme'); } catch (_) {}
  applyTheme(saved === 'light' ? 'light' : 'dark');
})();

themeToggle?.addEventListener('click', () => {
  applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
});

/* ============================================================
   2. CALM APPLE STUDIO ATMOSPHERIC REFRACTION (Behind Glass)
   ============================================================ */
const liquidCanvas = document.getElementById('liquid-bg');
const liquidCtx = liquidCanvas ? liquidCanvas.getContext('2d') : null;

const STUDIO_WASH_LIGHT = [
  { x: 0.16, y: 0.12, r: 0.56, c: [152, 194, 240, 0.36] },
  { x: 0.86, y: 0.18, r: 0.52, c: [236, 214, 192, 0.34] },
  { x: 0.48, y: 0.62, r: 0.58, c: [178, 204, 238, 0.26] },
  { x: 0.84, y: 0.82, r: 0.48, c: [204, 214, 236, 0.24] }
];

const STUDIO_WASH_DARK = [
  { x: 0.12, y: 0.10, r: 0.60, c: [255, 112, 28, 0.13] },
  { x: 0.88, y: 0.22, r: 0.50, c: [60, 96, 170, 0.12] },
  { x: 0.50, y: 0.78, r: 0.60, c: [190, 74, 18, 0.09] },
  { x: 0.84, y: 0.90, r: 0.46, c: [255, 150, 60, 0.07] }
];

function resizeLiquidCanvas() {
  if (!liquidCanvas) return;
  const scale = 0.5;
  liquidCanvas.width = Math.max(320, Math.floor(window.innerWidth * scale));
  liquidCanvas.height = Math.max(320, Math.floor(window.innerHeight * scale));
  drawLiquidBackdropFrame();
}

function drawLiquidBackdropFrame() {
  if (!liquidCtx || !liquidCanvas) return;
  const w = liquidCanvas.width;
  const h = liquidCanvas.height;
  const isDark = getTheme() === 'dark';

  const baseGrad = liquidCtx.createLinearGradient(0, 0, w, h);
  if (isDark) {
    baseGrad.addColorStop(0, '#0a0908');
    baseGrad.addColorStop(0.55, '#0c0c0e');
    baseGrad.addColorStop(1, '#08080a');
  } else {
    baseGrad.addColorStop(0, '#edf2f9');
    baseGrad.addColorStop(0.55, '#f4f5f8');
    baseGrad.addColorStop(1, '#f6f2ec');
  }
  liquidCtx.fillStyle = baseGrad;
  liquidCtx.fillRect(0, 0, w, h);

  const scrollRatio = Math.min(window.scrollY / Math.max(document.body.scrollHeight - window.innerHeight, 1), 1);
  const washes = isDark ? STUDIO_WASH_DARK : STUDIO_WASH_LIGHT;
  const maxDim = Math.max(w, h);

  washes.forEach((b, idx) => {
    const shiftY = reduceMotion ? 0 : -scrollRatio * 0.10 * (idx % 2 === 0 ? 1 : -0.6);
    const cx = b.x * w;
    const cy = (b.y + shiftY) * h;
    const rad = b.r * maxDim;

    const g = liquidCtx.createRadialGradient(cx, cy, rad * 0.04, cx, cy, rad);
    const [r, gr, bl, a] = b.c;
    g.addColorStop(0, `rgba(${r},${gr},${bl},${a})`);
    g.addColorStop(0.55, `rgba(${r},${gr},${bl},${a * 0.38})`);
    g.addColorStop(1, `rgba(${r},${gr},${bl},0)`);
    liquidCtx.fillStyle = g;
    liquidCtx.beginPath();
    liquidCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    liquidCtx.fill();
  });
}

let bgScrollScheduled = false;
window.addEventListener('scroll', () => {
  if (reduceMotion || bgScrollScheduled) return;
  bgScrollScheduled = true;
  requestAnimationFrame(() => {
    bgScrollScheduled = false;
    drawLiquidBackdropFrame();
  });
}, { passive: true });

window.addEventListener('resize', resizeLiquidCanvas);
onThemeChange(drawLiquidBackdropFrame);
resizeLiquidCanvas();

/* ============================================================
   3. POINTER SPECULAR REFLECTION ON GLASS CARDS
   ============================================================ */
function bindGlassSpecular(scope = document) {
  scope.querySelectorAll('.glass-interactive').forEach((el) => {
    if (el.dataset.specularBound) return;
    el.dataset.specularBound = '1';
    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      el.style.setProperty('--mx', `${x.toFixed(1)}%`);
      el.style.setProperty('--my', `${y.toFixed(1)}%`);
    }, { passive: true });
  });
}
bindGlassSpecular();

/* ============================================================
   4. FLOATING NAVIGATION DOCK + SCROLL-SPY SLIDING PILL
   ============================================================ */
const navToggle = document.getElementById('nav-toggle');
const mobileDrawer = document.getElementById('mobile-drawer');
const navIndicator = document.getElementById('nav-indicator');
const navAnchors = Array.from(document.querySelectorAll('.nav-links a'));

navToggle?.addEventListener('click', () => {
  const isOpen = mobileDrawer.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', String(isOpen));
  mobileDrawer.setAttribute('aria-hidden', String(!isOpen));
});

mobileDrawer?.querySelectorAll('a').forEach((a) => {
  a.addEventListener('click', () => {
    mobileDrawer.classList.remove('open');
    navToggle?.setAttribute('aria-expanded', 'false');
    mobileDrawer.setAttribute('aria-hidden', 'true');
  });
});

function moveNavIndicator(target) {
  if (!navIndicator || !target) return;
  const parent = target.closest('.nav-links');
  if (!parent || parent.offsetParent === null) return;
  const pRect = parent.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();
  navIndicator.style.width = `${tRect.width}px`;
  navIndicator.style.transform = `translateX(${tRect.left - pRect.left - 4}px)`;
  navIndicator.style.opacity = '1';
}

const scrollProgressEl = document.getElementById('scroll-progress');
const vernierLinks = Array.from(document.querySelectorAll('.vernier-major[data-section]'));

function updateActiveNav() {
  const scrollDoc = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  if (scrollProgressEl) {
    const prog = Math.min(Math.max(window.scrollY / scrollDoc, 0), 1);
    scrollProgressEl.style.transform = `scaleX(${prog.toFixed(4)})`;
  }

  const allSections = ['profile-hub', 'work-hub', 'contact', 'wall'];
  const navSections = new Set(navAnchors.map((a) => a.dataset.section));
  const scrollPos = window.scrollY + 200;
  let currentAll = null;
  let currentNav = null;
  for (const id of allSections) {
    const sec = document.getElementById(id);
    if (sec && sec.offsetTop <= scrollPos) {
      currentAll = id;
      if (navSections.has(id)) currentNav = id;
    }
  }

  const activeWorkPane = document.querySelector('#work-hub .hub-pane.active')?.dataset.pane;
  navAnchors.forEach((a) => {
    const match = a.dataset.section === currentNav && (!a.dataset.jumpPane || currentNav !== 'work-hub' || a.dataset.jumpPane === activeWorkPane);
    a.classList.toggle('active', match);
    if (match) moveNavIndicator(a);
  });
  if (!currentNav && navIndicator) {
    navIndicator.style.opacity = '0';
  }

  vernierLinks.forEach((link) => {
    const target = link.dataset.section;
    const match = target === currentAll || (currentAll === 'skills' && target === 'education');
    link.classList.toggle('active', match);
  });
}

window.addEventListener('scroll', updateActiveNav, { passive: true });
window.addEventListener('resize', updateActiveNav);
setTimeout(updateActiveNav, 120);

/* ============================================================
   5. ENHANCED WAVEFORM RENDERER (Interactive Cursor + Sweep)
   ============================================================ */
function parseWaveCycles(signals) {
  const maxLen = Math.max(...signals.map((s) => s.wave.length));
  return signals.map((sig) => {
    const values = [];
    let prev = '0';
    let dataIdx = 0;
    let curBus = '-';
    for (let i = 0; i < maxLen; i++) {
      const ch = sig.wave[i] ?? '.';
      if (sig.type === 'clk') {
        values.push(i % 2 === 0 ? '↑1' : '↓0');
      } else if (sig.type === 'bus') {
        if (ch === '.') {
          values.push(curBus);
        } else if (ch === 'x' || ch === '0') {
          curBus = ch === 'x' ? 'X' : '0';
          values.push(curBus);
        } else if (/[2-9]/.test(ch)) {
          curBus = (sig.data && sig.data[dataIdx] !== undefined) ? sig.data[dataIdx] : '';
          dataIdx++;
          values.push(curBus || '…');
        } else {
          values.push(curBus);
        }
      } else {
        const lv = ch === '.' ? prev : ch;
        prev = lv;
        values.push(lv);
      }
    }
    return { name: sig.name, type: sig.type, values };
  });
}

function getWavePalette(phase) {
  const dark = getTheme() === 'dark';
  const phaseHex = phase && PHASE_META[phase]
    ? (dark ? PHASE_META[phase].hexDark : PHASE_META[phase].hexLight)
    : (dark ? '#3fd0c9' : '#0a7c7e');
  const glowMap = {
    verilog: dark ? 'rgba(242, 166, 90, 0.20)' : 'rgba(184, 93, 20, 0.14)',
    sv:      dark ? 'rgba(63, 208, 201, 0.20)' : 'rgba(10, 124, 126, 0.14)',
    uvm:     dark ? 'rgba(92, 168, 255, 0.20)' : 'rgba(0, 102, 204, 0.14)'
  };
  return {
    grid:      dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)',
    gridVert:  dark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(15, 23, 42, 0.045)',
    label:     dark ? '#a4a4ae' : '#4a4a52',
    line:      phaseHex,
    lineGlow:  (phase && glowMap[phase]) || (dark ? 'rgba(63, 208, 201, 0.20)' : 'rgba(10, 124, 126, 0.14)'),
    busStroke: dark ? '#5ca8ff' : '#0066cc',
    busFill:   dark ? 'rgba(92, 168, 255, 0.16)' : 'rgba(0, 102, 204, 0.10)',
    busText:   dark ? '#f5f5f7' : '#1d1d1f',
    clk:       dark ? 'rgba(170, 174, 184, 0.52)' : 'rgba(92, 92, 99, 0.50)',
    unknown:   dark ? '#6e6e78' : '#8e8e98',
    cursorCol: dark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 102, 204, 0.07)',
    cursorLn:  dark ? 'rgba(92, 168, 255, 0.85)' : 'rgba(0, 102, 204, 0.72)'
  };
}

function renderWave(canvas, signals, opts = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  if (!cssW || !cssH) return;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const labelW = opts.labelW ?? 92;
  const padRight = 10;
  const rowH = cssH / signals.length;
  const maxLen = Math.max(...signals.map((s) => s.wave.length));
  const plotW = Math.max(cssW - labelW - padRight, 40);
  const cellW = plotW / maxLen;
  const progress = opts.progress !== undefined ? opts.progress : 1;
  const clipX = labelW + plotW * progress;
  const hoverIdx = opts.hoverIdx;

  const colors = getWavePalette(opts.phase);
  if (opts.lineColor) colors.line = opts.lineColor;
  if (opts.lineGlow) colors.lineGlow = opts.lineGlow;
  if (opts.busColor) colors.busStroke = opts.busColor;
  if (opts.busFill) colors.busFill = opts.busFill;

  // Vertical cycle gridlines
  ctx.strokeStyle = colors.gridVert;
  ctx.lineWidth = 1;
  for (let i = 0; i <= maxLen; i++) {
    const gx = labelW + i * cellW;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, cssH);
    ctx.stroke();
  }

  // Hover cycle highlight column
  if (hoverIdx !== null && hoverIdx !== undefined && hoverIdx >= 0 && hoverIdx < maxLen) {
    const hx = labelW + hoverIdx * cellW;
    ctx.fillStyle = colors.cursorCol;
    ctx.fillRect(hx, 0, cellW, cssH);
    ctx.strokeStyle = colors.cursorLn;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(hx + cellW * 0.5, 0);
    ctx.lineTo(hx + cellW * 0.5, cssH);
    ctx.stroke();
  }

  ctx.font = '500 11px "SF Mono", "IBM Plex Mono", ui-monospace, monospace';

  signals.forEach((sig, row) => {
    const yTop = row * rowH;
    const yMid = yTop + rowH / 2;
    const yHi = yTop + rowH * 0.24;
    const yLo = yTop + rowH * 0.76;

    // Row divider
    if (row > 0) {
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, yTop);
      ctx.lineTo(cssW, yTop);
      ctx.stroke();
    }

    // Signal name label
    ctx.fillStyle = colors.label;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const shortName = sig.name.length > 13 ? sig.name.slice(0, 12) + '…' : sig.name;
    ctx.fillText(shortName, 4, yMid);

    // Clip animated sweep region
    ctx.save();
    ctx.beginPath();
    ctx.rect(labelW - 2, yTop, Math.max(clipX - labelW + 4, 0), rowH);
    ctx.clip();

    let x = labelW;
    let prevLevel = null;
    let dataIdx = 0;
    let busStartX = null;
    let busLabel = '';

    const flushBus = (endX) => {
      if (busStartX === null) return;
      const w = endX - busStartX;
      const bevel = Math.min(5, w * 0.25);
      ctx.fillStyle = colors.busFill;
      ctx.strokeStyle = colors.busStroke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(busStartX + bevel, yHi);
      ctx.lineTo(endX - bevel, yHi);
      ctx.lineTo(endX, yMid);
      ctx.lineTo(endX - bevel, yLo);
      ctx.lineTo(busStartX + bevel, yLo);
      ctx.lineTo(busStartX, yMid);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (w > 24 && busLabel) {
        ctx.fillStyle = colors.busText;
        ctx.textAlign = 'center';
        ctx.fillText(busLabel, busStartX + w / 2, yMid + 0.5);
        ctx.textAlign = 'left';
      }
    };

    for (let i = 0; i < sig.wave.length; i++) {
      const ch = sig.wave[i];
      const cx = x;

      if (sig.type === 'clk') {
        ctx.strokeStyle = colors.clk;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        const half = cellW / 2;
        ctx.moveTo(cx, yLo);
        ctx.lineTo(cx, yHi);
        ctx.lineTo(cx + half, yHi);
        ctx.lineTo(cx + half, yLo);
        ctx.lineTo(cx + cellW, yLo);
        ctx.stroke();
      } else if (sig.type === 'bus') {
        if (ch === '.') {
          // continue bus block
        } else if (ch === 'x' || ch === '0') {
          flushBus(cx);
          busStartX = null;
          // draw subtle center baseline for idle/unknown bus
          ctx.strokeStyle = colors.unknown;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(cx, yMid);
          ctx.lineTo(cx + cellW, yMid);
          ctx.stroke();
        } else if (/[2-9]/.test(ch)) {
          flushBus(cx);
          busStartX = cx;
          busLabel = sig.data ? (sig.data[dataIdx++] ?? '') : '';
        }
      } else {
        let level = ch;
        if (ch === '.') level = prevLevel ?? '0';
        const y = level === '1' ? yHi : level === 'x' ? yMid : yLo;
        ctx.strokeStyle = level === 'x' ? colors.unknown : colors.line;
        ctx.lineWidth = 1.85;
        ctx.beginPath();
        if (prevLevel !== null && prevLevel !== level) {
          const py = prevLevel === '1' ? yHi : prevLevel === 'x' ? yMid : yLo;
          ctx.moveTo(cx, py);
          ctx.lineTo(cx, y);
        } else {
          ctx.moveTo(cx, y);
        }
        ctx.lineTo(cx + cellW, y);
        ctx.stroke();

        // Subtle high-level optical fill under logic 1
        if (level === '1') {
          ctx.fillStyle = colors.lineGlow;
          ctx.fillRect(cx, yHi, cellW, yLo - yHi);
        }
        prevLevel = level;
      }
      x += cellW;
    }
    if (sig.type === 'bus') flushBus(x);
    ctx.restore();
  });

  return { labelW, cellW, maxLen };
}

/* ============================================================
   6. HERO LIVE LOGIC ANALYZER (Play/Pause + Hover Probe)
   ============================================================ */
const heroCanvas = document.getElementById('hero-canvas');
const scopePauseBtn = document.getElementById('scope-pause');
const scopePauseLabel = document.getElementById('scope-pause-label');
const scopeRecDot = document.getElementById('scope-rec-dot');
const heroProbeBar = document.getElementById('hero-probe-bar');
const heroProbeReadout = document.getElementById('hero-probe-readout');

const HERO_BASE_SIGNALS = [
  { name: 'clk',   type: 'clk', wave: 'p'.repeat(24) },
  { name: 'valid', type: 'bit', wave: '01111000111100001111000.' },
  { name: 'ready', type: 'bit', wave: '00111100001111000011110.' },
  { name: 'data',  type: 'bus', wave: 'x2.3.x4.5.x2.3.x4.5.x2.3', data: ['A5','3C','7E','D1','A5','3C','7E','D1','A5','3C'] }
];

let heroOffset = 0;
let heroPaused = false;
let heroHoverIdx = null;
let heroLayout = { labelW: 54, cellW: 16, maxLen: 24 };

function getRotatedHeroSignals() {
  return HERO_BASE_SIGNALS.map((s) => {
    const len = s.wave.length;
    const shift = heroOffset % len;
    return {
      ...s,
      wave: s.wave.slice(shift) + s.wave.slice(0, shift)
    };
  });
}

function drawHeroScope() {
  if (!heroCanvas) return;
  const dark = getTheme() === 'dark';
  const rotated = getRotatedHeroSignals();
  const layout = renderWave(heroCanvas, rotated, {
    labelW: 54,
    lineColor: dark ? '#3ad5cc' : '#0c8588',
    busColor: dark ? '#6aa4ff' : '#2457d6',
    hoverIdx: heroHoverIdx
  });
  if (layout) heroLayout = layout;

  if (heroProbeBar && heroProbeReadout) {
    const hint = heroProbeBar.querySelector('.probe-hint');
    if (heroHoverIdx !== null && heroHoverIdx >= 0 && heroHoverIdx < heroLayout.maxLen) {
      const parsed = parseWaveCycles(rotated);
      const validVal = parsed[1].values[heroHoverIdx];
      const readyVal = parsed[2].values[heroHoverIdx];
      const dataVal = parsed[3].values[heroHoverIdx];
      const xfer = validVal === '1' && readyVal === '1';
      if (hint) hint.style.display = 'none';
      heroProbeReadout.innerHTML =
        `<span class="probe-tag">t=${heroHoverIdx * 10}ns</span>` +
        `<span class="probe-tag">valid=${validVal}</span>` +
        `<span class="probe-tag">ready=${readyVal}</span>` +
        `<span class="probe-tag">data=0x${dataVal}</span>` +
        (xfer ? `<span class="probe-tag xfer">HANDSHAKE</span>` : '');
    } else {
      if (hint) hint.style.display = '';
      heroProbeReadout.innerHTML = '';
    }
  }
}

if (heroCanvas) {
  drawHeroScope();
  setInterval(() => {
    if (!heroPaused && !reduceMotion) {
      heroOffset += 1;
      drawHeroScope();
    }
  }, 820);

  heroCanvas.addEventListener('pointermove', (e) => {
    const rect = heroCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x >= heroLayout.labelW) {
      const idx = Math.floor((x - heroLayout.labelW) / heroLayout.cellW);
      heroHoverIdx = Math.max(0, Math.min(heroLayout.maxLen - 1, idx));
    } else {
      heroHoverIdx = null;
    }
    drawHeroScope();
  });

  heroCanvas.addEventListener('pointerleave', () => {
    heroHoverIdx = null;
    drawHeroScope();
  });

  window.addEventListener('resize', drawHeroScope);
  onThemeChange(drawHeroScope);
}

scopePauseBtn?.addEventListener('click', () => {
  heroPaused = !heroPaused;
  if (scopePauseLabel) scopePauseLabel.textContent = heroPaused ? 'Resume' : 'Pause';
  scopeRecDot?.classList.toggle('paused', heroPaused);
});

/* ============================================================
   7. VERILOG / SV / UVM SYNTAX HIGHLIGHTER
   ============================================================ */
const KEYWORDS = [
  'module','endmodule','input','output','inout','wire','reg','logic','parameter',
  'localparam','always','always_ff','always_comb','always_latch','posedge','negedge',
  'assign','begin','end','if','else','case','casex','endcase','default','function',
  'endfunction','task','endtask','class','endclass','extends','virtual','interface',
  'endinterface','modport','typedef','struct','packed','enum','rand','constraint',
  'property','endproperty','assert','cover','disable','iff','import','export','new',
  'super','this','forever','repeat','for','while','return','static','protected','local',
  'bind','covergroup','endgroup','coverpoint','cross','bins','inside','dist','real',
  'initial','integer','bit','int','void','string','package','endpackage','genvar',
  'generate','endgenerate'
];
const TYPES = [
  'uvm_component','uvm_object','uvm_driver','uvm_monitor','uvm_scoreboard',
  'uvm_sequence','uvm_sequencer','uvm_sequence_item','uvm_test','uvm_env','uvm_agent',
  'uvm_analysis_port','uvm_analysis_imp','uvm_analysis_imp_push','uvm_analysis_imp_pop',
  'uvm_phase','uvm_config_db'
];

function highlight(code) {
  let escaped = code
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  escaped = escaped.replace(/(\/\/.*$)/gm, '§CMT§$1§/CMT§');
  escaped = escaped.replace(/("(?:[^"\\]|\\.)*")/g, '§STR§$1§/STR§');
  escaped = escaped.replace(/\b(\d+'[bhdBHD][0-9a-fA-Fxz_]+|\d+\.\d+|\d+)\b/g, '§NUM§$1§/NUM§');
  escaped = escaped.replace(/(`uvm_\w+|\$[a-zA-Z_]\w*)/g, '§FN§$1§/FN§');
  escaped = escaped.replace(/\b([a-zA-Z_]\w*)(?=\()/g, (m, p1) =>
    KEYWORDS.includes(p1) ? m : `§FN§${p1}§/FN§`);
  TYPES.forEach((t) => {
    escaped = escaped.replace(new RegExp(`\\b${t}\\b`, 'g'), `§TYPE§${t}§/TYPE§`);
  });
  KEYWORDS.forEach((k) => {
    escaped = escaped.replace(new RegExp(`\\b${k}\\b`, 'g'), `§KW§${k}§/KW§`);
  });

  return escaped
    .replace(/§CMT§/g, '<span class="tok-cmt">').replace(/§\/CMT§/g, '</span>')
    .replace(/§STR§/g, '<span class="tok-str">').replace(/§\/STR§/g, '</span>')
    .replace(/§NUM§/g, '<span class="tok-num">').replace(/§\/NUM§/g, '</span>')
    .replace(/§FN§/g, '<span class="tok-fn">').replace(/§\/FN§/g, '</span>')
    .replace(/§TYPE§/g, '<span class="tok-type">').replace(/§\/TYPE§/g, '</span>')
    .replace(/§KW§/g, '<span class="tok-kw">').replace(/§\/KW§/g, '</span>');
}

/* ============================================================
   8. SIGNATURE WAVEFORM EXPLORER (Dual RTL + Verification TB)
   ============================================================ */
const tabsEl = document.getElementById('explorer-tabs');
const waveCanvas = document.getElementById('wave-canvas');
const waveStageEl = document.querySelector('.wave-stage');
const elWaveModeLabel = document.getElementById('wave-mode-label');
const elSimOutput = document.getElementById('exp-sim-output');
const elTitle = document.getElementById('exp-title');
const elTier = document.getElementById('exp-tier');
const elBlurb = document.getElementById('exp-blurb');
const elDecision = document.getElementById('exp-decision');
const elConcepts = document.getElementById('exp-concepts');
const elCode = document.getElementById('exp-code');
const elFilename = document.getElementById('exp-filename');
const elCursorBar = document.getElementById('wave-cursor-bar');
const elDlRtl = document.getElementById('dl-rtl-btn');
const elDlTb = document.getElementById('dl-tb-btn');
const elSimCmd = document.getElementById('exp-sim-cmd');
const retriggerBtn = document.getElementById('exp-retrigger');
const copyCodeBtn = document.getElementById('copy-code-btn');
const copyCmdBtn = document.getElementById('copy-cmd-btn');
const viewModeBtns = Array.from(document.querySelectorAll('.view-mode-btn'));

const TB_DEFAULT_IDS = new Set(['sva-checker', 'sv-uart-cov', 'uvm-alu', 'uvm-fifo', 'uvm-uart']);

let activeProject = PROJECTS[0];
let activeViewMode = 'rtl';
let explorerHoverIdx = null;
let explorerLayout = { labelW: 94, cellW: 24, maxLen: 10 };
let sweepRaf = null;
let sweepProgress = 1;

function getActiveSignals(project = activeProject) {
  if (!project) return [];
  if (activeViewMode === 'tb' && Array.isArray(project.tbSignals) && project.tbSignals.length) {
    return project.tbSignals;
  }
  return project.signals || [];
}

function getActiveCode(project = activeProject) {
  if (!project) return '';
  return activeViewMode === 'tb'
    ? (project.tbCode || project.rtlCode || '')
    : (project.rtlCode || project.tbCode || '');
}

function getActiveFile(project = activeProject) {
  if (!project) return '';
  return activeViewMode === 'tb'
    ? (project.tbFile || project.rtlFile || project.file || '')
    : (project.rtlFile || project.file || '');
}

function updateExplorerCursorReadout() {
  if (!elCursorBar || !activeProject) return;
  const sigs = getActiveSignals();
  if (explorerHoverIdx === null || explorerHoverIdx < 0 || explorerHoverIdx >= explorerLayout.maxLen) {
    elCursorBar.innerHTML = activeViewMode === 'tb'
      ? '<span class="cursor-prompt">Move pointer across verification trace to inspect scoreboard &amp; check values</span>'
      : '<span class="cursor-prompt">Move pointer across timing diagram to inspect cycle values</span>';
    return;
  }
  const parsed = parseWaveCycles(sigs);
  const pills = parsed.map((sig) => {
    const v = sig.values[explorerHoverIdx] ?? '-';
    return `<span class="cursor-pill"><strong>${sig.name}</strong>${v}</span>`;
  });
  elCursorBar.innerHTML = `<span class="cursor-pill"><strong>cycle</strong>#${explorerHoverIdx}</span>` + pills.join('');
}

function redrawExplorerWave() {
  if (!waveCanvas || !activeProject) return;
  const dark = getTheme() === 'dark';
  const sigs = getActiveSignals();
  const isTb = activeViewMode === 'tb';
  const labelW = 94;
  const maxCycles = Math.max(6, ...sigs.map((s) => s.wave.length));
  const minW = labelW + maxCycles * 56 + 16;
  const scrollWrap = waveCanvas.parentElement;
  const hostW = scrollWrap ? scrollWrap.clientWidth : 0;
  waveCanvas.style.width = hostW && hostW < minW ? `${minW}px` : '100%';
  const layout = renderWave(waveCanvas, sigs, {
    labelW,
    phase: activeProject.phase,
    lineColor: isTb ? (dark ? '#34d37c' : '#157a4c') : undefined,
    lineGlow: isTb ? (dark ? 'rgba(52, 211, 124, 0.20)' : 'rgba(21, 122, 76, 0.14)') : undefined,
    busColor: isTb ? (dark ? '#3fd0c9' : '#0a7c7e') : undefined,
    busFill: isTb ? (dark ? 'rgba(63, 208, 201, 0.15)' : 'rgba(10, 124, 126, 0.10)') : undefined,
    progress: sweepProgress,
    hoverIdx: explorerHoverIdx
  });
  if (layout) explorerLayout = layout;
  updateExplorerCursorReadout();
}

function triggerWaveSweep() {
  if (sweepRaf) cancelAnimationFrame(sweepRaf);
  if (reduceMotion) {
    sweepProgress = 1;
    redrawExplorerWave();
    return;
  }
  const start = performance.now();
  const duration = 520;
  function step(now) {
    const t = Math.min((now - start) / duration, 1);
    sweepProgress = 1 - Math.pow(1 - t, 3);
    redrawExplorerWave();
    if (t < 1) sweepRaf = requestAnimationFrame(step);
  }
  sweepRaf = requestAnimationFrame(step);
}

function renderExplorer(project, animate = true, viewMode = null) {
  const switchedProject = !activeProject || activeProject.id !== project.id;
  activeProject = project;
  if (viewMode === 'rtl' || viewMode === 'tb') {
    activeViewMode = viewMode;
  } else if (switchedProject) {
    activeViewMode = TB_DEFAULT_IDS.has(project.id) ? 'tb' : 'rtl';
  }
  explorerHoverIdx = null;

  const meta = PHASE_META[project.phase];
  const ext = project.phase === 'verilog' ? '.v' : '.sv';
  const activeFile = getActiveFile(project);
  const isTb = activeViewMode === 'tb';

  viewModeBtns.forEach((btn) => {
    const isAct = btn.dataset.view === activeViewMode;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', String(isAct));
  });

  if (waveStageEl) waveStageEl.classList.toggle('tb-mode', isTb);
  if (elWaveModeLabel) {
    elWaveModeLabel.textContent = isTb
      ? 'Verification TB & Scoreboard Trace'
      : 'RTL Hardware Timing Diagram';
  }
  if (elSimOutput) {
    elSimOutput.textContent = project.simOutput || '';
  }

  elFilename.textContent = activeFile ? activeFile.split('/').pop() : project.id.replace(/-/g, '_') + ext;
  elTitle.textContent = project.title;
  elTier.textContent = `${meta.label} · ${project.tier}`;
  elTier.style.color = meta.color;
  elBlurb.textContent = project.blurb;
  elDecision.textContent = project.decision;
  elConcepts.innerHTML = project.concepts.map((c) => `<span>${c}</span>`).join('');
  elCode.innerHTML = highlight(getActiveCode(project));

  const sourceLink = document.getElementById('exp-source-link');
  if (sourceLink) {
    if (activeFile) {
      sourceLink.href = activeFile;
      sourceLink.style.display = '';
    } else {
      sourceLink.style.display = 'none';
    }
  }

  if (elDlRtl && project.rtlFile) {
    const rtlName = project.rtlFile.split('/').pop();
    elDlRtl.href = project.rtlFile;
    elDlRtl.setAttribute('download', rtlName);
    elDlRtl.textContent = `Download RTL (${rtlName})`;
  }
  if (elDlTb && project.tbFile) {
    const tbName = project.tbFile.split('/').pop();
    elDlTb.href = project.tbFile;
    elDlTb.setAttribute('download', tbName);
    elDlTb.textContent = `Download TB (${tbName})`;
  }
  if (elSimCmd && project.simCmd) {
    elSimCmd.textContent = project.simCmd;
  }

  tabsEl.querySelectorAll('.explorer-tab').forEach((t) => {
    const isAct = t.dataset.id === project.id;
    t.classList.toggle('active', isAct);
    t.setAttribute('aria-selected', String(isAct));
  });

  if (animate) triggerWaveSweep();
  else {
    sweepProgress = 1;
    redrawExplorerWave();
  }
}

function buildTabs() {
  tabsEl.innerHTML = PROJECTS.map((p) => {
    const meta = PHASE_META[p.phase];
    return `<button type="button" role="tab" class="explorer-tab" data-id="${p.id}" style="--tabcolor:${meta.color}" aria-selected="false">
      <span class="tag-dot" aria-hidden="true"></span>
      <span>${p.title}</span>
      <span class="tag-tier">${p.tier[0]}</span>
    </button>`;
  }).join('');

  tabsEl.querySelectorAll('.explorer-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const proj = PROJECTS.find((p) => p.id === tab.dataset.id);
      if (proj) renderExplorer(proj, true);
    });
  });
}

viewModeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!activeProject || btn.dataset.view === activeViewMode) return;
    renderExplorer(activeProject, true, btn.dataset.view);
  });
});

if (waveCanvas) {
  waveCanvas.addEventListener('pointermove', (e) => {
    const rect = waveCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x >= explorerLayout.labelW) {
      const idx = Math.floor((x - explorerLayout.labelW) / explorerLayout.cellW);
      explorerHoverIdx = Math.max(0, Math.min(explorerLayout.maxLen - 1, idx));
    } else {
      explorerHoverIdx = null;
    }
    redrawExplorerWave();
  });

  waveCanvas.addEventListener('pointerleave', () => {
    explorerHoverIdx = null;
    redrawExplorerWave();
  });
}

retriggerBtn?.addEventListener('click', () => triggerWaveSweep());

copyCodeBtn?.addEventListener('click', async () => {
  if (!activeProject) return;
  try {
    await navigator.clipboard.writeText(getActiveCode(activeProject));
    copyCodeBtn.textContent = 'Copied';
    setTimeout(() => { copyCodeBtn.textContent = 'Copy'; }, 1400);
  } catch (_) {
    copyCodeBtn.textContent = 'Select code';
    setTimeout(() => { copyCodeBtn.textContent = 'Copy'; }, 1400);
  }
});

copyCmdBtn?.addEventListener('click', async () => {
  if (!activeProject || !activeProject.simCmd) return;
  try {
    await navigator.clipboard.writeText(activeProject.simCmd);
    copyCmdBtn.textContent = 'Copied!';
    setTimeout(() => { copyCmdBtn.textContent = 'Copy cmd'; }, 1400);
  } catch (_) {
    copyCmdBtn.textContent = 'Copy manually';
    setTimeout(() => { copyCmdBtn.textContent = 'Copy cmd'; }, 1400);
  }
});

buildTabs();
renderExplorer(PROJECTS[0], false, 'rtl');
window.addEventListener('resize', () => redrawExplorerWave());
onThemeChange(() => redrawExplorerWave());

/* ============================================================
   9. PROJECT GRID WITH MINI WAVEFORM SPARKLINES & PHASE FILTER
   ============================================================ */
const gridEl = document.getElementById('project-grid');
const filterWrap = document.getElementById('phase-filter');
const FEATURED_ID = 'uvm-uart';

function buildSparklineSvg(project) {
  // Choose the most expressive non-clock signal with real transitions
  const scoreSig = (s) => {
    if (s.type === 'clk') return -1;
    let flips = 0;
    for (let i = 1; i < s.wave.length; i++) {
      if (s.wave[i] !== '.' && s.wave[i] !== s.wave[i - 1]) flips++;
    }
    return flips + (s.type === 'bus' ? 0.5 : 0);
  };
  const sig = [...project.signals].sort((a, b) => scoreSig(b) - scoreSig(a))[0] || project.signals[0];
  const wave = sig.wave;
  const n = wave.length;
  const w = 240;
  const step = w / n;

  if (sig.type === 'bus') {
    let shapes = '';
    let start = null;
    const flush = (endX) => {
      if (start === null) return;
      const bw = endX - start;
      const b = Math.min(4.5, bw * 0.25);
      shapes += `<polygon points="${(start + b).toFixed(1)},4 ${(endX - b).toFixed(1)},4 ${endX.toFixed(1)},12 ${(endX - b).toFixed(1)},20 ${(start + b).toFixed(1)},20 ${start.toFixed(1)},12" fill="var(--cardcolor)" fill-opacity="0.14" stroke="var(--cardcolor)" stroke-width="1.4" stroke-opacity="0.88"/>`;
    };
    for (let i = 0; i < n; i++) {
      const ch = wave[i];
      const x = i * step;
      if (ch === '.') continue;
      if (ch === 'x' || ch === '0') {
        flush(x);
        start = null;
        shapes += `<line x1="${x.toFixed(1)}" y1="12" x2="${(x + step).toFixed(1)}" y2="12" stroke="var(--cardcolor)" stroke-opacity="0.35" stroke-width="1.2"/>`;
      } else {
        flush(x);
        start = x;
      }
    }
    flush(w);
    return `<svg viewBox="0 0 ${w} 24" preserveAspectRatio="none" aria-hidden="true">${shapes}</svg>`;
  }

  let d = '';
  let prevY = 19;
  for (let i = 0; i < n; i++) {
    const ch = wave[i];
    let y = prevY;
    if (ch === '1') y = 4;
    else if (ch === '0') y = 20;
    else if (ch === 'x') y = 12;
    const x = i * step;
    if (i === 0) d += `M ${x.toFixed(1)} ${y}`;
    else if (y !== prevY) d += ` L ${x.toFixed(1)} ${y}`;
    d += ` L ${(x + step).toFixed(1)} ${y}`;
    prevY = y;
  }

  return `<svg viewBox="0 0 ${w} 24" preserveAspectRatio="none" aria-hidden="true">
    <path d="${d}" fill="none" stroke="var(--cardcolor)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
  </svg>`;
}

const projectSearchEl = document.getElementById('project-search');
const projectEmptyEl = document.getElementById('project-empty');
const projectResetBtn = document.getElementById('project-reset-btn');
let activePhaseFilter = 'all';
let activeSearchQuery = '';

function renderProjects(filterPhase = activePhaseFilter, searchQuery = activeSearchQuery) {
  activePhaseFilter = filterPhase;
  activeSearchQuery = searchQuery;
  const q = searchQuery.trim().toLowerCase();

  const list = PROJECTS.filter((p) => {
    if (filterPhase !== 'all' && p.phase !== filterPhase) return false;
    if (!q) return true;
    const haystack = [
      p.title,
      p.blurb,
      p.tier,
      p.phase,
      PHASE_META[p.phase]?.label || '',
      p.decision || '',
      p.rtlFile || '',
      p.tbFile || '',
      ...(p.concepts || [])
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });

  if (projectEmptyEl) {
    projectEmptyEl.hidden = list.length > 0;
  }

  gridEl.innerHTML = list.map((p, idx) => {
    const meta = PHASE_META[p.phase];
    const featured = p.id === FEATURED_ID && filterPhase === 'all' && !q;
    return `<article class="project-card surface-card${featured ? ' featured' : ''}" data-id="${p.id}" style="--cardcolor:${meta.color};--i:${idx}" tabindex="0" role="button">
      <div class="project-card-top">
        <span class="phase-tag">${meta.label}</span>
        <span class="tier-tag">${featured ? 'Flagship · ' : ''}${p.tier}</span>
      </div>
      <h3>${p.title}</h3>
      <p>${p.blurb}</p>
      <div class="card-sparkline">${buildSparklineSvg(p)}</div>
      ${featured ? `
        <p class="featured-decision">${p.decision}</p>
        <div class="coverage-meter">
          <span>Coverage target</span>
          <div class="coverage-track"><div class="coverage-fill"></div></div>
          <span>99.0%</span>
        </div>
      ` : ''}
      <span class="view-link">Inspect RTL &amp; TB waveforms</span>
    </article>`;
  }).join('');

  bindGlassSpecular(gridEl);

  gridEl.querySelectorAll('.project-card').forEach((card) => {
    const openProj = () => {
      const proj = PROJECTS.find((p) => p.id === card.dataset.id);
      if (!proj) return;
      window.activateHubPane?.('explorer', false);
      renderExplorer(proj, true);
      document.getElementById('work-hub')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const tab = tabsEl.querySelector(`[data-id="${proj.id}"]`);
      tab?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    };
    card.addEventListener('click', openProj);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProj();
      }
    });
  });
}

filterWrap?.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    filterWrap.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderProjects(btn.dataset.filter, activeSearchQuery);
  });
});

projectSearchEl?.addEventListener('input', (e) => {
  renderProjects(activePhaseFilter, e.target.value || '');
});

projectResetBtn?.addEventListener('click', () => {
  if (projectSearchEl) projectSearchEl.value = '';
  filterWrap?.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b.dataset.filter === 'all'));
  renderProjects('all', '');
});

renderProjects('all', '');

/* ============================================================
   10. RV32I MINI DATAPATH INTERACTIVE STEPPER
   ============================================================ */
const RV_MODES = {
  rtype: {
    stages: ['pc', 'imem', 'reg', 'alu', 'wb'],
    wires: ['w1', 'w2', 'w3', 'w5'],
    inst: 'add rd, rs1, rs2',
    ctrl: 'RegWrite=1 · ALUSrc=0 · MemRead=0 · ResultSrc=ALU'
  },
  load: {
    stages: ['pc', 'imem', 'reg', 'alu', 'dmem', 'wb'],
    wires: ['w1', 'w2', 'w3', 'w4', 'w5'],
    inst: 'lw rd, imm(rs1)',
    ctrl: 'RegWrite=1 · ALUSrc=1 · MemRead=1 · ResultSrc=DMEM'
  },
  store: {
    stages: ['pc', 'imem', 'reg', 'alu', 'dmem'],
    wires: ['w1', 'w2', 'w3', 'w4'],
    inst: 'sw rs2, imm(rs1)',
    ctrl: 'RegWrite=0 · ALUSrc=1 · MemWrite=1 · Bypass WB'
  },
  branch: {
    stages: ['pc', 'imem', 'reg', 'alu'],
    wires: ['w1', 'w2', 'w3'],
    inst: 'beq rs1, rs2, label',
    ctrl: 'Branch=1 · ZeroFlag->PCSrc · PC <- PC + imm'
  }
};

const rvButtons = document.querySelectorAll('.rv-inst-btn');
const rvStages = document.querySelectorAll('.rv-stage');
const rvWires = document.querySelectorAll('.rv-wire');
const rvDetail = document.getElementById('rv-detail');

rvButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = RV_MODES[btn.dataset.inst];
    if (!mode) return;
    rvButtons.forEach((b) => b.classList.toggle('active', b === btn));
    rvStages.forEach((s) => s.classList.toggle('active', mode.stages.includes(s.dataset.stage)));
    rvWires.forEach((w) => w.classList.toggle('active', mode.wires.includes(w.dataset.wire)));
    if (rvDetail) {
      rvDetail.innerHTML = `<code>${mode.inst}:</code> <span>${mode.ctrl}</span>`;
    }
  });
});

/* ---- AMS UVM AI Agent Mini Preview on Homepage ---- */
const AMS_MINI_MODES = {
  iter1: {
    title: '27-Bin PVT Cross-Coverage',
    val: '15 / 27 (55.6%)',
    width: '55.6%',
    fault: false,
    tag: 'Iter 1 baseline',
    desc: 'Random sweep hits 15/27 PVT corners; agent targets 12 uncovered holes next.'
  },
  iter2: {
    title: '27-Bin PVT Cross-Coverage',
    val: '22 / 27 (81.5%)',
    width: '81.5%',
    fault: false,
    tag: 'Iter 2 directed',
    desc: 'Agent drives C++ Verilator harness across FF/SS voltage-temp corners (+7 bins).'
  },
  iter3: {
    title: '27-Bin PVT Cross-Coverage',
    val: '27 / 27 (100%)',
    width: '100%',
    fault: false,
    tag: 'Iter 3 closed',
    desc: '100% PVT closure achieved in 3 iterations across all 4 mixed-signal assertions.'
  },
  triage: {
    title: 'Automated Fault Triage (4 Assertions)',
    val: '6 failing txns -> trim[2] SA0',
    width: '100%',
    fault: true,
    tag: 'Root cause isolated',
    desc: 'Correlated 6 Vout_tol/pgood failures with trim[2]==1 (-80 mV) to pinpoint trim[2] stuck-at-0.'
  }
};

const amsPrevBtns = document.querySelectorAll('.ams-prev-btn');
const amsMiniTitle = document.getElementById('ams-mini-title');
const amsMiniVal = document.getElementById('ams-mini-val');
const amsMiniFill = document.getElementById('ams-mini-fill');
const amsMiniDetail = document.getElementById('ams-mini-detail');

amsPrevBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const m = AMS_MINI_MODES[btn.dataset.ams];
    if (!m) return;
    amsPrevBtns.forEach((b) => b.classList.toggle('active', b === btn));
    if (amsMiniTitle) amsMiniTitle.textContent = m.title;
    if (amsMiniVal) amsMiniVal.textContent = m.val;
    if (amsMiniFill) {
      amsMiniFill.style.width = m.width;
      amsMiniFill.classList.toggle('fault', m.fault);
    }
    if (amsMiniDetail) {
      amsMiniDetail.innerHTML = `<code>${m.tag}:</code> <span>${m.desc}</span>`;
    }
  });
});

/* ============================================================
   11. INTERACTIVE UVM ARCHITECTURE INSPECTOR
   ============================================================ */
const ARCH_INFO = {
  uvm_test: {
    tag: 'uvm_test',
    desc: 'Top-level test class that configures the environment via uvm_config_db, starts stimulus sequences, and controls run_phase completion with objections.',
    project: 'uvm-uart'
  },
  uvm_env: {
    tag: 'uvm_env',
    desc: 'Container assembling active/passive agents, virtual sequencers, coverage collectors, and scoreboards during build_phase and connect_phase.',
    project: 'uvm-fifo'
  },
  uvm_agent: {
    tag: 'uvm_agent',
    desc: 'Protocol-scoped verification unit encapsulating the sequencer, driver, and monitor so the entire interface can be reused across projects.',
    project: 'uvm-fifo'
  },
  uvm_sequence: {
    tag: 'uvm_sequence',
    desc: 'Generates constrained-random transaction items (uvm_sequence_item) with weighted distributions to hit corner cases without hand-written directed tests.',
    project: 'uvm-uart'
  },
  sequencer: {
    tag: 'uvm_sequencer',
    desc: 'Arbitrates stimulus streams from one or more sequences and hands transactions to the driver over TLM get_next_item / item_done handshakes.',
    project: 'uvm-uart'
  },
  driver: {
    tag: 'uvm_driver',
    desc: 'Converts abstract transaction objects into cycle-accurate pin toggles on the virtual interface connected to the DUT.',
    project: 'uvm-alu'
  },
  monitor: {
    tag: 'uvm_monitor',
    desc: 'Passively samples DUT pin activity on the virtual interface, reconstructs transactions, samples functional coverage, and broadcasts via analysis_port.',
    project: 'uvm-uart'
  },
  scoreboard: {
    tag: 'uvm_scoreboard',
    desc: 'Runs an independent queue-based reference model subscribed to monitor analysis ports, flagging any mismatch automatically.',
    project: 'uvm-alu'
  },
  dut: {
    tag: 'DUT · RTL',
    desc: 'The synthesizable Verilog/SystemVerilog hardware block under verification, connected exclusively through a virtual interface with zero testbench hacks inside RTL.',
    project: 'uart'
  }
};

const archNodes = document.querySelectorAll('.arch-node');
const archWires = document.querySelectorAll('.arch-wires .wire');
const archTag = document.getElementById('arch-node-tag');
const archDesc = document.getElementById('arch-node-desc');
const archJumpBtn = document.getElementById('arch-jump-btn');

function selectArchNode(nodeId) {
  const info = ARCH_INFO[nodeId];
  if (!info) return;
  archNodes.forEach((n) => n.classList.toggle('active', n.dataset.node === nodeId));
  archWires.forEach((w) => {
    const linked = w.dataset.from === nodeId || w.dataset.to === nodeId;
    w.classList.toggle('active', linked);
  });
  if (archTag) archTag.textContent = info.tag;
  if (archDesc) archDesc.textContent = info.desc;
  if (archJumpBtn) archJumpBtn.dataset.project = info.project;
}

archNodes.forEach((n) => {
  n.addEventListener('click', () => selectArchNode(n.dataset.node));
  n.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectArchNode(n.dataset.node);
    }
  });
});

archJumpBtn?.addEventListener('click', () => {
  const proj = PROJECTS.find((p) => p.id === archJumpBtn.dataset.project);
  if (!proj) return;
  window.activateHubPane?.('explorer', false);
  renderExplorer(proj, true);
  document.getElementById('work-hub')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const tab = tabsEl.querySelector(`[data-id="${proj.id}"]`);
  tab?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
});

selectArchNode('uvm_test');

/* ============================================================
   12. EXPERIENCE & POSITIONS OF RESPONSIBILITY SWITCHER
   ============================================================ */
const EXPERIENCE_ROLES = {
  placement: {
    badge: 'Leadership · Active',
    title: 'Placement Coordinator, M.Tech ECE',
    org: 'Indian Institute of Information Technology, Allahabad',
    period: 'Mar 2026 to Present',
    skills: ['Semiconductor Outreach', 'Recruiter Relations', 'Placement Brochure', 'Campus Hiring'],
    bullets: [
      'Coordinate placement outreach and communication with semiconductor and hardware recruiters including <strong>Qualcomm, Renesas, Infineon, Cadence, and NXP</strong>.',
      'Create recruitment materials, including LinkedIn placement announcements and a redesigned placement brochure for the <strong>2026–27 placement cycle</strong>.'
    ]
  },
  hcl: {
    badge: 'Industry Experience',
    title: 'Graduate Engineer Trainee (Database Administrator)',
    org: 'HCL Tech, Noida',
    period: 'Sep 2023 to Nov 2024',
    skills: ['SQL & MySQL', 'Backup & Recovery', 'Job Scheduling', 'Change Management'],
    bullets: [
      'Assisted with enterprise user management, scheduled backups, job automation, performance monitoring, and production log review.',
      'Prepared operational documentation and followed structured <strong>change management procedures</strong> for production database updates.'
    ]
  },
  nielit: {
    badge: 'Hardware Internship',
    title: 'VLSI Design Intern (Verilog)',
    org: 'NIELIT, Haridwar, Uttarakhand',
    period: 'Dec 2020 to Jan 2021',
    skills: ['Verilog RTL', 'Combinational & Sequential Logic', 'Testbenches', 'Waveform Analysis'],
    bullets: [
      'Designed and simulated combinational and sequential Verilog modules including <strong>adders, multiplexers, counters, and registers</strong>.',
      'Authored testbenches and performed waveform analysis to validate timing behavior and functional correctness.'
    ]
  },
  campus: {
    badge: 'Campus Leadership · IIITA',
    title: 'Logistics Team Lead & Tug of War Captain',
    org: 'Career & Industry Connect 2026 · Effervescence 2026, IIIT Allahabad',
    period: '2026',
    skills: ['Event Logistics', 'Team Leadership', 'Industry Coordination', 'Operations'],
    bullets: [
      'Served as <strong>Logistics Team Lead</strong> for Career &amp; Industry Connect 2026 at IIIT Allahabad, coordinating event schedules and recruiter operations.',
      'Captained the <strong>IIITA Tug of War (Effervescence 2026)</strong> squad to the championship title.'
    ]
  }
};

(function initExperienceTabs() {
  const rail = document.getElementById('exp-rail');
  const indicator = document.getElementById('exp-rail-indicator');
  const panel = document.getElementById('exp-panel');
  const panelInner = document.getElementById('exp-panel-inner');
  const tabs = Array.from(document.querySelectorAll('.exp-tab[data-role]'));
  if (!rail || !tabs.length) return;

  const elBadge = document.getElementById('exp-role-badge');
  const elTitle = document.getElementById('exp-role-title');
  const elOrg = document.getElementById('exp-role-org');
  const elPeriod = document.getElementById('exp-role-period');
  const elSkills = document.getElementById('exp-role-skills');
  const elBullets = document.getElementById('exp-role-bullets');
  let switchTimer = null;

  function positionIndicator(tab) {
    if (!indicator || !tab) return;
    indicator.style.transform = `translateY(${tab.offsetTop}px)`;
    indicator.style.height = `${tab.offsetHeight}px`;
  }

  function populateRole(key) {
    const data = EXPERIENCE_ROLES[key];
    if (!data) return;
    if (elBadge) elBadge.textContent = data.badge;
    if (elTitle) elTitle.textContent = data.title;
    if (elOrg) elOrg.textContent = data.org;
    if (elPeriod) elPeriod.textContent = data.period;
    if (elSkills) elSkills.innerHTML = data.skills.map((s) => `<span>${s}</span>`).join('');
    if (elBullets) elBullets.innerHTML = data.bullets.map((b) => `<li>${b}</li>`).join('');
  }

  function activateTab(tab, animate = true) {
    const key = tab.dataset.role;
    tabs.forEach((t) => {
      const act = t === tab;
      t.classList.toggle('active', act);
      t.setAttribute('aria-selected', String(act));
    });
    if (panel) panel.setAttribute('aria-labelledby', tab.id);
    positionIndicator(tab);

    if (!animate || reduceMotion || !panelInner) {
      populateRole(key);
      return;
    }
    clearTimeout(switchTimer);
    panelInner.classList.add('switching');
    switchTimer = setTimeout(() => {
      populateRole(key);
      panelInner.classList.remove('switching');
    }, 150);
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => activateTab(tab, true));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const nextIdx = e.key === 'ArrowDown'
          ? (idx + 1) % tabs.length
          : (idx - 1 + tabs.length) % tabs.length;
        tabs[nextIdx].focus();
        activateTab(tabs[nextIdx], true);
      }
    });
  });

  window.addEventListener('resize', () => {
    const active = tabs.find((t) => t.classList.contains('active')) || tabs[0];
    positionIndicator(active);
  });

  activateTab(tabs[0], false);
  setTimeout(() => positionIndicator(tabs[0]), 80);
})();

/* ============================================================
   13. RIGHT-EDGE MAGNETIC VERNIER RULER (Spring Physics)
   ============================================================ */
(function initVernierNav() {
  const nav = document.getElementById('vernier-nav');
  const track = document.getElementById('vernier-track');
  if (!nav || !track) return;

  const ticks = Array.from(track.querySelectorAll('.vernier-tick')).map((el) => ({
    el,
    isMajor: el.classList.contains('major'),
    base: el.classList.contains('major') ? 22 : 11,
    current: el.classList.contains('major') ? 22 : 11,
    target: el.classList.contains('major') ? 22 : 11
  }));

  let rafId = null;

  function stepSpring() {
    let moving = false;
    for (const t of ticks) {
      const diff = t.target - t.current;
      if (Math.abs(diff) > 0.12) {
        t.current += diff * 0.24;
        t.el.style.width = `${t.current.toFixed(1)}px`;
        moving = true;
      } else if (t.current !== t.target) {
        t.current = t.target;
        t.el.style.width = `${t.current.toFixed(1)}px`;
      }
    }
    rafId = moving ? requestAnimationFrame(stepSpring) : null;
  }

  function kickSpring() {
    if (reduceMotion) {
      ticks.forEach((t) => {
        t.current = t.target;
        t.el.style.width = `${t.current.toFixed(1)}px`;
      });
      return;
    }
    if (!rafId) rafId = requestAnimationFrame(stepSpring);
  }

  track.addEventListener('pointerenter', () => {
    nav.classList.add('expanded');
    ticks.forEach((t) => {
      if (t.isMajor) t.target = 34;
    });
    kickSpring();
  });

  track.addEventListener('pointermove', (e) => {
    const py = e.clientY;
    for (const t of ticks) {
      const rect = t.el.getBoundingClientRect();
      const centerY = rect.top + rect.height * 0.5;
      const dist = Math.abs(py - centerY);
      const influence = Math.exp(-(dist * dist) / (2 * 64 * 64));
      t.target = t.isMajor
        ? 30 + influence * 34
        : 12 + influence * 46;
    }
    kickSpring();
  });

  track.addEventListener('pointerleave', () => {
    nav.classList.remove('expanded');
    ticks.forEach((t) => {
      t.target = t.base;
    });
    kickSpring();
  });
})();

/* ============================================================
   14. COPY EMAIL + SCROLL CHOREOGRAPHY + CASE-INSENSITIVE HASH + YEAR
   ============================================================ */
const copyEmailBtn = document.getElementById('copy-email-btn');
const copyEmailText = document.getElementById('copy-email-text');
copyEmailBtn?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('adarshkumar.ak84@gmail.com');
    if (copyEmailText) copyEmailText.textContent = 'Copied!';
    setTimeout(() => { if (copyEmailText) copyEmailText.textContent = 'Copy'; }, 1600);
  } catch (_) {}
});

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

// Support capitalized hash links such as #Education, #Experience, #Projects (initial load & same-page hashchange)
function handleCaseInsensitiveHash() {
  const hash = window.location.hash;
  if (!hash || hash.length < 2) return;
  const raw = hash.slice(1);
  if (document.getElementById(raw)) return;
  const lower = document.getElementById(raw.toLowerCase());
  if (lower) {
    setTimeout(() => lower.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }), 60);
  }
}
handleCaseInsensitiveHash();
window.addEventListener('hashchange', handleCaseInsensitiveHash);

if (!reduceMotion && 'IntersectionObserver' in window) {
  const revealIo = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.remove('pending');
        e.target.classList.add('visible');
        revealIo.unobserve(e.target);
      }
    });
  }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });

  document.querySelectorAll('.reveal, .stagger-group').forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.94) {
      el.classList.add('pending');
      revealIo.observe(el);
    } else {
      el.classList.add('visible');
    }
  });

  // Observe non-collapsed parent meter tracks so scaleX(0) children never get skipped
  const animateEduBars = () => {
    document.querySelectorAll('.edu-meter-fill').forEach((bar) => bar.classList.add('animated'));
  };
  const eduSec = document.getElementById('education');
  if (eduSec) {
    const eduRect = eduSec.getBoundingClientRect();
    if (eduRect.top < window.innerHeight && eduRect.bottom > 0) {
      animateEduBars();
    } else {
      const eduIo = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          animateEduBars();
          eduIo.disconnect();
        }
      }, { threshold: 0.04 });
      eduIo.observe(eduSec);
    }
  } else {
    animateEduBars();
  }
} else {
  document.querySelectorAll('.edu-meter-fill').forEach((bar) => bar.classList.add('animated'));
  document.querySelectorAll('.stagger-group').forEach((g) => g.classList.add('visible'));
}
