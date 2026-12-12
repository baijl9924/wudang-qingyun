/**
 * Wudang Qingyun — Signature Climax Instruments & Mountain Ecology Layer
 * ======================================================================
 * Prototype mixin for WudangAudioEngine covering physical-modeled Wudang
 * climax cues (Guqin harmonics, Bamboo Xiao, Zixiao Reveal, Summit Cloud-Break)
 * and the sparse altitude-aware living mountain ecology layer (Feishu chirp,
 * auspicious crane call, mountain songbird, distant temple muyu, pine swell).
 */

import {
  PENTATONIC_RATES,
  EPS_FLOOR,
  clamp
} from './audio-constants.js?v=2';

export const audioEcologyMethods = {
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
  },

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
  },

  /* ==========================================================================
     WUDANG SIGNATURE CLIMAX CUES (Guqin Harmonics + Bamboo Xiao)
     & SPARSE ALTITUDE-AWARE LIVING MOUNTAIN ECOLOGY LAYER
     ========================================================================== */

  /**
   * Physically-modeled silk-string Guqin open harmonic (`古琴泛音`):
   * Soft nail/silk transient + 3 warm detuned harmonic partials blooming into mountain reverb.
   */
  _playGuqinHarmonicNote(freqHz, { delaySec = 0, gain = 0.14, pan = 0, dur = 3.2, trackAsCue = false } = {}) {
    if (!this.ctx || !this.soundOn || !this.sfxBus) return;
    const nodes = [];
    const oscs = [];
    let out = null;
    try {
      const ctx = this.ctx;
      const t0 = ctx.currentTime + Math.max(0, delaySec);
      out = ctx.createGain();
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
      nodes.push(out, lpf, panner);

      const partials = [
        [1.0, 1.00, dur],
        [2.0012, 0.28, dur * 0.62],
        [3.0028, 0.08, dur * 0.36]
      ];
      let longestOsc = null;
      let longestEnd = -Infinity;
      for (const [mul, amp, pdur] of partials) {
        const osc = ctx.createOscillator();
        const eg = ctx.createGain();
        nodes.push(osc, eg);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqHz * mul, t0);
        eg.gain.setValueAtTime(EPS_FLOOR, t0);
        eg.gain.linearRampToValueAtTime(gain * amp, t0 + 0.012);
        eg.gain.exponentialRampToValueAtTime(Math.max(EPS_FLOOR, gain * amp * 0.34), t0 + pdur * 0.28);
        eg.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + pdur);
        osc.connect(eg);
        eg.connect(out);
        const stopAt = t0 + pdur + 0.04;
        osc.start(t0);
        oscs.push(osc);
        osc.stop(stopAt);
        if (stopAt > longestEnd) {
          longestEnd = stopAt;
          longestOsc = osc;
        }
      }

      // Subtle silk-finger pluck breath transient
      const noiseBuf = this._getPinkNoiseBuffer();
      if (noiseBuf) {
        const ns = ctx.createBufferSource();
        ns.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        const ng = ctx.createGain();
        nodes.push(ns, bp, ng);
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(clamp(freqHz * 2.1, 900, 3600), t0);
        bp.Q.setValueAtTime(2.6, t0);
        ng.gain.setValueAtTime(EPS_FLOOR, t0);
        ng.gain.linearRampToValueAtTime(gain * 0.22, t0 + 0.005);
        ng.gain.exponentialRampToValueAtTime(EPS_FLOOR, t0 + 0.036);
        ns.connect(bp);
        bp.connect(ng);
        ng.connect(out);
        ns.start(t0, Math.random() * 0.7, 0.045);
        oscs.push(ns);
      }

      if (longestOsc) {
        this.activeOneShotCount += 1;
        let cleaned = false;
        const cleanup = () => {
          if (cleaned) return;
          cleaned = true;
          this._activeCueStops?.delete(cueEntry);
          this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
          for (const n of nodes) { try { n.disconnect(); } catch (_) {} }
        };
        const cueEntry = {
          startAt: t0,
          stop: () => {
            if (cleaned) return;
            try {
              const now = ctx.currentTime;
              if (out) { out.gain.cancelScheduledValues?.(now); out.gain.setValueAtTime(EPS_FLOOR, now); }
              for (const o of oscs) { try { o.stop(now); } catch (_) {} }
            } catch (_) {}
            cleanup();
          }
        };
        if (trackAsCue) {
          if (!this._activeCueStops) this._activeCueStops = new Set();
          this._activeCueStops.add(cueEntry);
        }
        longestOsc.onended = cleanup;
      }
    } catch (_) {
      for (const o of oscs) { try { o.stop(); } catch (_) {} }
      for (const n of nodes) { try { n.disconnect(); } catch (_) {} }
    }
  },

  /**
   * Physically-modeled high-mountain Chinese Bamboo Xiao (`洞箫长吟`):
   * Breathy embouchure air-jet chiff + warm fundamental & 2nd formant + slow diaphragm vibrato
   * gliding expressively across a pentatonic phrase.
   */
  _playBambooXiaoPhrase(steps, { baseGain = 0.095, pan = -0.10, trackAsCue = false } = {}) {
    if (!this.ctx || !this.soundOn || !this.sfxBus || !Array.isArray(steps) || !steps.length) return;
    const nodes = [];
    const oscs = [];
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

      // Schedule silky legato pentatonic pitch & breath envelope contour (with explicit sustain anchors!)
      let cursor = t0;
      let prevFreq = steps[0].hz;
      let prevLvl = baseGain * (steps[0].vel || 1.0);
      nodes.push(osc1, osc2, g2, lfo, lfoGain, bodyLpf, env, panner);
      oscs.push(lfo, osc1, osc2);
      steps.forEach((st, idx) => {
        const f = st.hz;
        const lvl = baseGain * (st.vel || 1.0);
        if (idx === 0) {
          osc1.frequency.setValueAtTime(f * 0.975, cursor);
          osc1.frequency.exponentialRampToValueAtTime(f, cursor + 0.28);
          osc2.frequency.setValueAtTime(f * 2.0, cursor);
          env.gain.linearRampToValueAtTime(lvl, cursor + 0.42);
        } else {
          osc1.frequency.setValueAtTime(prevFreq, cursor);
          osc1.frequency.exponentialRampToValueAtTime(f, cursor + 0.16);
          osc2.frequency.setValueAtTime(prevFreq * 2.0, cursor);
          osc2.frequency.exponentialRampToValueAtTime(f * 2.0, cursor + 0.16);
          env.gain.setValueAtTime(prevLvl, cursor);
          env.gain.linearRampToValueAtTime(lvl, cursor + 0.22);
        }
        prevFreq = f;
        prevLvl = lvl;
        cursor += st.dur;
      });
      env.gain.setValueAtTime(prevLvl, t0 + totalDur);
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
        oscs.push(ns);
        nodes.push(ns, bp, ng);
      }

      this.activeOneShotCount += 1;
      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        this._activeCueStops?.delete(cueEntry);
        this.activeOneShotCount = Math.max(0, this.activeOneShotCount - 1);
        for (const n of nodes) { try { n.disconnect(); } catch (_) {} }
      };
      const cueEntry = {
        startAt: t0,
        stop: () => {
          if (cleaned) return;
          try {
            const now = ctx.currentTime;
            env.gain.cancelScheduledValues?.(now);
            env.gain.setValueAtTime(EPS_FLOOR, now);
            for (const o of oscs) { try { o.stop(now); } catch (_) {} }
          } catch (_) {}
          cleanup();
        }
      };
      if (trackAsCue) {
        if (!this._activeCueStops) this._activeCueStops = new Set();
        this._activeCueStops.add(cueEntry);
      }
      osc1.onended = cleanup;
      lfo.start(t0);
      osc1.start(t0);
      osc2.start(t0);
      lfo.stop(t0 + totalDur + 0.92);
      osc1.stop(t0 + totalDur + 0.92);
      osc2.stop(t0 + totalDur + 0.92);
    } catch (_) {
      for (const n of nodes) { try { n.disconnect(); } catch (_) {} }
    }
  },

  _scheduleCueTimer(delayMs, fn) {
    if (!this._cueTimers) this._cueTimers = new Set();
    if (typeof this._cueGen !== 'number') this._cueGen = 0;
    const gen = this._cueGen;
    const id = setTimeout(() => {
      this._cueTimers.delete(id);
      if (gen !== this._cueGen || !this.soundOn || this.sceneMode !== 'scene3d') return;
      try { fn(); } catch (_) {}
    }, delayMs);
    this._cueTimers.add(id);
    return id;
  },

  cancelPendingCues({ stopActiveVoices = false } = {}) {
    this._cueGen = (this._cueGen || 0) + 1;
    if (this._cueTimers) {
      for (const id of this._cueTimers) clearTimeout(id);
      this._cueTimers.clear();
    }
    if (this._activeCueStops && this._activeCueStops.size) {
      const now = this.ctx ? this.ctx.currentTime : Infinity;
      for (const entry of [...this._activeCueStops]) {
        if (stopActiveVoices || now < entry.startAt) {
          try { entry.stop(); } catch (_) {}
        }
      }
    }
  },

  /**
   * Act 2 Signature Climax Cue（「推雾见宫 · 紫霄清韵」）:
   * Triggered when emerging through the Zixiao Archway into the open sunlit royal courtyard.
   */
  playZixiaoRevealChord() {
    if (!this.ctx || !this.soundOn) return;
    const now = this.ctx.currentTime;
    if (now - this.lastZixiaoClimaxTs < 9.0) return;
    this.lastZixiaoClimaxTs = now;
    this.cancelPendingCues();

    this.playTempleBell({ gain: 0.34, rate: PENTATONIC_RATES.BELL_C3, pan: 0, duckDb: -2.0 });
    // C-major pentatonic open-harmonic Guqin sweep across the open sunlit Zixiao courtyard
    this._playGuqinHarmonicNote(523.25, { delaySec: 0.10, gain: 0.13, pan: -0.30, dur: 3.4, trackAsCue: true }); // C5
    this._playGuqinHarmonicNote(783.99, { delaySec: 0.30, gain: 0.14, pan: -0.08, dur: 3.2, trackAsCue: true }); // G5
    this._playGuqinHarmonicNote(880.00, { delaySec: 0.52, gain: 0.12, pan:  0.14, dur: 3.0, trackAsCue: true }); // A5
    this._playGuqinHarmonicNote(1174.66, { delaySec: 0.78, gain: 0.10, pan: 0.32, dur: 3.6, trackAsCue: true }); // D6
    this._scheduleCueTimer(460, () => {
      this.playDaoistQing({ gain: 0.22, rate: PENTATONIC_RATES.QING_G4, pan: 0.12 });
    });
  },

  /**
   * Act 4 Signature Climax Cue（「破云见金殿 · 大岳破晓」）:
   * Triggered when breaking out of the Three Heaven Gates mist onto the 1612m Golden Summit.
   */
  playSummitCloudBreakClimax() {
    if (!this.ctx || !this.soundOn) return;
    const now = this.ctx.currentTime;
    if (now - this.lastSummitClimaxTs < 12.0) return;
    this.lastSummitClimaxTs = now;
    this.cancelPendingCues();

    this.playTempleBell({ gain: 0.50, rate: PENTATONIC_RATES.BELL_G2, pan: -0.05, duckDb: -3.2 });
    this._scheduleCueTimer(640, () => {
      this.playTempleBell({ gain: 0.25, rate: PENTATONIC_RATES.BELL_D3, pan: 0.18, duckDb: 0 });
    });

    // D-minor pentatonic Guqin shimmer + lyrical high-mountain Bamboo Xiao ascent (100% locked to Water Lily Dm!)
    this._playGuqinHarmonicNote(587.33, { delaySec: 0.22, gain: 0.12, pan: -0.34, dur: 3.8, trackAsCue: true }); // D5
    this._playGuqinHarmonicNote(880.00, { delaySec: 0.56, gain: 0.13, pan:  0.04, dur: 3.6, trackAsCue: true }); // A5
    this._playGuqinHarmonicNote(1174.66, { delaySec: 0.94, gain: 0.11, pan: 0.34, dur: 4.0, trackAsCue: true }); // D6
    this._playBambooXiaoPhrase([
      { hz: 587.33, dur: 1.45, vel: 0.86 }, // D5
      { hz: 880.00, dur: 1.35, vel: 1.00 }, // A5
      { hz: 1046.50, dur: 1.15, vel: 0.92 }, // C6
      { hz: 1174.66, dur: 1.85, vel: 0.96 }  // D6
    ], { baseGain: 0.088, pan: -0.10, trackAsCue: true });

    this._scheduleCueTimer(1850, () => {
      this.playCraneCall({ pan: 0.46, intensity: 0.34 });
    });
  },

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
  },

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
  },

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
  },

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
};

const _smoothstep = (x, e0, e1) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export function resolveTerraceChimeTransition(prevTier, {
  atmoP = 0,
  morningMix,
  nanyanEnter,
  summitMix,
  audioOn = true,
  inEpilogue = false
} = {}) {
  const mMix = typeof morningMix === 'number' ? morningMix : _smoothstep(atmoP, 0.34, 0.48);
  const nEnter = typeof nanyanEnter === 'number' ? nanyanEnter : _smoothstep(atmoP, 0.54, 0.64);
  const sMix = typeof summitMix === 'number' ? summitMix : _smoothstep(atmoP, 0.735, 0.875);
  let nextTier = Number.isFinite(prevTier) ? prevTier : 0;
  const inSummitZone = sMix > 0.46;
  const inZixiaoZone = mMix > 0.52 && nEnter < 0.35 && sMix < 0.15;

  if (!audioOn || inEpilogue) {
    if (inSummitZone) nextTier = Math.max(nextTier, 2);
    else if (mMix > 0.52 || nEnter >= 0.35) nextTier = Math.max(nextTier, 1);
    if (atmoP < 0.62 && nextTier >= 2) nextTier = 1;
    if (atmoP < 0.20) nextTier = 0;
    return { nextTier, cue: null };
  }

  if (inSummitZone && nextTier < 2) return { nextTier: 2, cue: 'summit' };
  if (inZixiaoZone && nextTier < 1) return { nextTier: 1, cue: 'zixiao' };
  if (nEnter >= 0.35 && nextTier < 1) return { nextTier: 1, cue: null };
  if (atmoP < 0.20) return { nextTier: 0, cue: null };
  if (atmoP < 0.62 && nextTier >= 2) return { nextTier: 1, cue: null };
  return { nextTier, cue: null };
}
