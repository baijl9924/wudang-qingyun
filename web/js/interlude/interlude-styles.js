/**
 * Minimalist Cinema HUD for the Real-Time 3D Aerial One-Take Prologue.
 * Keeps the 3D Wudang mountain canvas clean and unobstructed while exposing
 * native accessible controls (pause, scrub, chapter seek, sound, skip, fullscreen).
 */
import { AERIAL_CHAPTERS } from './aerial-route.js?v=2';

function clamp01(x) {
  return Math.min(1, Math.max(0, x));
}

function ramp(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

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

export function createInterludeRootDOM(chapters = AERIAL_CHAPTERS, { onSeek, onSound, onSkip, onPause, onScrub }) {
  const root = document.createElement('section');
  root.id = 'wudangInterlude';
  root.className = 'wdi-root';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '序幕 · 穿云入山');
  root.setAttribute('aria-describedby', 'filmKeyGuide');
  root.innerHTML = `
    <div class="wdi-hud">
      <header class="wdi-top wdi-chrome">
        <div class="wdi-location">
          <span class="wdi-stamp">序</span>
          <span>穿云入山</span>
          <span class="wdi-alt-live sans" aria-hidden="true">ALT <b class="wdi-alt-num">1,612</b> M</span>
        </div>
        <div class="wdi-controls">
          <button type="button" class="wdi-btn-sound wdi-toggle" aria-label="切换序幕声景">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 10v4m5-9v14m5-17v20m5-15v10m5-7v4"/><path d="M2 12h20"/></svg>
            <span></span>
          </button>
          <button type="button" class="wdi-btn-skip wdi-skip" aria-label="跳过序幕">跳过序幕
            <svg width="22" height="16" viewBox="0 0 26 18" aria-hidden="true"><path d="M1 9h20l-6-5m6 5-6 5M25 3v12"/></svg>
          </button>
        </div>
      </header>
      <div class="wdi-story-block">
        <div class="wdi-story"><i aria-hidden="true"></i><em class="wdi-era"></em><span class="wdi-place"></span></div>
        <p class="wdi-subtitle"></p>
      </div>
      <div class="wdi-bottom">
        <button class="wdi-pause" type="button" aria-label="暂停序幕">
          <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18"/><path d="M17 14v12m6-12v12"/><path d="M16 13l11 7-11 7Z"/></svg>
        </button>
        <nav class="wdi-bars" aria-label="序幕选章"></nav>
        <span class="wdi-hint sans"><span>滚轮或拖拽自由控速 · 实时 3D 航拍</span></span>
      </div>
    </div>
    <span class="wdi-access" id="filmKeyGuide">空格暂停或继续，左右键选章，上下键调节进度，退出键跳过。</span>
    <span class="wdi-access" role="status" aria-atomic="true"></span>`;

  const find = (s) => root.querySelector(s);
  const hud = find('.wdi-hud');
  const story = find('.wdi-story-block');
  const eraEl = find('.wdi-era');
  const placeEl = find('.wdi-place');
  const verseEl = find('.wdi-subtitle');
  const altNumEl = find('.wdi-alt-num');
  const hintEl = find('.wdi-hint span');
  const statusEl = find('[role=status]');
  const soundBtn = find('.wdi-btn-sound');
  const pauseBtn = find('.wdi-pause');
  const skipBtn = find('.wdi-skip');

  const bars = chapters.map((ch, i) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'wdi-bar-item';
    item.dataset.ch = String(i);
    item.textContent = `${'壹贰叁'[i]} · ${ch.title}`;
    item.setAttribute('aria-label', `第${i + 1}章，${ch.title}`);
    const fill = document.createElement('i');
    item.append(fill);
    item.addEventListener('click', () => onSeek(i + 0.14));
    find('.wdi-bars').append(item);
    return { item, fill };
  });

  const controls = [...root.querySelectorAll('button')];
  let lastChapter = -1;
  let lastAltStr = '';
  let moving = null;
  let paused = false;
  let ending = false;

  soundBtn.addEventListener('click', onSound);
  skipBtn.addEventListener('click', onSkip);
  pauseBtn.addEventListener('click', onPause);

  function update(pos, altM, reduced = false) {
    const chIdx = Math.min(chapters.length - 1, Math.max(0, Math.floor(Math.min(2.999, pos))));
    const chapter = chapters[chIdx];
    if (chIdx !== lastChapter) {
      lastChapter = chIdx;
      eraEl.textContent = chapter.era;
      placeEl.textContent = chapter.place;
      verseEl.textContent = chapter.verse;
      statusEl.textContent = `${chapter.title}。${chapter.verse}`;
      for (const [j, { item }] of bars.entries()) item.setAttribute('aria-current', String(chIdx === j));
      root.dataset.chapter = chapter.id;
    }

    const altStr = Number(altM || 180).toLocaleString('en-US');
    if (altStr !== lastAltStr) {
      lastAltStr = altStr;
      altNumEl.textContent = altStr;
    }

    for (const [j, { fill }] of bars.entries()) {
      const tf = `scaleX(${clamp01(pos - j).toFixed(4)})`;
      if (fill.style.transform !== tf) fill.style.transform = tf;
    }

    const localT = clamp01(pos - chIdx);
    const tailFade = 1 - ramp(2.86, 2.99, pos);
    const amount = reduced || paused
      ? tailFade
      : ramp(0.01, 0.11, localT) * (1 - ramp(0.86, 0.98, localT)) * tailFade;
    story.style.opacity = amount.toFixed(3);
    story.style.transform = `translate3d(0,${(8 * (1 - amount)).toFixed(2)}px,0)`;
  }

  function showSound(on) {
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.querySelector('span').textContent = on ? '声景开' : '已静音';
  }

  function showPause(value) {
    paused = value;
    pauseBtn.setAttribute('aria-label', paused ? '继续播放序幕' : '暂停序幕');
    root.classList.toggle('is-paused', paused);
    hintEl.textContent = paused ? '已暂停 · 空格或轻点继续' : '滚轮或拖拽自由控速 · 实时 3D 航拍';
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
    else if (e.key === 'ArrowRight') lastChapter === 2 ? onSkip() : onSeek(lastChapter + 1.08);
    else if (e.key === 'ArrowLeft') onSeek(Math.max(0, lastChapter - 1) + 0.08);
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') onScrub(-0.22);
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') onScrub(0.22);
    else return;
    e.preventDefault();
  }

  function wheel(e) {
    if (e.ctrlKey || ending) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const speed = [1, 22, 420][e.deltaMode] || 1;
    onScrub(Math.max(-0.36, Math.min(0.36, delta * speed * 0.00145)));
  }

  root.addEventListener('pointerdown', (e) => {
    if (ending || !e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
    root.setPointerCapture?.(e.pointerId);
    moving = { x: e.clientX, y: e.clientY, id: e.pointerId, axis: null };
  });
  root.addEventListener('pointermove', (e) => {
    if (ending || !e.isPrimary || e.pointerId !== moving?.id) return;
    const dx = e.clientX - moving.x;
    const dy = moving.y - e.clientY;
    if (!moving.axis && Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    moving.axis ||= Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    moving.x = e.clientX;
    moving.y = e.clientY;
    onScrub((moving.axis === 'x' ? dx / window.innerWidth : dy / window.innerHeight) * 2.2);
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
  }

  function dispose() {
    document.removeEventListener('keydown', keydown);
    root.remove();
  }

  return { root, update, showSound, showPause, crossing, dispose };
}
