/**
 * Wudang Qingyun — Unified Spatial Web Audio Engine (V8 Audiophile Overhaul)
 * ==========================================================================
 * Single shared AudioContext across Prologue (v7-interlude.js), 3D Main Stage
 * (v7-opening.js), and Epilogue / Shichen Postcard (v7-epilogue.js).
 *
 * Bus Architecture:
 *   Music Stems (prologue / act1 / act23[Act2] / act3[Nanyan] / act4[Summit])
 *     -> musicBus -> musicDuckBus -> inspectDuckGain -> inspectLpf -+
 *   Ambience Loops (stream [pan -0.34], wind)                       |
 *     -> ambienceBus -----------------------------------------------+--> dryBus -------+
 *   Spatial SFX, Climax Instruments & Mountain Ecology              |                  +-> masterGain -> masterLimiter -> destination
 *     (bell/qing/wood/seal/paper/waterDrop/guqin/xiao/ecology)      +--> reverbSend -> ConvolverNode (3.2s Mountain/Hall IR) -> reverbReturn -+
 *     -> sfxBus ----------------------------------------------------+
 *
 * Modular Architecture:
 *   - ./audio/audio-constants.js : URL registries, pentatonic tables, math, IR/bus/loop builders, mix curves
 *   - ./audio/audio-sfx.js       : Spatial SFX & tactile foley prototype mixin
 *   - ./audio/audio-ecology.js   : Climax instruments (Guqin/Xiao) & living mountain ecology mixin
 */

import {
  ALL_URLS,
  PENTATONIC_RATES,
  EPS_FLOOR,
  MASTER_NOMINAL_GAIN,
  PARAM_MIN_INTERVAL_MS,
  AUDIO_NODE_FIELDS,
  DISPOSE_RESET_STATE,
  clamp,
  lerp,
  dbToLinear,
  createAudioBusGraph,
  connectLoopChain,
  computePrologueMixCurve,
  computeScene3DMixWeights,
  applyZeroDeadAirGuard
} from './audio/audio-constants.js?v=3';
import { audioSfxMethods } from './audio/audio-sfx.js?v=4';
import { audioEcologyMethods } from './audio/audio-ecology.js?v=4';

class WudangAudioEngine {
  constructor() {
    this.PENTATONIC_RATES = PENTATONIC_RATES;
    this.ctx = null;

    // Master, reverb & bus nodes
    for (const field of AUDIO_NODE_FIELDS) this[field] = null;

    // Buffer cache, in-flight decode promises & continuous loops
    this.buffers = Object.create(null);
    this.loadPromises = Object.create(null);
    this.loops = Object.create(null);
    this.loopGen = Object.create(null);

    // Monotonic act-switch token, last mix snapshots & throttled AudioParam map
    this.actSwitchGen = 0;
    this.targetMusicKey = null;
    this.lastMixArgs = null;
    this.lastEpilogueFrac = 0;
    this.paramState = new Map();

    // Runtime acoustic, retry & ecology state
    Object.assign(this, DISPOSE_RESET_STATE);
    this.currentAltitudeM = 600;
    this.currentProgress = 0;
    this.currentReverbWet = 0.22;
    this.lastWaterDropTs = 0;
    this.lastWaterNoteIdx = -1;
    this.lastWaterHashIdx = -1;
    this.midRetryAfter = 0;
    this.act3RetryAfter = 0;
    this.summitRetryAfter = 0;
    this.lastDuckUntil = 0;
    this.lastZixiaoClimaxTs = -999;
    this.lastSummitClimaxTs = -999;
    this._ecoStep = 0;
    this._sealCharge = null;
    this.sealChargeActive = false;
    this.bootstrappingScene3D = false;
    this.streamRequested = false; this.windRequested = false;
    this._sfxTimers = new Set();

    // Background / lockscreen lifecycle suspend & smooth resume
    this._visibilityAttached = false;
    this._onVisibilityChange = () => this._handleVisibilityChange();
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
      this._visibilityAttached = true;
    }

    // Expose read-only QA/audiophile diagnostics handle
    if (typeof window !== 'undefined') {
      window.__WUDANG_AUDIO__ = {
        getDiagnostics: () => this.getDiagnostics()
      };
    }
  }

  _isContextPaused(ctx = this.ctx) {
    return !!ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted');
  }

  _holdParam(param, now) {
    if (!param) return;
    if (typeof param.cancelAndHoldAtTime === 'function') {
      param.cancelAndHoldAtTime(now);
    } else {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
    }
  }

  _handleVisibilityChange() {
    if (typeof document === 'undefined' || !this.ctx) return;
    if (document.hidden) {
      if (this.ctx.state === 'running') {
        this._wasRunningBeforeHidden = true;
        try {
          if (this.masterGain) {
            const now = this.ctx.currentTime;
            this._holdParam(this.masterGain.gain, now);
            this.masterGain.gain.linearRampToValueAtTime(0.0, now + 0.07);
          }
          clearTimeout(this._visSuspendTimer);
          this._visSuspendTimer = setTimeout(() => {
            if (document.hidden && this.ctx && this.ctx.state === 'running') {
              this.ctx.suspend().catch(() => {});
            }
          }, 90);
        } catch (_) {}
      }
    } else {
      clearTimeout(this._visSuspendTimer);
      this._visSuspendTimer = null;
      const ctxPaused = this._isContextPaused(this.ctx);
      const shouldResume = this.soundOn && (this._wasRunningBeforeHidden || ctxPaused);
      this._wasRunningBeforeHidden = false;
      if (shouldResume) {
        try {
          if (this.masterGain) {
            const now = this.ctx.currentTime;
            this._holdParam(this.masterGain.gain, now);
            if (ctxPaused) {
              this.masterGain.gain.setValueAtTime(EPS_FLOOR, now);
            }
            this.masterGain.gain.setTargetAtTime(MASTER_NOMINAL_GAIN, now, 0.08);
          }
          this.ctx.resume().catch(() => {});
        } catch (_) {}
      }
    }
  }

  _disconnectLoopEntry(entry, stopSource = false) {
    if (!entry) return;
    if (stopSource) { try { entry.src?.stop(); } catch (_) {} }
    try { entry.src?.disconnect(); } catch (_) {}
    try { entry.gain?.disconnect(); } catch (_) {}
    if (entry.filter) { try { entry.filter.disconnect(); } catch (_) {} }
    if (entry.hallLpf) { try { entry.hallLpf.disconnect(); } catch (_) {} }
    if (entry.panner) { try { entry.panner.disconnect(); } catch (_) {} }
  }

  _clearPrologueWarmTimer() {
    if (this._prologueWarmTimer) { clearTimeout(this._prologueWarmTimer); this._prologueWarmTimer = 0; }
  }

  dispose() {
    this.cancelPendingCues?.({ stopActiveVoices: true });
    this._clearPrologueWarmTimer();
    if (this._muteSuspendTimer) { clearTimeout(this._muteSuspendTimer); this._muteSuspendTimer = null; }
    if (this._visSuspendTimer) { clearTimeout(this._visSuspendTimer); this._visSuspendTimer = null; }
    if (this._sfxTimers && this._sfxTimers.size) { for (const tid of this._sfxTimers) clearTimeout(tid); this._sfxTimers.clear(); }
    this.streamRequested = false; this.windRequested = false;
    if (this._visibilityAttached && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
      this._visibilityAttached = false;
    }
    this.actSwitchGen += 1;
    this.releaseSealCharge({ completed: false, immediate: true });
    for (const key of Object.keys(this.loops)) {
      const entry = this.loops[key];
      this.loopGen[key] = (this.loopGen[key] || 0) + 1;
      delete this.loops[key];
      this._disconnectLoopEntry(entry, true);
    }
    this.paramState.clear();
    this.buffers = {};
    this.loadPromises = {};
    Object.assign(this, DISPOSE_RESET_STATE);
    for (const field of AUDIO_NODE_FIELDS) this[field] = null;
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      try { ctx.close().catch(() => {}); } catch (_) {}
    }
  }

  hasContext() { return !!this.ctx; }
  isSoundOn() { return this.soundOn; }

  /**
   * Initialize the SINGLE shared AudioContext & full spatial bus graph.
   */
  ensureContext() {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    try {
      const ctx = new AC();
      this.ctx = ctx;
      Object.assign(this, createAudioBusGraph(ctx));
      this.initialized = true;
      return ctx;
    } catch (_) {
      return null;
    }
  }

  /**
   * Synchronously create & unlock the shared AudioContext inside a direct user
   * gesture (e.g. click on #enterBtn), preventing iOS Safari / WeChat WebView
   * autoplay lockouts when prologue playback starts 800ms after portal zoom.
   */
  unlockFromGesture() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this._isContextPaused(ctx)) {
      try { ctx.resume().catch(() => {}); } catch (_) {}
    }
  }

  async resumeIfNeeded() {
    if (!this.ctx) return false;
    if (this._isContextPaused(this.ctx)) {
      try { await this.ctx.resume(); } catch (_) {}
    }
    return this.ctx.state === 'running';
  }

  /**
   * Throttled, epsilon-guarded AudioParam smoothing (eliminates 60fps scheduling spam).
   */
  setSmoothParam(key, param, target, tau = 0.35, eps = 0.002, force = false) {
    if (!this.ctx || !param) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.paramState.get(key);
    if (!force && prev) {
      if (Math.abs(target - prev.val) < eps) return;
      if (nowMs - prev.ts < PARAM_MIN_INTERVAL_MS && Math.abs(target - prev.val) < eps * 8) return;
    }
    if (prev) {
      prev.val = target;
      prev.ts = nowMs;
    } else {
      this.paramState.set(key, { val: target, ts: nowMs });
    }
    try {
      param.setTargetAtTime(target, this.ctx.currentTime, tau);
    } catch (_) {}
  }

  /**
   * Create a StereoPannerNode (or graceful Unity GainNode fallback on exotic browsers).
   */
  createPanner(initialPan = 0) {
    if (!this.ctx) return null;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.setValueAtTime(clamp(initialPan, -1, 1), this.ctx.currentTime);
      return p;
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(1.0, this.ctx.currentTime);
    return g;
  }

  /**
   * Load & decode an audio buffer once (deduplicated across prologue/3D/epilogue).
   */
  loadBuffer(key) {
    const url = ALL_URLS[key];
    if (!url) return Promise.resolve(null);
    if (this.buffers[key]) return Promise.resolve(this.buffers[key]);
    if (this.loadPromises[key]) return this.loadPromises[key];

    const ctx = this.ensureContext();
    if (!ctx) return Promise.resolve(null);

    const p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((arr) => (arr && this.ctx ? this.ctx.decodeAudioData(arr) : null))
      .then((buf) => {
        if (buf) {
          this.buffers[key] = buf;
        } else if (this.loadPromises[key] === p) {
          delete this.loadPromises[key];
        }
        return buf || null;
      })
      .catch(() => {
        if (this.loadPromises[key] === p) {
          delete this.loadPromises[key];
        }
        return null;
      });

    this.loadPromises[key] = p;
    return p;
  }

  loadBuffers(keys) {
    return Promise.all(keys.map((k) => this.loadBuffer(k)));
  }

  /**
   * Start (or reuse) a continuous loop node on its appropriate spatial bus.
   */
  ensureLoop(key, initialGain = EPS_FLOOR) {
    if (!this.ctx || !this.buffers[key]) return this.loops[key] || null;
    if (this.loops[key]) return this.loops[key];

    try {
      const ctx = this.ctx;
      const buf = this.buffers[key];
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      // Full seamless crossfaded endpoints (mastered wrap_jump < 0.0005; preserve Xing/LAME decoded duration intact!)
      src.loopStart = 0.0;
      src.loopEnd = buf.duration;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(EPS_FLOOR, initialGain), ctx.currentTime);

      const { panner, filter, hallLpf } = connectLoopChain({
        ctx,
        key,
        src,
        gain,
        createPanner: (pan) => this.createPanner(pan),
        musicBus: this.musicBus,
        ambienceBus: this.ambienceBus
      });

      src.start(0, 0);
      const genId = (this.loopGen[key] || 0) + 1;
      this.loopGen[key] = genId;
      const entry = { key, genId, src, gain, panner, filter, hallLpf };
      this.loops[key] = entry;
      return entry;
    } catch (_) {
      return null;
    }
  }

  stopLoop(key, fadeSec = 0.6) {
    const entry = this.loops[key];
    if (!entry || !this.ctx) return;
    const stopGen = entry.genId;
    this.loopGen[key] = (this.loopGen[key] || 0) + 1;
    delete this.loops[key];
    this.paramState.delete(`loop:${key}`);
    this.paramState.delete(`filter:${key}`);
    this.paramState.delete(`lpf:${key}`);
    this.paramState.delete(`pan:${key}`);
    if (fadeSec <= 0) { this._disconnectLoopEntry(entry, true); return; }
    const now = this.ctx.currentTime;
    const stopAt = now + Math.max(0.06, fadeSec) + 0.04;
    try {
      this._holdParam(entry.gain.gain, now);
      entry.gain.gain.linearRampToValueAtTime(0.0, stopAt - 0.02);
    } catch (_) {}
    const cleanup = () => {
      if (entry._cleanedUp) return;
      entry._cleanedUp = true;
      if (this.loops[key] && this.loops[key].genId !== stopGen && this.loops[key].src === entry.src) {
        return;
      }
      if (this.loops[key] === entry) delete this.loops[key];
      this._disconnectLoopEntry(entry, false);
    };
    if (entry.src) {
      try {
        entry.src.onended = cleanup;
        entry.src.stop(stopAt);
        return;
      } catch (_) {}
    }
    cleanup();
  }

  /**
   * Master Mute / Unmute toggle shared across Prologue, 3D Stage & Epilogue.
   */
  async setSoundEnabled(on, fadeSec = 0.35) {
    this.soundOn = !!on;
    if (this._muteSuspendTimer) { clearTimeout(this._muteSuspendTimer); this._muteSuspendTimer = 0; }
    if (!this.soundOn) {
      this.cancelPendingCues?.({ stopActiveVoices: true });
      this._clearPrologueWarmTimer();
    }
    if (!this.ctx) {
      if (this.soundOn) this.ensureContext();
      else return false;
    }
    if (!this.ctx || !this.masterGain) return this.soundOn;
    if (this.soundOn) await this.resumeIfNeeded();
    if (!this.ctx || !this.masterGain) return this.soundOn;
    const now = this.ctx.currentTime;
    const target = this.soundOn ? MASTER_NOMINAL_GAIN : EPS_FLOOR;
    this._holdParam(this.masterGain.gain, now);
    this.masterGain.gain.setTargetAtTime(target, now, Math.max(0.06, fadeSec * 0.38));
    this.paramState.set('master', { val: target, ts: performance.now() });
    if (!this.soundOn) {
      if (this._sealCharge) this.releaseSealCharge({ completed: false, immediate: true });
      if (this._muteSuspendTimer) { clearTimeout(this._muteSuspendTimer); this._muteSuspendTimer = 0; }
      // Suspend AudioContext after fade-out completes so muted playback uses 0% CPU/battery!
      this._muteSuspendTimer = setTimeout(() => {
        this._muteSuspendTimer = 0;
        if (!this.soundOn && this.ctx && this.ctx.state === 'running') {
          try { this.ctx.suspend().catch(() => {}); } catch (_) {}
        }
      }, Math.round((fadeSec + 0.16) * 1000));
    }
    return this.soundOn;
  }

  /**
   * Smoothly adapt shared mountain/hall reverb tail with elevation (180m -> 1612m) & interior shelter.
   */
  setAltitudeAcoustics(altitudeM, hallMix = 0.0) {
    this.currentAltitudeM = altitudeM;
    if (!this.ctx || !this.reverbReturnGain) return;
    const elevFrac = clamp((altitudeM - 450) / (1612 - 450), 0, 1);
    const wet = lerp(lerp(0.18, 0.40, elevFrac), 0.34, clamp(hallMix, 0, 1));
    this.currentReverbWet = wet;
    this.setSmoothParam('reverb:return', this.reverbReturnGain.gain, wet, 0.55, 0.004);
    this.setSmoothParam('reverb:sfxSend', this.sfxReverbSend.gain, lerp(0.28, 0.50, elevFrac), 0.55, 0.005);
    this.setSmoothParam('reverb:musicSend', this.musicReverbSend.gain, lerp(0.045, 0.095, elevFrac), 0.55, 0.003);
  }

  /**
   * Subtle smooth sidechain duck on MusicDuckBus for grand ceremonial bells & stone seals.
   */
  duckMusic(duckDb = -3.0, holdSec = 0.14, releaseSec = 0.55) {
    if (!this.ctx || !this.musicDuckBus || !this.soundOn) return;
    const now = this.ctx.currentTime;
    const duckLin = clamp(dbToLinear(duckDb), 0.45, 1.0);
    try {
      const g = this.musicDuckBus.gain;
      this._holdParam(g, now);
      g.setTargetAtTime(duckLin, now, 0.035);
      g.setTargetAtTime(1.0, now + holdSec, releaseSec * 0.45);
      this.lastDuckUntil = now + holdSec + releaseSec;
    } catch (_) {}
  }

  /**
   * Sustained museum-vitrine acoustic focus ducking when inspecting artworks, 3D relics, or figurines.
   * Uses dedicated inspectDuckGain + inspectLpf nodes so one-shot bell/qing ducks never collide.
   */
  setInspectDucking(active, { duckDb = -3.8, lpfHz = 7200 } = {}) {
    const on = Boolean(active);
    this.inspectDuckActive = on;
    if (!this.ctx || !this.inspectDuckGain) return;
    const targetGain = on ? clamp(dbToLinear(duckDb), 0.45, 0.95) : 1.0;
    const targetLpf = on ? clamp(lpfHz, 2800, 14000) : 18000;
    const tc = on ? 0.16 : 0.28;
    this.setSmoothParam('inspect:gain', this.inspectDuckGain.gain, targetGain, tc, 0.002, true);
    if (this.inspectLpf) {
      this.setSmoothParam('inspect:lpf', this.inspectLpf.frequency, targetLpf, tc, 40, true);
    }
  }

  /* ==========================================================================
     PROLOGUE MIXING (WudangInterlude — 3 Chapters + Seamless 3D Handoff)
     ========================================================================== */

  async startPrologue({ withSound = true, playWelcomeQing = true } = {}) {
    this.cancelPendingCues?.({ stopActiveVoices: true });
    this._clearPrologueWarmTimer();
    this.sceneMode = 'prologue';
    this.targetMusicKey = 'prologue';
    this.actSwitchGen += 1;
    const switchGen = this.actSwitchGen;
    if (!withSound) {
      await this.setSoundEnabled(false, 0.25);
      for (const k of Object.keys(this.loops)) this.stopLoop(k, 0.25);
      return;
    }
    this.ensureContext();
    this.setInspectDucking(false);
    await this.setSoundEnabled(true, 0.75);
    this.setAltitudeAcoustics(600);

    // Priority 1: Prologue theme + continuous mountain brook + Daoist qing + Ming bell
    await this.loadBuffers(['prologue', 'stream', 'qing', 'bell']);
    if (!this.soundOn || this.sceneMode !== 'prologue' || switchGen !== this.actSwitchGen) return;

    // Fade down any 3D-only tracks once prologue is ready (zero dead-air replay!)
    for (const k of ['act1', 'act23', 'act3', 'act4']) {
      if (this.loops[k]) {
        this.setSmoothParam(`loop:${k}`, this.loops[k].gain.gain, EPS_FLOOR, 0.35, 0.001, true);
      }
    }

    const pLoop = this.ensureLoop('prologue', EPS_FLOOR);
    const sLoop = this.ensureLoop('stream', EPS_FLOOR);
    if (pLoop) this.setSmoothParam('loop:prologue', pLoop.gain.gain, 0.62, 0.45, 0.001, true);
    if (sLoop) this.setSmoothParam('loop:stream', sLoop.gain.gain, playWelcomeQing ? 0.14 : EPS_FLOOR, 0.45, 0.001, true);

    if (this.buffers.wind) {
      const wLoop = this.ensureLoop('wind', EPS_FLOOR);
      if (wLoop) this.setSmoothParam('loop:wind', wLoop.gain.gain, 0.04, 0.45, 0.001, true);
    }

    // Warm welcome Daoist qing shimmer (only on Ch1 start, omitted when unmuting mid-Prologue Ch2/Ch3!)
    if (playWelcomeQing) {
      this.playDaoistQing({ gain: 0.24, rate: PENTATONIC_RATES.QING_G4, pan: 0.08 });
    }
  }

  async ensurePrologueWind() {
    await this.loadBuffer('wind');
    if (!this.soundOn || this.sceneMode !== 'prologue') return;
    this.ensureLoop('wind', EPS_FLOOR);
    // Warm Act 1 Ripples quietly in background so Prologue -> Act 1 crossfade has 0ms decode lag!
    if (this._prologueWarmTimer) clearTimeout(this._prologueWarmTimer);
    this._prologueWarmTimer = setTimeout(() => {
      this._prologueWarmTimer = 0;
      if (this.ctx && this.soundOn && this.sceneMode === 'prologue' && !this.buffers.act1) this.loadBuffer('act1');
    }, 1800);
  }

  updatePrologueMix(pos, dissolveStart = 3.0, maxPos = 3.45) {
    if (!this.ctx || this.sceneMode !== 'prologue') return;
    const { alt, wTheme, wStream, wWind } = computePrologueMixCurve(pos, dissolveStart, maxPos);
    this.setAltitudeAcoustics(alt);
    if (this.loops.prologue) {
      this.setSmoothParam('loop:prologue', this.loops.prologue.gain.gain, Math.max(EPS_FLOOR, wTheme), 0.30, 0.003);
    }
    if (wStream > 0.008 && !this.loops.stream) {
      if (this.buffers.stream) {
        this.ensureLoop('stream', EPS_FLOOR);
      } else if (!this.streamRequested) {
        this.streamRequested = true;
        this.loadBuffer('stream').then((b) => {
          this.streamRequested = false;
          if (b && this.ctx && this.soundOn && this.sceneMode === 'prologue' && !this.loops.stream) {
            this.ensureLoop('stream', EPS_FLOOR);
          }
        });
      }
    }
    if (this.loops.stream) {
      this.setSmoothParam('loop:stream', this.loops.stream.gain.gain, Math.max(EPS_FLOOR, wStream), 0.30, 0.002);
    }
    if (this.loops.wind) {
      this.setSmoothParam('loop:wind', this.loops.wind.gain.gain, Math.max(EPS_FLOOR, wWind), 0.30, 0.002);
    }
  }

  endPrologue({ fadeSec = 0.85, keepStream = true } = {}) {
    this.cancelPendingCues?.({ stopActiveVoices: true });
    this._clearPrologueWarmTimer();
    if (this.loops.prologue) this.stopLoop('prologue', fadeSec);
    if ((!keepStream || !this.soundOn) && this.loops.stream) this.stopLoop('stream', fadeSec);
    if (!this.soundOn && this.loops.wind) this.stopLoop('wind', fadeSec);
    if (this.sceneMode === 'prologue') this.sceneMode = 'scene3d';
  }

  /* ==========================================================================
     3D MAIN STAGE 5-ACT EQUAL-POWER SOUNDTRACK & AMBIENCE
     ========================================================================== */

  async startScene3D({ fadeSec = 1.4, playEntryBell = true, currentP = 0, inEpilogue = false } = {}) {
    this.cancelPendingCues?.({ stopActiveVoices: true });
    this.sceneMode = inEpilogue ? 'epilogue' : 'scene3d';
    this.currentProgress = currentP;
    if (this.lastMixArgs && Math.abs((this.lastMixArgs.currentP ?? currentP) - currentP) > 0.05) this.lastMixArgs = null;
    this.bootstrappingScene3D = true;
    this.actSwitchGen += 1;
    const switchGen = this.actSwitchGen;
    this.targetMusicKey = inEpilogue
      ? (currentP >= 0.76 ? 'act4' : 'act23')
      : (currentP >= 0.75 ? 'act4' : (currentP >= 0.58 ? 'act3' : (currentP >= 0.40 ? 'act23' : 'act1')));
    try {
      this.ensureContext();
      await this.setSoundEnabled(true, fadeSec);
      if (!this.soundOn || !this.ctx || switchGen !== this.actSwitchGen || (this.sceneMode !== 'scene3d' && this.sceneMode !== 'epilogue')) return;

      // Priority 1: Load actual current act's stem & ambience directly (ZERO Act 1 blip when unmuting mid-mountain!)
      const primaryMusic = this.targetMusicKey;
      const primaryAmb = inEpilogue ? null : (currentP >= 0.45 ? 'wind' : 'stream');
      await this.loadBuffers(primaryAmb ? [primaryMusic, primaryAmb, 'bell', 'qing'] : [primaryMusic, 'bell', 'qing']);
      if (!this.soundOn || !this.ctx || switchGen !== this.actSwitchGen || (this.sceneMode !== 'scene3d' && this.sceneMode !== 'epilogue')) return;

      const mainLoop = this.ensureLoop(primaryMusic, EPS_FLOOR);
      const ambLoop = primaryAmb ? this.ensureLoop(primaryAmb, EPS_FLOOR) : null;

      // Smoothly dissolve prologue stem & stale brook ambience AFTER current act stem is ready (0ms dead air!)
      if (this.loops.prologue) this.stopLoop('prologue', Math.max(0.8, fadeSec));
      if ((inEpilogue || currentP >= 0.45) && this.loops.stream) this.stopLoop('stream', Math.min(0.6, fadeSec));

      if (mainLoop) {
        this.setSmoothParam(`loop:${primaryMusic}`, mainLoop.gain.gain, inEpilogue ? 0.36 : 0.62, 0.55, 0.001, true);
      }
      if (ambLoop) {
        this.setSmoothParam(`loop:${primaryAmb}`, ambLoop.gain.gain, inEpilogue ? EPS_FLOOR : 0.14, 0.50, 0.001, true);
      }
      if (playEntryBell && !inEpilogue) {
        this.playDaoistQing({ gain: 0.22, rate: PENTATONIC_RATES.QING_G4, pan: -0.06 });
      }

      // Preload tactile foley silently in the background (wood/seal/paper ~50 KB total!)
      this.ensureTactileFoley();
    } finally {
      if (switchGen === this.actSwitchGen) this.bootstrappingScene3D = false;
    }
    if (this.sceneMode === 'scene3d' && this.lastMixArgs && this.soundOn) {
      this.updateScene3DMix(this.lastMixArgs);
    } else if (this.sceneMode === 'epilogue' && this.soundOn) {
      this.updateEpilogueMix(Math.max(0.5, this.lastEpilogueFrac || 1));
    }
  }

  ensureMidTracks({ inEpilogue = false, epilogueFrac = 0 } = {}) {
    if (!this.ctx || !this.soundOn) return;
    const epilogueNow = inEpilogue || this.sceneMode === 'epilogue';
    const summitHolding = !epilogueNow && (this.currentProgress >= 0.80 || this.targetMusicKey === 'act4');
    const needAct23 = epilogueNow
      || (!summitHolding && this.currentProgress <= 0.71)
      || (!this.loops.act3 && !this.loops.act4);
    if (this.buffers.act23 && (epilogueNow || this.buffers.wind)) {
      if (needAct23) this.ensureLoop('act23', EPS_FLOOR);
      if (!epilogueNow) this.ensureLoop('wind', EPS_FLOOR);
      return;
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.midRequested || nowMs < this.midRetryAfter) return;
    this.midRequested = true;
    const reqGen = this.actSwitchGen;
    this.loadBuffers(['act23', 'wind']).then(() => {
      if (!this.ctx) return;
      if (!this.buffers.act23 || !this.buffers.wind) {
        this.midRequested = false;
        this.midRetryAfter = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 4000;
      }
      if (!this.soundOn || (this.sceneMode !== 'scene3d' && this.sceneMode !== 'epilogue')) return;
      const nowEpi = this.sceneMode === 'epilogue' || (inEpilogue && reqGen === this.actSwitchGen);
      const nowSummitHold = !nowEpi && (this.currentProgress >= 0.80 || this.targetMusicKey === 'act4');
      const nowNeedAct23 = nowEpi
        || (!nowSummitHold && this.currentProgress <= 0.71)
        || (!this.loops.act3 && !this.loops.act4);
      if (nowNeedAct23 && this.buffers.act23) this.ensureLoop('act23', EPS_FLOOR);
      if (!nowEpi && this.buffers.wind) this.ensureLoop('wind', EPS_FLOOR);
      if (nowEpi) {
        this.updateEpilogueMix(Math.max(0.5, this.lastEpilogueFrac || epilogueFrac));
      } else if (this.sceneMode === 'scene3d' && this.lastMixArgs) {
        this.updateScene3DMix(this.lastMixArgs);
      }
    });
  }

  _ensureActTrack({ key, reqField, retryField, syncMinP, asyncMinP, blockAtSummit }) {
    if (!this.ctx || !this.soundOn) return;
    const isSummitHeld = () => blockAtSummit && (this.currentProgress >= 0.80 || this.targetMusicKey === 'act4');
    if (this.buffers[key]) {
      if (!isSummitHeld() && this.sceneMode === 'scene3d' && this.currentProgress >= syncMinP && !this.loops[key]) {
        this.ensureLoop(key, EPS_FLOOR);
      }
      return;
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this[reqField] || nowMs < this[retryField]) return;
    this[reqField] = true;
    const reqGen = this.actSwitchGen;
    this.loadBuffer(key).then((buf) => {
      if (!this.ctx) return;
      if (!buf) {
        this[reqField] = false;
        this[retryField] = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 4000;
        return;
      }
      if (!this.soundOn) return;
      if (!isSummitHeld() && this.sceneMode === 'scene3d' && this.currentProgress >= asyncMinP && reqGen === this.actSwitchGen) {
        this.ensureLoop(key, EPS_FLOOR);
        if (this.lastMixArgs) this.updateScene3DMix(this.lastMixArgs);
      }
    });
  }

  ensureAct3Track() {
    this._ensureActTrack({
      key: 'act3', reqField: 'act3Requested', retryField: 'act3RetryAfter',
      syncMinP: 0.50, asyncMinP: 0.48, blockAtSummit: true
    });
  }

  ensureSummitTrack() {
    this._ensureActTrack({
      key: 'act4', reqField: 'summitRequested', retryField: 'summitRetryAfter',
      syncMinP: 0.72, asyncMinP: 0.72, blockAtSummit: false
    });
  }

  /**
   * Equal-power 4-Act spatial mix driven by scroll progress & elevation.
   * All tracks are remastered to -16 LUFS & diatonic C/Am/Dm, so sin/cos
   * crossfades hold perceived energy rock-steady with zero Act 4 loudness jump!
   */
  updateScene3DMix({ currentP, altitudeM, morningMix, nanyanEnter, nanyanMix, mistGateMix, summitMix, hallInteriorMix = 0, windScale = 1.0, elapsedSec = 0 }) {
    this.currentProgress = currentP;
    this.lastMixArgs = { currentP, altitudeM, morningMix, nanyanEnter, nanyanMix, mistGateMix, summitMix, hallInteriorMix, windScale, elapsedSec };
    if (!this.ctx || !this.soundOn) return;
    const modeChanged = this.sceneMode !== 'scene3d';
    this.sceneMode = 'scene3d';

    if (!this.bootstrappingScene3D) {
      if (currentP >= 0.24 && currentP < 0.80) this.ensureMidTracks({ inEpilogue: false });
      if (currentP >= 0.42 && currentP < 0.80) this.ensureAct3Track();
      if (currentP >= 0.56) this.ensureSummitTrack();
    }

    const hasAct3 = Boolean(this.buffers.act3 || this.loops.act3);
    const {
      hallMix, wAct1, wAct23, wAct3, wAct4, desiredPrimary, wStream, wWind
    } = computeScene3DMixWeights({
      currentP, morningMix, nanyanEnter, nanyanMix, mistGateMix, summitMix, hallInteriorMix, hasAct3, windScale
    });

    // Update altitude-adaptive mountain & interior timber-hall reverb space
    this.setAltitudeAcoustics(altitudeM, hallMix);

    // Guard fast act jumps via monotonic actSwitchGen
    if (!this.bootstrappingScene3D && (modeChanged || desiredPrimary !== this.targetMusicKey)) {
      this.targetMusicKey = desiredPrimary;
      this.actSwitchGen += 1;
      const switchGen = this.actSwitchGen;
      if (!this.loops[desiredPrimary]) {
        this.loadBuffer(desiredPrimary).then((buf) => {
          if (!buf || !this.ctx || !this.soundOn || switchGen !== this.actSwitchGen || this.sceneMode !== 'scene3d') return;
          if (desiredPrimary === 'act4' && this.currentProgress < 0.70) return;
          if (desiredPrimary === 'act3' && this.currentProgress < 0.48) return;
          this.ensureLoop(desiredPrimary, EPS_FLOOR);
          if (this.lastMixArgs) this.updateScene3DMix(this.lastMixArgs);
        });
      }
    }

    // Start dedicated Act 3 Nanyan Eastern Thought smoothly from 0:00 on cliff approach
    if (!this.bootstrappingScene3D && currentP >= 0.50 && currentP < 0.75 && this.buffers.act3 && !this.loops.act3) {
      this.ensureLoop('act3', EPS_FLOOR);
    } else if (currentP < 0.38 && this.loops.act3 && (this.loops.act1 || this.loops.act23)) {
      this.stopLoop('act3', 0.9);
    }

    // Start Act 4 Water Lily cleanly from 0:00 on Summit approach
    if (!this.bootstrappingScene3D && currentP >= 0.72 && this.buffers.act4 && !this.loops.act4) {
      this.ensureLoop('act4', EPS_FLOOR);
    } else if (currentP < 0.50 && this.loops.act4 && (this.loops[desiredPrimary] || this.loops.act1 || this.loops.act23 || this.loops.act3)) {
      this.stopLoop('act4', 0.9);
    }

    // Zero dead-air fast act-jump guard: keep outgoing track alive until incoming track decodes!
    const { outAct1, outAct23, outAct3, outAct4, prologueFallback } = applyZeroDeadAirGuard({
      loops: this.loops, desiredPrimary, wAct1, wAct23, wAct3, wAct4
    });
    if (prologueFallback !== null && this.loops.prologue) {
      this.setSmoothParam('loop:prologue', this.loops.prologue.gain.gain, prologueFallback, 0.35, 0.003);
    }

    // Release faded-out distant act loops cleanly AFTER zero-dead-air guard confirms incoming stem is live!
    if (currentP > 0.45 && this.loops.act1 && outAct1 <= 0.004 && (this.loops.act23 || this.loops.act3 || this.loops.act4)) {
      this.stopLoop('act1', 0.8);
    }
    if (currentP > 0.72 && this.loops.act23 && outAct23 <= 0.004 && (this.loops.act3 || this.loops.act4)) {
      this.stopLoop('act23', 0.8);
    }
    if (currentP >= 0.86 && this.loops.act3 && outAct3 <= 0.004 && this.loops.act4) {
      this.stopLoop('act3', 0.8);
    }

    if (this.loops.act1) {
      this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, Math.max(EPS_FLOOR, outAct1), 0.45, 0.003);
    }
    if (this.loops.act23) {
      this.setSmoothParam('loop:act23', this.loops.act23.gain.gain, Math.max(EPS_FLOOR, outAct23), 0.45, 0.003);
      if (this.loops.act23.filter) {
        const outdoorCut = lerp(13200, 15800, clamp(nanyanEnter, 0, 1));
        this.setSmoothParam('filter:act23', this.loops.act23.filter.frequency, lerp(outdoorCut, 6800, hallMix), 0.45, 120);
      }
    }
    if (this.loops.act3) {
      this.setSmoothParam('loop:act3', this.loops.act3.gain.gain, Math.max(EPS_FLOOR, outAct3), 0.45, 0.003);
      if (this.loops.act3.filter) {
        this.setSmoothParam('filter:act3', this.loops.act3.filter.frequency, lerp(14800, 17200, clamp(nanyanMix, 0, 1)), 0.45, 120);
      }
    }
    if (this.loops.act4) {
      this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, Math.max(EPS_FLOOR, outAct4), 0.45, 0.003);
    }
    const ensureAmb = (k, reqKey, w) => {
      if (this.bootstrappingScene3D || w <= 0.008 || this.loops[k]) return;
      if (this.buffers[k]) { this.ensureLoop(k, EPS_FLOOR); return; }
      if (this[reqKey]) return;
      this[reqKey] = true;
      this.loadBuffer(k).then((b) => { this[reqKey] = false; if (b && this.ctx && this.soundOn && this.sceneMode === 'scene3d' && !this.loops[k]) this.ensureLoop(k, EPS_FLOOR); });
    };
    ensureAmb('stream', 'streamRequested', wStream);
    ensureAmb('wind', 'windRequested', wWind);
    if (this.loops.stream) {
      this.setSmoothParam('loop:stream', this.loops.stream.gain.gain, Math.max(EPS_FLOOR, wStream), 0.40, 0.002);
      if (this.loops.stream.panner && this.loops.stream.panner.pan) {
        this.setSmoothParam('pan:stream', this.loops.stream.panner.pan, -0.34 + Math.sin(currentP * Math.PI * 3.0) * 0.12, 0.45, 0.015);
      }
    }
    if (this.loops.wind) {
      this.setSmoothParam('loop:wind', this.loops.wind.gain.gain, Math.max(EPS_FLOOR, wWind), 0.40, 0.002);
      if (this.loops.wind.panner && this.loops.wind.panner.pan) {
        this.setSmoothParam('pan:wind', this.loops.wind.panner.pan, Math.sin(elapsedSec * 0.16) * 0.28, 0.65, 0.02);
      }
      if (this.loops.wind.filter) {
        this.setSmoothParam('filter:wind', this.loops.wind.filter.gain, lerp(-2.2, 0.2, clamp((altitudeM - 700) / 900, 0, 1)), 0.65, 0.15);
      }
      if (this.loops.wind.hallLpf) {
        this.setSmoothParam('lpf:wind', this.loops.wind.hallLpf.frequency, lerp(14000, 520, hallMix), 0.35, 60);
      }
    }

    // Sparse living mountain ecology layer (soft birdcall / distant temple wooden-fish / canyon pine swell / summit bell echo)
    this._tickMountainEcology({ elapsedSec, altitudeM, hallMix, currentP });
  }

  updateEpilogueMix(frac) {
    this.lastEpilogueFrac = frac;
    if (frac > 0 && this.sceneMode !== 'epilogue') this.cancelPendingCues?.({ stopActiveVoices: true });
    if (!this.ctx || !this.soundOn) return;
    if (frac <= 0.02) {
      if (this.sceneMode === 'epilogue') this.sceneMode = 'scene3d';
      return;
    }

    // Preserve Golden Summit climax (act4) when entering Epilogue from Act 4; otherwise rest gently on act23
    const preferSummit = this.currentProgress >= 0.76 && (!!this.loops.act4 || !!this.buffers.act4);
    const epiKey = preferSummit ? 'act4' : 'act23';
    if (this.sceneMode !== 'epilogue' || this.targetMusicKey !== epiKey) {
      this.cancelPendingCues?.({ stopActiveVoices: true });
      this.sceneMode = 'epilogue';
      this.targetMusicKey = epiKey;
      this.actSwitchGen += 1;
    }
    if (preferSummit) {
      if (!this.loops.act4 && this.buffers.act4) this.ensureLoop('act4', EPS_FLOOR);
    } else {
      this.ensureMidTracks({ inEpilogue: true, epilogueFrac: frac });
    }
    this.setAltitudeAcoustics(preferSummit ? 1612 : 780, 0);
    if (this.loops.act23 && this.loops.act23.filter) {
      this.setSmoothParam('filter:act23', this.loops.act23.filter.frequency, 14500, 0.45, 120);
    }
    if (this.loops.wind && this.loops.wind.hallLpf) {
      this.setSmoothParam('lpf:wind', this.loops.wind.hallLpf.frequency, 14000, 0.45, 120);
    }

    const epiVol = 0.35 * Math.min(1, frac * 1.15);
    const quietLoop = (key, allowStop, fadeSec, tau) => {
      if (!this.loops[key]) return;
      if (allowStop && frac >= 0.5) this.stopLoop(key, fadeSec);
      else this.setSmoothParam(`loop:${key}`, this.loops[key].gain.gain, EPS_FLOOR, tau, 0.002);
    };

    if (preferSummit && this.loops.act4) {
      this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, epiVol, 0.55, 0.003);
      quietLoop('act1', true, 0.7, 0.50);
      quietLoop('act23', true, 0.7, 0.55);
      quietLoop('act3', true, 0.7, 0.55);
    } else if (this.loops.act23) {
      this.setSmoothParam('loop:act23', this.loops.act23.gain.gain, epiVol, 0.55, 0.003);
      quietLoop('act1', true, 0.7, 0.50);
      quietLoop('act3', true, 0.7, 0.55);
      quietLoop('act4', true, 0.7, 0.55);
    } else if (this.loops.act3) {
      this.setSmoothParam('loop:act3', this.loops.act3.gain.gain, epiVol * 0.92, 0.55, 0.003);
      quietLoop('act1', false, 0.7, 0.50);
      quietLoop('act4', false, 0.7, 0.55);
    } else if (this.loops.act1) {
      this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, epiVol * 0.88, 0.55, 0.003);
      quietLoop('act4', false, 0.7, 0.55);
    } else if (this.loops.act4) {
      this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, epiVol * 0.85, 0.55, 0.003);
    }
    quietLoop('wind', true, 0.65, 0.45);
    quietLoop('stream', true, 0.65, 0.45);
  }

  getDiagnostics() {
    return {
      initialized: this.initialized,
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      sampleRate: this.ctx ? this.ctx.sampleRate : 0,
      soundOn: this.soundOn,
      sceneMode: this.sceneMode,
      targetMusicKey: this.targetMusicKey,
      actSwitchGen: this.actSwitchGen,
      pentatonicQuantized: true,
      currentAltitudeM: Math.round(this.currentAltitudeM),
      currentReverbWet: Number(this.currentReverbWet.toFixed(3)),
      hasReverbIR: !!(this.reverbConvolver && this.reverbConvolver.buffer),
      reverbDurationSec: this.reverbConvolver && this.reverbConvolver.buffer
        ? Number(this.reverbConvolver.buffer.duration.toFixed(2))
        : 0,
      hasMasterLimiter: !!this.masterLimiter,
      hasMusicDuckBus: !!this.musicDuckBus,
      hasInspectDuckBus: !!this.inspectDuckGain,
      inspectDuckActive: this.inspectDuckActive,
      sealChargeActive: this.sealChargeActive,
      hasDedicatedAct3Stem: true,
      loadedBuffers: Object.keys(this.buffers).sort(),
      activeLoops: Object.keys(this.loops).sort(),
      spatialLoopPanners: Object.values(this.loops).filter((l) => !!l.panner).map((l) => l.key).sort(),
      activeWaterVoices: this.activeWaterVoices,
      activeOneShotCount: this.activeOneShotCount
    };
  }
}

Object.assign(WudangAudioEngine.prototype, audioSfxMethods, audioEcologyMethods);
WudangAudioEngine.PENTATONIC_RATES = PENTATONIC_RATES;

export { PENTATONIC_RATES };
export const wudangAudio = new WudangAudioEngine();
export default wudangAudio;
