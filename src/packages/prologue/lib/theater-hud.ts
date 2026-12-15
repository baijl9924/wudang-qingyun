/**
 * Ultra-Quiet Borderless Cinema HUD & Native Accessible Controls.
 * Strips redundant sound/brand/hint/credit chrome so the full-bleed film dominates;
 * during playback only a faint bottom progress hairline and whisper-light skip remain,
 * waking softly on pointer motion, pause, or keyboard focus.
 */

import { clamp01, ramp } from './edit-timeline';
import type { CutState, PrologueEdit } from './types';

export interface InterludeHUDCallbacks {
  readonly onSeek: (chapterPos: number) => void;
  readonly onSkip: () => void;
  readonly onPause: () => void;
  readonly onPress: (nx: number, ny: number) => void;
  readonly onMove: (nx: number, ny: number) => void;
  readonly onScrub: (delta: number) => void;
}

export interface InterludeHUD {
  readonly root: HTMLElement;
  update(cut: CutState, pos: number, reduced: boolean): void;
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
  { onSeek, onSkip, onPause, onPress, onMove, onScrub }: InterludeHUDCallbacks,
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
        <button type="button" class="wdi-btn-skip wdi-skip" aria-label="跳过序幕">跳过序幕
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3.5 10 8l-4.5 4.5M12.5 4v8"/></svg>
        </button>
      </header>
      <div class="wdi-story-block">
        <div class="wdi-story"><span></span></div>
        <p class="wdi-subtitle"></p>
      </div>
      <div class="wdi-bottom">
        <nav class="wdi-bars" aria-label="序幕选章"></nav>
        <button class="wdi-pause" type="button" aria-label="暂停序幕">
          <svg width="24" height="24" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18"/><path d="M17 14v12m6-12v12"/><path d="M16 13l11 7-11 7Z"/></svg>
        </button>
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
  const status = requireEl<HTMLElement>('[role=status]');
  const pause = requireEl<HTMLButtonElement>('.wdi-pause');
  const skip = requireEl<HTMLButtonElement>('.wdi-skip');
  const barsContainer = requireEl<HTMLElement>('.wdi-bars');

  const bars = edit.chapters.map((ch, i) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'wdi-bar-item';
    item.dataset.ch = String(i);
    item.setAttribute('aria-label', `第${i + 1}章，${ch.title}`);
    const label = document.createElement('span');
    label.className = 'wdi-bar-label';
    label.textContent = `${numerals[i] ?? String(i + 1)} · ${ch.title}`;
    const fill = document.createElement('i');
    item.append(label, fill);
    item.addEventListener('click', () => onSeek(i * chSpan + 0.04));
    barsContainer.append(item);
    return { item, fill };
  });

  const controls = Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  let lastChapter = -1;
  let lastShot = -1;
  let moving: PointerDragState | null = null;
  let paused = false;
  let ending = false;
  let quietTimer: ReturnType<typeof setTimeout> | null = null;
  let lastWakeMs = -Infinity;
  let lastStoryOpacity = '';
  let lastStoryTransform = '';

  function clearQuietTimer(): void {
    if (quietTimer !== null) {
      clearTimeout(quietTimer);
      quietTimer = null;
    }
  }

  function wakeChrome(): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const wasQuiet = root.classList.contains('is-quiet');
    if (wasQuiet) {
      root.classList.remove('is-quiet');
    } else if (quietTimer !== null && now - lastWakeMs < 250) {
      return;
    }
    lastWakeMs = now;
    clearQuietTimer();
    if (!paused && !ending) {
      quietTimer = setTimeout(() => {
        quietTimer = null;
        if (!paused && !ending) root.classList.add('is-quiet');
      }, 2200);
    }
  }
  wakeChrome();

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
    const nextOpacity = amount.toFixed(3);
    if (nextOpacity !== lastStoryOpacity) {
      story.style.opacity = nextOpacity;
      lastStoryOpacity = nextOpacity;
    }
    const nextTransform = `translate3d(0,${(10 * (1 - amount)).toFixed(2)}px,0)`;
    if (nextTransform !== lastStoryTransform) {
      story.style.transform = nextTransform;
      lastStoryTransform = nextTransform;
    }
  }

  function showPause(value: boolean): void {
    paused = value;
    pause.setAttribute('aria-label', paused ? '继续播放序幕' : '暂停序幕');
    root.classList.toggle('is-paused', paused);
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
    if (!moving.axis && Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
    moving.axis ??= Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    moving.x = e.clientX;
    moving.y = e.clientY;
    onScrub((moving.axis === 'x' ? dx / vw : dy / vh) * 2.25);
  });

  root.addEventListener('pointerup', () => {
    moving = null;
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

  return { root, update, showPause, crossing, dispose };
}
