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
 * Key Guarantees:
 *   - Exactly ONE AudioContext for the entire app; unified mute/unmute state
 *     (epilogue foley strictly respects user mute toggle).
 *   - Procedural 3.2s stereo decorrelated mountain/courtyard impulse response
 *     with altitude-adaptive wet return (600m Red Wall -> 1612m Cloud Sea).
 *   - Master DynamicsCompressorNode soft limiter preventing digital clipping.
 *   - Equal-power (sin/cos) act crossfades matched to -16 LUFS remastered stems
 *     in a single diatonic key family (C / Am / Dm), eliminating volume jumps
 *     and semitone clashes.
 *   - Throttled AudioParam scheduling (epsilon + 20 Hz max update rate) instead
 *     of 60fps setTargetAtTime queue spam.
 *   - Continuous unbroken mountain stream across Prologue -> Act 1 dissolve.
 */

const CACHE_VER = 'v=7';

const SOUNDTRACK_URLS = {
  prologue: `/soundtrack/oss_prologue_meditation01_62s.mp3?${CACHE_VER}`,
  act1: `/soundtrack/oss_act1_ripples.mp3?${CACHE_VER}`,
  act23: `/soundtrack/oss_act23_meditation02.mp3?${CACHE_VER}`,
  act3: `/soundtrack/oss_act3_eastern_thought.mp3?${CACHE_VER}`,
  act4: `/soundtrack/oss_act4_waterlily.mp3?${CACHE_VER}`
};

const AMBIENCE_URLS = {
  stream: `/opening_candidates/audio_lite/stream_lite.mp3?${CACHE_VER}`,
  wind: `/opening_candidates/audio_lite/wind_lite.mp3?${CACHE_VER}`
};

const SFX_URLS = {
  bell: `/opening_candidates/audio_lite/bell_lite.mp3?${CACHE_VER}`,
  qing: `/opening_candidates/audio_lite/chime_lite.mp3?${CACHE_VER}`,
  wood: `/opening_candidates/audio_lite/wood_mortise.mp3?${CACHE_VER}`,
  seal: `/opening_candidates/audio_lite/seal_stamp.mp3?${CACHE_VER}`,
  paper: `/opening_candidates/audio_lite/paper_flip.mp3?${CACHE_VER}`
};

const ALL_URLS = { ...SOUNDTRACK_URLS, ...AMBIENCE_URLS, ...SFX_URLS };

// Harmonically unified pentatonic palettes matched to remastered C/Am (Acts 1-3) & Dm (Act 4)
const SCALE_C_PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50]; // C5 D5 E5 G5 A5 C6
const SCALE_D_MINOR_PENT_HZ = [587.33, 698.46, 783.99, 880.00, 1046.50, 1174.66]; // D5 F5 G5 A5 C6 D6

// Exact 12-TET pentatonic playbackRate ratios for bell (C3 root) & qing (G4 root) — zero microtonal drift!
export const PENTATONIC_RATES = Object.freeze({
  BELL_G2: 0.74915, // -5 st (G2)
  BELL_A2: 0.84090, // -3 st (A2)
  BELL_C3: 1.00000, //  0 st (C3)
  BELL_D3: 1.12246, // +2 st (D3)
  QING_E4: 0.84090, // -3 st (E4)
  QING_G4: 1.00000, //  0 st (G4)
  QING_A4: 1.12246, // +2 st (A4)
  QING_C5: 1.33484  // +5 st (C5)
});

const BELL_ALLOWED_RATES = [0.74915, 0.84090, 1.00000, 1.12246];
const QING_ALLOWED_RATES = [0.74915, 0.84090, 1.00000, 1.12246, 1.33484];

function quantizePentatonicRate(rate, allowed) {
  const r = Number.isFinite(rate) && rate > 0 ? rate : 1.0;
  let best = allowed[0];
  let bestDist = Infinity;
  for (let i = 0; i < allowed.length; i++) {
    const cand = allowed[i];
    if (Math.abs(r - cand) < 1e-4) return cand;
    const d = Math.abs(Math.log2(r / cand));
    if (d < bestDist) {
      bestDist = d;
      best = cand;
    }
  }
  return best;
}

const EPS_FLOOR = 0.0001;
const MASTER_NOMINAL_GAIN = 0.78;
const PARAM_MIN_INTERVAL_MS = 45; // <= ~22 Hz AudioParam updates (no 60fps spam)
const WATER_DROP_COOLDOWN_MS = 75;
const MAX_WATER_VOICES = 5;

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(x, edge0, edge1) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function dbToLinear(db) {
  return Math.pow(10, db / 20);
}

/**
 * Deterministic PRNG (Mulberry32) so procedural reverb IR is reproducible & warm
 */
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6D2B79F5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate a 3.2-second stereo decorrelated mountain-courtyard / cloud-sea impulse response.
 * Early reflections emulate stone palace walls; late diffuse tail uses progressive air damping.
 */
function buildMountainHallIR(ctx, durationSec = 3.2) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * durationSec);
  const ir = ctx.createBuffer(2, len, sr);
  const chL = ir.getChannelData(0);
  const chR = ir.getChannelData(1);
  const rng = createRng(14122026);

  // 1. Stone courtyard & eaves early reflections (t_sec, gainL, gainR)
  const earlyTaps = [
    [0.014, 0.42, 0.24],
    [0.023, 0.22, 0.39],
    [0.037, 0.31, 0.19],
    [0.052, 0.18, 0.29],
    [0.071, 0.21, 0.15],
    [0.094, 0.14, 0.18],
    [0.122, 0.11, 0.09]
  ];
  for (const [sec, gl, gr] of earlyTaps) {
    const idx = Math.floor(sec * sr);
    if (idx < len) {
      chL[idx] += gl;
      chR[idx] += gr;
    }
  }

  // 2. Smooth frequency-damped diffuse canyon tail (progressive 1-pole lowpass)
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const attack = 1.0 - Math.exp(-t / 0.045);
    const decay = Math.exp(-t / 0.92);
    // Air absorption: brighter early (coeff ~0.48), warmer darker late (coeff ~0.07)
    const alpha = lerp(0.48, 0.07, clamp(t / durationSec, 0, 1));
    const nL = rng() * 2 - 1;
    const nR = rng() * 2 - 1;
    lpL += alpha * (nL - lpL);
    lpR += alpha * (nR - lpR);
    // Subtle cross-feed for natural spacious stereo bloom
    const env = attack * decay * 0.22;
    chL[i] += (lpL * 0.88 + lpR * 0.12) * env;
    chR[i] += (lpR * 0.88 + lpL * 0.12) * env;
  }

  // Normalize RMS energy so wet gain knob behaves consistently across sample rates
  let energy = 0;
  for (let i = 0; i < len; i++) {
    energy += chL[i] * chL[i] + chR[i] * chR[i];
  }
  const scale = 0.85 / Math.sqrt(energy / 2 + 1e-12);
  for (let i = 0; i < len; i++) {
    chL[i] *= scale;
    chR[i] *= scale;
  }
  return ir;
}

class WudangAudioEngine {
  constructor() {
    this.PENTATONIC_RATES = PENTATONIC_RATES;
    this.ctx = null;
    this.soundOn = false;
    this.initialized = false;
    this.sceneMode = 'idle'; // 'idle' | 'prologue' | 'scene3d' | 'epilogue'

    // Master & Bus nodes
    this.masterGain = null;
    this.masterLimiter = null;
    this.dryBus = null;
    this.reverbConvolver = null;
    this.reverbReturnGain = null;

    this.musicBus = null;
    this.musicDuckBus = null;
    this.inspectDuckGain = null;
    this.inspectLpf = null;
    this.musicReverbSend = null;

    this.ambienceBus = null;
    this.ambienceReverbSend = null;

    this.sfxBus = null;
    this.sfxReverbSend = null;

    // Buffer cache & in-flight decode promises
    this.buffers = Object.create(null);
    this.loadPromises = Object.create(null);

    // Active continuous loops: key -> { key, genId, src, gain, panner, filter }
    this.loops = Object.create(null);
    this.loopGen = Object.create(null);

    // Monotonic act-switch token & last mix snapshots (eliminates fast act-jump silence gaps)
    this.actSwitchGen = 0;
    this.targetMusicKey = null;
    this.lastMixArgs = null;
    this.lastEpilogueFrac = 0;

    // Throttled AudioParam scheduling registry
    this.paramState = new Map();

    // Runtime acoustic state
    this.currentAltitudeM = 600;
    this.currentProgress = 0;
    this.currentReverbWet = 0.22;
    this.lastWaterDropTs = 0;
    this.lastWaterNoteIdx = -1;
    this.lastWaterHashIdx = -1;
    this.activeWaterVoices = 0;
    this.activeOneShotCount = 0;
    this.midRequested = false;
    this.midRetryAfter = 0;
    this.act3Requested = false;
    this.act3RetryAfter = 0;
    this.summitRequested = false;
    this.summitRetryAfter = 0;
    this.sfxRequested = false;
    this.lastDuckUntil = 0;
    this.inspectDuckActive = false;
    this.lastZixiaoClimaxTs = -999;
    this.lastSummitClimaxTs = -999;
    this.nextEcologyAtSec = 16.0;
    this._lastEcoUpdateSec = -1;
    this._ecoStep = 0;
    this._pinkNoiseBuffer = null;
    this._sealCharge = null;
    this.sealChargeActive = false;

    // Background / lockscreen lifecycle suspend & smooth resume + mid-3D bootstrap lock
    this.bootstrappingScene3D = false;
    this._wasRunningBeforeHidden = false;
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
      const shouldResume = this.soundOn && (this._wasRunningBeforeHidden || this.ctx.state === 'suspended');
      this._wasRunningBeforeHidden = false;
      if (shouldResume) {
        try {
          if (this.masterGain) {
            const now = this.ctx.currentTime;
            this._holdParam(this.masterGain.gain, now);
            if (this.ctx.state === 'suspended') {
              this.masterGain.gain.setValueAtTime(EPS_FLOOR, now);
            }
            this.masterGain.gain.setTargetAtTime(MASTER_NOMINAL_GAIN, now, 0.08);
          }
          this.ctx.resume().catch(() => {});
        } catch (_) {}
      }
    }
  }

  dispose() {
    if (this._muteSuspendTimer) {
      clearTimeout(this._muteSuspendTimer);
      this._muteSuspendTimer = null;
    }
    if (this._visSuspendTimer) {
      clearTimeout(this._visSuspendTimer);
      this._visSuspendTimer = null;
    }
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
      if (entry) {
        try { entry.src.stop(); } catch (_) {}
        try { entry.src.disconnect(); } catch (_) {}
        try { entry.gain.disconnect(); } catch (_) {}
        if (entry.filter) { try { entry.filter.disconnect(); } catch (_) {} }
        if (entry.hallLpf) { try { entry.hallLpf.disconnect(); } catch (_) {} }
        if (entry.panner) { try { entry.panner.disconnect(); } catch (_) {} }
      }
    }
    this.paramState.clear();
    this.buffers = {};
    this.loadPromises = {};
    this.activeOneShotCount = 0;
    this.activeWaterVoices = 0;
    this.midRequested = false;
    this.act3Requested = false;
    this.summitRequested = false;
    this.sfxRequested = false;
    this.inspectDuckActive = false;
    this.nextEcologyAtSec = 16.0;
    this._lastEcoUpdateSec = -1;
    this._pinkNoiseBuffer = null;
    this._wasRunningBeforeHidden = false;
    this.masterGain = null;
    this.reverbReturnGain = null;
    this.musicReverbSend = null;
    this.sfxReverbSend = null;
    this.inspectLpf = null;
    this.inspectDuckGain = null;
    this.musicDuckBus = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.ambienceBus = null;
    this.masterLimiter = null;
    this.reverbConvolver = null;
    this.dryBus = null;
    this.reverbSendHPF = null;
    this.ambienceReverbSend = null;
    this.soundOn = false;
    this.initialized = false;
    this.sceneMode = 'idle';
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      try { ctx.close().catch(() => {}); } catch (_) {}
    }
  }

  hasContext() {
    return !!this.ctx;
  }

  isSoundOn() {
    return this.soundOn;
  }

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

      // 1. Master Soft Limiter (transparent headroom protection, zero digital clipping)
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-3.5, ctx.currentTime);
      limiter.knee.setValueAtTime(6.0, ctx.currentTime);
      limiter.ratio.setValueAtTime(8.0, ctx.currentTime);
      limiter.attack.setValueAtTime(0.003, ctx.currentTime);
      limiter.release.setValueAtTime(0.18, ctx.currentTime);
      limiter.connect(ctx.destination);
      this.masterLimiter = limiter;

      // 2. Master Gain
      const master = ctx.createGain();
      master.gain.setValueAtTime(EPS_FLOOR, ctx.currentTime);
      master.connect(limiter);
      this.masterGain = master;

      // 3. Dry mix bus & Shared Mountain/Hall ConvolverNode Reverb Return
      this.dryBus = ctx.createGain();
      this.dryBus.gain.setValueAtTime(1.0, ctx.currentTime);
      this.dryBus.connect(master);

      this.reverbSendHPF = ctx.createBiquadFilter();
      this.reverbSendHPF.type = 'highpass';
      this.reverbSendHPF.frequency.setValueAtTime(165, ctx.currentTime);
      this.reverbSendHPF.Q.setValueAtTime(0.707, ctx.currentTime);

      this.reverbConvolver = ctx.createConvolver();
      this.reverbConvolver.normalize = false;
      this.reverbConvolver.buffer = buildMountainHallIR(ctx, 3.2);
      this.reverbSendHPF.connect(this.reverbConvolver);

      this.reverbReturnGain = ctx.createGain();
      this.reverbReturnGain.gain.setValueAtTime(0.22, ctx.currentTime);
      this.reverbConvolver.connect(this.reverbReturnGain);
      this.reverbReturnGain.connect(master);

      // 4. Music Bus -> MusicDuckBus (one-shot bells) -> InspectDuckGain -> InspectLpf -> Dry + Subtle Reverb Send
      this.musicBus = ctx.createGain();
      this.musicBus.gain.setValueAtTime(1.0, ctx.currentTime);
      this.musicDuckBus = ctx.createGain();
      this.musicDuckBus.gain.setValueAtTime(1.0, ctx.currentTime);
      this.inspectDuckGain = ctx.createGain();
      this.inspectDuckGain.gain.setValueAtTime(1.0, ctx.currentTime);
      this.inspectLpf = ctx.createBiquadFilter();
      this.inspectLpf.type = 'lowpass';
      this.inspectLpf.frequency.setValueAtTime(18000, ctx.currentTime);
      this.inspectLpf.Q.setValueAtTime(0.55, ctx.currentTime);
      this.musicReverbSend = ctx.createGain();
      this.musicReverbSend.gain.setValueAtTime(0.06, ctx.currentTime);

      this.musicBus.connect(this.musicDuckBus);
      this.musicDuckBus.connect(this.inspectDuckGain);
      this.inspectDuckGain.connect(this.inspectLpf);
      this.inspectLpf.connect(this.dryBus);
      this.inspectLpf.connect(this.musicReverbSend);
      this.musicReverbSend.connect(this.reverbSendHPF);

      // 5. Ambience Bus -> Dry + Natural Glue Reverb Send
      this.ambienceBus = ctx.createGain();
      this.ambienceBus.gain.setValueAtTime(1.0, ctx.currentTime);
      this.ambienceReverbSend = ctx.createGain();
      this.ambienceReverbSend.gain.setValueAtTime(0.16, ctx.currentTime);

      this.ambienceBus.connect(this.dryBus);
      this.ambienceBus.connect(this.ambienceReverbSend);
      this.ambienceReverbSend.connect(this.reverbSendHPF);

      // 6. SFX / Foley Bus -> Dry + Lush Altitude-Responsive HPF Reverb Send (zero sub-bass reverb mud!)
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.setValueAtTime(1.0, ctx.currentTime);
      this.sfxReverbSend = ctx.createGain();
      this.sfxReverbSend.gain.setValueAtTime(0.36, ctx.currentTime);

      this.sfxBus.connect(this.dryBus);
      this.sfxBus.connect(this.sfxReverbSend);
      this.sfxReverbSend.connect(this.reverbSendHPF);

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
    if (ctx.state === 'suspended') {
      try { ctx.resume().catch(() => {}); } catch (_) {}
    }
  }

  async resumeIfNeeded() {
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch (_) {}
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
    this.paramState.set(key, { val: target, ts: nowMs });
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
   * Load & decode an audio buffer once (deduplicated across prologue/3D/epilogue!).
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

      let panner = null;
      let filter = null;
      let hallLpf = null;

      if (key === 'stream') {
        // Silky warm mountain brook LPF + off-axis stereo brook placement
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(9800, ctx.currentTime);
        filter.Q.setValueAtTime(0.6, ctx.currentTime);
        panner = this.createPanner(-0.34);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(panner);
        panner.connect(this.ambienceBus);
      } else if (key === 'wind') {
        // Warm Wudang pine-wind (松涛) shelf + interior hall occlusion LPF + gently drifting stereo field
        filter = ctx.createBiquadFilter();
        filter.type = 'highshelf';
        filter.frequency.setValueAtTime(3600, ctx.currentTime);
        filter.gain.setValueAtTime(-1.8, ctx.currentTime);
        hallLpf = ctx.createBiquadFilter();
        hallLpf.type = 'lowpass';
        hallLpf.frequency.setValueAtTime(14000, ctx.currentTime);
        hallLpf.Q.setValueAtTime(0.55, ctx.currentTime);
        panner = this.createPanner(0.18);
        src.connect(filter);
        filter.connect(hallLpf);
        hallLpf.connect(gain);
        gain.connect(panner);
        panner.connect(this.ambienceBus);
      } else if (key === 'act23' || key === 'act3') {
        // Gentle sheen filter opening with elevation & warming slightly inside Zixiao Hall
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(key === 'act3' ? 16000 : 14000, ctx.currentTime);
        filter.Q.setValueAtTime(0.5, ctx.currentTime);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicBus);
      } else {
        src.connect(gain);
        gain.connect(this.musicBus);
      }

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
      if (this.loops[key] === entry) {
        delete this.loops[key];
      }
      try { entry.src?.disconnect(); } catch (_) {}
      try { entry.gain.disconnect(); } catch (_) {}
      if (entry.filter) { try { entry.filter.disconnect(); } catch (_) {} }
      if (entry.hallLpf) { try { entry.hallLpf.disconnect(); } catch (_) {} }
      if (entry.panner) { try { entry.panner.disconnect(); } catch (_) {} }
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
    if (this._muteSuspendTimer) {
      clearTimeout(this._muteSuspendTimer);
      this._muteSuspendTimer = 0;
    }
    if (!this.ctx) {
      if (this.soundOn) this.ensureContext();
      else return false;
    }
    if (!this.ctx || !this.masterGain) return this.soundOn;
    if (this.soundOn) {
      await this.resumeIfNeeded();
    }
    const now = this.ctx.currentTime;
    const target = this.soundOn ? MASTER_NOMINAL_GAIN : EPS_FLOOR;
    this._holdParam(this.masterGain.gain, now);
    this.masterGain.gain.setTargetAtTime(target, now, Math.max(0.06, fadeSec * 0.38));
    this.paramState.set('master', { val: target, ts: performance.now() });
    if (!this.soundOn) {
      if (this._sealCharge) this.releaseSealCharge({ completed: false, immediate: true });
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

  /**
   * Compute gentle headphone-friendly stereo pan [-0.68, +0.68] from 3D world position.
   */
  computePanFrom3D(worldX, worldZ, camera) {
    if (!camera || typeof worldX !== 'number') return 0;
    try {
      const dx = worldX - camera.position.x;
      const dz = (typeof worldZ === 'number' ? worldZ : camera.position.z - 6) - camera.position.z;
      const dist = Math.hypot(dx, dz) + 0.001;
      // Camera right vector from matrixWorld columns (col 0 = right)
      const e = camera.matrixWorld?.elements;
      if (e && e.length >= 12) {
        const rx = e[0];
        const rz = e[2];
        const dot = (dx * rx + dz * rz) / dist;
        return clamp(dot * 0.72, -0.68, 0.68);
      }
      return clamp((dx / Math.max(6, dist)) * 0.68, -0.68, 0.68);
    } catch (_) {
      return 0;
    }
  }

  /* ==========================================================================
     PROLOGUE MIXING (WudangInterlude — 3 Chapters + Seamless 3D Handoff)
     ========================================================================== */

  async startPrologue({ withSound = true, playWelcomeQing = true } = {}) {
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
    setTimeout(() => {
      if (this.ctx && !this.buffers.act1) this.loadBuffer('act1');
    }, 1800);
  }

  updatePrologueMix(pos, dissolveStart = 3.0, maxPos = 3.45) {
    if (!this.ctx || this.sceneMode !== 'prologue') return;
    const p = clamp(pos, 0, maxPos);

    // Smooth elevation arc across prologue chapters (600m -> 1050m -> 600m arrival)
    const alt = p < 1.0 ? lerp(580, 740, p) : (p < 2.0 ? lerp(740, 1080, p - 1.0) : lerp(1080, 620, Math.min(1, p - 2.0)));
    this.setAltitudeAcoustics(alt);

    let wTheme = 0.62;
    let wStream = 0.14;
    let wWind = 0.04;

    if (p < 1.0) {
      wTheme = 0.62;
      wStream = lerp(0.15, 0.09, p);
      wWind = lerp(0.03, 0.08, p);
    } else if (p < 2.0) {
      const f = p - 1.0;
      wTheme = 0.64;
      wStream = lerp(0.09, 0.04, f);
      wWind = lerp(0.08, 0.15, f);
    } else {
      const f = clamp(p - 2.0, 0, 1);
      // During dissolveStart -> maxPos, prologue music crossfades via cosine curve into Act 1
      // while the mountain brook STAYS ALIVE seamlessly into Terrace 1!
      const handoffU = p > dissolveStart ? clamp((p - dissolveStart) / (maxPos - dissolveStart), 0, 1) : 0;
      const musicFade = Math.cos(handoffU * Math.PI * 0.5);
      wTheme = lerp(0.64, 0.58, f) * musicFade;
      wStream = lerp(0.04, 0.14, handoffU); // Smoothly swells right back into Act 1 Mirror Pool!
      wWind = lerp(0.15, 0.06, f) * (1.0 - handoffU * 0.75);
    }

    if (this.loops.prologue) {
      this.setSmoothParam('loop:prologue', this.loops.prologue.gain.gain, Math.max(EPS_FLOOR, wTheme), 0.30, 0.003);
    }
    if (this.loops.stream) {
      this.setSmoothParam('loop:stream', this.loops.stream.gain.gain, Math.max(EPS_FLOOR, wStream), 0.30, 0.002);
    }
    if (this.loops.wind) {
      this.setSmoothParam('loop:wind', this.loops.wind.gain.gain, Math.max(EPS_FLOOR, wWind), 0.30, 0.002);
    }
  }

  endPrologue({ fadeSec = 0.85, keepStream = true } = {}) {
    if (this.loops.prologue) {
      this.stopLoop('prologue', fadeSec);
    }
    if ((!keepStream || !this.soundOn) && this.loops.stream) {
      this.stopLoop('stream', fadeSec);
    }
    if (!this.soundOn && this.loops.wind) {
      this.stopLoop('wind', fadeSec);
    }
    if (this.sceneMode === 'prologue') {
      this.sceneMode = 'scene3d';
    }
  }

  /* ==========================================================================
     3D MAIN STAGE 5-ACT EQUAL-POWER SOUNDTRACK & AMBIENCE
     ========================================================================== */

  async startScene3D({ fadeSec = 1.4, playEntryBell = true, currentP = 0, inEpilogue = false } = {}) {
    this.sceneMode = inEpilogue ? 'epilogue' : 'scene3d';
    this.currentProgress = currentP;
    this.bootstrappingScene3D = true;
    this.actSwitchGen += 1;
    const switchGen = this.actSwitchGen;
    this.targetMusicKey = inEpilogue
      ? 'act23'
      : (currentP >= 0.75 ? 'act4' : (currentP >= 0.58 ? 'act3' : (currentP >= 0.40 ? 'act23' : 'act1')));
    try {
      this.ensureContext();
      await this.setSoundEnabled(true, fadeSec);
      if (!this.soundOn || !this.ctx || switchGen !== this.actSwitchGen || (this.sceneMode !== 'scene3d' && this.sceneMode !== 'epilogue')) return;

      // Priority 1: Load actual current act's stem & ambience directly (ZERO Act 1 blip when unmuting mid-mountain!)
      const primaryMusic = this.targetMusicKey;
      const primaryAmb = (!inEpilogue && currentP >= 0.45) ? 'wind' : 'stream';
      await this.loadBuffers([primaryMusic, primaryAmb, 'bell', 'qing']);
      if (!this.soundOn || !this.ctx || switchGen !== this.actSwitchGen || (this.sceneMode !== 'scene3d' && this.sceneMode !== 'epilogue')) return;

      const mainLoop = this.ensureLoop(primaryMusic, EPS_FLOOR);
      const ambLoop = this.ensureLoop(primaryAmb, EPS_FLOOR);

      // Smoothly dissolve prologue stem AFTER current act stem is ready (0ms dead air!)
      if (this.loops.prologue) {
        this.stopLoop('prologue', Math.max(0.8, fadeSec));
      }

      if (mainLoop) {
        const initMain = inEpilogue ? 0.36 : 0.62;
        this.setSmoothParam(`loop:${primaryMusic}`, mainLoop.gain.gain, initMain, 0.55, 0.001, true);
      }
      if (ambLoop) {
        const initAmb = inEpilogue ? EPS_FLOOR : (primaryAmb === 'wind' ? 0.14 : 0.14);
        this.setSmoothParam(`loop:${primaryAmb}`, ambLoop.gain.gain, initAmb, 0.50, 0.001, true);
      }

      if (playEntryBell && !inEpilogue) {
        this.playDaoistQing({ gain: 0.22, rate: PENTATONIC_RATES.QING_G4, pan: -0.06 });
      }

      // Preload tactile foley silently in the background (wood/seal/paper ~50 KB total!)
      this.ensureTactileFoley();
    } finally {
      this.bootstrappingScene3D = false;
    }
    if (this.sceneMode === 'scene3d' && this.lastMixArgs && this.soundOn) {
      this.updateScene3DMix(this.lastMixArgs);
    } else if (this.sceneMode === 'epilogue' && this.soundOn) {
      this.updateEpilogueMix(Math.max(0.5, this.lastEpilogueFrac || 1));
    }
  }

  ensureTactileFoley() {
    if (this.sfxRequested || !this.ctx) return;
    this.sfxRequested = true;
    this.loadBuffers(['wood', 'seal', 'paper']).then(() => {
      if (!this.buffers.wood || !this.buffers.seal || !this.buffers.paper) {
        this.sfxRequested = false;
      }
    });
  }

  ensureMidTracks({ inEpilogue = false, epilogueFrac = 0 } = {}) {
    if (!this.ctx) return;
    const epilogueNow = inEpilogue || this.sceneMode === 'epilogue';
    const summitHolding = !epilogueNow && this.currentProgress >= 0.86 && !!this.loops.act4;
    if (this.buffers.act23 && (epilogueNow || this.buffers.wind)) {
      if (!summitHolding) this.ensureLoop('act23', EPS_FLOOR);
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
      if (this.sceneMode !== 'scene3d' && this.sceneMode !== 'epilogue') return;
      const nowEpi = this.sceneMode === 'epilogue' || (inEpilogue && reqGen === this.actSwitchGen);
      const nowSummitHold = !nowEpi && this.currentProgress >= 0.86 && !!this.loops.act4;
      if (!nowSummitHold && this.buffers.act23) this.ensureLoop('act23', EPS_FLOOR);
      if (!nowEpi && this.buffers.wind) this.ensureLoop('wind', EPS_FLOOR);
      if (nowEpi) {
        this.updateEpilogueMix(Math.max(0.5, this.lastEpilogueFrac || epilogueFrac));
      } else if (this.sceneMode === 'scene3d' && this.lastMixArgs) {
        this.updateScene3DMix(this.lastMixArgs);
      }
    });
  }

  ensureAct3Track() {
    if (!this.ctx) return;
    const summitHolding = this.sceneMode === 'scene3d' && this.currentProgress >= 0.86 && !!this.loops.act4;
    if (this.buffers.act3) {
      if (!summitHolding && this.sceneMode === 'scene3d' && this.currentProgress >= 0.50 && !this.loops.act3) {
        this.ensureLoop('act3', EPS_FLOOR);
      }
      return;
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.act3Requested || nowMs < this.act3RetryAfter) return;
    this.act3Requested = true;
    const reqGen = this.actSwitchGen;
    this.loadBuffer('act3').then((buf) => {
      if (!this.ctx) return;
      if (!buf) {
        this.act3Requested = false;
        this.act3RetryAfter = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 4000;
        return;
      }
      const nowSummitHold = this.currentProgress >= 0.86 && !!this.loops.act4;
      if (!nowSummitHold && this.sceneMode === 'scene3d' && this.currentProgress >= 0.48 && reqGen === this.actSwitchGen) {
        this.ensureLoop('act3', EPS_FLOOR);
        if (this.lastMixArgs) this.updateScene3DMix(this.lastMixArgs);
      }
    });
  }

  ensureSummitTrack() {
    if (!this.ctx) return;
    if (this.buffers.act4) {
      if (this.currentProgress >= 0.72 && this.sceneMode === 'scene3d' && !this.loops.act4) {
        this.ensureLoop('act4', EPS_FLOOR);
      }
      return;
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.summitRequested || nowMs < this.summitRetryAfter) return;
    this.summitRequested = true;
    const reqGen = this.actSwitchGen;
    this.loadBuffer('act4').then((buf) => {
      if (!this.ctx) return;
      if (!buf) {
        this.summitRequested = false;
        this.summitRetryAfter = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 4000;
        return;
      }
      if (this.currentProgress >= 0.72 && this.sceneMode === 'scene3d' && reqGen === this.actSwitchGen) {
        this.ensureLoop('act4', EPS_FLOOR);
        if (this.lastMixArgs) this.updateScene3DMix(this.lastMixArgs);
      }
    });
  }

  /**
   * Equal-power 4-Act spatial mix driven by scroll progress & elevation.
   * All tracks are remastered to -16 LUFS & diatonic C/Am/Dm, so sin/cos
   * crossfades hold perceived energy rock-steady with zero Act 4 loudness jump!
   */
  updateScene3DMix({ currentP, altitudeM, morningMix, nanyanEnter, nanyanMix, mistGateMix, summitMix, hallInteriorMix = 0, elapsedSec = 0 }) {
    this.currentProgress = currentP;
    this.lastMixArgs = { currentP, altitudeM, morningMix, nanyanEnter, nanyanMix, mistGateMix, summitMix, hallInteriorMix, elapsedSec };
    if (!this.ctx || !this.soundOn) return;
    const modeChanged = this.sceneMode !== 'scene3d';
    this.sceneMode = 'scene3d';

    if (currentP >= 0.24) this.ensureMidTracks({ inEpilogue: false });
    if (currentP >= 0.42) this.ensureAct3Track();
    if (currentP >= 0.56) this.ensureSummitTrack();

    const hallMix = clamp(hallInteriorMix || 0, 0, 1);
    // Update altitude-adaptive mountain & interior timber-hall reverb space
    this.setAltitudeAcoustics(altitudeM, hallMix);

    // Equal-power 4-Act crossfade weights (Act 1 Ripples -> Act 2 Zixiao -> Act 3 Nanyan Eastern Thought -> Act 4 Summit Water Lily)
    // Gracefully falls back to act23 during Act 3 if act3 is not yet decoded (zero dead air!)
    const MUSIC_LEVEL = 0.62;
    const hasAct3 = Boolean(this.buffers.act3 || this.loops.act3);
    const u12 = clamp(morningMix, 0, 1);
    const u23 = hasAct3 ? clamp(nanyanEnter, 0, 1) : 0.0;
    const u34 = smoothstep(currentP, 0.73, 0.84);
    const eqAct1 = Math.cos(u12 * Math.PI * 0.5);
    const eqAct2Base = Math.sin(u12 * Math.PI * 0.5);
    const eqAct2Keep = Math.cos(u23 * Math.PI * 0.5);
    const eqAct3 = Math.sin(u23 * Math.PI * 0.5);
    const preSummitMask = Math.cos(u34 * Math.PI * 0.5);
    const eqAct4 = Math.sin(u34 * Math.PI * 0.5);

    const wAct1 = MUSIC_LEVEL * eqAct1 * (1.0 - nanyanEnter * 0.85) * preSummitMask;
    const wAct23 = MUSIC_LEVEL * eqAct2Base * eqAct2Keep * (hasAct3 ? 1.0 : (1.0 - mistGateMix * 0.35)) * preSummitMask;
    const wAct3 = hasAct3 ? MUSIC_LEVEL * eqAct3 * (1.0 - mistGateMix * 0.28) * preSummitMask : 0.0;
    const wAct4 = MUSIC_LEVEL * eqAct4;

    // Identify target primary track & guard fast act jumps via monotonic actSwitchGen
    const desiredPrimary = (wAct4 >= wAct3 && wAct4 >= wAct23 && wAct4 >= wAct1)
      ? 'act4'
      : (wAct3 >= wAct23 && wAct3 >= wAct1 ? 'act3' : (wAct23 >= wAct1 ? 'act23' : 'act1'));

    if (!this.bootstrappingScene3D && (modeChanged || desiredPrimary !== this.targetMusicKey)) {
      this.targetMusicKey = desiredPrimary;
      this.actSwitchGen += 1;
      const switchGen = this.actSwitchGen;
      if (!this.loops[desiredPrimary]) {
        this.loadBuffer(desiredPrimary).then((buf) => {
          if (!buf || !this.ctx || switchGen !== this.actSwitchGen || this.sceneMode !== 'scene3d') return;
          if (desiredPrimary === 'act4' && this.currentProgress < 0.70) return;
          if (desiredPrimary === 'act3' && this.currentProgress < 0.48) return;
          this.ensureLoop(desiredPrimary, EPS_FLOOR);
          if (this.lastMixArgs) this.updateScene3DMix(this.lastMixArgs);
        });
      }
    }

    // Start dedicated Act 3 Nanyan Eastern Thought smoothly from 0:00 on cliff approach
    if (currentP >= 0.50 && currentP < 0.86 && this.buffers.act3 && !this.loops.act3) {
      this.ensureLoop('act3', EPS_FLOOR);
    } else if (currentP < 0.38 && this.loops.act3 && (this.loops.act1 || this.loops.act23)) {
      this.stopLoop('act3', 0.9);
    }

    // Start Act 4 Water Lily cleanly from 0:00 on Summit approach
    if (currentP >= 0.72 && this.buffers.act4 && !this.loops.act4) {
      this.ensureLoop('act4', EPS_FLOOR);
    } else if (currentP < 0.50 && this.loops.act4 && (this.loops[desiredPrimary] || this.loops.act1 || this.loops.act23 || this.loops.act3)) {
      this.stopLoop('act4', 0.9);
    }

    // Zero dead-air fast act-jump guard: keep outgoing track alive until incoming track decodes!
    let outAct1 = wAct1;
    let outAct23 = wAct23;
    let outAct3 = wAct3;
    let outAct4 = wAct4;
    if (!this.loops[desiredPrimary]) {
      const desiredEnergy = Math.hypot(wAct1, wAct23, wAct3, wAct4);
      const availEnergy = Math.hypot(
        this.loops.act1 ? outAct1 : 0,
        this.loops.act23 ? outAct23 : 0,
        this.loops.act3 ? outAct3 : 0,
        this.loops.act4 ? outAct4 : 0
      );
      if (desiredEnergy > 0.05 && availEnergy < desiredEnergy * 0.55) {
        if (this.loops.act3) {
          outAct3 = Math.max(outAct3, desiredEnergy);
        } else if (this.loops.act23) {
          outAct23 = Math.max(outAct23, desiredEnergy);
        } else if (this.loops.act1) {
          outAct1 = Math.max(outAct1, desiredEnergy);
        } else if (this.loops.act4) {
          outAct4 = Math.max(outAct4, desiredEnergy);
        } else if (this.loops.prologue) {
          this.setSmoothParam('loop:prologue', this.loops.prologue.gain.gain, desiredEnergy, 0.35, 0.003);
        }
      }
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

    // Natural spatial ambience (calibrated to mastered seamless stereo loops + Zixiao Hall interior acoustic shelter!)
    const hallWindDuck = 1.0 - hallMix * 0.62;
    const wStream = lerp(0.14, 0.022, u12) * (1.0 - nanyanEnter * 0.88) * (1.0 - u34 * 0.95) * (1.0 - hallMix * 0.75);
    const wWind = (0.008 + nanyanMix * 0.14 + mistGateMix * 0.17 + summitMix * 0.085) * hallWindDuck;

    if (this.loops.act1) {
      this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, Math.max(EPS_FLOOR, outAct1), 0.45, 0.003);
    }
    if (this.loops.act23) {
      this.setSmoothParam('loop:act23', this.loops.act23.gain.gain, Math.max(EPS_FLOOR, outAct23), 0.45, 0.003);
      if (this.loops.act23.filter) {
        const outdoorCut = lerp(13200, 15800, clamp(nanyanEnter, 0, 1));
        const cutoff = lerp(outdoorCut, 6800, hallMix);
        this.setSmoothParam('filter:act23', this.loops.act23.filter.frequency, cutoff, 0.45, 120);
      }
    }
    if (this.loops.act3) {
      this.setSmoothParam('loop:act3', this.loops.act3.gain.gain, Math.max(EPS_FLOOR, outAct3), 0.45, 0.003);
      if (this.loops.act3.filter) {
        const act3Cut = lerp(14800, 17200, clamp(nanyanMix, 0, 1));
        this.setSmoothParam('filter:act3', this.loops.act3.filter.frequency, act3Cut, 0.45, 120);
      }
    }
    if (this.loops.act4) {
      this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, Math.max(EPS_FLOOR, outAct4), 0.45, 0.003);
    }
    if (this.loops.stream) {
      this.setSmoothParam('loop:stream', this.loops.stream.gain.gain, Math.max(EPS_FLOOR, wStream), 0.40, 0.002);
      // Gentle spatial stream pan shift as user glides along the Red Wall corridor
      if (this.loops.stream.panner && this.loops.stream.panner.pan) {
        const streamPan = -0.34 + Math.sin(currentP * Math.PI * 3.0) * 0.12;
        this.setSmoothParam('pan:stream', this.loops.stream.panner.pan, streamPan, 0.45, 0.015);
      }
    }
    if (this.loops.wind) {
      this.setSmoothParam('loop:wind', this.loops.wind.gain.gain, Math.max(EPS_FLOOR, wWind), 0.40, 0.002);
      // Slow organic canyon breeze pan drift + warm pine-wind air shelf + interior hall LPF occlusion
      if (this.loops.wind.panner && this.loops.wind.panner.pan) {
        const windPan = Math.sin(elapsedSec * 0.16) * 0.28;
        this.setSmoothParam('pan:wind', this.loops.wind.panner.pan, windPan, 0.65, 0.02);
      }
      if (this.loops.wind.filter) {
        const shelfDb = lerp(-2.2, 0.2, clamp((altitudeM - 700) / 900, 0, 1));
        this.setSmoothParam('filter:wind', this.loops.wind.filter.gain, shelfDb, 0.65, 0.15);
      }
      if (this.loops.wind.hallLpf) {
        const windLpfHz = lerp(14000, 520, hallMix);
        this.setSmoothParam('lpf:wind', this.loops.wind.hallLpf.frequency, windLpfHz, 0.35, 60);
      }
    }

    // Sparse living mountain ecology layer (soft birdcall / distant temple wooden-fish / canyon pine swell / summit bell echo)
    this._tickMountainEcology({ elapsedSec, altitudeM, hallMix, currentP });
  }

  updateEpilogueMix(frac) {
    this.lastEpilogueFrac = frac;
    if (!this.ctx || !this.soundOn) return;
    if (frac > 0.02) {
      // Preserve Golden Summit climax (act4) when entering Epilogue from Act 4; otherwise rest gently on act23
      const preferSummit = this.currentProgress >= 0.76 && (!!this.loops.act4 || !!this.buffers.act4);
      const epiKey = preferSummit ? 'act4' : 'act23';
      if (this.sceneMode !== 'epilogue' || this.targetMusicKey !== epiKey) {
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
      if (preferSummit && this.loops.act4) {
        this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, epiVol, 0.55, 0.003);
        if (this.loops.act1) (frac >= 0.5 ? this.stopLoop('act1', 0.7) : this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, EPS_FLOOR, 0.50, 0.002));
        if (this.loops.act23) (frac >= 0.5 ? this.stopLoop('act23', 0.7) : this.setSmoothParam('loop:act23', this.loops.act23.gain.gain, EPS_FLOOR, 0.55, 0.002));
        if (this.loops.act3) (frac >= 0.5 ? this.stopLoop('act3', 0.7) : this.setSmoothParam('loop:act3', this.loops.act3.gain.gain, EPS_FLOOR, 0.55, 0.002));
      } else if (this.loops.act23) {
        this.setSmoothParam('loop:act23', this.loops.act23.gain.gain, epiVol, 0.55, 0.003);
        if (this.loops.act1) (frac >= 0.5 ? this.stopLoop('act1', 0.7) : this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, EPS_FLOOR, 0.50, 0.002));
        if (this.loops.act3) (frac >= 0.5 ? this.stopLoop('act3', 0.7) : this.setSmoothParam('loop:act3', this.loops.act3.gain.gain, EPS_FLOOR, 0.55, 0.002));
        if (this.loops.act4) (frac >= 0.5 ? this.stopLoop('act4', 0.7) : this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, EPS_FLOOR, 0.55, 0.002));
      } else if (this.loops.act3) {
        this.setSmoothParam('loop:act3', this.loops.act3.gain.gain, epiVol * 0.92, 0.55, 0.003);
        if (this.loops.act1) this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, EPS_FLOOR, 0.50, 0.002);
        if (this.loops.act4) this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, EPS_FLOOR, 0.55, 0.002);
      } else if (this.loops.act1) {
        this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, epiVol * 0.88, 0.55, 0.003);
        if (this.loops.act4) this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, EPS_FLOOR, 0.55, 0.002);
      } else if (this.loops.act4) {
        this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, epiVol * 0.85, 0.55, 0.003);
      }
      if (this.loops.wind) (frac >= 0.5 ? this.stopLoop('wind', 0.65) : this.setSmoothParam('loop:wind', this.loops.wind.gain.gain, EPS_FLOOR, 0.45, 0.002));
      if (this.loops.stream) (frac >= 0.5 ? this.stopLoop('stream', 0.65) : this.setSmoothParam('loop:stream', this.loops.stream.gain.gain, EPS_FLOOR, 0.45, 0.002));
    } else if (this.sceneMode === 'epilogue') {
      this.sceneMode = 'scene3d';
    }
  }

  /* ==========================================================================
     HIGH-CRAFT SPATIAL SFX & FOLEY CUES (STRICTLY MUTABLE & VARIED)
     ========================================================================== */

  playSampleOneShot(key, { gain = 0.45, rate = 1.0, rateJitter = 0.015, gainJitter = 0.06, pan = 0, duckDb = 0 } = {}) {
    if (!this.ctx || !this.soundOn) return;
    const playWithBuffer = (buf) => {
      if (!buf || !this.ctx || !this.soundOn) return;
      try {
        const ctx = this.ctx;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const jitterR = 1 + (Math.random() * 2 - 1) * rateJitter;
        const jitterG = 1 + (Math.random() * 2 - 1) * gainJitter;
        src.playbackRate.setValueAtTime(clamp(rate * jitterR, 0.65, 1.55), ctx.currentTime);

        const g = ctx.createGain();
        g.gain.setValueAtTime(clamp(gain * jitterG, 0.01, 1.0), ctx.currentTime);

        const panner = this.createPanner(pan);
        src.connect(g);
        g.connect(panner);
        panner.connect(this.sfxBus);

        if (duckDb < -0.5) {
          this.duckMusic(duckDb, 0.16, 0.60);
        }

        this.activeOneShotCount += 1;
        src.onended = () => {
          this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
          try { src.disconnect(); } catch (_) {}
          try { g.disconnect(); } catch (_) {}
          try { panner.disconnect(); } catch (_) {}
        };
        src.start(0);
      } catch (_) {}
    };

    if (this.buffers[key]) {
      playWithBuffer(this.buffers[key]);
    } else {
      this.loadBuffer(key).then((buf) => { if (buf) playWithBuffer(buf); });
    }
  }

  /**
   * 1. Grand Ming Yongle Bronze Temple Bell (9.5s C3 open-fifth hum + slow azimuthal beat)
   *    Quantized to C/Am/Dm pentatonic harmonic intervals so legacy callers never detune.
   */
  playTempleBell({ gain = 0.56, rate = PENTATONIC_RATES.BELL_C3, pan = 0, duckDb = -3.2 } = {}) {
    const safeRate = quantizePentatonicRate(rate, BELL_ALLOWED_RATES);
    this.playSampleOneShot('bell', {
      gain,
      rate: safeRate,
      rateJitter: 0.002,
      gainJitter: 0.05,
      pan,
      duckDb
    });
  }

  /**
   * 2. Delicate Daoist Bronze Qing (G4/D5 open fifth, crisp restrained gallery shimmer)
   *    Quantized to C/Am/Dm pentatonic harmonic intervals so legacy callers never detune.
   */
  playDaoistQing({ gain = 0.30, rate = PENTATONIC_RATES.QING_G4, pan = 0 } = {}) {
    const safeRate = quantizePentatonicRate(rate, QING_ALLOWED_RATES);
    this.playSampleOneShot('qing', {
      gain,
      rate: safeRate,
      rateJitter: 0.002,
      gainJitter: 0.08,
      pan,
      duckDb: 0
    });
  }

  /**
   * 3. Aged Nanmu Mortise-and-Tenon Wood Foley (Twelve-Beams inspection & explode/lock)
   */
  playWoodMortise({ exploded = false, gain = 0.48, pan = 0 } = {}) {
    this.playSampleOneShot('wood', {
      gain,
      rate: exploded ? 1.08 : 0.94,
      rateJitter: 0.035,
      gainJitter: 0.07,
      pan,
      duckDb: 0
    });
  }

  /**
   * 4. Shoushan Stone Seal Stamp onto Xuan Paper (Postcard seal + Taiji commit)
   */
  playSealStamp({ gain = 0.54, pan = 0 } = {}) {
    this.playSampleOneShot('seal', {
      gain,
      rate: 1.0,
      rateJitter: 0.025,
      gainJitter: 0.05,
      pan,
      duckDb: -2.0
    });
  }

  /**
   * 5. Handmade Xuan Paper Flip Foley (Dual-sided postcard turn)
   */
  playPaperFlip({ gain = 0.44, pan = 0 } = {}) {
    this.playSampleOneShot('paper', {
      gain,
      rate: 1.0,
      rateJitter: 0.045,
      gainJitter: 0.07,
      pan,
      duckDb: 0
    });
  }

  /**
   * 5B. Golden Summit 1.2s Gather-Qi Bronze Qing Swell & Cinnabar Seal Release Ritual
   *     (金顶长按聚气 · 铜罄余韵渐涨 + 聚雾山风 + 松手朱砂落纸印响)
   *     - Locked strictly to Act 4 D-minor pentatonic (D4/A4/D5 + bronze singing-bowl partial)
   *     - Graceful fade-out on cancel; layered stone seal + Xuan paper + qing + bell bloom on commit
   */
  startSealCharge() {
    this.releaseSealCharge({ completed: false, immediate: true });
    if (!this.ctx || !this.soundOn || !this.sfxBus) return false;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      this.ensureTactileFoley();

      // Feather-soft wooden mallet kiss on bronze qing rim at touch-down
      this.playDaoistQing({ gain: 0.09, rate: PENTATONIC_RATES.QING_G4, pan: -0.05 });

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(EPS_FLOOR, now);
      masterGain.gain.linearRampToValueAtTime(0.016, now + 0.08);

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.Q.setValueAtTime(1.1, now);
      lpf.frequency.setValueAtTime(460, now);

      // Gentle singing-bowl tremolo LFO (2.2 Hz -> 5.2 Hz as qi intensifies)
      const bowlAmp = ctx.createGain();
      bowlAmp.gain.setValueAtTime(0.84, now);
      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(2.2, now);
      lfoDepth.gain.setValueAtTime(0.14, now);
      lfo.connect(lfoDepth);
      lfoDepth.connect(bowlAmp.gain);

      // 4 Dm-pentatonic bronze qing bowl partials (D4, A4, D5, luminous bronze overtone ~1486Hz)
      const partialSpecs = [
        [293.66, 0.44, 'sine'],
        [440.00, 0.24, 'sine'],
        [587.33, 0.22, 'sine'],
        [1486.0, 0.10, 'sine']
      ];
      const oscNodes = [];
      const gainNodes = [];
      for (const [hz, amp, type] of partialSpecs) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(hz, now);
        g.gain.setValueAtTime(amp, now);
        osc.connect(g);
        g.connect(bowlAmp);
        osc.start(now);
        oscNodes.push(osc);
        gainNodes.push(g);
      }

      // Subtle converging summit cloud-mist breath (bandpass pink noise rising with charge)
      let windSrc = null;
      let windBp = null;
      let windGain = null;
      const noiseBuf = this._getPinkNoiseBuffer();
      if (noiseBuf) {
        windSrc = ctx.createBufferSource();
        windSrc.buffer = noiseBuf;
        windSrc.loop = true;
        windBp = ctx.createBiquadFilter();
        windBp.type = 'bandpass';
        windBp.frequency.setValueAtTime(300, now);
        windBp.Q.setValueAtTime(1.55, now);
        windGain = ctx.createGain();
        windGain.gain.setValueAtTime(0.01, now);
        windSrc.connect(windBp);
        windBp.connect(windGain);
        windGain.connect(masterGain);
        windSrc.start(now, Math.random() * 0.6);
      }

      bowlAmp.connect(lpf);
      lpf.connect(masterGain);
      masterGain.connect(this.sfxBus);
      lfo.start(now);

      // Gently hush summit music bed while qi gathers
      if (this.musicDuckBus) {
        try {
          const mg = this.musicDuckBus.gain;
          mg.cancelScheduledValues(now);
          mg.setTargetAtTime(0.70, now, 0.20);
        } catch (_) {}
      }

      this._sealCharge = {
        masterGain,
        lpf,
        bowlAmp,
        lfo,
        lfoDepth,
        oscNodes,
        gainNodes,
        windSrc,
        windBp,
        windGain,
        midShimmerPlayed: false,
        peakShimmerPlayed: false,
        lastUpdateMs: 0,
        cleanupTimer: 0
      };
      this.sealChargeActive = true;
      return true;
    } catch (_) {
      this._sealCharge = null;
      this.sealChargeActive = false;
      return false;
    }
  }

  updateSealCharge(progress = 0) {
    const ch = this._sealCharge;
    if (!ch || !this.ctx || !this.soundOn) return;
    const u = clamp(Number(progress) || 0, 0, 1);
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (u < 0.995 && (nowMs - ch.lastUpdateMs) < 28) return;
    ch.lastUpdateMs = nowMs;

    try {
      const now = this.ctx.currentTime;
      const curve = Math.pow(u, 1.32);
      const targetGain = 0.016 + curve * 0.155;
      const targetLpf = 460 + Math.pow(u, 1.18) * 2180;
      const targetLfoHz = 2.2 + u * 3.1;

      ch.masterGain.gain.setTargetAtTime(targetGain, now, 0.055);
      ch.lpf.frequency.setTargetAtTime(targetLpf, now, 0.06);
      ch.lfo.frequency.setTargetAtTime(targetLfoHz, now, 0.07);
      // Subtle acoustic tension lift on upper bronze partial (+0 -> +9 cents)
      if (ch.oscNodes[3]) {
        ch.oscNodes[3].frequency.setTargetAtTime(1486.0 * (1 + u * 0.0052), now, 0.06);
      }
      if (ch.windBp && ch.windGain) {
        ch.windBp.frequency.setTargetAtTime(300 + u * 720, now, 0.06);
        ch.windGain.gain.setTargetAtTime(0.012 + curve * 0.095, now, 0.06);
      }

      // Mid-charge harmonic bloom (~56%) & full-charge crystalline chime cue (100%)
      if (!ch.midShimmerPlayed && u >= 0.56) {
        ch.midShimmerPlayed = true;
        this.playDaoistQing({ gain: 0.13, rate: PENTATONIC_RATES.QING_A4, pan: 0.12 });
      }
      if (!ch.peakShimmerPlayed && u >= 0.995) {
        ch.peakShimmerPlayed = true;
        this.playDaoistQing({ gain: 0.20, rate: PENTATONIC_RATES.QING_C5, pan: -0.06 });
      }
    } catch (_) {}
  }

  releaseSealCharge({ completed = false, immediate = false } = {}) {
    const ch = this._sealCharge;
    this._sealCharge = null;
    this.sealChargeActive = false;

    if (ch && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        const fadeSec = immediate ? 0.03 : (completed ? 0.24 : 0.36);
        ch.masterGain.gain.cancelScheduledValues(now);
        ch.masterGain.gain.setTargetAtTime(EPS_FLOOR, now, Math.max(0.015, fadeSec * 0.34));
        if (ch.windGain) {
          ch.windGain.gain.cancelScheduledValues(now);
          ch.windGain.gain.setTargetAtTime(EPS_FLOOR, now, Math.max(0.015, fadeSec * 0.28));
        }
        const teardown = () => {
          for (const o of ch.oscNodes) {
            try { o.stop(); } catch (_) {}
            try { o.disconnect(); } catch (_) {}
          }
          for (const g of ch.gainNodes) { try { g.disconnect(); } catch (_) {} }
          try { ch.lfo.stop(); } catch (_) {}
          try { ch.lfo.disconnect(); } catch (_) {}
          try { ch.lfoDepth.disconnect(); } catch (_) {}
          try { ch.bowlAmp.disconnect(); } catch (_) {}
          try { ch.lpf.disconnect(); } catch (_) {}
          try { ch.masterGain.disconnect(); } catch (_) {}
          if (ch.windSrc) { try { ch.windSrc.stop(); } catch (_) {} try { ch.windSrc.disconnect(); } catch (_) {} }
          if (ch.windBp) { try { ch.windBp.disconnect(); } catch (_) {} }
          if (ch.windGain) { try { ch.windGain.disconnect(); } catch (_) {} }
        };
        if (immediate) teardown();
        else setTimeout(teardown, Math.round((fadeSec + 0.14) * 1000));
      } catch (_) {}
    }

    // Restore music duck smoothly unless a new seal/bell duck overrides right below
    if (this.ctx && this.musicDuckBus && !completed) {
      try {
        const now = this.ctx.currentTime;
        this.musicDuckBus.gain.cancelScheduledValues(now);
        this.musicDuckBus.gain.setTargetAtTime(1.0, now, 0.22);
      } catch (_) {}
    }

    if (completed && this.ctx && this.soundOn) {
      // Ceremonial Release Cadence: Shoushan Stone Seal Stamp -> Xuan Paper Bloom -> Resonant Qing + Summit Bell
      this.playSealStamp({ gain: 0.62, pan: 0 });
      this.playPaperFlip({ gain: 0.30, pan: 0.06 });
      setTimeout(() => {
        if (!this.ctx || !this.soundOn) return;
        this.playDaoistQing({ gain: 0.34, rate: PENTATONIC_RATES.QING_C5, pan: -0.08 });
        this.playTempleBell({ gain: 0.46, rate: PENTATONIC_RATES.BELL_D3, pan: 0.05, duckDb: -2.6 });
      }, 68);
    }
  }

  /**
   * 6. Upgraded Spatial Water-Drop & Guqin Silk-String Harmonic (水镜抚琴)
   *    - Harmonically locked to active act (C-pentatonic in Acts 1-3, Dm-pentatonic in Act 4)
   *    - Filtered liquid bubble cavity + 3-partial damped guqin harmonic (zero plastic triangle beep!)
   *    - Spatialized by 3D ripple position, humanized pitch/gain, polyphony-capped (<= 5 voices)
   */
  playWaterDropChime(wx = 0, wz = 0, camera = null) {
    if (!this.ctx || !this.soundOn) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastWaterDropTs < WATER_DROP_COOLDOWN_MS) return;
    if (this.activeWaterVoices >= MAX_WATER_VOICES) return;
    this.lastWaterDropTs = nowMs;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const scale = this.currentProgress >= 0.75 ? SCALE_D_MINOR_PENT_HZ : SCALE_C_PENTATONIC_HZ;
      const rawIdx = Math.abs(Math.floor((wx * 1.15 + wz * 0.65))) % scale.length;
      let idx = rawIdx;
      if (rawIdx === this.lastWaterNoteIdx || rawIdx === this.lastWaterHashIdx) {
        const step = Math.random() < 0.62 ? 1 : 2;
        idx = ((this.lastWaterNoteIdx >= 0 ? this.lastWaterNoteIdx : rawIdx) + step) % scale.length;
      }
      this.lastWaterHashIdx = rawIdx;
      this.lastWaterNoteIdx = idx;
      // Subtle +/- 5 cents organic tuning variation + velocity humanization
      const centFactor = Math.pow(2, ((Math.random() * 2 - 1) * 5) / 1200);
      const baseHz = scale[idx] * centFactor;
      const vel = 0.86 + Math.random() * 0.24;
      const pan = camera
        ? this.computePanFrom3D(wx, wz, camera)
        : clamp(wx * 0.09, -0.62, 0.62);

      const voiceBus = ctx.createGain();
      voiceBus.gain.setValueAtTime(vel, now);
      const panner = this.createPanner(pan);
      voiceBus.connect(panner);
      panner.connect(this.sfxBus);

      // A. Organic water-droplet bubble cavity (resonant bandpass-shaped pitch rise)
      const dropOsc = ctx.createOscillator();
      const dropBp = ctx.createBiquadFilter();
      const dropGain = ctx.createGain();
      dropOsc.type = 'sine';
      dropOsc.frequency.setValueAtTime(baseHz * 0.78, now);
      dropOsc.frequency.exponentialRampToValueAtTime(baseHz * 1.18, now + 0.036);
      dropBp.type = 'bandpass';
      dropBp.frequency.setValueAtTime(baseHz * 1.05, now);
      dropBp.Q.setValueAtTime(2.6, now);
      dropGain.gain.setValueAtTime(EPS_FLOOR, now);
      dropGain.gain.exponentialRampToValueAtTime(0.085, now + 0.006);
      dropGain.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + 0.11);
      dropOsc.connect(dropBp);
      dropBp.connect(dropGain);
      dropGain.connect(voiceBus);
      dropOsc.start(now);
      dropOsc.stop(now + 0.13);

      // B. Silk-string Guqin harmonic (泛音: 3 damped partials through warm dynamic LPF)
      const stringLPF = ctx.createBiquadFilter();
      stringLPF.type = 'lowpass';
      stringLPF.frequency.setValueAtTime(Math.min(4800, baseHz * 4.5), now + 0.012);
      stringLPF.frequency.exponentialRampToValueAtTime(Math.max(680, baseHz * 1.35), now + 1.45);
      stringLPF.Q.setValueAtTime(0.7, now + 0.012);
      stringLPF.connect(voiceBus);

      const partials = [
        [1.000, 0.058, 1.75], // Fundamental silk bloom
        [2.001, 0.022, 0.92], // Octave harmonic overtone
        [3.004, 0.008, 0.36]  // Subtle plucked silk sheen
      ];
      let longestOsc = null;
      const oscNodes = [dropOsc];
      const auxNodes = [dropBp, dropGain];
      for (const [mult, amp, decaySec] of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseHz * mult, now + 0.012);
        g.gain.setValueAtTime(EPS_FLOOR, now + 0.012);
        g.gain.exponentialRampToValueAtTime(amp, now + 0.032);
        g.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + 0.032 + decaySec);
        osc.connect(g);
        g.connect(stringLPF);
        osc.start(now + 0.012);
        osc.stop(now + 0.06 + decaySec);
        oscNodes.push(osc);
        auxNodes.push(g);
        if (!longestOsc) longestOsc = osc; // First partial is longest (1.75s)
      }

      this.activeWaterVoices += 1;
      if (longestOsc) {
        longestOsc.onended = () => {
          this.activeWaterVoices = Math.max(0, this.activeWaterVoices - 1);
          for (const o of oscNodes) { try { o.disconnect(); } catch (_) {} }
          for (const n of auxNodes) { try { n.disconnect(); } catch (_) {} }
          try { stringLPF.disconnect(); } catch (_) {}
          try { voiceBus.disconnect(); } catch (_) {}
          try { panner.disconnect(); } catch (_) {}
        };
      }
    } catch (_) {}
  }

  /**
   * Lazy cached Paul Kellet 7-pole pink-noise AudioBuffer (0 extra download bytes!) for spatial wind/silk SFX.
   */
  _getPinkNoiseBuffer() {
    if (!this.ctx) return null;
    if (this._pinkNoiseBuffer && this._pinkNoiseBuffer.sampleRate === this.ctx.sampleRate) {
      return this._pinkNoiseBuffer;
    }
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 1.8);
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const rng = createRng(16122026);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = rng() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
      b6 = white * 0.115926;
    }
    this._pinkNoiseBuffer = buf;
    return buf;
  }

  /**
   * 7. Zero-byte Synthesized Silk-Sleeve / Feishu Wing-Glide Air Whoosh (御风掠云)
   *    Accepts either (pan, intensity) or ({ pan, intensity }).
   */
  playSilkWindSwish(pan = 0, intensity = 0.65) {
    if (typeof pan === 'object' && pan !== null) {
      intensity = pan.intensity ?? 0.65;
      pan = pan.pan ?? 0;
    }
    if (!this.ctx || !this.soundOn) return;
    const noiseBuf = this._getPinkNoiseBuffer();
    if (!noiseBuf) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const lvl = clamp(Number(intensity) || 0.65, 0.1, 1.0);
      const startPan = clamp(Number(pan) || 0, -0.75, 0.75);
      const dur = lerp(0.58, 0.96, lvl);

      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const offset = Math.random() * Math.max(0.1, noiseBuf.duration - dur);

      const bpMain = ctx.createBiquadFilter();
      bpMain.type = 'bandpass';
      bpMain.Q.setValueAtTime(1.65, now);
      bpMain.frequency.setValueAtTime(lerp(340, 480, lvl), now);
      bpMain.frequency.exponentialRampToValueAtTime(lerp(1150, 1780, lvl), now + dur * 0.36);
      bpMain.frequency.exponentialRampToValueAtTime(420, now + dur);

      const bpAir = ctx.createBiquadFilter();
      bpAir.type = 'bandpass';
      bpAir.Q.setValueAtTime(2.3, now);
      bpAir.frequency.setValueAtTime(1100, now);
      bpAir.frequency.exponentialRampToValueAtTime(lerp(2400, 3600, lvl), now + dur * 0.32);
      bpAir.frequency.exponentialRampToValueAtTime(1350, now + dur);

      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.32, now);

      const envGain = ctx.createGain();
      const peakGain = 0.26 * lvl;
      envGain.gain.setValueAtTime(EPS_FLOOR, now);
      envGain.gain.exponentialRampToValueAtTime(peakGain, now + dur * 0.28);
      envGain.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + dur);

      const panner = this.createPanner(startPan);
      if (panner && panner.pan) {
        const endPan = clamp(startPan + (startPan <= 0 ? 0.22 : -0.22), -0.78, 0.78);
        panner.pan.linearRampToValueAtTime(endPan, now + dur);
      }

      src.connect(bpMain);
      src.connect(bpAir);
      bpMain.connect(envGain);
      bpAir.connect(airGain);
      airGain.connect(envGain);
      envGain.connect(panner);
      panner.connect(this.sfxBus);

      this.activeOneShotCount += 1;
      src.onended = () => {
        this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
        try { src.disconnect(); } catch (_) {}
        try { bpMain.disconnect(); } catch (_) {}
        try { bpAir.disconnect(); } catch (_) {}
        try { airGain.disconnect(); } catch (_) {}
        try { envGain.disconnect(); } catch (_) {}
        try { panner.disconnect(); } catch (_) {}
      };
      src.start(now, offset, dur + 0.04);
    } catch (_) {}
  }

  /**
   * 8. Zero-byte Synthesized Celestial Xuanwu Sub-Harmonic Breath (玄武云穹低频共鸣)
   *    Accepts either (intensity) or ({ pan, intensity }).
   */
  playCelestialSubBreath(intensity = 0.72) {
    let pan = 0;
    if (typeof intensity === 'object' && intensity !== null) {
      pan = intensity.pan ?? 0;
      intensity = intensity.intensity ?? 0.72;
    }
    if (!this.ctx || !this.soundOn) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const lvl = clamp(Number(intensity) || 0.72, 0.1, 1.0);
      const dur = 3.4;

      const masterEnv = ctx.createGain();
      const peakGain = 0.21 * lvl;
      masterEnv.gain.setValueAtTime(EPS_FLOOR, now);
      masterEnv.gain.exponentialRampToValueAtTime(peakGain, now + 1.15);
      masterEnv.gain.linearRampToValueAtTime(peakGain * 0.82, now + 1.95);
      masterEnv.gain.setValueAtTime(peakGain * 0.82, now + 1.95);
      masterEnv.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + dur);

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.Q.setValueAtTime(0.85, now);
      lpf.frequency.setValueAtTime(190, now);
      lpf.frequency.exponentialRampToValueAtTime(360, now + 1.25);
      lpf.frequency.exponentialRampToValueAtTime(140, now + dur);

      const panner = this.createPanner(clamp(Number(pan) || 0, -0.5, 0.5));
      lpf.connect(masterEnv);
      masterEnv.connect(panner);
      panner.connect(this.sfxBus);

      // Dynamically lock open-fifth sub-harmonic to active act key:
      // Act 4 (Water Lily in D minor) -> D2 (73.416 Hz) + A2 (110.000 Hz) [zero C2 vs D2 clash!]
      // Acts 1-3 (C / Am)             -> C2 (65.406 Hz) + G2 (97.999 Hz)
      const isAct4Dm = this.targetMusicKey === 'act4' || this.currentProgress >= 0.72;
      const rootHz = isAct4Dm ? 73.416 : 65.406;
      const fifthHz = isAct4Dm ? 110.000 : 97.999;

      const oscRoot = ctx.createOscillator();
      const gRoot = ctx.createGain();
      oscRoot.type = 'sine';
      oscRoot.frequency.setValueAtTime(rootHz, now);
      gRoot.gain.setValueAtTime(0.64, now);
      oscRoot.connect(gRoot);
      gRoot.connect(lpf);

      const oscFifth = ctx.createOscillator();
      const gFifth = ctx.createGain();
      oscFifth.type = 'sine';
      oscFifth.frequency.setValueAtTime(fifthHz, now);
      gFifth.gain.setValueAtTime(0.36, now);
      oscFifth.connect(gFifth);
      gFifth.connect(lpf);

      // Subtle low cloud-wind breath undertone
      let windSrc = null;
      let windGain = null;
      const noiseBuf = this._getPinkNoiseBuffer();
      if (noiseBuf) {
        windSrc = ctx.createBufferSource();
        windSrc.buffer = noiseBuf;
        windSrc.loop = true;
        windGain = ctx.createGain();
        windGain.gain.setValueAtTime(0.24, now);
        windSrc.connect(windGain);
        windGain.connect(lpf);
        windSrc.start(now, 0, dur + 0.08);
      }

      if (lvl >= 0.5) {
        this.duckMusic(-1.8, 0.35, 1.35);
      }

      this.activeOneShotCount += 1;
      oscRoot.onended = () => {
        this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
        try { oscRoot.disconnect(); } catch (_) {}
        try { oscFifth.disconnect(); } catch (_) {}
        try { gRoot.disconnect(); } catch (_) {}
        try { gFifth.disconnect(); } catch (_) {}
        if (windSrc) { try { windSrc.disconnect(); } catch (_) {} }
        if (windGain) { try { windGain.disconnect(); } catch (_) {} }
        try { lpf.disconnect(); } catch (_) {}
        try { masterEnv.disconnect(); } catch (_) {}
        try { panner.disconnect(); } catch (_) {}
      };
      oscRoot.start(now);
      oscFifth.start(now);
      oscRoot.stop(now + dur + 0.08);
      oscFifth.stop(now + dur + 0.08);
    } catch (_) {}
  }

  /**
   * 9. Zero-byte Physical-Modeled Nanyan Flying Squirrel Trill / Chirp (南岩小飞鼠清啼)
   *    Accepts either ({ pan, intensity, variant }) or positional (pan, intensity).
   */
  playFeishuChirp(panOrOpts = {}, intensityArg = 0.65, variantArg = 0) {
    if (!this.ctx || !this.soundOn) return;
    let pan = -0.25, intensity = 0.65, variant = 0;
    if (typeof panOrOpts === 'object' && panOrOpts !== null) {
      pan = panOrOpts.pan ?? -0.25;
      intensity = panOrOpts.intensity ?? panOrOpts.gain ?? 0.65;
      variant = panOrOpts.variant ?? 0;
    } else {
      pan = Number.isFinite(Number(panOrOpts)) ? Number(panOrOpts) : -0.25;
      intensity = Number.isFinite(Number(intensityArg)) ? Number(intensityArg) : 0.65;
      variant = variantArg || 0;
    }
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const lvl = clamp(Number(intensity) || 0.65, 0.15, 1.0);
      const panner = this.createPanner(clamp(Number(pan) || 0, -0.72, 0.72));
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3200, now);
      bp.Q.setValueAtTime(2.2, now);
      bp.connect(panner);
      panner.connect(this.sfxBus);

      const chirps = variant % 2 === 0
        ? [[0.0, 0.085, 2350, 3650, 2900], [0.115, 0.095, 2650, 3980, 3250]]
        : [[0.0, 0.110, 2550, 3820, 2750]];

      let lastOsc = null;
      const allNodes = [];
      for (const [t0, d, f0, fPeak, f1] of chirps) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f0, now + t0);
        osc.frequency.exponentialRampToValueAtTime(fPeak, now + t0 + d * 0.42);
        osc.frequency.exponentialRampToValueAtTime(f1, now + t0 + d);
        g.gain.setValueAtTime(EPS_FLOOR, now + t0);
        g.gain.exponentialRampToValueAtTime(0.055 * lvl, now + t0 + d * 0.25);
        g.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + t0 + d);
        osc.connect(g);
        g.connect(bp);
        osc.start(now + t0);
        osc.stop(now + t0 + d + 0.02);
        allNodes.push(osc, g);
        lastOsc = osc;
      }
      this.activeOneShotCount += 1;
      if (lastOsc) {
        lastOsc.onended = () => {
          this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
          for (const n of allNodes) { try { n.disconnect(); } catch (_) {} }
          try { bp.disconnect(); } catch (_) {}
          try { panner.disconnect(); } catch (_) {}
        };
      }
    } catch (_) {}
  }

  /**
   * 10. Zero-byte Distant 1612m Auspicious Crane Call (金顶瑞鹤 · 鹤唳九霄)
   *     Accepts either ({ pan, intensity }) or positional (pan, intensity).
   *     Uses strict W3C AudioParam ramp sequence (linear -> value anchor -> exponential decay).
   */
  playCraneCall(panOrOpts = {}, intensityArg = 0.55) {
    if (!this.ctx || !this.soundOn) return;
    let pan = 0.0, intensity = 0.55;
    if (typeof panOrOpts === 'object' && panOrOpts !== null) {
      pan = panOrOpts.pan ?? 0.0;
      intensity = panOrOpts.intensity ?? panOrOpts.gain ?? 0.55;
    } else {
      pan = Number.isFinite(Number(panOrOpts)) ? Number(panOrOpts) : 0.0;
      intensity = Number.isFinite(Number(intensityArg)) ? Number(intensityArg) : 0.55;
    }
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const lvl = clamp(Number(intensity) || 0.55, 0.15, 1.0);
      const dur = 1.15;

      const panner = this.createPanner(clamp(Number(pan) || 0, -0.75, 0.75));
      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(1450, now);
      formant.Q.setValueAtTime(3.4, now);
      const env = ctx.createGain();
      env.gain.setValueAtTime(EPS_FLOOR, now);
      env.gain.exponentialRampToValueAtTime(0.062 * lvl, now + 0.16);
      env.gain.linearRampToValueAtTime(0.044 * lvl, now + 0.42);
      env.gain.setValueAtTime(0.044 * lvl, now + 0.42);
      env.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + dur);

      formant.connect(env);
      env.connect(panner);
      panner.connect(this.sfxBus);

      // Locked to D-minor pentatonic (A5 = 880 -> D6 = 1174.66 -> C6 = 1046.5 Hz)
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(880.0, now);
      osc1.frequency.exponentialRampToValueAtTime(1174.66, now + 0.26);
      osc1.frequency.exponentialRampToValueAtTime(1046.5, now + dur);

      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      vib.frequency.setValueAtTime(6.2, now);
      vibG.gain.setValueAtTime(18.0, now);
      vib.connect(vibG);
      vibG.connect(osc1.frequency);

      osc1.connect(formant);
      this.activeOneShotCount += 1;
      osc1.onended = () => {
        this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
        try { osc1.disconnect(); } catch (_) {}
        try { vib.disconnect(); } catch (_) {}
        try { vibG.disconnect(); } catch (_) {}
        try { formant.disconnect(); } catch (_) {}
        try { env.disconnect(); } catch (_) {}
        try { panner.disconnect(); } catch (_) {}
      };
      osc1.start(now);
      vib.start(now);
      osc1.stop(now + dur + 0.04);
      vib.stop(now + dur + 0.04);
    } catch (_) {}
  }

  /**
   * 11. Zero-byte Warm Sandalwood Incense Ember Crackle & Soft Bronze Hum (紫霄宝鼎燃香)
   *     Accepts either ({ pan, intensity }) or positional (pan, intensity).
   */
  playIncenseCrackle(panOrOpts = {}, intensityArg = 0.65) {
    if (!this.ctx || !this.soundOn) return;
    let pan = 0.0, intensity = 0.65;
    if (typeof panOrOpts === 'object' && panOrOpts !== null) {
      pan = panOrOpts.pan ?? 0.0;
      intensity = panOrOpts.intensity ?? panOrOpts.gain ?? 0.65;
    } else {
      pan = Number.isFinite(Number(panOrOpts)) ? Number(panOrOpts) : 0.0;
      intensity = Number.isFinite(Number(intensityArg)) ? Number(intensityArg) : 0.65;
    }
    const noiseBuf = this._getPinkNoiseBuffer();
    if (!noiseBuf) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const lvl = clamp(Number(intensity) || 0.65, 0.15, 1.0);
      const dur = 0.82;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2600, now);
      hp.Q.setValueAtTime(1.8, now);
      const env = ctx.createGain();
      env.gain.setValueAtTime(EPS_FLOOR, now);
      env.gain.exponentialRampToValueAtTime(0.08 * lvl, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.03 * lvl, now + 0.35);
      env.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + dur);
      const panner = this.createPanner(clamp(Number(pan) || 0, -0.65, 0.65));
      src.connect(hp);
      hp.connect(env);
      env.connect(panner);
      panner.connect(this.sfxBus);
      this.activeOneShotCount += 1;
      src.onended = () => {
        this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
        try { src.disconnect(); } catch (_) {}
        try { hp.disconnect(); } catch (_) {}
        try { env.disconnect(); } catch (_) {}
        try { panner.disconnect(); } catch (_) {}
      };
      src.start(now, Math.random() * 0.6, dur + 0.03);
    } catch (_) {}
  }

  /* ==========================================================================
     WUDANG SIGNATURE CLIMAX CUES (Guqin Harmonics + Bamboo Xiao)
     & SPARSE ALTITUDE-AWARE LIVING MOUNTAIN ECOLOGY LAYER
     ========================================================================== */

  /**
   * Physically-modeled silk-string Guqin open harmonic (`古琴泛音`):
   * Soft nail/silk transient + 3 warm detuned harmonic partials blooming into mountain reverb.
   */
  _playGuqinHarmonicNote(freqHz, { delaySec = 0, gain = 0.14, pan = 0, dur = 3.2 } = {}) {
    if (!this.ctx || !this.soundOn || !this.sfxBus) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + Math.max(0, delaySec);
      const out = ctx.createGain();
      out.gain.setValueAtTime(1.0, t0);
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(Math.min(4800, freqHz * 4.5), t0);
      lpf.frequency.exponentialRampToValueAtTime(Math.max(680, freqHz * 1.45), t0 + dur * 0.85);
      lpf.Q.setValueAtTime(0.9, t0);
      const panner = this.createPanner(clamp(pan, -0.68, 0.68));
      out.connect(lpf);
      lpf.connect(panner);
      panner.connect(this.sfxBus);

      const partials = [
        [1.0, 1.00, dur],
        [2.0012, 0.28, dur * 0.62],
        [3.0028, 0.08, dur * 0.36]
      ];
      let lastOsc = null;
      const nodes = [out, lpf, panner];
      for (const [mul, amp, pdur] of partials) {
        const osc = ctx.createOscillator();
        const eg = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqHz * mul, t0);
        eg.gain.setValueAtTime(EPS_FLOOR, t0);
        eg.gain.linearRampToValueAtTime(gain * amp, t0 + 0.012);
        eg.gain.exponentialRampToValueAtTime(Math.max(EPS_FLOOR, gain * amp * 0.34), t0 + pdur * 0.28);
        eg.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + pdur);
        osc.connect(eg);
        eg.connect(out);
        osc.start(t0);
        osc.stop(t0 + pdur + 0.04);
        nodes.push(osc, eg);
        lastOsc = osc;
      }

      // Subtle silk-finger pluck breath transient
      const noiseBuf = this._getPinkNoiseBuffer();
      if (noiseBuf) {
        const ns = ctx.createBufferSource();
        ns.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(clamp(freqHz * 2.1, 900, 3600), t0);
        bp.Q.setValueAtTime(2.6, t0);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(EPS_FLOOR, t0);
        ng.gain.linearRampToValueAtTime(gain * 0.22, t0 + 0.005);
        ng.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + 0.036);
        ns.connect(bp);
        bp.connect(ng);
        ng.connect(out);
        ns.start(t0, Math.random() * 0.7, 0.045);
        nodes.push(ns, bp, ng);
      }

      if (lastOsc) {
        this.activeOneShotCount += 1;
        lastOsc.onended = () => {
          this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
          for (const n of nodes) { try { n.disconnect(); } catch (_) {} }
        };
      }
    } catch (_) {}
  }

  /**
   * Physically-modeled high-mountain Chinese Bamboo Xiao (`洞箫长吟`):
   * Breathy embouchure air-jet chiff + warm fundamental & 2nd formant + slow diaphragm vibrato
   * gliding expressively across a pentatonic phrase.
   */
  _playBambooXiaoPhrase(steps, { baseGain = 0.095, pan = -0.10 } = {}) {
    if (!this.ctx || !this.soundOn || !this.sfxBus || !Array.isArray(steps) || !steps.length) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + 0.14;
      const totalDur = steps.reduce((acc, s) => acc + s.dur, 0);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.16, t0);

      // Gentle expressive bamboo-flute vibrato blooming after initial breath attack
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(4.5, t0);
      lfoGain.gain.setValueAtTime(0.0, t0);
      lfoGain.gain.linearRampToValueAtTime(3.2, t0 + 0.9);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      const bodyLpf = ctx.createBiquadFilter();
      bodyLpf.type = 'lowpass';
      bodyLpf.frequency.setValueAtTime(1650, t0);
      bodyLpf.Q.setValueAtTime(0.7, t0);

      const env = ctx.createGain();
      env.gain.setValueAtTime(EPS_FLOOR, t0);

      const panner = this.createPanner(clamp(pan, -0.65, 0.65));
      osc1.connect(bodyLpf);
      osc2.connect(g2);
      g2.connect(bodyLpf);
      bodyLpf.connect(env);
      env.connect(panner);
      panner.connect(this.sfxBus);

      // Schedule silky legato pentatonic pitch & breath envelope contour
      let cursor = t0;
      const nodes = [osc1, osc2, g2, lfo, lfoGain, bodyLpf, env, panner];
      steps.forEach((st, idx) => {
        const f = st.hz;
        const lvl = baseGain * (st.vel || 1.0);
        if (idx === 0) {
          osc1.frequency.setValueAtTime(f * 0.975, cursor);
          osc1.frequency.exponentialRampToValueAtTime(f, cursor + 0.28);
          osc2.frequency.setValueAtTime(f * 2.0, cursor);
          env.gain.linearRampToValueAtTime(lvl, cursor + 0.42);
        } else {
          osc1.frequency.exponentialRampToValueAtTime(f, cursor + 0.16);
          osc2.frequency.exponentialRampToValueAtTime(f * 2.0, cursor + 0.16);
          env.gain.linearRampToValueAtTime(lvl, cursor + 0.22);
        }
        cursor += st.dur;
      });
      env.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + totalDur + 0.85);

      // Soft airy embouchure breath layer aligned with phrase
      const noiseBuf = this._getPinkNoiseBuffer();
      if (noiseBuf) {
        const ns = ctx.createBufferSource();
        ns.buffer = noiseBuf;
        ns.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(steps[0].hz * 1.9, t0);
        bp.Q.setValueAtTime(4.2, t0);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(EPS_FLOOR, t0);
        ng.gain.linearRampToValueAtTime(baseGain * 0.16, t0 + 0.45);
        ng.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + totalDur + 0.65);
        ns.connect(bp);
        bp.connect(ng);
        ng.connect(panner);
        ns.start(t0);
        ns.stop(t0 + totalDur + 0.9);
        nodes.push(ns, bp, ng);
      }

      this.activeOneShotCount += 1;
      osc1.onended = () => {
        this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
        for (const n of nodes) { try { n.disconnect(); } catch (_) {} }
      };
      lfo.start(t0);
      osc1.start(t0);
      osc2.start(t0);
      lfo.stop(t0 + totalDur + 0.92);
      osc1.stop(t0 + totalDur + 0.92);
      osc2.stop(t0 + totalDur + 0.92);
    } catch (_) {}
  }

  /**
   * Act 2 Signature Climax Cue（「推雾见宫 · 紫霄清韵」）:
   * Triggered when emerging through the Zixiao Archway into the open sunlit royal courtyard.
   */
  playZixiaoRevealChord() {
    if (!this.ctx || !this.soundOn) return;
    const now = this.ctx.currentTime;
    if (now - this.lastZixiaoClimaxTs < 9.0) return;
    this.lastZixiaoClimaxTs = now;

    this.playTempleBell({ gain: 0.34, rate: PENTATONIC_RATES.BELL_C3, pan: 0, duckDb: -2.0 });
    // C-major pentatonic open-harmonic Guqin sweep across the open sunlit Zixiao courtyard
    this._playGuqinHarmonicNote(523.25, { delaySec: 0.10, gain: 0.13, pan: -0.30, dur: 3.4 }); // C5
    this._playGuqinHarmonicNote(783.99, { delaySec: 0.30, gain: 0.14, pan: -0.08, dur: 3.2 }); // G5
    this._playGuqinHarmonicNote(880.00, { delaySec: 0.52, gain: 0.12, pan:  0.14, dur: 3.0 }); // A5
    this._playGuqinHarmonicNote(1174.66, { delaySec: 0.78, gain: 0.10, pan: 0.32, dur: 3.6 }); // D6
    setTimeout(() => {
      if (this.soundOn && this.sceneMode === 'scene3d') {
        this.playDaoistQing({ gain: 0.22, rate: PENTATONIC_RATES.QING_G4, pan: 0.12 });
      }
    }, 460);
  }

  /**
   * Act 4 Signature Climax Cue（「破云见金殿 · 大岳破晓」）:
   * Triggered when breaking out of the Three Heaven Gates mist onto the 1612m Golden Summit.
   */
  playSummitCloudBreakClimax() {
    if (!this.ctx || !this.soundOn) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSummitClimaxTs < 12.0) return;
    this.lastSummitClimaxTs = now;

    this.playTempleBell({ gain: 0.50, rate: PENTATONIC_RATES.BELL_G2, pan: -0.05, duckDb: -3.2 });
    setTimeout(() => {
      if (this.soundOn && this.sceneMode === 'scene3d') {
        this.playTempleBell({ gain: 0.25, rate: PENTATONIC_RATES.BELL_D3, pan: 0.18, duckDb: 0 });
      }
    }, 640);

    // D-minor pentatonic Guqin shimmer + lyrical high-mountain Bamboo Xiao ascent (100% locked to Water Lily Dm!)
    this._playGuqinHarmonicNote(587.33, { delaySec: 0.22, gain: 0.12, pan: -0.34, dur: 3.8 }); // D5
    this._playGuqinHarmonicNote(880.00, { delaySec: 0.56, gain: 0.13, pan:  0.04, dur: 3.6 }); // A5
    this._playGuqinHarmonicNote(1174.66, { delaySec: 0.94, gain: 0.11, pan: 0.34, dur: 4.0 }); // D6
    this._playBambooXiaoPhrase([
      { hz: 587.33, dur: 1.45, vel: 0.86 }, // D5
      { hz: 880.00, dur: 1.35, vel: 1.00 }, // A5
      { hz: 1046.50, dur: 1.15, vel: 0.92 }, // C6
      { hz: 1174.66, dur: 1.85, vel: 0.96 }  // D6
    ], { baseGain: 0.088, pan: -0.10 });

    setTimeout(() => {
      if (this.soundOn && this.sceneMode === 'scene3d') {
        this.playCraneCall({ pan: 0.46, intensity: 0.34 });
      }
    }, 1850);
  }

  /**
   * Soft organic mountain songbird / bamboo warbler trill (`晨林山雀`) for lower mountain bamboo mist.
   */
  _playMountainBirdCall(pan = 0.45) {
    if (!this.ctx || !this.soundOn || !this.sfxBus) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime;
      const panner = this.createPanner(clamp(pan, -0.65, 0.65));
      panner.connect(this.sfxBus);
      const notes = [
        { dt: 0.00, f0: 2920, f1: 3680, dur: 0.12, g: 0.036 },
        { dt: 0.16, f0: 3420, f1: 2740, dur: 0.16, g: 0.032 },
        { dt: 0.38, f0: 3060, f1: 3820, dur: 0.14, g: 0.028 }
      ];
      let lastOsc = null;
      const nodes = [panner];
      for (const nt of notes) {
        const osc = ctx.createOscillator();
        const eg = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(nt.f0, t0 + nt.dt);
        osc.frequency.exponentialRampToValueAtTime(nt.f1, t0 + nt.dt + nt.dur);
        eg.gain.setValueAtTime(EPS_FLOOR, t0 + nt.dt);
        eg.gain.linearRampToValueAtTime(nt.g, t0 + nt.dt + nt.dur * 0.32);
        eg.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + nt.dt + nt.dur);
        osc.connect(eg);
        eg.connect(panner);
        osc.start(t0 + nt.dt);
        osc.stop(t0 + nt.dt + nt.dur + 0.02);
        nodes.push(osc, eg);
        lastOsc = osc;
      }
      if (lastOsc) {
        this.activeOneShotCount += 1;
        lastOsc.onended = () => {
          this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
          for (const n of nodes) { try { n.disconnect(); } catch (_) {} }
        };
      }
    } catch (_) {}
  }

  /**
   * Distant hushed Daoist courtyard wooden-fish (`远殿木鱼`) pulse for Zixiao Royal Courtyard.
   */
  _playDistantTempleMuyu(pan = -0.46) {
    if (!this.ctx || !this.soundOn || !this.sfxBus) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime;
      const panner = this.createPanner(clamp(pan, -0.65, 0.65));
      panner.connect(this.sfxBus);
      const hits = [0.0, 0.62];
      let lastOsc = null;
      const nodes = [panner];
      for (let i = 0; i < hits.length; i++) {
        const dt = hits[i];
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const eg = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(i === 0 ? 392 : 330, t0 + dt);
        osc.frequency.exponentialRampToValueAtTime(i === 0 ? 294 : 262, t0 + dt + 0.09);
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(520, t0 + dt);
        bp.Q.setValueAtTime(2.8, t0 + dt);
        eg.gain.setValueAtTime(EPS_FLOOR, t0 + dt);
        eg.gain.linearRampToValueAtTime(0.055 * (i === 0 ? 1.0 : 0.78), t0 + dt + 0.006);
        eg.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + dt + 0.16);
        osc.connect(bp);
        bp.connect(eg);
        eg.connect(panner);
        osc.start(t0 + dt);
        osc.stop(t0 + dt + 0.19);
        nodes.push(osc, bp, eg);
        lastOsc = osc;
      }
      if (lastOsc) {
        this.activeOneShotCount += 1;
        lastOsc.onended = () => {
          this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
          for (const n of nodes) { try { n.disconnect(); } catch (_) {} }
        };
      }
    } catch (_) {}
  }

  /**
   * Slow stereophonic pine-sea canyon breeze swell (`悬崖松涛深呼吸`) sweeping L <-> R.
   */
  _playPineSwell(dir = 1) {
    const noiseBuf = this._getPinkNoiseBuffer();
    if (!this.ctx || !this.soundOn || !this.sfxBus || !noiseBuf) return;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime;
      const dur = 4.4;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340, t0);
      bp.frequency.exponentialRampToValueAtTime(760, t0 + dur * 0.45);
      bp.frequency.exponentialRampToValueAtTime(310, t0 + dur);
      bp.Q.setValueAtTime(1.15, t0);
      const env = ctx.createGain();
      env.gain.setValueAtTime(EPS_FLOOR, t0);
      env.gain.linearRampToValueAtTime(0.044, t0 + dur * 0.42);
      env.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + dur);
      const panner = this.createPanner(-0.48 * dir);
      if (panner && panner.pan) {
        panner.pan.linearRampToValueAtTime(0.48 * dir, t0 + dur);
      }
      src.connect(bp);
      bp.connect(env);
      env.connect(panner);
      panner.connect(this.sfxBus);
      this.activeOneShotCount += 1;
      src.onended = () => {
        this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
        for (const n of [src, bp, env, panner]) { try { n.disconnect(); } catch (_) {} }
      };
      src.start(t0, Math.random() * 0.8, dur + 0.05);
    } catch (_) {}
  }

  /**
   * Sparse, non-intrusive living mountain ecology scheduler (1 subtle breath every 14-23s).
   * Automatically silent during inspect mode, epilogue, or muted state.
   */
  _tickMountainEcology({ elapsedSec = 0, altitudeM = 600, hallMix = 0, currentP = 0 }) {
    if (!this.ctx || !this.soundOn || this.sceneMode !== 'scene3d' || this.inspectDuckActive) return;
    if (this._lastEcoUpdateSec < 0 || (elapsedSec - this._lastEcoUpdateSec) > 3.0 || elapsedSec < this._lastEcoUpdateSec) {
      this._lastEcoUpdateSec = elapsedSec;
      this.nextEcologyAtSec = elapsedSec + 15.0;
      return;
    }
    this._lastEcoUpdateSec = elapsedSec;
    if (elapsedSec < this.nextEcologyAtSec) return;
    this._ecoStep += 1;
    const jitter = 14.0 + ((this._ecoStep * 3.7) % 8.5);
    this.nextEcologyAtSec = elapsedSec + jitter;
    if (this.activeOneShotCount > 5) return;

    const side = (this._ecoStep % 2 === 0) ? 1 : -1;
    if (altitudeM < 720 || currentP < 0.35) {
      // Act 1: Taizipo Bamboo Mist & Nine-Bend Red Wall
      this._playMountainBirdCall(side * 0.50);
    } else if (altitudeM < 940 || currentP < 0.55) {
      // Act 2: Zixiao Royal Courtyard (only outside enclosed vestibule hall)
      if (hallMix > 0.45) return;
      if (this._ecoStep % 2 === 0) this._playDistantTempleMuyu(side * 0.48);
      else this._playMountainBirdCall(side * 0.54);
    } else if (altitudeM < 1460 || currentP < 0.80) {
      // Act 3: Nanyan Cliff & Ancient Cliff Trail
      if (this._ecoStep % 2 === 0) this._playPineSwell(side);
      else this.playCraneCall({ pan: side * 0.52, intensity: 0.30 });
    } else {
      // Act 4: 1612m Tianzhu Golden Summit Cloud Sea
      if (this._ecoStep % 2 === 0) {
        this.playTempleBell({ gain: 0.15, rate: PENTATONIC_RATES.BELL_D3, pan: side * 0.50, duckDb: 0 });
      } else {
        this._playGuqinHarmonicNote(side > 0 ? 880.0 : 587.33, { gain: 0.065, pan: side * 0.46, dur: 3.6 });
      }
    }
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

WudangAudioEngine.PENTATONIC_RATES = PENTATONIC_RATES;

export const wudangAudio = new WudangAudioEngine();
export default wudangAudio;
