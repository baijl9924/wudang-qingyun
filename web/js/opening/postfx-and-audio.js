import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/**
 * Single-Target 4x MSAA Half-Float Post-Processing Pipeline
 * Fuses ACESFilmic tone-mapping + sRGB OETF + cinematic mist/vignette/grain into 1 fullscreen pass
 * (eliminates EffectComposer's duplicate 4x MSAA HalfFloat target & redundant OutputPass resolve blit!)
 */
export function createOpeningPostFx({ renderer, scene, camera, isMobile, curDpr }) {
  let composerTarget = null;
  let cineMat = null;
  let fsQuad = null;
  let cinePass = null;
  let activeDpr = curDpr || 1;

  if (!isMobile) {
    const hasHalfFloatRT = Boolean(
      renderer.extensions?.has?.('EXT_color_buffer_half_float') ||
      renderer.extensions?.has?.('EXT_color_buffer_float')
    );
    composerTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(window.innerWidth * activeDpr)),
      Math.max(1, Math.floor(window.innerHeight * activeDpr)),
      {
        type: hasHalfFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType,
        samples: renderer.capabilities.isWebGL2 ? 4 : 0
      }
    );
    cineMat = new THREE.ShaderMaterial({
      toneMapped: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: composerTarget.texture },
        uTime: { value: 0 },
        uPortalMist: { value: 0 },
        uInspectVig: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform float uTime;
        uniform float uPortalMist;
        uniform float uInspectVig;
        varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 col = gl_FragColor.rgb;
          vec2 c = vUv - 0.5;
          float r2 = dot(c, c);

          if (uPortalMist > 0.005) {
            float veil = uPortalMist * (0.12 + 0.14 * smoothstep(0.06, 0.45, r2));
            col = mix(col, vec3(0.88, 0.91, 0.93), clamp(veil, 0.0, 0.28));
          }

          float vigAmt = 0.055 + 0.14 * uInspectVig;
          float vig = 1.0 - smoothstep(0.32, 0.86, r2) * vigAmt;
          col *= vig;

          float gt = floor(uTime * 18.0);
          float gr = (hash(vUv * 420.0 + gt) - 0.5) * 0.0055;
          col += vec3(gr);
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `
    });
    fsQuad = new FullScreenQuad(cineMat);
    cinePass = { uniforms: cineMat.uniforms };
  }

  return {
    composer: null,
    composerTarget,
    cinePass,
    renderOne3DFrame() {
      if (composerTarget && fsQuad) {
        renderer.setRenderTarget(composerTarget);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        fsQuad.render(renderer);
      } else {
        renderer.render(scene, camera);
      }
    },
    resize(w, h) {
      if (composerTarget) {
        composerTarget.setSize(
          Math.max(1, Math.floor(w * activeDpr)),
          Math.max(1, Math.floor(h * activeDpr))
        );
      }
    },
    setPixelRatio(dpr) {
      activeDpr = dpr || 1;
      if (composerTarget) {
        composerTarget.setSize(
          Math.max(1, Math.floor(window.innerWidth * activeDpr)),
          Math.max(1, Math.floor(window.innerHeight * activeDpr))
        );
      }
    },
    dispose() {
      fsQuad?.dispose?.();
      cineMat?.dispose?.();
      composerTarget?.dispose?.();
    }
  };
}

/**
 * Unified Spatial Web Audio 5-Act UI & Track Hydration Adapter
 */
export function createOpeningAudioAdapter({ wudangAudio, state, camera, getInterlude }) {
  let scene3DAudioStarted = false;
  let midHydrated = false;
  let act3Hydrated = false;
  let summitHydrated = false;
  let lastEpilogueAudioFrac = 0;

  const audioBtn = document.getElementById('audioBtn');
  const audioTxt = document.getElementById('audioTxt');

  function syncAudioUI() {
    if (audioBtn) audioBtn.classList.toggle('on', state.audioOn);
    if (audioTxt) audioTxt.textContent = state.audioOn ? '海拔声景已开' : '开启山涧声景';
    const epiAudioBtn = document.getElementById('epiAudioBtn');
    if (epiAudioBtn) {
      epiAudioBtn.textContent = state.audioOn ? '声景 · 开' : '声景 · 静';
      epiAudioBtn.classList.toggle('is-on', state.audioOn);
    }
  }

  function syncAudioStemsForProgress(progress = 0, inEpilogue = false) {
    if (!scene3DAudioStarted || !state.audioOn || wudangAudio.bootstrappingScene3D) return;
    const atSummitDirectly = !inEpilogue && progress >= 0.80;
    if (!midHydrated && ((progress >= 0.16 && !atSummitDirectly) || inEpilogue)) {
      midHydrated = true;
      wudangAudio.ensureMidTracks({ inEpilogue, epilogueFrac: lastEpilogueAudioFrac });
    }
    if (!act3Hydrated && progress >= 0.38 && !atSummitDirectly) {
      act3Hydrated = true;
      wudangAudio.ensureAct3Track?.();
    }
    if (!summitHydrated && (progress >= 0.60 || inEpilogue)) {
      summitHydrated = true;
      wudangAudio.ensureSummitTrack();
    }
  }

  function updateEpilogueAudio(frac) {
    lastEpilogueAudioFrac = frac;
    if (!state.audioOn) return;
    if (frac > 0.02) syncAudioStemsForProgress(1.0, true);
    wudangAudio.updateEpilogueMix(frac);
  }

  async function initAudio({ fadeSec = 1.6, playEntryBell = true } = {}) {
    state.audioOn = true;
    scene3DAudioStarted = true;
    syncAudioUI();
    await wudangAudio.startScene3D({
      fadeSec,
      playEntryBell,
      currentP: state.currentP,
      inEpilogue: state.inEpilogue
    });
    if (state.inEpilogue) {
      updateEpilogueAudio(Math.max(0.5, lastEpilogueAudioFrac));
    }
    // Strictly progress-gated Act 2/3/4 stem hydration (~9.1 MB deferred off Act 1!)
    syncAudioStemsForProgress(Math.max(state.currentP || 0, state.targetP || 0), state.inEpilogue);
  }

  function playWaterDropChime(wx, wz) {
    if (!state.audioOn) return;
    wudangAudio.playWaterDropChime(wx, wz, camera);
  }

  function toggleAudio() {
    const interlude = getInterlude();
    if (state.interludeActive && interlude) {
      state.preferredSound = !state.preferredSound;
      interlude.setSound(state.preferredSound);
      return;
    }
    if (!wudangAudio.hasContext() || !scene3DAudioStarted) {
      state.preferredSound = true;
      initAudio({ fadeSec: 0.9, playEntryBell: false });
      return;
    }
    state.audioOn = !state.audioOn;
    state.preferredSound = state.audioOn;
    if (state.audioOn) {
      const pNow = state.currentP || 0;
      const epiUseSummit = wudangAudio.targetMusicKey === 'act4'
        || ((wudangAudio.currentProgress || 0) >= 0.76 && Boolean(wudangAudio.loops?.act4 || wudangAudio.buffers?.act4));
      const desiredKey = state.inEpilogue
        ? (epiUseSummit ? 'act4' : 'act23')
        : (pNow >= 0.75 ? 'act4' : (pNow >= 0.58 ? 'act3' : (pNow >= 0.40 ? 'act23' : 'act1')));
      const startP = state.inEpilogue ? (epiUseSummit ? 0.90 : 0.45) : pNow;
      // Silently tear down ALL stale act stems while masterGain is still muted (0ms bleed of Zixiao/Nanyan on unmute!)
      if (wudangAudio.loops) {
        for (const k of Object.keys(wudangAudio.loops)) {
          if (k !== desiredKey && k !== 'wind' && k !== 'stream') wudangAudio.stopLoop?.(k, 0);
        }
        if ((pNow >= 0.45 || state.inEpilogue) && wudangAudio.loops.stream) wudangAudio.stopLoop?.('stream', 0);
        if (state.inEpilogue && wudangAudio.loops.wind) wudangAudio.stopLoop?.('wind', 0);
      }
      const hasDesiredLoop = Boolean(wudangAudio.loops && wudangAudio.loops[desiredKey]);
      if (!hasDesiredLoop) {
        wudangAudio.startScene3D({ fadeSec: 0.85, playEntryBell: false, currentP: startP, inEpilogue: state.inEpilogue });
        syncAudioUI();
        return;
      }
      // Desired loop already exists (e.g. visited summit, muted mid-mountain, returned to summit): lift its gain cleanly
      const targetGain = state.inEpilogue ? 0.35 : 0.62;
      wudangAudio.targetMusicKey = desiredKey;
      if (state.inEpilogue) wudangAudio.sceneMode = 'epilogue';
      wudangAudio.setSmoothParam?.(`loop:${desiredKey}`, wudangAudio.loops[desiredKey].gain.gain, targetGain, 0.35, 0.001, true);
    }
    wudangAudio.setSoundEnabled(state.audioOn, 0.35);
    syncAudioUI();
  }

  if (audioBtn) audioBtn.addEventListener('click', toggleAudio);

  return {
    updateEpilogueAudio,
    syncAudioStemsForProgress,
    initAudio,
    playWaterDropChime,
    syncAudioUI,
    toggleAudio,
    dispose() {
      midHydrated = false;
      act3Hydrated = false;
      summitHydrated = false;
    }
  };
}
