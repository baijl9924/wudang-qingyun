/** Cinema MV Theater HUD & Native Accessible Controls.
 * Centered bottom 2.39:1 film subtitles illuminate from jade-ivory to luminous gold right as
 * each dimensional tear exposes the 35mm real frame, while transport chrome stays ultra-quiet. */
import { clamp01, ramp, chapterPos } from './interlude-config.js?v=6';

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
  const totalFrames = Math.max(1, edit.timelineFrames);
  const numerals = '壹贰叁肆';

  const root = document.createElement('section');
  root.id = 'wudangInterlude';
  root.className = 'wdi-root wdi-mv';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '序幕 · 破壁入真境');
  root.setAttribute('aria-describedby', 'filmKeyGuide');
  root.innerHTML = `
    <div class="wdi-hud">
      <header class="wdi-top wdi-chrome">
        <div class="wdi-location"><span class="wdi-stamp">序</span>青云问道 · 破壁序幕</div>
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
      <div class="wdi-story-block wdi-mv-sub">
        <p class="wdi-mv-kicker"></p>
        <p class="wdi-subtitle"></p>
      </div>
      <div class="wdi-bottom">
        <button class="wdi-pause" type="button" aria-label="暂停序幕">
          <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18"/><path d="M17 14v12m6-12v12"/><path d="M16 13l11 7-11 7Z"/></svg>
        </button>
        <nav class="wdi-bars" aria-label="序幕选章"></nav>
        <span class="wdi-hint sans"><span>轻触画面激起气韵</span></span>
        <span class="wdi-credit sans"><span>画面</span><span class="wdi-shot-credit"></span></span>
      </div>
    </div>
    <span class="wdi-access" id="filmKeyGuide">空格暂停或继续，左右键选章，上下键调节进度，退出键跳过。</span>
    <span class="wdi-access" role="status" aria-atomic="true"></span>`;

  const find = (s) => root.querySelector(s);
  const hud = find('.wdi-hud');
  const story = find('.wdi-story-block');
  const kicker = find('.wdi-mv-kicker');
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
    item.style.flex = String(Math.max(1, ch.endFrame - ch.startFrame + 1));
    item.textContent = `${numerals[i] || (i + 1)} · ${ch.title}`;
    item.setAttribute('aria-label', `第${i + 1}章，${ch.title}`);
    const fill = document.createElement('i');
    item.append(fill);
    item.addEventListener('click', () => onSeek(chapterPos(edit, i)));
    find('.wdi-bars').append(item);
    return { item, fill, start: ch.startFrame, end: ch.endFrame };
  });

  const controls = [...root.querySelectorAll('button')];
  let lastChapter = -1;
  let lastCredit = '';
  let lastTorn = null;
  let moving = null;
  let paused = false;
  let ending = false;
  let quietTimer = 0;

  function wakeChrome(delay = 1400) {
    root.classList.remove('is-quiet');
    clearTimeout(quietTimer);
    if (!paused && !ending) {
      quietTimer = setTimeout(() => {
        if (!paused && !ending) root.classList.add('is-quiet');
      }, delay);
    }
  }
  wakeChrome(1100);

  sound.addEventListener('click', () => { wakeChrome(); onSound(); });
  skip.addEventListener('click', onSkip);
  pause.addEventListener('click', () => { wakeChrome(); onPause(); });

  function update(cut, pos, reduced) {
    const i = cut.chapter;
    const chapter = edit.chapters[i];
    const shot = edit.shots[cut.primary];
    const torn = Boolean(cut.primaryTear?.torn);

    if (i !== lastChapter) {
      lastChapter = i;
      kicker.textContent = chapter.kicker || '';
      verse.textContent = chapter.verse;
      status.textContent = `${chapter.title}。${chapter.verse} ${shot?.caption || ''}`;
      for (const [j, { item }] of bars.entries()) item.setAttribute('aria-current', String(i === j));
      root.dataset.chapter = chapter.id;
    }

    if (torn !== lastTorn) {
      lastTorn = torn;
      story.classList.toggle('is-torn', torn);
    }

    const line = shot ? (torn ? shot.byline : shot.byline.replace('破壁实景', '二次元原画').replace('破壁启门', '二次元山门')) : '';
    if (line !== lastCredit) {
      lastCredit = line;
      credit.textContent = line;
      credit.title = shot?.credit || '';
    }

    const curFrame = clamp01(pos / 3) * totalFrames;
    for (const { fill, start, end } of bars) {
      const frac = clamp01((curFrame - start) / Math.max(1, end - start + 1));
      const transform = `scaleX(${frac.toFixed(4)})`;
      if (fill.style.transform !== transform) fill.style.transform = transform;
    }

    const localU = cut.primary === cut.b ? cut.uB : cut.uA;
    const amount = reduced || paused ? 1 : ramp(0.03, 0.16, localU) * (1 - ramp(0.84, 0.98, localU));
    story.style.opacity = amount.toFixed(3);
    story.style.transform = `translate3d(0,${(8 * (1 - amount)).toFixed(2)}px,0)`;
  }

  function showSound(on) {
    sound.setAttribute('aria-pressed', String(on));
    sound.querySelector('span').textContent = on ? '声景开' : '已静音';
  }

  function showPause(value) {
    paused = value;
    pause.setAttribute('aria-label', paused ? '继续播放序幕' : '暂停序幕');
    root.classList.toggle('is-paused', paused);
    hint.textContent = paused ? '已暂停' : '轻触画面激起气韵';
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
    else if (e.key === 'ArrowRight') lastChapter >= chCount - 1 ? onSkip() : onSeek(chapterPos(edit, lastChapter + 1));
    else if (e.key === 'ArrowLeft') onSeek(chapterPos(edit, Math.max(0, lastChapter - 1)));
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
