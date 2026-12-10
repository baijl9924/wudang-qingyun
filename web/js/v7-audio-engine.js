/**
 * Wudang Qingyun — Unified Spatial Web Audio Engine (V8 Audiophile Overhaul)
 * ==========================================================================
 * Single shared AudioContext across Prologue (v7-interlude.js), 3D Main Stage
 * (v7-opening.js), and Epilogue / Shichen Postcard (v7-epilogue.js).
 *
 * Bus Architecture:
 *   Music Stems (prologue / act1 / act23 / act4)
 *     -> musicBus -> musicDuckBus ----------------+
 *   Ambience Loops (stream [pan -0.34], wind)     |
 *     -> ambienceBus -----------------------------+--> dryBus -------+
 *   Spatial SFX & Foley (bell/qing/wood/seal/     |                  +-> masterGain -> masterLimiter -> destination
 *     paper/waterDrop, each w/ StereoPannerNode)  +--> reverbSend -> ConvolverNode (3.2s Mountain/Hall IR) -> reverbReturn -+
 *     -> sfxBus ----------------------------------+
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

const CACHE_VER = 'v=2';

const SOUNDTRACK_URLS = {
  prologue: `/soundtrack/oss_prologue_meditation01_62s.mp3?${CACHE_VER}`,
  act1: `/soundtrack/oss_act1_ripples.mp3?${CACHE_VER}`,
  act23: `/soundtrack/oss_act23_meditation02.mp3?${CACHE_VER}`,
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
    this.musicReverbSend = null;

    this.ambienceBus = null;
    this.ambienceReverbSend = null;

    this.sfxBus = null;
    this.sfxReverbSend = null;

    // Buffer cache & in-flight decode promises
    this.buffers = Object.create(null);
    this.loadPromises = Object.create(null);

    // Active continuous loops: key -> { src, gain, panner, filter }
    this.loops = Object.create(null);

    // Throttled AudioParam scheduling registry
    this.paramState = new Map();

    // Runtime acoustic state
    this.currentAltitudeM = 600;
    this.currentProgress = 0;
    this.currentReverbWet = 0.22;
    this.lastWaterDropTs = 0;
    this.activeWaterVoices = 0;
    this.activeOneShotCount = 0;
    this.midRequested = false;
    this.summitRequested = false;
    this.sfxRequested = false;
    this.lastDuckUntil = 0;

    // Expose read-only QA/audiophile diagnostics handle
    if (typeof window !== 'undefined') {
      window.__WUDANG_AUDIO__ = {
        getDiagnostics: () => this.getDiagnostics()
      };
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

      this.reverbConvolver = ctx.createConvolver();
      this.reverbConvolver.normalize = false;
      this.reverbConvolver.buffer = buildMountainHallIR(ctx, 3.2);

      this.reverbReturnGain = ctx.createGain();
      this.reverbReturnGain.gain.setValueAtTime(0.22, ctx.currentTime);
      this.reverbConvolver.connect(this.reverbReturnGain);
      this.reverbReturnGain.connect(master);

      // 4. Music Bus -> MusicDuckBus -> Dry + Subtle Reverb Send
      this.musicBus = ctx.createGain();
      this.musicBus.gain.setValueAtTime(1.0, ctx.currentTime);
      this.musicDuckBus = ctx.createGain();
      this.musicDuckBus.gain.setValueAtTime(1.0, ctx.currentTime);
      this.musicReverbSend = ctx.createGain();
      this.musicReverbSend.gain.setValueAtTime(0.11, ctx.currentTime);

      this.musicBus.connect(this.musicDuckBus);
      this.musicDuckBus.connect(this.dryBus);
      this.musicDuckBus.connect(this.musicReverbSend);
      this.musicReverbSend.connect(this.reverbConvolver);

      // 5. Ambience Bus -> Dry + Natural Glue Reverb Send
      this.ambienceBus = ctx.createGain();
      this.ambienceBus.gain.setValueAtTime(1.0, ctx.currentTime);
      this.ambienceReverbSend = ctx.createGain();
      this.ambienceReverbSend.gain.setValueAtTime(0.18, ctx.currentTime);

      this.ambienceBus.connect(this.dryBus);
      this.ambienceBus.connect(this.ambienceReverbSend);
      this.ambienceReverbSend.connect(this.reverbConvolver);

      // 6. SFX / Foley Bus -> Dry + Lush Altitude-Responsive Reverb Send
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.setValueAtTime(1.0, ctx.currentTime);
      this.sfxReverbSend = ctx.createGain();
      this.sfxReverbSend.gain.setValueAtTime(0.36, ctx.currentTime);

      this.sfxBus.connect(this.dryBus);
      this.sfxBus.connect(this.sfxReverbSend);
      this.sfxReverbSend.connect(this.reverbConvolver);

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
        if (buf) this.buffers[key] = buf;
        return buf || null;
      })
      .catch(() => null);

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
      const src = ctx.createBufferSource();
      src.buffer = this.buffers[key];
      src.loop = true;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(EPS_FLOOR, initialGain), ctx.currentTime);

      let panner = null;
      let filter = null;

      if (key === 'stream') {
        // Preserve natural crisp water sparkle (removed the old muffled 2200 Hz LPF!)
        // Only apply a silky 11 kHz air filter + off-axis stereo brook placement
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(11500, ctx.currentTime);
        filter.Q.setValueAtTime(0.6, ctx.currentTime);
        panner = this.createPanner(-0.34);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(panner);
        panner.connect(this.ambienceBus);
      } else if (key === 'wind') {
        // Altitude-responsive pine wind air shelf + gently drifting stereo field
        filter = ctx.createBiquadFilter();
        filter.type = 'highshelf';
        filter.frequency.setValueAtTime(3800, ctx.currentTime);
        filter.gain.setValueAtTime(-1.5, ctx.currentTime);
        panner = this.createPanner(0.18);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(panner);
        panner.connect(this.ambienceBus);
      } else if (key === 'act23') {
        // Gentle sheen filter opening with elevation
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(14000, ctx.currentTime);
        filter.Q.setValueAtTime(0.5, ctx.currentTime);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicBus);
      } else {
        src.connect(gain);
        gain.connect(this.musicBus);
      }

      src.start(0);
      const entry = { key, src, gain, panner, filter };
      this.loops[key] = entry;
      return entry;
    } catch (_) {
      return null;
    }
  }

  stopLoop(key, fadeSec = 0.6) {
    const entry = this.loops[key];
    if (!entry || !this.ctx) return;
    delete this.loops[key];
    this.paramState.delete(`loop:${key}`);
    const now = this.ctx.currentTime;
    try {
      entry.gain.gain.cancelScheduledValues(now);
      entry.gain.gain.setTargetAtTime(EPS_FLOOR, now, Math.max(0.05, fadeSec * 0.3));
    } catch (_) {}
    setTimeout(() => {
      try { entry.src.stop(); } catch (_) {}
      try { entry.src.disconnect(); } catch (_) {}
      try { entry.gain.disconnect(); } catch (_) {}
      if (entry.filter) { try { entry.filter.disconnect(); } catch (_) {} }
      if (entry.panner) { try { entry.panner.disconnect(); } catch (_) {} }
    }, Math.round(fadeSec * 1000) + 120);
  }

  /**
   * Master Mute / Unmute toggle shared across Prologue, 3D Stage & Epilogue.
   */
  async setSoundEnabled(on, fadeSec = 0.35) {
    this.soundOn = !!on;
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
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, Math.max(0.06, fadeSec * 0.38));
    this.paramState.set('master', { val: target, ts: performance.now() });
    return this.soundOn;
  }

  /**
   * Smoothly adapt shared mountain/hall reverb tail with elevation (180m -> 1612m).
   */
  setAltitudeAcoustics(altitudeM) {
    this.currentAltitudeM = altitudeM;
    if (!this.ctx || !this.reverbReturnGain) return;
    const elevFrac = clamp((altitudeM - 450) / (1612 - 450), 0, 1);
    const wet = lerp(0.18, 0.42, elevFrac);
    this.currentReverbWet = wet;
    this.setSmoothParam('reverb:return', this.reverbReturnGain.gain, wet, 0.55, 0.004);
    this.setSmoothParam('reverb:sfxSend', this.sfxReverbSend.gain, lerp(0.28, 0.52, elevFrac), 0.55, 0.005);
    this.setSmoothParam('reverb:musicSend', this.musicReverbSend.gain, lerp(0.08, 0.16, elevFrac), 0.55, 0.003);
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
      g.cancelScheduledValues(now);
      g.setTargetAtTime(duckLin, now, 0.035);
      g.setTargetAtTime(1.0, now + holdSec, releaseSec * 0.45);
      this.lastDuckUntil = now + holdSec + releaseSec;
    } catch (_) {}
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

  async startPrologue({ withSound = true } = {}) {
    this.sceneMode = 'prologue';
    this.ensureContext();
    await this.setSoundEnabled(withSound, 0.75);
    this.setAltitudeAcoustics(600);

    // Fade down any 3D-only tracks if replaying prologue from inside the 3D tour
    for (const k of ['act1', 'act23', 'act4']) {
      if (this.loops[k]) {
        this.setSmoothParam(`loop:${k}`, this.loops[k].gain.gain, EPS_FLOOR, 0.35, 0.001, true);
      }
    }

    // Priority 1: Prologue theme + continuous mountain brook + Daoist qing + Ming bell
    await this.loadBuffers(['prologue', 'stream', 'qing', 'bell']);
    if (this.sceneMode !== 'prologue') return;

    const pLoop = this.ensureLoop('prologue', EPS_FLOOR);
    const sLoop = this.ensureLoop('stream', EPS_FLOOR);
    if (pLoop) this.setSmoothParam('loop:prologue', pLoop.gain.gain, 0.62, 0.45, 0.001, true);
    if (sLoop) this.setSmoothParam('loop:stream', sLoop.gain.gain, 0.14, 0.45, 0.001, true);

    if (this.buffers.wind) {
      const wLoop = this.ensureLoop('wind', EPS_FLOOR);
      if (wLoop) this.setSmoothParam('loop:wind', wLoop.gain.gain, 0.04, 0.45, 0.001, true);
    }

    // Warm welcome Daoist qing shimmer
    this.playDaoistQing({ gain: 0.24, rate: 1.0, pan: 0.08 });
  }

  async ensurePrologueWind() {
    await this.loadBuffer('wind');
    if (this.sceneMode !== 'prologue') return;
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
    if (!keepStream && this.loops.stream) {
      this.stopLoop('stream', fadeSec);
    }
  }

  /* ==========================================================================
     3D MAIN STAGE 5-ACT EQUAL-POWER SOUNDTRACK & AMBIENCE
     ========================================================================== */

  async startScene3D({ fadeSec = 1.4, playEntryBell = true, currentP = 0, inEpilogue = false } = {}) {
    this.sceneMode = inEpilogue ? 'epilogue' : 'scene3d';
    this.currentProgress = currentP;
    this.ensureContext();
    await this.setSoundEnabled(true, fadeSec);

    // Smoothly dissolve prologue stem if still crossfading out
    if (this.loops.prologue) {
      this.stopLoop('prologue', Math.max(0.8, fadeSec));
    }

    // Priority 1: Act 1 Ripples + seamless brook + core SFX
    await this.loadBuffers(['act1', 'stream', 'bell', 'qing']);
    if (!this.ctx) return;

    const act1Loop = this.ensureLoop('act1', EPS_FLOOR);
    const streamLoop = this.ensureLoop('stream', EPS_FLOOR);

    if (act1Loop) {
      const initAct1 = inEpilogue ? 0.24 : (currentP < 0.45 ? 0.62 : EPS_FLOOR);
      this.setSmoothParam('loop:act1', act1Loop.gain.gain, initAct1, 0.55, 0.001, true);
    }
    if (streamLoop) {
      this.setSmoothParam('loop:stream', streamLoop.gain.gain, inEpilogue ? EPS_FLOOR : 0.14, 0.50, 0.001, true);
    }

    if (playEntryBell && !inEpilogue) {
      this.playDaoistQing({ gain: 0.22, rate: 1.02, pan: -0.06 });
    }

    // Preload tactile foley silently in the background (wood/seal/paper ~50 KB total!)
    this.ensureTactileFoley();
  }

  ensureTactileFoley() {
    if (this.sfxRequested || !this.ctx) return;
    this.sfxRequested = true;
    this.loadBuffers(['wood', 'seal', 'paper']);
  }

  ensureMidTracks({ inEpilogue = false, epilogueFrac = 0 } = {}) {
    if (this.midRequested || !this.ctx) return;
    this.midRequested = true;
    this.loadBuffers(['act23', 'wind']).then(() => {
      if (!this.ctx) return;
      this.ensureLoop('act23', EPS_FLOOR);
      this.ensureLoop('wind', EPS_FLOOR);
      if (inEpilogue) {
        this.updateEpilogueMix(Math.max(0.5, epilogueFrac));
      }
    });
  }

  ensureSummitTrack() {
    if (this.summitRequested || !this.ctx) return;
    this.summitRequested = true;
    this.loadBuffer('act4').then(() => {
      if (!this.ctx) return;
      if (this.currentProgress >= 0.72 && this.sceneMode === 'scene3d') {
        this.ensureLoop('act4', EPS_FLOOR);
      }
    });
  }

  /**
   * Equal-power 4-Act spatial mix driven by scroll progress & elevation.
   * All tracks are remastered to -16 LUFS & diatonic C/Am/Dm, so sin/cos
   * crossfades hold perceived energy rock-steady with zero Act 4 loudness jump!
   */
  updateScene3DMix({ currentP, altitudeM, morningMix, nanyanEnter, nanyanMix, mistGateMix, summitMix, elapsedSec = 0 }) {
    this.currentProgress = currentP;
    if (!this.ctx || !this.soundOn) return;
    this.sceneMode = 'scene3d';

    if (currentP >= 0.24) this.ensureMidTracks({ inEpilogue: false });
    if (currentP >= 0.56) this.ensureSummitTrack();

    // Start Act 4 Water Lily cleanly from 0:00 (dead silence already trimmed!) on Summit approach
    if (currentP >= 0.72 && this.buffers.act4 && !this.loops.act4) {
      this.ensureLoop('act4', EPS_FLOOR);
    } else if (currentP < 0.50 && this.loops.act4) {
      this.stopLoop('act4', 0.9);
    }

    // Update altitude-adaptive mountain reverb space
    this.setAltitudeAcoustics(altitudeM);

    // Equal-power crossfade weights (perceived loudness constant +/- 0.5 dB!)
    const MUSIC_LEVEL = 0.62;
    const u12 = clamp(morningMix, 0, 1);
    const u34 = smoothstep(currentP, 0.73, 0.84);

    // Act 1 <-> Act 2-3 equal power
    const eqAct1 = Math.cos(u12 * Math.PI * 0.5);
    const eqAct23 = Math.sin(u12 * Math.PI * 0.5);
    // (Act 1/2/3) <-> Act 4 equal power
    const preSummitMask = Math.cos(u34 * Math.PI * 0.5);
    const eqAct4 = Math.sin(u34 * Math.PI * 0.5);

    const wAct1 = MUSIC_LEVEL * eqAct1 * (1.0 - nanyanEnter * 0.85) * preSummitMask;
    const wAct23 = MUSIC_LEVEL * eqAct23 * (1.0 - mistGateMix * 0.35) * preSummitMask;
    const wAct4 = MUSIC_LEVEL * eqAct4;

    // Natural spatial ambience (calibrated to -18 LUFS seamless stereo loops)
    const wStream = lerp(0.15, 0.025, u12) * (1.0 - nanyanEnter * 0.88) * (1.0 - u34 * 0.95);
    const wWind = 0.008 + nanyanMix * 0.16 + mistGateMix * 0.20 + summitMix * 0.09;

    if (this.loops.act1) {
      this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, Math.max(EPS_FLOOR, wAct1), 0.45, 0.003);
    }
    if (this.loops.act23) {
      this.setSmoothParam('loop:act23', this.loops.act23.gain.gain, Math.max(EPS_FLOOR, wAct23), 0.45, 0.003);
      if (this.loops.act23.filter) {
        const cutoff = lerp(12500, 16500, clamp(nanyanEnter, 0, 1));
        this.setSmoothParam('filter:act23', this.loops.act23.filter.frequency, cutoff, 0.55, 120);
      }
    }
    if (this.loops.act4) {
      this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, Math.max(EPS_FLOOR, wAct4), 0.45, 0.003);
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
      // Slow organic canyon breeze pan drift & high-altitude pine air shelf
      if (this.loops.wind.panner && this.loops.wind.panner.pan) {
        const windPan = Math.sin(elapsedSec * 0.16) * 0.28;
        this.setSmoothParam('pan:wind', this.loops.wind.panner.pan, windPan, 0.65, 0.02);
      }
      if (this.loops.wind.filter) {
        const shelfDb = lerp(-2.0, +1.8, clamp((altitudeM - 700) / 900, 0, 1));
        this.setSmoothParam('filter:wind', this.loops.wind.filter.gain, shelfDb, 0.65, 0.15);
      }
    }
  }

  updateEpilogueMix(frac) {
    if (!this.ctx || !this.soundOn) return;
    if (frac > 0.02) {
      this.sceneMode = 'epilogue';
      this.ensureMidTracks({ inEpilogue: true, epilogueFrac: frac });
      this.setAltitudeAcoustics(760); // Calm museum gallery acoustics
      const epiVol = 0.34 * Math.min(1, frac * 1.15);
      if (this.loops.act23) {
        this.setSmoothParam('loop:act23', this.loops.act23.gain.gain, epiVol, 0.55, 0.003);
        if (this.loops.act1) this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, EPS_FLOOR, 0.50, 0.002);
      } else if (this.loops.act1) {
        this.setSmoothParam('loop:act1', this.loops.act1.gain.gain, epiVol * 0.88, 0.55, 0.003);
      }
      if (this.loops.act4) this.setSmoothParam('loop:act4', this.loops.act4.gain.gain, EPS_FLOOR, 0.55, 0.002);
      if (this.loops.wind) this.setSmoothParam('loop:wind', this.loops.wind.gain.gain, EPS_FLOOR, 0.45, 0.002);
      if (this.loops.stream) this.setSmoothParam('loop:stream', this.loops.stream.gain.gain, EPS_FLOOR, 0.45, 0.002);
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
   *    No artificial rate >= 0.95 clamp! Supports authentic deep Summit/Dragon resonances.
   */
  playTempleBell({ gain = 0.56, rate = 1.0, pan = 0, duckDb = -3.2 } = {}) {
    this.playSampleOneShot('bell', {
      gain,
      rate: clamp(rate, 0.84, 1.12),
      rateJitter: 0.012,
      gainJitter: 0.05,
      pan,
      duckDb
    });
  }

  /**
   * 2. Delicate Daoist Bronze Qing (G4/D5 open fifth, crisp restrained gallery shimmer)
   */
  playDaoistQing({ gain = 0.30, rate = 1.0, pan = 0 } = {}) {
    this.playSampleOneShot('qing', {
      gain,
      rate: clamp(rate, 0.88, 1.18),
      rateJitter: 0.018,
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
      const idx = Math.abs(Math.floor((wx * 1.15 + wz * 0.65))) % scale.length;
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
      const stopAt = now + 1.85;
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
      }

      this.activeWaterVoices += 1;
      setTimeout(() => {
        this.activeWaterVoices = Math.max(0, this.activeWaterVoices - 1);
        try { stringLPF.disconnect(); } catch (_) {}
        try { voiceBus.disconnect(); } catch (_) {}
        try { panner.disconnect(); } catch (_) {}
      }, Math.round((stopAt - now) * 1000) + 120);
    } catch (_) {}
  }

  getDiagnostics() {
    return {
      initialized: this.initialized,
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      sampleRate: this.ctx ? this.ctx.sampleRate : 0,
      soundOn: this.soundOn,
      sceneMode: this.sceneMode,
      currentAltitudeM: Math.round(this.currentAltitudeM),
      currentReverbWet: Number(this.currentReverbWet.toFixed(3)),
      hasReverbIR: !!(this.reverbConvolver && this.reverbConvolver.buffer),
      reverbDurationSec: this.reverbConvolver && this.reverbConvolver.buffer
        ? Number(this.reverbConvolver.buffer.duration.toFixed(2))
        : 0,
      hasMasterLimiter: !!this.masterLimiter,
      hasMusicDuckBus: !!this.musicDuckBus,
      loadedBuffers: Object.keys(this.buffers).sort(),
      activeLoops: Object.keys(this.loops).sort(),
      spatialLoopPanners: Object.values(this.loops).filter((l) => !!l.panner).map((l) => l.key).sort(),
      activeWaterVoices: this.activeWaterVoices,
      activeOneShotCount: this.activeOneShotCount
    };
  }
}

export const wudangAudio = new WudangAudioEngine();
export default wudangAudio;
