/* ============================================================
   MOBILE NAV
   ============================================================ */
const navToggle = document.getElementById('nav-toggle');
const navLinks = document.getElementById('nav-links');
navToggle?.addEventListener('click', () => {
  navLinks.classList.toggle('open');
});
navLinks?.querySelectorAll('a').forEach(a =>
  a.addEventListener('click', () => navLinks.classList.remove('open'))
);

/* ============================================================
   WAVEFORM RENDERER (shared by hero ambient scope + explorer)
   Custom canvas-based renderer -- no external charting lib.
   Grammar: '0'/'1' level, 'x' unknown, '.' hold, digit 2-9 = new
   bus value (index into that signal's `data` array).
   ============================================================ */
function renderWave(canvas, signals, opts = {}) {
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  canvas.width = cssW * dpr;
  canvas.height = cssH * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const labelW = opts.labelW ?? 78;
  const rowH = cssH / signals.length;
  const maxLen = Math.max(...signals.map(s => s.wave.length));
  const cellW = (cssW - labelW - 12) / maxLen;

  const colors = {
    grid: 'rgba(139,147,163,0.10)',
    line: opts.lineColor || '#4fd6d2',
    label: '#8b93a3',
    bus: opts.busColor || '#b18cff',
    busText: '#0a0d12',
    clk: '#5b6473'
  };

  ctx.font = '11px "JetBrains Mono", monospace';

  signals.forEach((sig, row) => {
    const yTop = row * rowH;
    const yMid = yTop + rowH / 2;
    const yHi = yTop + rowH * 0.24;
    const yLo = yTop + rowH * 0.76;

    // label
    ctx.fillStyle = colors.label;
    ctx.textBaseline = 'middle';
    ctx.fillText(sig.name, 4, yMid);

    // row divider
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(labelW, yTop);
    ctx.lineTo(cssW, yTop);
    ctx.stroke();

    let x = labelW;
    let prevLevel = null;
    let dataIdx = 0;
    let busStartX = null;
    let busLabel = '';

    const flushBus = (endX) => {
      if (busStartX === null) return;
      const w = endX - busStartX;
      ctx.fillStyle = 'rgba(177,140,255,0.12)';
      ctx.strokeStyle = colors.bus;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(busStartX + 5, yHi);
      ctx.lineTo(endX - 5, yHi);
      ctx.lineTo(endX, yMid);
      ctx.lineTo(endX - 5, yLo);
      ctx.lineTo(busStartX + 5, yLo);
      ctx.lineTo(busStartX, yMid);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (w > 30) {
        ctx.fillStyle = '#e7eaf0';
        ctx.textAlign = 'center';
        ctx.fillText(busLabel, busStartX + w / 2, yMid);
        ctx.textAlign = 'left';
      }
    };

    for (let i = 0; i < sig.wave.length; i++) {
      const ch = sig.wave[i];
      const cx = x;

      if (sig.type === 'clk') {
        ctx.strokeStyle = colors.clk;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const half = cellW / 2;
        ctx.moveTo(cx, yLo);
        ctx.lineTo(cx, yHi);
        ctx.lineTo(cx + half, yHi);
        ctx.lineTo(cx + half, yLo);
        ctx.lineTo(cx + cellW, yLo);
        ctx.stroke();
      } else if (sig.type === 'bus') {
        if (ch === '.' ) {
          // continue current bus block
        } else if (ch === 'x' || ch === '0') {
          flushBus(cx);
          busStartX = null;
        } else if (/[2-9]/.test(ch)) {
          flushBus(cx);
          busStartX = cx;
          busLabel = sig.data ? sig.data[dataIdx++] ?? '' : '';
        }
      } else {
        // bit lane
        let level = ch;
        if (ch === '.') level = prevLevel;
        const y = level === '1' ? yHi : level === 'x' ? yMid : yLo;
        ctx.strokeStyle = level === 'x' ? '#5b6473' : colors.line;
        ctx.lineWidth = 1.6;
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
        prevLevel = level;
      }
      x += cellW;
    }
    if (sig.type === 'bus') flushBus(x);
  });
}

/* ---- ambient hero scope: gentle looping demo signal ---- */
function startHeroScope() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const signals = [
    { name: 'clk',    type: 'clk', wave: 'p'.repeat(24) },
    { name: 'valid',  type: 'bit', wave: '01111000111100001111000.' },
    { name: 'ready',  type: 'bit', wave: '00111100001111000011110.' },
    { name: 'data',   type: 'bus', wave: 'x2.3.x2.3.x2.3.x2.3.x2.3', data: ['A5','3C','A5','3C','A5','3C','A5','3C','A5','3C'] }
  ];
  let offset = 0;
  function tick() {
    // rotate wave strings to create a slow "scrolling scope" feel
    const rotated = signals.map(s => ({
      ...s,
      wave: s.wave.slice(offset % s.wave.length) + s.wave.slice(0, offset % s.wave.length)
    }));
    renderWave(canvas, rotated, { labelW: 56, lineColor: '#4fd6d2', busColor: '#b18cff' });
  }
  tick();
  setInterval(() => { offset += 1; tick(); }, 900);
  window.addEventListener('resize', tick);
}
startHeroScope();

/* ============================================================
   CODE HIGHLIGHTER (lightweight, no external lib)
   ============================================================ */
const KEYWORDS = [
  'module','endmodule','input','output','inout','wire','reg','logic','parameter',
  'localparam','always','always_ff','always_comb','always_latch','posedge','negedge',
  'assign','begin','end','if','else','case','casex','endcase','default','function',
  'endfunction','task','endtask','class','endclass','extends','virtual','interface',
  'endinterface','modport','typedef','struct','packed','enum','rand','constraint',
  'property','endproperty','assert','cover','disable','iff','import','export','new',
  'super','this','forever','repeat','for','while','return','static','protected','local'
];
const TYPES = ['uvm_component','uvm_object','uvm_driver','uvm_monitor','uvm_scoreboard',
  'uvm_sequence','uvm_sequencer','uvm_sequence_item','uvm_test','uvm_env','uvm_agent',
  'uvm_analysis_port','uvm_analysis_imp','uvm_analysis_imp_push','uvm_analysis_imp_pop',
  'uvm_phase','uvm_config_db'];

function highlight(code) {
  let escaped = code
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // comments
  escaped = escaped.replace(/(\/\/.*$)/gm, '§CMT§$1§/CMT§');
  // strings
  escaped = escaped.replace(/("(?:[^"\\]|\\.)*")/g, '§STR§$1§/STR§');
  // numbers incl verilog sized literals
  escaped = escaped.replace(/\b(\d+'[bhdBHD][0-9a-fA-Fxz_]+|\d+\.\d+|\d+)\b/g, '§NUM§$1§/NUM§');
  // uvm macros
  escaped = escaped.replace(/(`uvm_\w+)/g, '§FN§$1§/FN§');
  // function-ish calls
  escaped = escaped.replace(/\b([a-zA-Z_]\w*)(?=\()/g, (m, p1) =>
    KEYWORDS.includes(p1) ? m : `§FN§${p1}§/FN§`);
  // types
  TYPES.forEach(t => {
    escaped = escaped.replace(new RegExp(`\\b${t}\\b`, 'g'), `§TYPE§${t}§/TYPE§`);
  });
  // keywords
  KEYWORDS.forEach(k => {
    escaped = escaped.replace(new RegExp(`\\b${k}\\b`, 'g'), `§KW§${k}§/KW§`);
  });

  escaped = escaped
    .replace(/§CMT§/g, '<span class="tok-cmt">').replace(/§\/CMT§/g, '</span>')
    .replace(/§STR§/g, '<span class="tok-str">').replace(/§\/STR§/g, '</span>')
    .replace(/§NUM§/g, '<span class="tok-num">').replace(/§\/NUM§/g, '</span>')
    .replace(/§FN§/g, '<span class="tok-fn">').replace(/§\/FN§/g, '</span>')
    .replace(/§TYPE§/g, '<span class="tok-type">').replace(/§\/TYPE§/g, '</span>')
    .replace(/§KW§/g, '<span class="tok-kw">').replace(/§\/KW§/g, '</span>');

  return escaped;
}

/* ============================================================
   EXPLORER (signature interactive element)
   ============================================================ */
const tabsEl = document.getElementById('explorer-tabs');
const waveCanvas = document.getElementById('wave-canvas');
const elTitle = document.getElementById('exp-title');
const elTier = document.getElementById('exp-tier');
const elBlurb = document.getElementById('exp-blurb');
const elDecisionHead = document.getElementById('exp-decision-head');
const elDecision = document.getElementById('exp-decision');
const elConcepts = document.getElementById('exp-concepts');
const elCode = document.getElementById('exp-code');
const elFilename = document.getElementById('exp-filename');

function renderExplorer(project) {
  const meta = PHASE_META[project.phase];
  const ext = project.phase === 'verilog' ? '.v' : '.sv';
  elFilename.textContent = project.file ? project.file.split('/').pop() : project.id.replace(/-/g, '_') + ext;
  elTitle.textContent = project.title;
  elTier.textContent = `${meta.label} · ${project.tier}`;
  elBlurb.textContent = project.blurb;
  elDecision.textContent = project.decision;
  elConcepts.innerHTML = project.concepts.map(c => `<span>${c}</span>`).join('');
  elCode.innerHTML = highlight(project.code);
  renderWave(waveCanvas, project.signals, { labelW: 92 });

  const sourceLink = document.getElementById('exp-source-link');
  if (sourceLink) {
    if (project.file) {
      sourceLink.href = project.file;
      sourceLink.style.display = '';
    } else {
      sourceLink.style.display = 'none';
    }
  }

  tabsEl.querySelectorAll('.explorer-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.id === project.id);
    if (t.dataset.id === project.id) {
      t.style.setProperty('--tabcolor', meta.color);
    }
  });
}

function buildTabs() {
  tabsEl.innerHTML = PROJECTS.map(p => {
    const meta = PHASE_META[p.phase];
    return `<div class="explorer-tab" data-id="${p.id}" style="--tabcolor:${meta.color}">
      <span class="tag" style="background:${meta.color}">${p.tier[0]}</span>
      ${p.title}
    </div>`;
  }).join('');

  tabsEl.querySelectorAll('.explorer-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const proj = PROJECTS.find(p => p.id === tab.dataset.id);
      renderExplorer(proj);
    });
  });
}

buildTabs();
renderExplorer(PROJECTS[0]);
window.addEventListener('resize', () => {
  const active = PROJECTS.find(p => p.id === tabsEl.querySelector('.active')?.dataset.id) || PROJECTS[0];
  renderWave(waveCanvas, active.signals, { labelW: 92 });
});

/* ============================================================
   PROJECT GRID (renders all 9, click -> jump to explorer)
   ============================================================ */
const gridEl = document.getElementById('project-grid');
const FEATURED_ID = 'uvm-uart';
gridEl.innerHTML = PROJECTS.map(p => {
  const meta = PHASE_META[p.phase];
  const featured = p.id === FEATURED_ID;
  return `<div class="project-card${featured ? ' featured' : ''}" data-id="${p.id}" style="--cardcolor:${meta.color}">
    <div class="project-card-top">
      <span class="phase-tag" style="--cardcolor:${meta.color}">${meta.label}</span>
      <span class="tier-tag">${featured ? 'Flagship · ' : ''}${p.tier}</span>
    </div>
    <h3>${p.title}</h3>
    <p>${p.blurb}</p>
    ${featured ? `<p class="featured-decision">${p.decision}</p>` : ''}
    <span class="view-link">Open in Waveform Explorer &rarr;</span>
  </div>`;
}).join('');

gridEl.querySelectorAll('.project-card').forEach(card => {
  card.addEventListener('click', () => {
    const proj = PROJECTS.find(p => p.id === card.dataset.id);
    renderExplorer(proj);
    document.getElementById('explorer').scrollIntoView({ behavior: 'smooth', block: 'start' });
    const tab = tabsEl.querySelector(`[data-id="${proj.id}"]`);
    tab?.scrollIntoView({ behavior: 'smooth', inline: 'center' });
  });
});

/* ============================================================
   REVEAL ON SCROLL (subtle, respects reduced motion)
   ============================================================ */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduceMotion && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.style.transition = 'opacity .6s ease, transform .6s ease';
        e.target.style.opacity = 1;
        e.target.style.transform = 'translateY(0)';
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.15 });

  document.querySelectorAll('.reveal').forEach(el => {
    el.style.opacity = 0;
    el.style.transform = 'translateY(18px)';
    io.observe(el);
  });
}
