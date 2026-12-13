/**
 * Wudang Qingyun — Spatial SFX & Tactile Foley Methods
 * ====================================================
 * Prototype mixin for WudangAudioEngine covering all sampled & synthesized
 * spatial SFX and foley cues (strictly mutable, pentatonic-quantized, varied).
 */

import {
  SCALE_C_PENTATONIC_HZ,
  SCALE_D_MINOR_PENT_HZ,
  PENTATONIC_RATES,
  BELL_ALLOWED_RATES,
  QING_ALLOWED_RATES,
  EPS_FLOOR,
  WATER_DROP_COOLDOWN_MS,
  MAX_WATER_VOICES,
  quantizePentatonicRate,
  clamp,
  lerp,
  computePanFrom3D,
  buildPinkNoiseBuffer
} from './audio-constants.js?v=2';

export const audioSfxMethods = {
  /**
   * Compute gentle headphone-friendly stereo pan [-0.68, +0.68] from 3D world position.
   */
  computePanFrom3D(worldX, worldZ, camera) {
    return computePanFrom3D(worldX, worldZ, camera);
  },

  /**
   * Preload tactile foley silently in the background (wood/seal/paper ~50 KB total).
   */
  ensureTactileFoley() {
    if (this.sfxRequested || !this.ctx) return;
    this.sfxRequested = true;
    this.loadBuffers(['wood', 'seal', 'paper']).then(() => {
      if (!this.buffers.wood || !this.buffers.seal || !this.buffers.paper) {
        this.sfxRequested = false;
      }
    });
  },

  /**
   * Lazy cached Paul Kellet 7-pole pink-noise AudioBuffer (0 extra download bytes!) for spatial wind/silk SFX.
   */
  _getPinkNoiseBuffer() {
    if (!this.ctx) return null;
    if (this._pinkNoiseBuffer && this._pinkNoiseBuffer.sampleRate === this.ctx.sampleRate) {
      return this._pinkNoiseBuffer;
    }
    this._pinkNoiseBuffer = buildPinkNoiseBuffer(this.ctx);
    return this._pinkNoiseBuffer;
  },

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
  },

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
  },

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
  },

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
  },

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
  },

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
  },

  /**
   * 5B. Golden Summit 1.2s Gather-Qi Bronze Qing Swell & Cinnabar Seal Release Ritual
   *     (金顶长按聚气 · 铜磬余韵渐涨 + 聚雾山风 + 松手朱砂落纸印响)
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
          this._holdParam(mg, now);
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
  },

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
  },

  releaseSealCharge({ completed = false, immediate = false } = {}) {
    const ch = this._sealCharge;
    this._sealCharge = null;
    this.sealChargeActive = false;

    if (ch && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        const fadeSec = immediate ? 0.03 : (completed ? 0.24 : 0.36);
        this._holdParam(ch.masterGain.gain, now);
        ch.masterGain.gain.setTargetAtTime(EPS_FLOOR, now, Math.max(0.015, fadeSec * 0.34));
        if (ch.windGain) {
          this._holdParam(ch.windGain.gain, now);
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
        if (immediate) {
          teardown();
        } else {
          const tid = setTimeout(() => {
            this._sfxTimers?.delete(tid);
            teardown();
          }, Math.round((fadeSec + 0.14) * 1000));
          this._sfxTimers?.add(tid);
        }
      } catch (_) {}
    }

    // Restore music duck smoothly unless a new seal/bell duck overrides right below
    if (this.ctx && this.musicDuckBus && !completed) {
      try {
        const now = this.ctx.currentTime;
        this._holdParam(this.musicDuckBus.gain, now);
        this.musicDuckBus.gain.setTargetAtTime(1.0, now, 0.22);
      } catch (_) {}
    }

    if (completed && this.ctx && this.soundOn) {
      // Ceremonial Release Cadence: Shoushan Stone Seal Stamp -> Xuan Paper Bloom -> Resonant Qing + Summit Bell
      this.playSealStamp({ gain: 0.62, pan: 0 });
      this.playPaperFlip({ gain: 0.30, pan: 0.06 });
      const cueGen = this._cueGen || 0;
      const cid = setTimeout(() => {
        this._cueTimers?.delete(cid);
        if (!this.ctx || !this.soundOn || cueGen !== (this._cueGen || 0)) return;
        this.playDaoistQing({ gain: 0.34, rate: PENTATONIC_RATES.QING_C5, pan: -0.08 });
        this.playTempleBell({ gain: 0.46, rate: PENTATONIC_RATES.BELL_D3, pan: 0.05, duckDb: -2.6 });
      }, 68);
      if (!this._cueTimers) this._cueTimers = new Set();
      this._cueTimers.add(cid);
    }
  },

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

    const oscNodes = [];
    const allNodes = [];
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
      const dist3d = camera?.position
        ? Math.hypot(wx - camera.position.x, wz - camera.position.z)
        : 6.0;
      const distGain = 1.0 - clamp((dist3d - 4.0) / 42.0, 0, 1) * 0.58;
      const vel = (0.86 + Math.random() * 0.24) * distGain;
      const pan = camera
        ? this.computePanFrom3D(wx, wz, camera)
        : clamp(wx * 0.09, -0.62, 0.62);

      const voiceBus = ctx.createGain();
      const panner = this.createPanner(pan);
      allNodes.push(voiceBus, panner);
      voiceBus.gain.setValueAtTime(vel, now);
      voiceBus.connect(panner);
      panner.connect(this.sfxBus);

      // A. Organic water-droplet bubble cavity (resonant bandpass-shaped pitch rise)
      const dropOsc = ctx.createOscillator();
      const dropBp = ctx.createBiquadFilter();
      const dropGain = ctx.createGain();
      allNodes.push(dropOsc, dropBp, dropGain);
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
      oscNodes.push(dropOsc);
      dropOsc.stop(now + 0.13);

      // B. Silk-string Guqin harmonic (泛音: 3 damped partials through warm dynamic LPF)
      const stringLPF = ctx.createBiquadFilter();
      allNodes.push(stringLPF);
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
      let longestEnd = -Infinity;
      for (const [mult, amp, decaySec] of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        allNodes.push(osc, g);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseHz * mult, now + 0.012);
        g.gain.setValueAtTime(EPS_FLOOR, now + 0.012);
        g.gain.exponentialRampToValueAtTime(amp, now + 0.032);
        g.gain.exponentialRampToValueAtTime(EPS_FLOOR, now + 0.032 + decaySec);
        osc.connect(g);
        g.connect(stringLPF);
        const stopAt = now + 0.06 + decaySec;
        osc.start(now + 0.012);
        oscNodes.push(osc);
        osc.stop(stopAt);
        if (stopAt > longestEnd) {
          longestEnd = stopAt;
          longestOsc = osc;
        }
      }

      if (longestOsc) {
        this.activeWaterVoices += 1;
        let cleaned = false;
        longestOsc.onended = () => {
          if (cleaned) return;
          cleaned = true;
          this.activeWaterVoices = Math.max(0, this.activeWaterVoices - 1);
          for (const n of allNodes) { try { n.disconnect(); } catch (_) {} }
        };
      }
    } catch (_) {
      for (const o of oscNodes) { try { o.stop(); } catch (_) {} }
      for (const n of allNodes) { try { n.disconnect(); } catch (_) {} }
    }
  },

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
  },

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
  },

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
};
