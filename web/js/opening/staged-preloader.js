/**
 * Time-Sliced Ceremonial Preloader & Incremental GPU Warmup Controller
 *
 * Keeps the Hero loading screen responsive at 60fps from 00% -> 100% by:
 *   1. Yielding full browser paint frames between heavy scene-construction steps.
 *   2. Mapping real build, network, and GPU warmup stages across 0..100% so the
 *      odometer glides evenly instead of teleporting and stalling at 99%.
 *   3. Driving the progress bar via GPU-composited `transform: scaleX()` (zero
 *      per-frame layout thrashing) and clamped dt velocity smoothing.
 *   4. Uploading visible textures (`initTexture`) and compiling unique visible
 *      materials (`compileAsync` with targetScene) in small per-frame micro-batches
 *      plus one hidden warmup frame BEFORE clearing the entry mist veil.
 */

export function yieldToPaint(frames = 1) {
  const count = Math.max(1, frames | 0);
  if (typeof requestAnimationFrame !== 'function') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let left = count;
    const step = () => {
      left -= 1;
      if (left <= 0) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

const PHASE_WEIGHTS = {
  build: 0.22,
  assets: 0.24,
  interlude: 0.12,
  warmup: 0.42
};

function clamp01(v) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

export function createStagedPreloader({
  odoNumEl = null,
  odoFillEl = null,
  odoTagEl = null,
  loadNoteEl = null,
  enterBtn = null,
  enterMutedBtn = null,
  heroVeilEl = null,
  entryMistVeilEl = null,
  prefersReduced = false,
  minDurationSec = null,
  onComplete = null
} = {}) {
  const phases = {
    build: 0,
    assets: 0,
    interlude: 0,
    warmup: 0
  };

  const settleSec = minDurationSec !== null ? Math.max(0, Number(minDurationSec) || 0) : (prefersReduced ? 0 : 3.4);
  let pct = 0;
  let elapsedSec = 0;
  let readyForReveal = false;
  let completed = false;
  let lastShownInt = -1;
  let lastScaleStr = '';
  let lastNoteStr = '';
  let ticks = 0;

  function setNote(text) {
    if (!loadNoteEl || !text || text === lastNoteStr || completed) return;
    lastNoteStr = text;
    loadNoteEl.textContent = text;
  }

  function syncDom(val) {
    const clamped = Math.max(0, Math.min(100, val));
    const shown = Math.min(100, Math.floor(clamped));
    if (odoNumEl && shown !== lastShownInt) {
      lastShownInt = shown;
      odoNumEl.textContent = shown >= 100 ? '100' : String(shown).padStart(2, '0');
    }
    if (odoFillEl && odoFillEl.style) {
      const scaleStr = `scaleX(${(clamped / 100).toFixed(4)})`;
      if (scaleStr !== lastScaleStr) {
        lastScaleStr = scaleStr;
        odoFillEl.style.transform = scaleStr;
      }
    }
  }

  function computeTargetPct() {
    if (readyForReveal) {
      if (settleSec > 0 && elapsedSec < settleSec) {
        return Math.min(96.0, 6.0 + (elapsedSec / settleSec) * 90.0);
      }
      return 100.0;
    }
    const weighted =
      phases.build * PHASE_WEIGHTS.build +
      phases.assets * PHASE_WEIGHTS.assets +
      phases.interlude * PHASE_WEIGHTS.interlude +
      phases.warmup * PHASE_WEIGHTS.warmup;
    // Smoothly cap at 97.5% until full warmup + GPU drain explicitly unlocks reveal
    return Math.min(97.5, 2.0 + weighted * 95.5);
  }

  function setPhase(name, frac, note) {
    if (completed || !(name in phases)) return;
    const next = clamp01(frac);
    if (next > phases[name]) phases[name] = next;
    if (note) setNote(note);
  }

  function markReadyForReveal() {
    if (completed) return;
    phases.build = 1;
    phases.assets = 1;
    phases.interlude = 1;
    phases.warmup = 1;
    readyForReveal = true;
    if (prefersReduced) {
      completeNow();
    }
  }

  function completeNow() {
    if (completed) return;
    completed = true;
    readyForReveal = true;
    phases.build = phases.assets = phases.interlude = phases.warmup = 1;
    pct = 100.0;
    syncDom(100.0);
    if (odoTagEl) odoTagEl.textContent = '云台已备';
    if (loadNoteEl) {
      lastNoteStr = '云开雾散，山门已启';
      loadNoteEl.textContent = lastNoteStr;
    }
    if (enterBtn) enterBtn.disabled = false;
    if (enterMutedBtn) enterMutedBtn.disabled = false;
    if (heroVeilEl?.classList) heroVeilEl.classList.add('ready');
    if (entryMistVeilEl?.classList) entryMistVeilEl.classList.add('cleared');
    if (typeof onComplete === 'function') onComplete();
  }

  function tick(rawDt) {
    if (completed) return true;
    ticks += 1;
    // Strictly clamp dt so a single slower frame can never teleport the odometer
    const dt = Math.max(0.001, Math.min(0.034, Number.isFinite(rawDt) ? rawDt : 0.016));
    elapsedSec += dt;
    const target = computeTargetPct();
    const gap = Math.max(0, target - pct);
    const settling = readyForReveal && elapsedSec >= settleSec;
    if (gap > 0.001) {
      // Unhurried, ceremonial glide during real build/warmup; dignified smooth finish once GPU settles
      const minRate = settling ? 26.0 : 10.0;
      const maxRate = settling ? 42.0 : 28.0;
      const gain = settling ? 3.0 : 2.4;
      const rate = Math.max(minRate, Math.min(maxRate, gap * gain));
      pct = Math.min(target, pct + rate * dt);
    }
    if (readyForReveal && !completed) {
      setNote(pct < 82 ? '正在预热五幕云岚光影与着色管线……' : '云台初成，正在静候第一缕晓雾……');
    }
    syncDom(pct);
    if (settling && pct >= 99.6) {
      completeNow();
      return true;
    }
    return false;
  }

  // Paint initial 00% transform immediately
  syncDom(0);

  return {
    setPhase,
    setNote,
    markReadyForReveal,
    completeNow,
    tick,
    isCompleted: () => completed,
    isReadyForReveal: () => readyForReveal,
    getProgress: () => pct,
    getDiagnostics: () => ({
      pct,
      readyForReveal,
      completed,
      ticks,
      phases: { ...phases }
    })
  };
}

const TEX_MATERIAL_KEYS = [
  'map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap', 'bumpMap'
];

function collectTexturesFromMaterial(mat, outSet) {
  if (!mat) return;
  for (const k of TEX_MATERIAL_KEYS) {
    const tx = mat[k];
    if (tx && tx.isTexture && tx.image) outSet.add(tx);
  }
  if (mat.uniforms) {
    for (const u of Object.values(mat.uniforms)) {
      const v = u && u.value;
      if (v && v.isTexture && v.image) outSet.add(v);
    }
  }
}

/**
 * Walks ONLY visible subtrees of `root` and returns:
 *   - `textures`: unique ready textures used by visible materials
 *   - `compileTargets`: one representative renderable object per unique material
 */
function getMaterialProgramKey(m) {
  const customKey = typeof m.customProgramCacheKey === 'function' ? m.customProgramCacheKey() : '';
  if (m.isShaderMaterial || m.isRawShaderMaterial) {
    const vs = m.vertexShader || '';
    const fs = m.fragmentShader || '';
    return `${m.type}|${customKey}|${vs.length}:${vs.slice(0, 64)}|${fs.length}:${fs.slice(-64)}|${!!m.fog}|${!!m.transparent}|${m.side}|${!!m.toneMapped}`;
  }
  const obc = m.onBeforeCompile && m.onBeforeCompile !== Object.getPrototypeOf(m)?.onBeforeCompile
    ? String(m.onBeforeCompile).length
    : 0;
  return `${m.type}|${customKey}|${obc}|${+!!m.map}${+!!m.normalMap}${+!!m.roughnessMap}${+!!m.metalnessMap}${+!!m.emissiveMap}${+!!m.alphaMap}${+!!m.aoMap}${+!!m.bumpMap}${+!!m.vertexColors}${+!!m.fog}${+!!m.transparent}${+!!m.flatShading}${+(m.clearcoat > 0)}|${m.side}`;
}

function collectWarmupTargets(root, includeHidden = false) {
  const texSet = new Set();
  const seenPrograms = new Set();
  const compileTargets = [];

  function walk(obj) {
    if (!obj || (!includeHidden && obj.visible === false)) return;
    if (obj.material && (obj.isMesh || obj.isPoints || obj.isLine || obj.isSprite)) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      let hasNewProg = false;
      for (const m of mats) {
        if (!m || m.visible === false) continue;
        collectTexturesFromMaterial(m, texSet);
        const key = getMaterialProgramKey(m);
        if (!seenPrograms.has(key)) {
          seenPrograms.add(key);
          hasNewProg = true;
        }
      }
      if (hasNewProg) compileTargets.push(obj);
    }
    const children = obj.children;
    if (children && children.length) {
      for (let i = 0; i < children.length; i++) walk(children[i]);
    }
  }

  walk(root);
  return {
    textures: Array.from(texSet),
    compileTargets
  };
}

export function collectVisibleWarmupTargets(root) {
  return collectWarmupTargets(root, false);
}

/**
 * Incrementally uploads textures and compiles unique shaders (optionally across
 * culled Acts 2-4 subtrees too) in tiny per-frame micro-batches, then renders
 * one hidden warmup frame and yields two drain frames so the GPU command queue
 * settles before the Hero mist lifts.
 */
export async function warmUpSceneIncrementally({
  renderer,
  scene,
  camera,
  renderOne3DFrame = null,
  beforeCompile = null,
  compileShaders = true,
  includeHiddenMaterials = false,
  getPageDisposed = () => false,
  onProgress = () => {},
  onNote = () => {},
  texturesPerFrame = 2,
  materialsPerBatch = 2
} = {}) {
  if (!renderer || !scene || !camera || getPageDisposed()) return;

  if (typeof beforeCompile === 'function') {
    onNote('正在凝练武当晨岚天光与环境反射……');
    try { await beforeCompile(); } catch (_) {}
    await yieldToPaint(1);
    if (getPageDisposed()) return;
  }

  scene.updateMatrixWorld?.(true);
  const { textures, compileTargets } = collectWarmupTargets(scene, includeHiddenMaterials);

  // Stage A: Micro-batched GPU texture uploads (lightweight VRAM upload without shader stall)
  const texWeight = compileShaders ? 0.28 : 0.90;
  onNote('正在温润青石纹理与水镜倒影……');
  if (typeof renderer.initTexture === 'function' && textures.length > 0) {
    const step = Math.max(1, texturesPerFrame | 0);
    for (let i = 0; i < textures.length; i += step) {
      if (getPageDisposed()) return;
      const end = Math.min(textures.length, i + step);
      for (let j = i; j < end; j++) {
        try { renderer.initTexture(textures[j]); } catch (_) {}
      }
      onProgress(texWeight * (end / textures.length));
      await yieldToPaint(1);
    }
  } else {
    onProgress(texWeight);
  }

  // Stage B (optional): Micro-batched shader compilation (targetScene = scene)
  if (compileShaders) {
    onNote('正在预热五幕云岚光影与着色管线……');
    if (compileTargets.length > 0) {
      const step = Math.max(1, materialsPerBatch | 0);
      const hasAsync = typeof renderer.compileAsync === 'function';
      const hasSync = typeof renderer.compile === 'function';
      for (let i = 0; i < compileTargets.length; i += step) {
        if (getPageDisposed()) return;
        const end = Math.min(compileTargets.length, i + step);
        const batch = compileTargets.slice(i, end);
        const restored = [];
        if (includeHiddenMaterials) {
          for (const obj of batch) {
            for (let cur = obj; cur && cur !== scene; cur = cur.parent) {
              if (cur.visible === false) {
                restored.push(cur);
                cur.visible = true;
              }
            }
          }
        }
        try {
          if (hasAsync) {
            const jobs = [];
            for (const obj of batch) {
              try {
                jobs.push(renderer.compileAsync(obj, camera, scene).catch(() => {}));
              } catch (_) {}
            }
            if (jobs.length) await Promise.all(jobs);
          } else if (hasSync) {
            for (const obj of batch) {
              try { renderer.compile(obj, camera, scene); } catch (_) {}
            }
          }
        } finally {
          for (let r = restored.length - 1; r >= 0; r--) restored[r].visible = false;
        }
        onProgress(texWeight + 0.56 * (end / compileTargets.length));
        await yieldToPaint(1);
      }
    } else {
      onProgress(0.84);
    }
  }

  if (getPageDisposed()) return;

  // Stage C: Optional hidden warmup frame + 1-2 paint drain frames
  if (typeof renderOne3DFrame === 'function') {
    onNote('云台初成，正在静候第一缕晓雾……');
    await yieldToPaint(1);
    if (getPageDisposed()) return;
    try { renderOne3DFrame(); } catch (_) {}
    onProgress(0.94);
    await yieldToPaint(2);
  } else {
    await yieldToPaint(1);
  }
  if (getPageDisposed()) return;
  onProgress(1.0);
}

/**
 * Cleanly disposes scene geometries, materials, textures, and auxiliary GPU resources on page unload.
 */
export function disposeSceneGpuResources({ scene, renderer, disposables = [], extraTextures = [] } = {}) {
  for (const d of disposables) d?.dispose?.();
  const disposedTex = new Set();
  const disposeTex = (tx) => {
    if (tx?.isTexture && !disposedTex.has(tx)) {
      disposedTex.add(tx);
      tx.dispose();
    }
  };
  for (const tx of extraTextures) disposeTex(tx);
  scene?.traverse((obj) => {
    obj.geometry?.dispose?.();
    if (!obj.material) return;
    for (const m of (Array.isArray(obj.material) ? obj.material : [obj.material])) {
      if (!m) continue;
      for (const k of TEX_MATERIAL_KEYS) disposeTex(m[k]);
      if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value) disposeTex(u.value);
      m.dispose?.();
    }
  });
  renderer?.dispose?.();
}

