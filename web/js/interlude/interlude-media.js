/** Two-pass streaming plate store for the 12-Second Anime → Real Dimensional Tear MV Prologue.
 * Pass 1 decodes Cut 1 sunrise peaks + field + cloud/fiber noise + foreground pine.
 * Pass 2 aggressively streams paired (anime, real, field) plates for Cuts 2, 3, 4 (~1.8 MB total). */
import { MANIFEST_URL, HEAD_FRAMES, readEdit } from './interlude-config.js?v=6';

export function createPlateStore({ manifestUrl = MANIFEST_URL, shots } = {}) {
  let edit = null;
  let pending = null;
  let controller = null;
  let headCount = 0;
  let ready = false;
  let streaming = false;
  let running = 0;
  let queue = [];
  const images = new Map();
  const inFlight = new Map();
  const failed = new Set();

  function shotUrls(i) {
    const s = edit?.shots?.[i];
    if (!s) return [null, null, null];
    return [s.src, s.real || s.src, s.field];
  }

  function load(src, signal, priority = 'auto') {
    if (!src || failed.has(src) || signal.aborted) return Promise.resolve(null);
    if (images.has(src)) return Promise.resolve(images.get(src));
    if (inFlight.has(src)) return inFlight.get(src);
    const p = new Promise((resolve) => {
      const image = new Image();
      let done = false;
      const cancel = () => finish(false, false);
      const onErr = () => finish(false, true);
      const timer = setTimeout(cancel, priority === 'high' ? 12000 : 15000);
      function finish(ok, permanent = false) {
        if (done) return;
        done = true;
        signal.removeEventListener('abort', cancel);
        clearTimeout(timer);
        image.onload = image.onerror = null;
        inFlight.delete(src);
        if (!ok) {
          image.removeAttribute('src');
          if (permanent && !signal.aborted) failed.add(src);
        } else if (!signal.aborted) images.set(src, image);
        resolve(ok ? image : null);
      }
      signal.addEventListener('abort', cancel, { once: true });
      image.decoding = 'async';
      image.fetchPriority = priority;
      image.onload = async () => {
        try { await image.decode?.(); } catch { /* decoded image remains usable */ }
        finish(image.naturalWidth > 0, true);
      };
      image.onerror = onErr;
      image.src = src;
    });
    inFlight.set(src, p);
    return p;
  }

  async function fetchEdit(signal) {
    const manifest = new AbortController();
    const cancel = () => manifest.abort();
    signal.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(cancel, 12000);
    try {
      const res = await fetch(manifestUrl, { signal: manifest.signal });
      if (!res.ok) return null;
      const data = await res.json();
      if (shots) data.shots = shots;
      return readEdit(data);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  }

  function preload() {
    if (pending) return pending;
    controller = new AbortController();
    const { signal } = controller;
    pending = (async () => {
      const result = edit || await fetchEdit(signal);
      if (signal.aborted) return;
      if (!result) { pending = null; ready = true; return; }
      edit = result;
      // Head preload: Cut 1 anime + field + breath noise + Cut 2 anime & real so first tear never stalls!
      const c0 = shotUrls(0);
      const c1 = shotUrls(1);
      const head = [c0[0], c0[2], edit.layers.breath.src, edit.layers.fgPine.src, c1[0], c1[1]].filter(Boolean);
      await Promise.all(head.map(async (src) => {
        await load(src, signal, 'high');
        if (!signal.aborted) headCount++;
      }));
      if (signal.aborted) return;
      ready = true;
      if (streaming) stream();
    })();
    return pending;
  }

  async function worker(signal) {
    running++;
    while (!signal.aborted && queue.length) await load(queue.shift(), signal);
    if (!signal.aborted) running--;
  }

  function stream(first = 1) {
    streaming = true;
    if (!edit || !controller || controller.signal.aborted) return;
    const all = edit.shots.map((_, i) => shotUrls(i));
    const idx = Math.max(0, Math.min(all.length - 1, first));
    const { fgPine, fgPetals } = edit.layers;
    const order = [
      ...all[idx],
      fgPetals?.src,
      ...all[1],
      ...all[2],
      ...all[3],
      fgPine?.src,
      ...all[0]
    ];
    queue = [...new Set(order)].filter((s) => s && !images.has(s) && !failed.has(s) && !inFlight.has(s));
    while (running < 3 && queue.length) worker(controller.signal);
  }

  function get(i) {
    if (!edit || i < 0 || i >= edit.shots.length) return null;
    const [animeUrl, realUrl, fieldUrl] = shotUrls(i);
    const anime = images.get(animeUrl);
    if (!anime) return null;
    const real = images.get(realUrl) || anime;
    const field = images.get(fieldUrl) || null;
    return { anime, real, field };
  }

  function resize() {}

  function release() {
    controller?.abort();
    controller = pending = null;
    queue = [];
    images.clear();
    inFlight.clear();
    failed.clear();
    ready = streaming = false;
    headCount = running = 0;
  }

  function getState() {
    return {
      loadedFrames: ready ? HEAD_FRAMES : Math.min(HEAD_FRAMES, headCount * HEAD_FRAMES / 6),
      headReady: ready,
      bitmapCacheSize: images.size,
      totalShots: edit?.shots.length || 0,
      loadedShots: edit ? edit.shots.filter((_, i) => get(i)).length : 0,
      loading: inFlight.size,
      failed: failed.size
    };
  }

  return {
    preload, stream, get, resize, release, getState,
    getEdit: () => edit,
    layer: (key) => edit ? images.get(edit.layers[key]?.src) : null
  };
}
