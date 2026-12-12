/**
 * WudangInterlude — Standalone 3-Chapter Real-Time 60fps Ken Burns Prologue Engine
 * Two-Wave Streaming: Wave 1 (first 3 shots) for rapid cold-start headReady,
 * Wave 2 (shots 4..N) lazily streamed 400ms after play() begins (cancelled cleanly on skip()).
 *
 * Palette Iron Law:
 *   墨黛 #141920 | 云宣 #F6F1E7 | 朱墙 #8C2D23 | 鎏金 #D4AF6A
 */

import {
  CHAPTERS, DEFAULT_SHOTS, MAX_POS, DISSOLVE_START,
  AUTO_SPEED_STORY, AUTO_SPEED_HANDOFF, DAMP_RATE, USER_PAUSE_MS,
  VIRTUAL_HEAD_FRAMES, WAVE1_SHOT_COUNT, WAVE2_DELAY_MS,
  clamp01, smoothstep01, kbEase, lerp, evalGrade, lerpGrade,
  normalizeShot, findActiveShotIndices, isReducedMotion
} from './interlude/interlude-config.js?v=2';
import {
  createInterludeRootDOM, createInterludeAudio,
  createGrainPattern, createCanvasGradients, applyGradeAndFinish
} from './interlude/interlude-styles.js?v=4';

/**
 * Main Factory: createWudangInterlude
 */
export function createWudangInterlude({
  frameCount = 360,
  manifestUrl = '/real_v7/prologue_mix/manifest.json?v=8',
  shots: initialShots = null,
  onReveal3D = () => {},
  onComplete = () => {},
  onSoundChange = () => {}
} = {}) {
  const timelineFrames = Math.max(3, Number(frameCount) || 360);
  let activeShots = Array.isArray(initialShots) && initialShots.length > 0
    ? initialShots.map((s, i) => normalizeShot(s, DEFAULT_SHOTS[i] || DEFAULT_SHOTS[0]))
    : DEFAULT_SHOTS.map((s) => ({ ...s, panFrom: [...s.panFrom], panTo: [...s.panTo] }));

  // --- Two-Wave Media Cache (ImageBitmap with graceful HTMLImageElement fallback) ---
  const mediaCache = new Map();     // src -> { source, width, height, isBitmap }
  const loadingMap = new Map();     // src -> Promise<entry|null>
  let manifestFetched = false;
  let manifestSyncPromise = null;
  let pass1Promise = null;
  let headSettled = false;
  let loadGen = 0;
  let wave2Gen = 0;
  let wave2Timer = 0;
  let wave2Cancelled = false;
  let cleanupTimer = 0;

  function getWave1Shots() {
    return activeShots.slice(0, Math.min(WAVE1_SHOT_COUNT, activeShots.length));
  }

  function countLoadedShots(list = activeShots) {
    let n = 0;
    for (const s of list) if (mediaCache.has(s.src)) n++;
    return n;
  }

  function isHeadReady() {
    if (headSettled) return true;
    const wave1 = getWave1Shots();
    return wave1.length > 0 && wave1.every((s) => mediaCache.has(s.src));
  }

  function loadImageElement(src) {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined') { resolve(null); return; }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function loadShotMedia(src, gen = loadGen) {
    if (!src) return Promise.resolve(null);
    if (mediaCache.has(src)) return Promise.resolve(mediaCache.get(src));
    if (loadingMap.has(src)) return loadingMap.get(src);

    const p = (async () => {
      try {
        const img = await loadImageElement(src);
        if (!img || gen !== loadGen) return null;
        const natW = img.naturalWidth || img.width || 1600;
        const natH = img.naturalHeight || img.height || 900;
        let entry = { source: img, width: natW, height: natH, isBitmap: false };

        if (typeof createImageBitmap === 'function') {
          try {
            const bmp = await createImageBitmap(img);
            if (bmp && bmp.width > 0 && bmp.height > 0) {
              entry = { source: bmp, width: bmp.width, height: bmp.height, isBitmap: true };
            }
          } catch (_) {
            // Keep decoded HTMLImageElement fallback in entry
          }
        }

        if (gen !== loadGen) {
          if (entry.isBitmap && typeof entry.source.close === 'function') {
            try { entry.source.close(); } catch (_) {}
          }
          return null;
        }

        mediaCache.set(src, entry);
        return entry;
      } catch (_) {
        return null;
      } finally {
        loadingMap.delete(src);
      }
    })();

    loadingMap.set(src, p);
    return p;
  }

  function cancelWave2Stream() {
    wave2Cancelled = true;
    wave2Gen++;
    if (wave2Timer) {
      clearTimeout(wave2Timer);
      wave2Timer = 0;
    }
  }

  function releaseDecodedMedia() {
    cancelWave2Stream();
    loadGen++;
    for (const entry of mediaCache.values()) {
      if (entry && entry.isBitmap && entry.source && typeof entry.source.close === 'function') {
        try { entry.source.close(); } catch (_) {}
      }
    }
    mediaCache.clear();
    loadingMap.clear();
    pass1Promise = null;
    headSettled = false;
  }

  function syncManifestAsync() {
    if (manifestFetched || !manifestUrl || typeof fetch !== 'function') return Promise.resolve();
    manifestFetched = true;
    return fetch(manifestUrl)
      .then((resp) => (resp && resp.ok ? resp.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.shots) || data.shots.length === 0) return;
        const byId = new Map(DEFAULT_SHOTS.map((s) => [s.id, s]));
        activeShots = data.shots.map((raw, i) => normalizeShot(raw, byId.get(raw.id) || DEFAULT_SHOTS[i] || DEFAULT_SHOTS[0]));
      })
      .catch(() => {});
  }

  async function loadRemainingShotsProgressively(gen, w2Gen) {
    const queue = [];
    const seen = new Set();
    for (const s of activeShots) {
      if (s.src && !seen.has(s.src) && !mediaCache.has(s.src)) {
        seen.add(s.src);
        queue.push(s.src);
      }
    }
    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length) {
        if (!active || wave2Cancelled || gen !== loadGen || w2Gen !== wave2Gen) return;
        const src = queue[cursor++];
        if (!mediaCache.has(src)) await loadShotMedia(src, gen);
      }
    };
    const concurrency = Math.min(2, queue.length);
    const workers = [];
    for (let i = 0; i < concurrency; i++) workers.push(worker());
    await Promise.all(workers);
  }

  async function startWave2Stream(gen, w2Gen) {
    if (pass1Promise) await pass1Promise;
    if (manifestSyncPromise) await manifestSyncPromise;
    if (!active || wave2Cancelled || gen !== loadGen || w2Gen !== wave2Gen) return;
    await loadRemainingShotsProgressively(gen, w2Gen);
  }

  function scheduleWave2Stream(delayMs = WAVE2_DELAY_MS) {
    if (wave2Timer) { clearTimeout(wave2Timer); wave2Timer = 0; }
    if (!active || wave2Cancelled) return;
    const gen = loadGen;
    const w2Gen = ++wave2Gen;
    if (delayMs <= 0) {
      startWave2Stream(gen, w2Gen);
      return;
    }
    wave2Timer = setTimeout(() => {
      wave2Timer = 0;
      if (!active || wave2Cancelled || gen !== loadGen || w2Gen !== wave2Gen) return;
      startWave2Stream(gen, w2Gen);
    }, delayMs);
  }

  function preloadPass1() {
    if (cleanupTimer) { clearTimeout(cleanupTimer); cleanupTimer = 0; }
    if (pass1Promise) return pass1Promise;

    const gen = loadGen;
    const wave1Shots = getWave1Shots();

    // Sync manifest non-blockingly in parallel while Wave 1's opening shots fetch immediately
    manifestSyncPromise = syncManifestAsync();

    // Wave 1 (Critical Cold Start): Fetch & decode ONLY the first 3 shots so headReady resolves fast.
    // Wave 2 (shots 4..N) streams lazily only after play() starts — never during cold start.
    pass1Promise = Promise.all(wave1Shots.map((s) => loadShotMedia(s.src, gen))).finally(() => {
      if (gen === loadGen) headSettled = true;
    });
    return pass1Promise;
  }

  function getNearestLoadedEntry(frameFloat) {
    let best = null;
    let bestDist = Infinity;
    for (const s of activeShots) {
      const entry = mediaCache.get(s.src);
      if (!entry) continue;
      const d = Math.abs(frameFloat - (s.startFrame + s.endFrame) * 0.5);
      if (d < bestDist) { bestDist = d; best = entry; }
    }
    return best;
  }

  // --- DOM Refs & Cached Canvas Style Resources ---
  let dom = null;
  let charSpans = [];
  let renderedChapterIdx = -1;
  let lastShotCredit = '';
  const canvasFx = {
    vignetteGrad: null,
    topSkyGrad: null,
    celadonGrad: null,
    grainPattern: null,
    grainPhase: 0
  };

  function ensureDOM() {
    if (dom || typeof document === 'undefined') return;
    dom = createInterludeRootDOM();

    dom.barItems.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        seek((Number(btn.dataset.ch) || 0) + 0.06);
      });
    });

    if (dom.soundBtnEl) {
      dom.soundBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        setSound(!audio.isSoundOn());
      });
    }

    if (dom.skipBtnEl) {
      dom.skipBtnEl.addEventListener('click', (e) => {
        e.stopPropagation();
        skip();
      });
    }

    canvasFx.grainPattern = createGrainPattern(dom.ctx2d);
    resizeCanvas();
  }

  function resizeCanvas() {
    if (!dom?.canvasEl || typeof window === 'undefined') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.max(1, Math.round(window.innerWidth * dpr));
    const h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (dom.canvasEl.width !== w || dom.canvasEl.height !== h || !canvasFx.vignetteGrad) {
      dom.canvasEl.width = w;
      dom.canvasEl.height = h;
      Object.assign(canvasFx, createCanvasGradients(dom.ctx2d, w, h));
    }
  }

  function mountChapterSubtitle(chIdx) {
    if (!dom?.subtitleEl || renderedChapterIdx === chIdx) return;
    renderedChapterIdx = chIdx;
    const ch = CHAPTERS[chIdx] || CHAPTERS[0];
    dom.storyTagEl.textContent = ch.tag;
    dom.counterSuffixEl.textContent = ch.suffix;
    dom.counterKickerEl.textContent = ch.kicker;

    dom.subtitleEl.innerHTML = '';
    charSpans = [];
    charSpans._states = [];
    const frag = document.createDocumentFragment();
    for (const char of ch.text) {
      const sp = document.createElement('span');
      sp.className = 'wdi-char';
      sp.textContent = char;
      frag.appendChild(sp);
      charSpans.push(sp);
      charSpans._states.push(0);
    }
    dom.subtitleEl.appendChild(frag);
  }

  function drawShotKenBurns(entry, shot, localT, alpha) {
    if (!dom?.ctx2d || !dom?.canvasEl || !entry || !entry.source) return;
    const { ctx2d, canvasEl } = dom;
    const cw = canvasEl.width;
    const ch = canvasEl.height;
    const iw = entry.width || 1600;
    const ih = entry.height || 900;

    // Continuous sub-pixel Ken Burns easing (attenuated gently when prefers-reduced-motion is set)
    const rawEase = kbEase(Math.min(1.0, localT)) + Math.max(0.0, localT - 1.0) * 0.45;
    const e = isReducedMotion() ? (0.5 + (rawEase - 0.5) * 0.18) : rawEase;

    const cx = lerp(shot.panFrom[0], shot.panTo[0], e);
    const cy = lerp(shot.panFrom[1], shot.panTo[1], e);
    const zoom = Math.max(1.0, lerp(shot.zoomFrom, shot.zoomTo, e));

    const canvasAR = cw / Math.max(1, ch);
    const imgAR = iw / Math.max(1, ih);
    const baseW = imgAR >= canvasAR ? ih * canvasAR : iw;
    const baseH = imgAR >= canvasAR ? ih : iw / canvasAR;

    const sw = Math.max(1, baseW / zoom);
    const sh = Math.max(1, baseH / zoom);
    const sx = Math.max(0, Math.min(Math.max(0, iw - sw), cx * iw - sw * 0.5));
    const sy = Math.max(0, Math.min(Math.max(0, ih - sh), cy * ih - sh * 0.5));

    ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.globalAlpha = clamp01(alpha);
    ctx2d.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx2d) ctx2d.imageSmoothingQuality = 'high';
    ctx2d.drawImage(entry.source, sx, sy, sw, sh, 0, 0, cw, ch);
  }

  function renderFrameAt(curPos) {
    if (!dom?.ctx2d || !dom?.canvasEl) return;
    const { ctx2d, canvasEl, shotCreditEl } = dom;
    const cw = canvasEl.width;
    const ch = canvasEl.height;

    const lastShot = activeShots[activeShots.length - 1];
    const maxFrame = lastShot ? lastShot.endFrame : (timelineFrames - 1);
    const clampedStory = Math.max(0, Math.min(DISSOLVE_START, curPos));
    // Continuous floating-point timeline mapping (pos in [0, 3.0] -> [0, 359], zero frame quantization!)
    const frameFloat = (clampedStory / DISSOLVE_START) * maxFrame;
    const handoffDrift = curPos > DISSOLVE_START ? (curPos - DISSOLVE_START) * 0.16 : 0.0;

    const hitIndices = findActiveShotIndices(activeShots, frameFloat);
    const idxA = hitIndices[0];
    const idxB = hitIndices.length > 1 ? hitIndices[hitIndices.length - 1] : -1;
    const shotA = activeShots[idxA];
    const shotB = idxB !== -1 ? activeShots[idxB] : null;

    // Prioritize loading active shot(s) + immediate next shot for zero-stall crossfades
    if (shotA && !mediaCache.has(shotA.src)) loadShotMedia(shotA.src);
    if (shotB && !mediaCache.has(shotB.src)) loadShotMedia(shotB.src);
    const lookaheadIdx = Math.max(idxA, idxB) + 1;
    if (lookaheadIdx < activeShots.length) {
      const nextShot = activeShots[lookaheadIdx];
      if (nextShot && !mediaCache.has(nextShot.src)) loadShotMedia(nextShot.src);
    }

    const entryA = shotA ? mediaCache.get(shotA.src) : null;
    const entryB = shotB ? mediaCache.get(shotB.src) : null;

    const localTA = shotA
      ? (frameFloat - shotA.startFrame) / Math.max(1, shotA.endFrame - shotA.startFrame) + (idxA === activeShots.length - 1 ? handoffDrift : 0)
      : 0;
    const localTB = shotB
      ? (frameFloat - shotB.startFrame) / Math.max(1, shotB.endFrame - shotB.startFrame) + (idxB === activeShots.length - 1 ? handoffDrift : 0)
      : 0;

    ctx2d.globalCompositeOperation = 'source-over';
    ctx2d.globalAlpha = 1.0;

    if (!entryA && !entryB) {
      const fallbackEntry = getNearestLoadedEntry(frameFloat);
      if (fallbackEntry) {
        drawShotKenBurns(fallbackEntry, shotA || DEFAULT_SHOTS[0], 0.5, 1.0);
        applyGradeAndFinish(ctx2d, evalGrade((shotA && shotA.grade) || 'cool_ink', clamp01(localTA)), cw, ch, canvasFx);
      } else {
        ctx2d.fillStyle = '#141920';
        ctx2d.fillRect(0, 0, cw, ch);
      }
      return;
    }

    let finalGrade;
    if (shotB && entryA && entryB) {
      const ovStart = shotB.startFrame;
      const ovEnd = shotA.endFrame;
      const blend = smoothstep01((frameFloat - ovStart) / Math.max(0.001, ovEnd - ovStart));
      drawShotKenBurns(entryA, shotA, localTA, 1.0);
      if (blend > 0.002) drawShotKenBurns(entryB, shotB, localTB, blend);
      finalGrade = lerpGrade(
        evalGrade(shotA.grade, clamp01(localTA)),
        evalGrade(shotB.grade, clamp01(localTB)),
        blend
      );
    } else if (entryA) {
      drawShotKenBurns(entryA, shotA, localTA, 1.0);
      finalGrade = evalGrade(shotA.grade, clamp01(localTA));
    } else {
      drawShotKenBurns(entryB, shotB, localTB, 1.0);
      finalGrade = evalGrade(shotB.grade, clamp01(localTB));
    }

    applyGradeAndFinish(ctx2d, finalGrade, cw, ch, canvasFx);
    if (shotCreditEl) {
      const creditShot = (shotB && entryB && frameFloat >= (shotB.startFrame + shotA.endFrame) * 0.5) ? shotB : (shotA || shotB);
      const crText = (creditShot && creditShot.credit) || '';
      if (crText !== lastShotCredit) {
        lastShotCredit = crText;
        shotCreditEl.textContent = crText;
      }
    }
  }

  function updateUIAt(curPos) {
    if (!dom?.rootEl) return;

    const storyPos = Math.max(0, Math.min(2.9999, curPos));
    const chIdx = Math.min(2, Math.floor(storyPos));
    const chFrac = Math.max(0, Math.min(1, curPos - chIdx));
    const ch = CHAPTERS[chIdx];

    mountChapterSubtitle(chIdx);

    // Smooth era / altitude tabular numeral readout
    const eased = chFrac * chFrac * (3.0 - 2.0 * chFrac);
    dom.counterNumEl.textContent = String(Math.round(ch.fromVal + (ch.toVal - ch.fromVal) * eased));

    // Per-character ink-blur-to-clarity reveal (0.03..0.44) & soft exit dissolve (0.90..0.99) — dirty-tracked!
    const totalChars = charSpans.length;
    const states = charSpans._states || [];
    const isExitingCh = chFrac > 0.90;
    const inProg = Math.max(0.06, Math.min(1, (chFrac + 0.02) / 0.40));
    const outProg = Math.max(0, Math.min(1, (chFrac - 0.90) / 0.09));
    for (let i = 0; i < totalChars; i++) {
      const charGate = (i + 0.5) / Math.max(1, totalChars);
      const nextSt = (isExitingCh && outProg > charGate * 0.75) ? 2 : (inProg >= charGate * 0.88 ? 1 : 0);
      if (states[i] === nextSt) continue;
      states[i] = nextSt;
      const sp = charSpans[i];
      sp.classList.toggle('wdi-vis', nextSt === 1);
      sp.classList.toggle('wdi-out', nextSt === 2);
    }

    // 3-bar chapter progress indicators (GPU-composited scaleX, zero 60fps layout thrash!)
    for (let i = 0; i < 3; i++) {
      const fillFrac = curPos >= i + 1 ? 1 : (curPos <= i ? 0 : Math.min(1, curPos - i));
      dom.barFills[i].style.transform = `scaleX(${fillFrac.toFixed(4)})`;
      dom.barItems[i].classList.toggle('wdi-cur', i === chIdx);
    }

    // Relax dark ink vignette smoothly as f325..f359 brightens into #b6c8d6 Song celadon dawn mist!
    if (dom.vignetteEl) {
      const vigFade = curPos <= 2.74 ? 1.0 : Math.max(0.0, 1.0 - (curPos - 2.74) / 0.28);
      dom.vignetteEl.style.opacity = String((vigFade * vigFade).toFixed(4));
    }

    // 3.0 -> 3.45 (~1.80s) Seamless Celadon-Mist Scale-Fade Handoff into Live 3D Mirror Pool!
    if (curPos >= DISSOLVE_START) {
      const h = Math.max(0, Math.min(1, (curPos - DISSOLVE_START) / (MAX_POS - DISSOLVE_START)));
      const smoothH = h * h * (3.0 - 2.0 * h);
      dom.rootEl.classList.add('wdi-dissolving');
      dom.rootEl.style.background = 'transparent';
      dom.rootEl.style.opacity = String((1.0 - smoothH).toFixed(4));
      dom.stageEl.style.transform = `scale(${(1.0 + smoothH * 0.075).toFixed(4)})`;
      dom.hudEl.style.opacity = String(Math.max(0, 1.0 - smoothH * 2.4).toFixed(4));
    } else {
      dom.rootEl.classList.remove('wdi-dissolving');
      dom.rootEl.style.background = '';
      dom.rootEl.style.opacity = '';
      dom.stageEl.style.transform = 'scale(1)';
      const preHudFade = curPos <= 2.88 ? 1.0 : Math.max(0.18, 1.0 - ((curPos - 2.88) / 0.12) * 0.65);
      dom.hudEl.style.opacity = String(preHudFade.toFixed(4));
    }
  }

  // --- Audio & Playback State ---
  const audio = createInterludeAudio();
  let active = false;
  let pos = 0.0;
  let target = 0.0;
  let rafId = 0;
  let lastTs = 0;
  let userPauseUntil = 0;
  let reveal3DFired = false;
  let completeFired = false;
  let touchY = 0;

  function handleWheel(e) {
    if (!active) return;
    e.preventDefault();
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 32;
    else if (e.deltaMode === 2) dy *= 480;
    dy = Math.max(-260, Math.min(260, dy));
    target = Math.max(0, Math.min(MAX_POS, target + dy * 0.00058));
    userPauseUntil = performance.now() + USER_PAUSE_MS;
    if (dom?.hintEl) dom.hintEl.classList.add('wdi-dim');
  }

  function handleTouchStart(e) {
    if (!active || e.touches.length !== 1) return;
    touchY = e.touches[0].clientY;
  }

  function handleTouchMove(e) {
    if (!active || e.touches.length !== 1) return;
    e.preventDefault();
    const dy = touchY - e.touches[0].clientY;
    touchY = e.touches[0].clientY;
    target = Math.max(0, Math.min(MAX_POS, target + dy * 0.0024));
    userPauseUntil = performance.now() + USER_PAUSE_MS;
    if (dom?.hintEl) dom.hintEl.classList.add('wdi-dim');
  }

  function handleKeyDown(e) {
    if (!active) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      skip();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      target = Math.min(MAX_POS, target + 0.16);
      userPauseUntil = performance.now() + USER_PAUSE_MS;
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      target = Math.max(0, target - 0.16);
      userPauseUntil = performance.now() + USER_PAUSE_MS;
    }
  }

  function attachListeners() {
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', resizeCanvas);
  }

  function detachListeners() {
    window.removeEventListener('wheel', handleWheel);
    window.removeEventListener('touchstart', handleTouchStart);
    window.removeEventListener('touchmove', handleTouchMove);
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('resize', resizeCanvas);
  }

  function hideOverlayDOM() {
    if (!dom?.rootEl) return;
    dom.rootEl.classList.remove('wdi-dissolving', 'wdi-active');
    dom.rootEl.style.background = '';
    dom.rootEl.style.opacity = '';
    if (dom.stageEl) dom.stageEl.style.transform = 'scale(1)';
    if (dom.hudEl) dom.hudEl.style.opacity = '1';
    if (dom.vignetteEl) dom.vignetteEl.style.opacity = '1';
  }

  function scheduleMediaRelease() {
    if (cleanupTimer) clearTimeout(cleanupTimer);
    cleanupTimer = setTimeout(() => {
      cleanupTimer = 0;
      if (!active) releaseDecodedMedia();
    }, 700);
  }

  function finishInterlude(fadeSec = 0.5) {
    cancelWave2Stream();
    if (completeFired) return;
    completeFired = true;
    active = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    detachListeners();
    audio.stop(fadeSec);

    if (!reveal3DFired) {
      reveal3DFired = true;
      try { onReveal3D(); } catch (_) {}
    }

    hideOverlayDOM();
    scheduleMediaRelease();

    try { onComplete(); } catch (_) {}
  }

  function tick(ts) {
    if (!active) return;
    rafId = requestAnimationFrame(tick);

    const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
    lastTs = ts;
    canvasFx.grainPhase = Math.floor(ts * 0.018);

    // Gentle auto-play unless paused by recent user wheel/touch/seek
    if (ts >= userPauseUntil) {
      const speed = target >= DISSOLVE_START ? AUTO_SPEED_HANDOFF : AUTO_SPEED_STORY;
      target = Math.min(MAX_POS, target + speed * dt);
    }

    const alpha = 1.0 - Math.exp(-DAMP_RATE * dt);
    pos += (target - pos) * alpha;
    if (Math.abs(target - pos) < 0.0004) pos = target;

    // Fire onReveal3D right when Chapter 3 begins its scale-fade dissolve (pos >= 3.0)
    if (!reveal3DFired && pos >= DISSOLVE_START) {
      reveal3DFired = true;
      try { onReveal3D(); } catch (_) {}
    }

    renderFrameAt(pos);
    updateUIAt(pos);
    audio.updateMix(pos);

    if (pos >= MAX_POS - 0.004) finishInterlude(0.65);
  }

  // --- Public API ---
  function play({ withSound = true } = {}) {
    ensureDOM();
    if (cleanupTimer) { clearTimeout(cleanupTimer); cleanupTimer = 0; }
    cancelWave2Stream();
    wave2Cancelled = false;
    preloadPass1();

    active = true;
    pos = 0.0;
    target = 0.0;
    lastTs = 0;
    userPauseUntil = 0;
    reveal3DFired = false;
    completeFired = false;
    renderedChapterIdx = -1;

    resizeCanvas();
    if (dom?.hintEl) dom.hintEl.classList.remove('wdi-dim');

    dom.entryVeilEl.classList.remove('wdi-instant', 'wdi-cleared');
    dom.rootEl.classList.remove('wdi-dissolving');
    dom.rootEl.style.background = '';
    dom.rootEl.style.opacity = '';
    dom.stageEl.style.transform = 'scale(1)';
    dom.hudEl.style.opacity = '1';
    if (dom.vignetteEl) dom.vignetteEl.style.opacity = '1';
    dom.rootEl.classList.add('wdi-active');
    requestAnimationFrame(() => {
      if (dom?.entryVeilEl && active) dom.entryVeilEl.classList.add('wdi-cleared');
    });

    detachListeners();
    attachListeners();
    audio.start(withSound);
    syncSoundButton(audio.isSoundOn());
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}

    renderFrameAt(0);
    updateUIAt(0);

    // Wave 2 (Background Stream): Stream shots 4..N lazily 400ms after playback begins
    scheduleWave2Stream(WAVE2_DELAY_MS);

    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function skip() {
    cancelWave2Stream();
    if (!active && completeFired) return;
    finishInterlude(0.32);
  }

  function stop(fadeSec = 0.35) {
    cancelWave2Stream();
    active = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    detachListeners();
    audio.stop(fadeSec);
    hideOverlayDOM();
    scheduleMediaRelease();
  }

  function seek(nextPos) {
    ensureDOM();
    const clamped = Math.max(0, Math.min(MAX_POS, Number(nextPos) || 0));
    pos = clamped;
    target = clamped;
    userPauseUntil = performance.now() + 3000;

    if (dom?.entryVeilEl && clamped > 0.04) {
      dom.entryVeilEl.classList.add('wdi-instant', 'wdi-cleared');
    }

    if (clamped >= DISSOLVE_START && !reveal3DFired && active) {
      reveal3DFired = true;
      try { onReveal3D(); } catch (_) {}
    }

    if (active && !wave2Cancelled && wave2Timer && clamped >= 0.8) {
      scheduleWave2Stream(0);
    }

    const lastShot = activeShots[activeShots.length - 1];
    const maxFrame = lastShot ? lastShot.endFrame : (timelineFrames - 1);
    const frameFloat = (Math.min(DISSOLVE_START, clamped) / DISSOLVE_START) * maxFrame;
    const hitIndices = findActiveShotIndices(activeShots, frameFloat);
    const loads = hitIndices.map((idx) => loadShotMedia(activeShots[idx].src));

    renderFrameAt(pos);
    updateUIAt(pos);
    audio.updateMix(pos);

    Promise.all(loads).then(() => {
      if (active) {
        renderFrameAt(pos);
        updateUIAt(pos);
      }
    });
  }

  function syncSoundButton(on) {
    if (!dom?.soundBtnEl) return;
    dom.soundBtnEl.classList.toggle('is-on', !!on);
    dom.soundBtnEl.textContent = on ? '声景 · 开' : '声景 · 静';
    dom.soundBtnEl.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function setSound(on) {
    audio.setSound(!!on);
    syncSoundButton(audio.isSoundOn());
    try { onSoundChange(audio.isSoundOn()); } catch (_) {}
  }

  function getState() {
    const storyPos = Math.max(0, Math.min(2.9999, pos));
    const totalShots = Math.max(1, activeShots.length);
    const loadedShots = countLoadedShots(activeShots);
    const wave1 = getWave1Shots();
    const wave1Total = Math.max(1, wave1.length);
    const wave1Loaded = countLoadedShots(wave1);
    const headReady = isHeadReady();
    const loadedFrames = headReady
      ? VIRTUAL_HEAD_FRAMES
      : Math.round((wave1Loaded / wave1Total) * VIRTUAL_HEAD_FRAMES);
    return {
      active,
      mode: 'realtime-kenburns',
      pos: Number(pos.toFixed(4)),
      target: Number(target.toFixed(4)),
      chapterIdx: Math.min(2, Math.floor(storyPos)),
      bitmapCacheSize: mediaCache.size,
      loadedShots,
      totalShots,
      loadedFrames,
      headReady,
      soundOn: audio.isSoundOn()
    };
  }

  function dispose() {
    if (cleanupTimer) { clearTimeout(cleanupTimer); cleanupTimer = 0; }
    cancelWave2Stream();
    active = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    detachListeners();
    audio.stop(0.05);
    hideOverlayDOM();
    releaseDecodedMedia();
  }

  return { preloadPass1, play, skip, stop, seek, setSound, getState, dispose };
}
