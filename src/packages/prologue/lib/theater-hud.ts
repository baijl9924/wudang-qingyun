/**
 * Auto-Hiding Cinema Theater HUD & Native Accessible Controls.
 * Stays virtually invisible during playback so the 2.39:1 anime cinema frame dominates,
 * waking smoothly on pointer motion, pause, or keyboard focus.
 */

import { clamp01, ramp } from './edit-timeline';
import type { CutState, PrologueEdit } from './types';

export interface InterludeHUDCallbacks {
  readonly onSeek: (chapterPos: number) => void;
  readonly onSound: () => void;
  readonly onSkip: () => void;
  readonly onPause: () => void;
  readonly onPress: (nx: number, ny: number) => void;
  readonly onMove: (nx: number, ny: number) => void;
  readonly onScrub: (delta: number) => void;
}

export interface InterludeHUD {
  readonly root: HTMLElement;
  update(cut: CutState, pos: number, reduced: boolean): void;
  showSound(on: boolean): void;
  showPause(value: boolean): void;
  crossing(): void;
  dispose(): void;
}

interface PointerDragState {
  x: number;
  y: number;
  readonly id: number;
  axis: 'x' | 'y' | null;
}

/**
 * Bind fullscreen toggle behavior to the entry-screen fullscreen button when supported.
 * Returns a cleanup callback to detach listeners.
 */
export function bindFullscreen(buttonId = 'entryScreen'): () => void {
  if (typeof document === 'undefined') return () => {};
  const btn = document.getElementById(buttonId);
  if (!btn || !document.fullscreenEnabled) return () => {};
  btn.hidden = false;

  const sync = (): void => {
    const active = Boolean(document.fullscreenElement);
    btn.title = active ? '退出全屏' : '全屏';
    btn.setAttribute('aria-pressed', String(active));
    btn.setAttribute('aria-label', btn.title);
  };

  const onClick = async (): Promise<void> => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      sync();
    }
  };

  document.addEventListener('fullscreenchange', sync);
  btn.addEventListener('click', onClick);

  return () => {
    document.removeEventListener('fullscreenchange', sync);
    btn.removeEventListener('click', onClick);
  };
}

export function createInterludeRootDOM(
  edit: PrologueEdit,
  { onSeek, onSound, onSkip, onPause, onPress, onMove, onScrub }: InterludeHUDCallbacks,
): InterludeHUD {
  const chCount = edit.chapters.length;
  const chSpan = 3.0 / chCount;
  const numerals = '壹贰叁肆伍';

  const isGinkgo3D = edit.mode === 'ginkgo-cinema-3d';
  const isRiftFilm = edit.mode === 'rift-film-3d';
  const ariaTitle = isGinkgo3D
    ? '序幕 · 听风入山'
    : isRiftFilm
      ? '序幕 · 一叶入山'
      : '序幕 · 青绿破云';
  const locationTitle = isGinkgo3D || isRiftFilm ? '青云问道 · 听风序幕' : '青云问道 · 动画序幕';
  const root = document.createElement('section');
  root.id = 'wudangInterlude';
  root.className = 'wdi-root';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', ariaTitle);
  root.setAttribute('aria-describedby', 'filmKeyGuide');
  root.innerHTML = `
    <div class="wdi-hud">
      <header class="wdi-top wdi-chrome">
        <div class="wdi-location"><span class="wdi-stamp">序</span>${locationTitle}</div>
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

  const requireEl = <T extends HTMLElement>(selector: string): T => {
    const el = root.querySelector<T>(selector);
    if (!el) throw new Error(`Missing prologue HUD element: ${selector}`);
    return el;
  };

  const hud = requireEl<HTMLElement>('.wdi-hud');
  const story = requireEl<HTMLElement>('.wdi-story-block');
  const kicker = requireEl<HTMLElement>('.wdi-story span');
  const verse = requireEl<HTMLElement>('.wdi-subtitle');
  const credit = requireEl<HTMLElement>('.wdi-shot-credit');
  const hint = requireEl<HTMLElement>('.wdi-hint span');
  const status = requireEl<HTMLElement>('[role=status]');
  const sound = requireEl<HTMLButtonElement>('.wdi-btn-sound');
  const soundLabel = sound.querySelector('span');
  const pause = requireEl<HTMLButtonElement>('.wdi-pause');
  const skip = requireEl<HTMLButtonElement>('.wdi-skip');
  const barsContainer = requireEl<HTMLElement>('.wdi-bars');

  const bars = edit.chapters.map((ch, i) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'wdi-bar-item';
    item.dataset.ch = String(i);
    item.textContent = `${numerals[i] ?? String(i + 1)} · ${ch.title}`;
    item.setAttribute('aria-label', `第${i + 1}章，${ch.title}`);
    const fill = document.createElement('i');
    item.append(fill);
    item.addEventListener('click', () => onSeek(i * chSpan + 0.04));
    barsContainer.append(item);
    return { item, fill };
  });

  const controls = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  let lastChapter = -1;
  let lastShot = -1;
  let lastCredit = '';
  let moving: PointerDragState | null = null;
  let paused = false;
  let ending = false;
  let quietTimer: ReturnType<typeof setTimeout> | null = null;

  function clearQuietTimer(): void {
    if (quietTimer !== null) {
      clearTimeout(quietTimer);
      quietTimer = null;
    }
  }

  function wakeChrome(): void {
    root.classList.remove('is-quiet');
    clearQuietTimer();
    if (!paused && !ending) {
      quietTimer = setTimeout(() => {
        quietTimer = null;
        if (!paused && !ending) root.classList.add('is-quiet');
      }, 2200);
    }
  }
  wakeChrome();

  sound.addEventListener('click', () => {
    wakeChrome();
    onSound();
  });
  skip.addEventListener('click', onSkip);
  pause.addEventListener('click', () => {
    wakeChrome();
    onPause();
  });

  function update(cut: CutState, pos: number, reduced: boolean): void {
    const i = cut.chapter;
    const chapter = edit.chapters[i];
    const shot = cut.primary >= 0 ? edit.shots[cut.primary] : undefined;
    if (chapter && (cut.primary !== lastShot || i !== lastChapter)) {
      lastChapter = i;
      lastShot = cut.primary;
      const nextPlace = shot?.place || chapter.place;
      const nextVerse = shot?.verse || chapter.verse;
      kicker.textContent = nextPlace;
      verse.textContent = nextVerse;
      status.textContent = `${chapter.title}。${nextVerse} ${shot?.caption ?? ''} ${shot?.credit ?? ''}`;
      for (let j = 0; j < bars.length; j++) {
        bars[j]?.item.setAttribute('aria-current', String(i === j));
      }
      root.dataset.chapter = chapter.id;
    }

    const line = shot ? shot.byline : '';
    if (line !== lastCredit) {
      lastCredit = line;
      credit.textContent = line;
      credit.title = shot?.credit ?? '';
    }

    for (let j = 0; j < bars.length; j++) {
      const bar = bars[j];
      if (!bar) continue;
      const frac = clamp01((pos - j * chSpan) / chSpan);
      const transform = `scaleX(${frac.toFixed(4)})`;
      if (bar.fill.style.transform !== transform) {
        bar.fill.style.transform = transform;
      }
    }

    const incomingShot = cut.b >= 0 ? edit.shots[cut.b] : undefined;
    const isXuanyueLanding = Boolean(
      shot?.live3d === 'xuanyue' || (incomingShot?.live3d === 'xuanyue' && cut.blend >= 0.15),
    );
    root.classList.toggle('is-landing', isXuanyueLanding);

    const localT = clamp01((pos - i * chSpan) / chSpan);
    const amount =
      reduced || paused ? 1 : ramp(0.02, 0.16, localT) * (1 - ramp(0.84, 0.98, localT));
    story.style.opacity = amount.toFixed(3);
    story.style.transform = `translate3d(0,${(10 * (1 - amount)).toFixed(2)}px,0)`;
  }

  function showSound(on: boolean): void {
    sound.setAttribute('aria-pressed', String(on));
    if (soundLabel) {
      soundLabel.textContent = on ? '声景开' : '已静音';
    }
  }

  function showPause(value: boolean): void {
    paused = value;
    pause.setAttribute('aria-label', paused ? '继续播放序幕' : '暂停序幕');
    root.classList.toggle('is-paused', paused);
    hint.textContent = paused ? '已暂停' : '轻触画面激起云气';
    status.textContent = paused ? '序幕暂停' : '继续播放';
    if (paused) {
      clearQuietTimer();
      root.classList.remove('is-quiet');
    } else {
      wakeChrome();
    }
  }

  function keydown(e: KeyboardEvent): void {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    wakeChrome();
    if (e.key === 'Escape' || e.key === 'End') {
      e.preventDefault();
      onSkip();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (ending || controls.length === 0) return;
      const at = controls.findIndex((c) => c === document.activeElement);
      const next =
        at < 0
          ? e.shiftKey
            ? controls.length - 1
            : 0
          : (at + (e.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[next]?.focus({ preventScroll: true });
      return;
    }
    if (ending) return;
    const isTargetControl = e.target instanceof Element && controls.some((c) => c === e.target);
    if (e.key === ' ' && !isTargetControl) onPause();
    else if (e.key === 'Home') onSeek(0);
    else if (e.key === 'ArrowRight') {
      if (lastChapter >= chCount - 1) onSkip();
      else onSeek((lastChapter + 1) * chSpan + 0.04);
    } else if (e.key === 'ArrowLeft') {
      onSeek(Math.max(0, lastChapter - 1) * chSpan + 0.04);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      onScrub(-0.18);
    } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      onScrub(0.18);
    } else {
      return;
    }
    e.preventDefault();
  }

  function wheel(e: WheelEvent): void {
    if (e.ctrlKey) return;
    if (ending) {
      // Allow eager users scrolling down during the cloud-break glide to take control immediately
      if (e.deltaY > 8) {
        e.preventDefault();
        onSkip();
      }
      return;
    }
    e.preventDefault();
    wakeChrome();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const speedTable = [1, 22, 420] as const;
    const speed = speedTable[e.deltaMode] ?? 1;
    onScrub(Math.max(-0.34, Math.min(0.34, delta * speed * 0.00145)));
  }

  root.addEventListener('pointerdown', (e: PointerEvent) => {
    if (
      ending ||
      !e.isPrimary ||
      e.button !== 0 ||
      (e.target instanceof Element && e.target.closest('button'))
    ) {
      return;
    }
    wakeChrome();
    root.setPointerCapture?.(e.pointerId);
    moving = { x: e.clientX, y: e.clientY, id: e.pointerId, axis: null };
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    onPress(e.clientX / vw, e.clientY / vh);
  });

  root.addEventListener('pointermove', (e: PointerEvent) => {
    if (ending || !e.isPrimary) return;
    wakeChrome();
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    onMove(e.clientX / vw, e.clientY / vh);
    if (!moving || e.pointerId !== moving.id) return;
    const dx = e.clientX - moving.x;
    const dy = moving.y - e.clientY;
    if (!moving.axis && Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
    moving.axis ??= Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    moving.x = e.clientX;
    moving.y = e.clientY;
    onScrub((moving.axis === 'x' ? dx / vw : dy / vh) * 2.25);
  });

  root.addEventListener('lostpointercapture', () => {
    moving = null;
  });
  root.addEventListener('pointercancel', () => {
    moving = null;
  });
  root.addEventListener('wheel', wheel, { passive: false });
  document.addEventListener('keydown', keydown);
  document.body.append(root);
  root.focus({ preventScroll: true });

  function crossing(): void {
    ending = true;
    moving = null;
    clearQuietTimer();
    if ('inert' in hud) {
      hud.inert = true;
    }
    root.classList.add('is-crossing');
    root.focus({ preventScroll: true });
  }

  function dispose(): void {
    moving = null;
    clearQuietTimer();
    document.removeEventListener('keydown', keydown);
    root.remove();
  }

  return { root, update, showSound, showPause, crossing, dispose };
}
