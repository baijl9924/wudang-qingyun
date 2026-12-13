/** Monet-Inspired Serene Gallery HUD & Living Hero Foreground Parallax for 「太和入山」.
 * Features:
 *   - Hero pre-enter viscous pointer parallax on sunlit Wudang pine archway + calm drifting morning leaves
 *   - Full-bleed peripheral optical blur (.wdi-edge) + organic grain/vignette (.wdi-grain) — zero cramped black bars
 *   - Asymmetric alternating poetry block (bl / tl / ml) with phrase-by-phrase soft de-blurring emergence
 *   - Upper-right rolling serif historical year (1412 -> 1424 -> 1552 -> 2026)
 *   - Minimalist gallery bottom chrome: 3 hairline progress bars, breathing scroll cue, quiet text controls */
import { clamp01, ease, chapterPos } from './interlude-config.js?v=6';

function mountGentleLeafCanvas(canvas, shouldStop) {
  if (!canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let w = 0, h = 0, raf = 0, alive = true;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = canvas.width = Math.round(window.innerWidth * dpr);
    h = canvas.height = Math.round(window.innerHeight * dpr);
  };
  resize();
  window.addEventListener('resize', resize);

  // Soft sunlit ginkgo gold, warm dawn ivory & pale jade-mist motes (inspired by Monet muiPetals!)
  const palette = ['#f4d799', '#ebd08a', '#fff4d9', '#f7e4b4', '#d8e3c4', '#f2cf84'];
  const count = window.innerWidth < 760 ? 14 : 26;
  const spawn = (init) => ({
    x: Math.random() * w,
    y: init ? Math.random() * h : -18 - Math.random() * h * 0.25,
    r: ((4.2 + Math.random() * 5.8) * w) / 1440,
    vx: ((0.14 + Math.random() * 0.28) * w) / 1440,
    vy: ((0.20 + Math.random() * 0.36) * h) / 900,
    a: Math.random() * 6.283,
    va: (Math.random() - 0.5) * 0.025,
    f: Math.random() * 6.283,
    vf: 0.014 + Math.random() * 0.022,
    c: palette[(Math.random() * palette.length) | 0],
    o: 0.40 + Math.random() * 0.36
  });
  const leaves = Array.from({ length: count }, () => spawn(true));
  let last = performance.now();

  const step = (now) => {
    if (!alive) return;
    if (shouldStop?.()) { ctx.clearRect(0, 0, w, h); alive = false; return; }
    const dt = Math.min(2.5, (now - last) / 16.7);
    last = now;
    const breeze = Math.sin(now / 2800) * 0.55 + Math.sin(now / 1100) * 0.18;
    ctx.clearRect(0, 0, w, h);
    for (const u of leaves) {
      u.f += u.vf * dt;
      u.a += u.va * dt;
      u.x += (u.vx + breeze * u.vx * 1.35 + Math.sin(u.f) * u.vx * 0.7) * dt;
      u.y += (u.vy + Math.cos(u.f * 0.7) * u.vy * 0.3) * dt;
      if (u.y > h + 20 || u.x > w + 25) Object.assign(u, spawn(false), { x: Math.random() * w * 0.9 - w * 0.1 });
      const flip = Math.abs(Math.sin(u.f));
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.rotate(u.a);
      ctx.scale(1, 0.38 + 0.62 * flip);
      ctx.globalAlpha = u.o * (0.55 + 0.45 * flip);
      ctx.fillStyle = u.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, u.r, u.r * 0.56, 0, 0, 6.283);
      ctx.fill();
      ctx.restore();
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);

  return () => {
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    ctx.clearRect(0, 0, w, h);
  };
}

let heroParallaxBound = false;
function initHeroForegroundParallax() {
  if (heroParallaxBound || typeof document === 'undefined') return;
  heroParallaxBound = true;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const gateLayer = document.getElementById('gateLayer');
  const peaks = document.getElementById('gatePeaks');
  const archFg = gateLayer?.querySelector('.gate-fg-pine');
  const leafCanvas = document.getElementById('gatePetals');
  if (!gateLayer || !peaks || !archFg) return;

  let tx = 0, ty = 0, cx = 0, cy = 0;
  window.addEventListener('pointermove', (e) => {
    tx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    ty = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  }, { passive: true });

  let lastSig = '';
  (function loop() {
    if (!document.body.classList.contains('locked')) return;
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    const sig = `${cx.toFixed(4)},${cy.toFixed(4)}`;
    if (sig !== lastSig && !gateLayer.classList.contains('has-film')) {
      lastSig = sig;
      archFg.style.transform = `translate3d(${(-cx * 26).toFixed(2)}px,${(-cy * 13).toFixed(2)}px,0) scale(1.06)`;
      peaks.style.transform = `translate3d(${(-cx * 8).toFixed(2)}px,${(-cy * 4).toFixed(2)}px,0) scale(1.03)`;
    }
    requestAnimationFrame(loop);
  })();

  if (leafCanvas) {
    mountGentleLeafCanvas(leafCanvas, () => !document.body.classList.contains('locked') || gateLayer.classList.contains('has-film'));
  }
}

export function bindFullscreen() {
  initHeroForegroundParallax();
  const btn = document.getElementById('entryScreen');
  if (!btn || !document.fullscreenEnabled) return;
  btn.hidden = false;
  function sync() {
    const active = Boolean(document.fullscreenElement);
    btn.title = active ? '退出全屏' : '全屏';
    btn.setAttribute('aria-pressed', String(active));
    btn.setAttribute('aria-label', btn.title);
  }
  document.addEventListener('fullscreenchange', sync);
  btn.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { sync(); }
  });
}

export function createInterludeRootDOM(edit, { onSeek, onSound, onSkip, onPause, onPress, onMove, onScrub }) {
  const chCount = edit.chapters.length;

  const root = document.createElement('section');
  root.id = 'wudangInterlude';
  root.className = 'wdi-root wdi-taihe';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '序幕 · 太和入山');
  root.setAttribute('aria-describedby', 'filmKeyGuide');
  root.innerHTML = `
    <div class="wdi-edge" aria-hidden="true"></div>
    <div class="wdi-grain" aria-hidden="true"></div>
    <canvas class="wdi-petals" aria-hidden="true"></canvas>
    <div class="wdi-hud">
      <div class="wdi-year" aria-hidden="true">1412</div>
      <div class="wdi-page" data-place="bl">
        <div class="wdi-lab"><span></span><i><b></b></i></div>
        <p class="wdi-txt" aria-live="polite"></p>
      </div>
      <div class="wdi-foot">
        <nav class="wdi-dots" aria-label="序幕选章"></nav>
        <div class="wdi-scroll-hint" aria-hidden="true"><span>轻滑 · 静赏</span><i></i></div>
        <div class="wdi-actions">
          <button type="button" class="wdi-pause-text" aria-label="暂停序幕">暂停</button>
          <button type="button" class="wdi-btn-sound" aria-label="切换序幕声景"><span>声景开</span></button>
          <button type="button" class="wdi-btn-skip" aria-label="跳过序幕">跳过</button>
        </div>
      </div>
    </div>
    <span class="wdi-access" id="filmKeyGuide">滚动或上下键自如漫游，空格暂停或继续，左右键选章，退出键跳过。</span>
    <span class="wdi-access" role="status" aria-atomic="true"></span>`;

  const find = (s) => root.querySelector(s);
  const hud = find('.wdi-hud');
  const yearEl = find('.wdi-year');
  const pageEl = find('.wdi-page');
  const labText = find('.wdi-lab span');
  const labFill = find('.wdi-lab b');
  const txtEl = find('.wdi-txt');
  const hintEl = find('.wdi-scroll-hint');
  const statusEl = find('[role=status]');
  const pauseBtn = find('.wdi-pause-text');
  const soundBtn = find('.wdi-btn-sound');
  const skipBtn = find('.wdi-btn-skip');
  const stopPetals = mountGentleLeafCanvas(find('.wdi-petals'), () => ending);

  const dots = edit.chapters.map((ch, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wdi-dot-btn wdi-bar-item';
    btn.dataset.ch = i;
    btn.setAttribute('aria-label', ch.label);
    btn.title = ch.label;
    const fill = document.createElement('b');
    btn.append(fill);
    btn.addEventListener('click', () => onSeek(chapterPos(i)));
    find('.wdi-dots').append(btn);
    return { btn, fill };
  });

  const controls = [...root.querySelectorAll('button')];
  let lastChapter = -1;
  let phrases = [];
  let shownCount = -1;
  let swapTimer = 0;
  let moving = null;
  let paused = false;
  let ending = false;

  soundBtn.addEventListener('click', onSound);
  skipBtn.addEventListener('click', onSkip);
  pauseBtn.addEventListener('click', onPause);

  function setChapter(i) {
    if (i === lastChapter) return;
    lastChapter = i;
    const ch = edit.chapters[i];
    if (swapTimer) clearTimeout(swapTimer);

    const mount = () => {
      if (lastChapter !== i) return;
      pageEl.dataset.place = ch.place || 'bl';
      labText.textContent = ch.label;
      txtEl.innerHTML = ch.phrases.map((seg) => `<span>${seg}</span>`).join('');
      phrases = [...txtEl.children];
      shownCount = -1;
      pageEl.classList.remove('is-swap');
      statusEl.textContent = `${ch.label}。${ch.phrases.join('')}`;
      for (const [j, { btn }] of dots.entries()) btn.setAttribute('aria-current', String(i === j));
      root.dataset.chapter = ch.id;
    };

    if (phrases.length === 0) {
      mount();
    } else {
      pageEl.classList.add('is-swap');
      swapTimer = setTimeout(mount, 320);
    }
  }

  function update(cut, pos, reduced) {
    const i = cut.chapter;
    const ch = edit.chapters[i];
    const local = cut.local;
    setChapter(i);

    // Phrase-by-phrase soft de-blurring emergence (Monet interlude.js L254-257!)
    const targetShown = reduced ? phrases.length : Math.min(phrases.length, Math.max(1, Math.ceil(local * (phrases.length + 0.65))));
    if (targetShown !== shownCount) {
      shownCount = targetShown;
      for (let k = 0; k < phrases.length; k++) phrases[k].classList.toggle('on', k < targetShown);
    }

    // Chapter progress line + 3 minimal bottom hairlines
    labFill.style.transform = `scaleX(${local.toFixed(3)})`;
    for (const [j, { fill }] of dots.entries()) {
      const frac = clamp01(pos - j);
      fill.style.transform = `scaleX(${frac.toFixed(3)})`;
    }

    // Smooth rolling historical year in upper-right corner (1412 -> 1424 -> 1552 -> 2026)
    const [y0, y1] = ch.years;
    const curYear = String(Math.round(y0 + (y1 - y0) * ease(local)));
    if (yearEl.textContent !== curYear) yearEl.textContent = curYear;

    // Gentle fade-in after foreground pine arch opens (never covers the initial parting boughs!)
    const pageAlpha = reduced ? 1 : (i === 0 ? clamp01((pos - 0.16) / 0.24) : 1);
    pageEl.style.opacity = pageAlpha.toFixed(3);
    hintEl.classList.toggle('on', !paused && pos < 2.85 && (pos < 0.45 || local > 0.86));
  }

  function showSound(on) {
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.querySelector('span').textContent = on ? '声景开' : '已静音';
  }

  function showPause(value) {
    paused = value;
    pauseBtn.textContent = paused ? '继续' : '暂停';
    pauseBtn.setAttribute('aria-label', paused ? '继续播放序幕' : '暂停序幕');
    root.classList.toggle('is-paused', paused);
    statusEl.textContent = paused ? '序幕暂停' : '继续播放';
  }

  function keydown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' || e.key === 'End') { e.preventDefault(); onSkip(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (ending) return;
      const at = controls.indexOf(document.activeElement);
      const next = at < 0 ? (e.shiftKey ? controls.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[next].focus({ preventScroll: true });
      return;
    }
    if (ending) return;
    if (e.key === ' ' && !controls.includes(e.target)) onPause();
    else if (e.key === 'Home') onSeek(0);
    else if (e.key === 'ArrowRight') lastChapter >= chCount - 1 ? onSkip() : onSeek(chapterPos(lastChapter + 1));
    else if (e.key === 'ArrowLeft') onSeek(chapterPos(Math.max(0, lastChapter - 1)));
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') onScrub(-0.16);
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') onScrub(0.16);
    else return;
    e.preventDefault();
  }

  function wheel(e) {
    if (e.ctrlKey || ending) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const speed = [1, 26, 360][e.deltaMode] || 1;
    // Serene Monet-like scroll weight (A = 1500px per chapter)
    onScrub(Math.max(-0.28, Math.min(0.28, (delta * speed) / 1450)));
  }

  root.addEventListener('pointerdown', (e) => {
    if (ending || !e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
    root.setPointerCapture?.(e.pointerId);
    moving = { x: e.clientX, y: e.clientY, id: e.pointerId, axis: null };
    onPress(e.clientX / window.innerWidth, e.clientY / window.innerHeight);
  });
  root.addEventListener('pointermove', (e) => {
    if (ending || !e.isPrimary) return;
    onMove(e.clientX / window.innerWidth, e.clientY / window.innerHeight);
    if (e.pointerId !== moving?.id) return;
    const dx = e.clientX - moving.x, dy = moving.y - e.clientY;
    if (!moving.axis && Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    moving.axis ||= Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    moving.x = e.clientX;
    moving.y = e.clientY;
    onScrub((moving.axis === 'x' ? dx / window.innerWidth : dy / window.innerHeight) * 1.65);
  });
  root.addEventListener('lostpointercapture', () => { moving = null; });
  root.addEventListener('pointercancel', () => { moving = null; });
  root.addEventListener('wheel', wheel, { passive: false });
  document.addEventListener('keydown', keydown);
  document.body.append(root);
  root.focus({ preventScroll: true });

  function crossing() {
    ending = true;
    hud.inert = true;
    root.classList.add('is-crossing');
    root.focus({ preventScroll: true });
  }

  function dispose() {
    ending = true;
    if (swapTimer) clearTimeout(swapTimer);
    stopPetals();
    document.removeEventListener('keydown', keydown);
    root.remove();
  }

  return { root, update, showSound, showPause, crossing, dispose };
}
