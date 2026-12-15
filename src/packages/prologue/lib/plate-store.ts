/**
 * Two-pass streaming plate store for Prologue Cinema (`rift-film-3d` active default,
 * plus compatibility `ginkgo-cinema-3d` and legacy 5-cut `anime-cinema-3d`).
 * Pass 1 decodes the active shot backdrop/fallback plate + depth field + shared cloud/foreground layers.
 * Pass 2 streams secondary plates asynchronously without blocking first paint or live 3D rendering.
 */

import { HEAD_FRAMES, MANIFEST_URL, readEdit, tallScreen } from './edit-timeline';
import type {
  PlateCell,
  PlateStoreState,
  PrologueEdit,
  PrologueLayerKey,
  PrologueShot,
} from './types';

export interface PlateStoreOptions {
  readonly manifestUrl?: string;
  readonly shots?: readonly PrologueShot[] | null;
}

export interface PlateStore {
  preload(): Promise<void>;
  stream(first?: number): void;
  get(index: number): PlateCell | null;
  resize(index?: number): void;
  release(): void;
  getState(): PlateStoreState;
  getEdit(): PrologueEdit | null;
  layer(key: PrologueLayerKey): HTMLImageElement | null;
}

function setImageFetchPriority(img: HTMLImageElement, priority: 'high' | 'auto'): void {
  if ('fetchPriority' in img) {
    Reflect.set(img, 'fetchPriority', priority);
  }
}

export function createPlateStore({
  manifestUrl = MANIFEST_URL,
  shots = null,
}: PlateStoreOptions = {}): PlateStore {
  let edit: PrologueEdit | null = null;
  let pending: Promise<void> | null = null;
  let controller: AbortController | null = null;
  let headCount = 0;
  let ready = false;
  let streaming = false;
  let tall = false;
  let running = 0;
  let queue: string[] = [];

  const images = new Map<string, HTMLImageElement>();
  const inFlight = new Map<string, Promise<HTMLImageElement | null>>();
  const failed = new Set<string>();

  function urls(index: number, vertical: boolean = tall): readonly [string | null, string | null] {
    if (!edit) return [null, null];
    const shot = edit.shots[index];
    if (!shot) return [null, null];
    if (vertical && shot.portrait) {
      return [shot.portrait, shot.portraitField ?? null];
    }
    return [shot.src, shot.field ?? null];
  }

  function load(
    src: string | null | undefined,
    signal: AbortSignal,
    priority: 'high' | 'auto' = 'auto',
  ): Promise<HTMLImageElement | null> {
    if (!src || failed.has(src) || signal.aborted) return Promise.resolve(null);
    const cached = images.get(src);
    if (cached) return Promise.resolve(cached);
    const activeLoad = inFlight.get(src);
    if (activeLoad) return activeLoad;
    if (typeof Image === 'undefined') return Promise.resolve(null);

    const p = new Promise<HTMLImageElement | null>((resolve) => {
      const image = new Image();
      let done = false;

      const finish = (ok: boolean, permanent = false): void => {
        if (done) return;
        done = true;
        signal.removeEventListener('abort', cancel);
        clearTimeout(timer);
        image.onload = null;
        image.onerror = null;
        inFlight.delete(src);
        if (!ok) {
          image.removeAttribute('src');
          if (permanent && !signal.aborted) failed.add(src);
        } else if (!signal.aborted) {
          images.set(src, image);
        }
        resolve(ok ? image : null);
      };

      const cancel = (): void => finish(false, false);
      const onErr = (): void => finish(false, true);
      const timer = setTimeout(cancel, priority === 'high' ? 12000 : 15000);

      signal.addEventListener('abort', cancel, { once: true });
      image.decoding = 'async';
      setImageFetchPriority(image, priority);
      image.onload = async () => {
        try {
          if (typeof image.decode === 'function') {
            await image.decode();
          }
        } catch {
          // Decoded image remains usable even when decode() rejects on progressive buffers.
        }
        finish(image.naturalWidth > 0, true);
      };
      image.onerror = onErr;
      image.src = src;
    });

    inFlight.set(src, p);
    return p;
  }

  async function fetchEdit(signal: AbortSignal): Promise<PrologueEdit | null> {
    if (typeof fetch !== 'function') return null;
    const manifest = new AbortController();
    const cancel = (): void => manifest.abort();
    signal.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(cancel, 12000);
    try {
      const res = await fetch(manifestUrl, { signal: manifest.signal });
      if (!res.ok) return null;
      const data: unknown = await res.json();
      if (shots && typeof data === 'object' && data !== null) {
        const merged = { ...(data as Record<string, unknown>), shots };
        return readEdit(merged);
      }
      return readEdit(data);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  }

  function stream(first = 1): void {
    streaming = true;
    if (!edit || !controller || controller.signal.aborted) return;
    const all = edit.shots.map((_, i) => urls(i));
    const clampedFirst = Math.max(0, Math.min(all.length - 1, first));
    const firstPair = all[clampedFirst] ?? [null, null];
    const isRiftFilm = edit.mode === 'rift-film-3d';
    const { fgPine, fgPetals } = edit.layers;
    const order: Array<string | null | undefined> = isRiftFilm
      ? [firstPair[0], all[0]?.[0], edit.layers.breath.src]
      : [
          firstPair[0],
          fgPetals.src,
          all[1]?.[0],
          all[1]?.[1],
          fgPine.src,
          all[0]?.[0],
          all[0]?.[1],
          ...all.map((pair) => pair[1]),
        ];

    queue = [...new Set(order)].filter(
      (s): s is string =>
        typeof s === 'string' &&
        s.length > 0 &&
        !images.has(s) &&
        !failed.has(s) &&
        !inFlight.has(s),
    );

    const activeController = controller;
    while (running < 2 && queue.length > 0) {
      void worker(activeController.signal);
    }
  }

  async function worker(signal: AbortSignal): Promise<void> {
    running += 1;
    try {
      while (!signal.aborted && queue.length > 0) {
        const nextSrc = queue.shift();
        if (nextSrc) {
          await load(nextSrc, signal);
        }
      }
    } finally {
      if (!signal.aborted) {
        running = Math.max(0, running - 1);
      }
    }
  }

  function preload(): Promise<void> {
    if (pending) return pending;
    tall = tallScreen();
    controller = new AbortController();
    const { signal } = controller;

    pending = (async () => {
      const result = edit ?? (await fetchEdit(signal));
      if (signal.aborted) return;
      if (!result) {
        pending = null;
        ready = true;
        return;
      }
      edit = result;
      const isRiftFilm = edit.mode === 'rift-film-3d';
      const headSources = (
        isRiftFilm
          ? [...urls(0), edit.layers.breath.src]
          : [...urls(0), edit.layers.breath.src, edit.layers.fgPine.src]
      ).filter((src): src is string => typeof src === 'string' && src.length > 0);
      await Promise.all(
        headSources.map(async (src) => {
          await load(src, signal, 'high');
          if (!signal.aborted) headCount += 1;
        }),
      );
      if (signal.aborted) return;
      ready = true;
      if (streaming) stream();
    })();

    return pending;
  }

  function get(index: number): PlateCell | null {
    if (!edit || index < 0 || index >= edit.shots.length) return null;
    const shot = edit.shots[index];
    if (!shot) return null;
    if (shot.live3d) {
      const imgSrc = urls(index)[0];
      const img = imgSrc ? (images.get(imgSrc) ?? null) : null;
      return { img, map: null, tall: false, live3d: true };
    }

    let pair = urls(index);
    if (!pair[0] || !images.has(pair[0])) {
      pair = urls(index, !tall);
    }
    const imgSrc = pair[0];
    if (!imgSrc) {
      return shot.video ? { img: null, map: null, tall: false, live3d: false, video: true } : null;
    }
    const img = images.get(imgSrc);
    if (!img) {
      return shot.video ? { img: null, map: null, tall: false, live3d: false, video: true } : null;
    }

    const map = pair[1] ? (images.get(pair[1]) ?? null) : null;
    return {
      img,
      map,
      tall: imgSrc === shot.portrait,
      live3d: false,
      video: Boolean(shot.video),
    };
  }

  function resize(index = 0): void {
    if (tall === tallScreen() || !controller) return;
    tall = tallScreen();
    if (!edit) return;
    if (streaming) {
      stream(index);
    } else {
      const activeSignal = controller.signal;
      for (const src of urls(0)) {
        if (src) void load(src, activeSignal);
      }
    }
  }

  function release(): void {
    controller?.abort();
    controller = null;
    pending = null;
    queue = [];
    images.clear();
    inFlight.clear();
    failed.clear();
    ready = false;
    streaming = false;
    headCount = 0;
    running = 0;
  }

  function getState(): PlateStoreState {
    const loadedShots = edit ? edit.shots.filter((_, i) => Boolean(get(i))).length : 0;
    return {
      loadedFrames: ready ? HEAD_FRAMES : (headCount * HEAD_FRAMES) / 4,
      headReady: ready,
      bitmapCacheSize: images.size,
      totalShots: edit?.shots.length ?? 0,
      loadedShots,
      loading: inFlight.size,
      failed: failed.size,
    };
  }

  function layer(key: PrologueLayerKey): HTMLImageElement | null {
    if (!edit) return null;
    const entry = edit.layers[key];
    if (!entry) return null;
    return images.get(entry.src) ?? null;
  }

  return {
    preload,
    stream,
    get,
    resize,
    release,
    getState,
    getEdit: () => edit,
    layer,
  };
}
