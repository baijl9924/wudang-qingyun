/** Auto-Hiding Cinema Theater HUD & Native Accessible Controls.
 * Stays virtually invisible during playback so the 2.39:1 anime cinema frame dominates,
 * waking smoothly on pointer motion, pause, or keyboard focus. */
import { clamp01, ramp } from './interlude-config.js?v=6';

export function bindFullscreen() {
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
  const chSpan = 3.0 / chCount;
  const numerals = '壹贰叁肆伍';

  const root = document.createElement('section');
  root.id = 'wudangInterlude';
  root.className = 'wdi-root';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '序幕 · 青绿破云');
  root.setAttribute('aria-describedby', 'filmKeyGuide');
  root.innerHTML = `
    <div class="wdi-hud">
      <header class="wdi-top wdi-chrome">
        <div class="wdi-location"><span class="wdi-stamp">序</span>青云问道 · 动画序幕</div>
        <div class="wdi-controls">
          <button type="button" class="wdi-btn-sound wdi-toggle" aria-label="切换序幕声景">
            <svg width="23" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 10v4m5-9v14m5-17v20m5-15v10m5-7v4"/><path d="M2 12h20"/></svg>
            <span></span>
          </button>
          <button type="button" class="wdi-btn-skip wdi-skip" aria-label="跳过序幕">跳过序幕
            <svg width="25" height="18" viewBox="0 0 26 18" aria-hidden="true"><path d="M1 9h20l-6-5m6 5-6 5M25 3v12"/></svg>
          </button>
        </div>
      </header>
      <div class="wdi-story-block">
        <div class="wdi-story"><i aria-hidden="true"></i><span></span></div>
        <p class="wdi-subtitle"></p>
      </div>
      <div class="wdi-bottom">
        <button class="wdi-pause" type="button" aria-label="暂停序幕">
          <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18"/><path d="M17 14v12m6-12v12"/><path d="M16 13l11 7-11 7Z"/></svg>
        </button>
        <nav class="wdi-bars" aria-label="序幕选章"></nav>
        <span class="wdi-hint sans"><span>轻触画面激起云气</span></span>
        <span class="wdi-credit sans"><span>画面</span><span class="wdi-shot-credit"></span></span>
      </div>
    </div>
    <span class="wdi-access" id="filmKeyGuide">空格暂停或继续，左右键选章，上下键调节进度，退出键跳过。</span>
    <span class="wdi-access" role="status" aria-atomic="true"></span>`;

  const find = (s) => root.querySelector(s);
  const hud = find('.wdi-hud');
  const story = find('.wdi-story-block');
  const kicker = find('.wdi-story span');
  const verse = find('.wdi-subtitle');
  const credit = find('.wdi-shot-credit');
  const hint = find('.wdi-hint span');
  const status = find('[role=status]');
  const sound = find('.wdi-btn-sound');
  const pause = find('.wdi-pause');
  const skip = find('.wdi-skip');

  const bars = edit.chapters.map((ch, i) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'wdi-bar-item';
    item.dataset.ch = i;
    item.textContent = `${numerals[i] || (i + 1)} · ${ch.title}`;
    item.setAttribute('aria-label', `第${i + 1}章，${ch.title}`);
    const fill = document.createElement('i');
    item.append(fill);
    item.addEventListener('click', () => onSeek(i * chSpan + 0.04));
    find('.wdi-bars').append(item);
    return { item, fill };
  });

  const controls = [...root.querySelectorAll('button')];
  let lastChapter = -1;
  let lastShot = -1;
  let lastCredit = '';
  let moving = null;
  let paused = false;
  let ending = false;
  let quietTimer = 0;

  function wakeChrome() {
    root.classList.remove('is-quiet');
    clearTimeout(quietTimer);
    if (!paused && !ending) {
      quietTimer = setTimeout(() => {
        if (!paused && !ending) root.classList.add('is-quiet');
      }, 2200);
    }
  }
  wakeChrome();

  sound.addEventListener('click', () => { wakeChrome(); onSound(); });
  skip.addEventListener('click', onSkip);
  pause.addEventListener('click', () => { wakeChrome(); onPause(); });

  function update(cut, pos, gateVisible, reduced) {
    const i = cut.chapter;
    const chapter = edit.chapters[i];
    if (cut.primary !== lastShot || i !== lastChapter) {
      lastChapter = i;
      lastShot = cut.primary;
      const shot = edit.shots[cut.primary];
      kicker.textContent = shot?.place || chapter.place;
      verse.textContent = shot?.verse || chapter.verse;
      status.textContent = `${chapter.title}。${shot?.verse || chapter.verse} ${shot?.caption || ''} ${shot?.credit || ''}`;
      for (const [j, { item }] of bars.entries()) item.setAttribute('aria-current', String(i === j));
      root.dataset.chapter = chapter.id;
    }
    const shot = edit.shots[cut.primary];
    const line = shot ? shot.byline : '';
    if (line !== lastCredit) {
      lastCredit = line;
      credit.textContent = line;
      credit.title = shot?.credit || '';
    }
    for (const [j, { fill }] of bars.entries()) {
      const frac = clamp01((pos - j * chSpan) / chSpan);
      const transform = `scaleX(${frac.toFixed(4)})`;
      if (fill.style.transform !== transform) fill.style.transform = transform;
    }
    const localT = clamp01((pos - i * chSpan) / chSpan);
    const amount = reduced || paused ? 1 : ramp(0.02, 0.16, localT) * (1 - ramp(0.84, 0.98, localT));
    story.style.opacity = amount.toFixed(3);
    story.style.transform = `translate3d(0,${(10 * (1 - amount)).toFixed(2)}px,0)`;
  }

  function showSound(on) {
    sound.setAttribute('aria-pressed', String(on));
    sound.querySelector('span').textContent = on ? '声景开' : '已静音';
  }

  function showPause(value) {
    paused = value;
    pause.setAttribute('aria-label', paused ? '继续播放序幕' : '暂停序幕');
    root.classList.toggle('is-paused', paused);
    hint.textContent = paused ? '已暂停' : '轻触画面激起云气';
    status.textContent = paused ? '序幕暂停' : '继续播放';
    if (paused) { clearTimeout(quietTimer); root.classList.remove('is-quiet'); }
    else wakeChrome();
  }

  function keydown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    wakeChrome();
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
    else if (e.key === 'ArrowRight') lastChapter >= chCount - 1 ? onSkip() : onSeek((lastChapter + 1) * chSpan + 0.04);
    else if (e.key === 'ArrowLeft') onSeek(Math.max(0, lastChapter - 1) * chSpan + 0.04);
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') onScrub(-0.18);
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') onScrub(0.18);
    else return;
    e.preventDefault();
  }

  function wheel(e) {
    if (e.ctrlKey || ending) return;
    e.preventDefault();
    wakeChrome();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const speed = [1, 22, 420][e.deltaMode] || 1;
    onScrub(Math.max(-0.34, Math.min(0.34, delta * speed * 0.00145)));
  }

  root.addEventListener('pointerdown', (e) => {
    if (ending || !e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
    wakeChrome();
    root.setPointerCapture?.(e.pointerId);
    moving = { x: e.clientX, y: e.clientY, id: e.pointerId, axis: null };
    onPress(e.clientX / window.innerWidth, e.clientY / window.innerHeight);
  });
  root.addEventListener('pointermove', (e) => {
    if (ending || !e.isPrimary) return;
    wakeChrome();
    onMove(e.clientX / window.innerWidth, e.clientY / window.innerHeight);
    if (e.pointerId !== moving?.id) return;
    const dx = e.clientX - moving.x, dy = moving.y - e.clientY;
    if (!moving.axis && Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    moving.axis ||= Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    moving.x = e.clientX;
    moving.y = e.clientY;
    onScrub((moving.axis === 'x' ? dx / window.innerWidth : dy / window.innerHeight) * 2.25);
  });
  root.addEventListener('lostpointercapture', () => { moving = null; });
  root.addEventListener('pointercancel', () => { moving = null; });
  root.addEventListener('wheel', wheel, { passive: false });
  document.addEventListener('keydown', keydown);
  document.body.append(root);
  root.focus({ preventScroll: true });

  function crossing() {
    ending = true;
    clearTimeout(quietTimer);
    hud.inert = true;
    root.classList.add('is-crossing');
    root.focus({ preventScroll: true });
  }

  function dispose() {
    clearTimeout(quietTimer);
    document.removeEventListener('keydown', keydown);
    root.remove();
  }

  return { root, update, showSound, showPause, crossing, dispose };
}
