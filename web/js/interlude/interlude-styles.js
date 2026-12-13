/** The projectionist's desk. All text comes from the same cut as the
 * photographs. Keep controls and captions native, not painted onto a canvas. */
import { clamp01, ramp } from './interlude-config.js?v=4';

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
  const root = document.createElement('section');
  root.id = 'wudangInterlude';
  root.className = 'wdi-root';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '序幕 · 一息入山');
  root.setAttribute('aria-describedby', 'filmKeyGuide');
  root.innerHTML = `
    <div class="wdi-hud">
      <header class="wdi-top wdi-chrome">
        <div class="wdi-location"><span class="wdi-stamp">序</span>一息入山</div>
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
        <div class="wdi-story"><i aria-hidden="true"></i><em class="wdi-era"></em><span class="wdi-place"></span></div>
        <p class="wdi-subtitle"></p>
      </div>
      <div class="wdi-bottom">
        <button class="wdi-pause" type="button" aria-label="暂停序幕">
          <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18"/><path d="M17 14v12m6-12v12"/><path d="M16 13l11 7-11 7Z"/></svg>
        </button>
        <nav class="wdi-bars" aria-label="序幕选章"></nav>
        <span class="wdi-hint sans"><span>滑动或滚轮调节进度</span></span>
        <span class="wdi-credit sans"><span>影像</span><span class="wdi-shot-credit"></span></span>
      </div>
    </div>
    <span class="wdi-access" id="filmKeyGuide">空格暂停或继续，左右键选章，上下键调节进度，退出键跳过。</span>
    <span class="wdi-access" role="status" aria-atomic="true"></span>`;
  const find = (s) => root.querySelector(s);
  const hud = find('.wdi-hud');
  const story = find('.wdi-story-block');
  const eraEl = find('.wdi-era');
  const kicker = find('.wdi-place');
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
    item.textContent = `${'壹贰叁'[i]} · ${ch.title}`;
    item.setAttribute('aria-label', `第${i+1}章，${ch.title}`);
    const fill = document.createElement('i');
    item.append(fill);
    item.addEventListener('click', () => onSeek(i + .12));
    find('.wdi-bars').append(item);
    return { item, fill };
  });
  const controls = [...root.querySelectorAll('button')];
  let lastChapter = -1;
  let lastShot = -1;
  let lastCredit = '';
  let moving = null;
  let paused = false;
  let interacted = false;
  let ending = false;
  sound.addEventListener('click', onSound);
  skip.addEventListener('click', onSkip);
  pause.addEventListener('click', onPause);

  function update(cut, pos, gateVisible, reduced) {
    const i = cut.chapter;
    const chapter = edit.chapters[i];
    const shot = edit.shots[cut.primary];
    if (cut.primary !== lastShot || i !== lastChapter) {
      lastChapter = i;
      lastShot = cut.primary;
      const eraText = shot?.era || chapter.era || '';
      const placeText = shot?.place || chapter.place;
      const verseText = shot?.verse || chapter.verse;
      if (eraEl) {
        eraEl.textContent = eraText;
        eraEl.hidden = !eraText;
      }
      kicker.textContent = placeText;
      verse.textContent = '';
      const parts = String(verseText || '').match(/[^，；、]+[，；、]*|[，；、]+/g) || [];
      for (const part of parts) {
        const sp = document.createElement('span');
        sp.className = 'wdi-clause';
        sp.textContent = part;
        verse.append(sp);
      }
      status.textContent = `${chapter.title}。${verseText} ${shot?.caption || ''} ${shot?.credit || ''}`;
      for (const [j, { item }] of bars.entries()) item.setAttribute('aria-current', String(i === j));
      root.dataset.chapter = chapter.id;
    }
    const line = shot ? (gateVisible && cut.primary === 3 ? `${shot.byline}、${edit.layers.gate.byline}` : shot.byline) : '';
    if (line !== lastCredit) {
      lastCredit = line;
      credit.textContent = line;
      credit.title = shot?.credit || '';
    }
    for (const [j, { fill }] of bars.entries()) {
      const transform = `scaleX(${clamp01(pos-j).toFixed(4)})`;
      if (fill.style.transform !== transform) fill.style.transform = transform;
    }
    // Smooth per-shot verse envelope so mid-chapter scroll->zixiao cross-dissolve breathes without text snap
    const span = shot ? Math.max(1, shot.endFrame - shot.startFrame) : 144;
    const shotT = shot ? clamp01((cut.frame - shot.startFrame) / span) : (pos - i);
    const amount = reduced || paused ? 1 : ramp(.04, .18, shotT) * (1 - ramp(.84, .98, shotT));
    story.style.opacity = amount.toFixed(3);
    story.style.transform = `translate3d(0,${(9*(1-amount)).toFixed(2)}px,0)`;
    if (!interacted && pos > .91) { interacted = true; hint.textContent = '轻触画面，听水声'; }
  }

  function showSound(on) {
    sound.setAttribute('aria-pressed', String(on));
    sound.querySelector('span').textContent = on ? '声景开' : '已静音';
    if (!on && interacted) hint.textContent = '轻触画面，泛起水纹';
  }
  function showPause(value) {
    paused = value;
    pause.setAttribute('aria-label', paused ? '继续播放序幕' : '暂停序幕');
    root.classList.toggle('is-paused', paused);
    hint.textContent = paused ? '已暂停' : '滑动或滚轮调节进度';
    status.textContent = paused ? '序幕暂停' : '继续播放';
  }

  function keydown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' || e.key === 'End') { e.preventDefault(); onSkip(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (ending) return;
      const at = controls.indexOf(document.activeElement);
      const next = at < 0 ? (e.shiftKey ? controls.length-1 : 0) : (at + (e.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[next].focus({ preventScroll: true });
      return;
    }
    if (ending) return;
    if (e.key === ' ' && !controls.includes(e.target)) onPause();
    else if (e.key === 'Home') onSeek(0);
    else if (e.key === 'ArrowRight') lastChapter === 2 ? onSkip() : onSeek(lastChapter + 1.12);
    else if (e.key === 'ArrowLeft') onSeek(Math.max(0,lastChapter - 1) + .12);
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') onScrub(-.2);
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') onScrub(.2);
    else return;
    e.preventDefault();
  }

  function wheel(e) {
    if (e.ctrlKey || ending) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const speed = [1, 22, 420][e.deltaMode] || 1;
    onScrub(Math.max(-.38, Math.min(.38, delta * speed * .00154)));
  }
  root.addEventListener('pointerdown', (e) => {
    if (ending || !e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
    root.setPointerCapture?.(e.pointerId);
    moving = { x:e.clientX, y:e.clientY, id:e.pointerId, axis:null };
    onPress(e.clientX/window.innerWidth, e.clientY/window.innerHeight);
  });
  root.addEventListener('pointermove', (e) => {
    if (ending || !e.isPrimary) return;
    onMove(e.clientX/window.innerWidth, e.clientY/window.innerHeight);
    if (e.pointerId !== moving?.id) return;
    const dx = e.clientX - moving.x, dy = moving.y - e.clientY;
    if (!moving.axis && Math.max(Math.abs(dx),Math.abs(dy)) < 6) return;
    moving.axis ||= Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    moving.x = e.clientX;
    moving.y = e.clientY;
    onScrub((moving.axis === 'x' ? dx/window.innerWidth : dy/window.innerHeight)*2.35);
  });
  root.addEventListener('lostpointercapture', () => { moving = null; });
  root.addEventListener('pointercancel', () => { moving = null; });
  root.addEventListener('wheel',wheel,{ passive:false });
  document.addEventListener('keydown',keydown);
  document.body.append(root);
  root.focus({ preventScroll:true });
  function crossing() {
    ending = true;
    hud.inert = true;
    root.classList.add('is-crossing');
    root.focus({ preventScroll:true });
  }
  function dispose() {
    document.removeEventListener('keydown',keydown);
    root.remove();
  }
  return { root, update, showSound, showPause, crossing, dispose };
}
