/** Shared WebGL2 Stage for 「太和入山」 — Living Foreground Pine Archway & Harmonic 3-Chapter Prologue. */
import * as THREE from 'three';
import { vertexShader, fragmentShader } from './film-shader.js?v=4';
import { lens, ramp, clamp01 } from './interlude-config.js?v=6';

export function createFilmStage({ renderer, media, reduced, software, gateLayer, onLoss }) {
  const base = gateLayer.querySelector('.gate-peaks');
  const birds = gateLayer.querySelector('.gate-geese');
  const mist = gateLayer.querySelector('.portal-flash-veil');
  const arch = gateLayer.querySelector('.gate-arch-wrap');
  const poster = gateLayer.querySelector('.gate-print');
  const canvas = renderer?.domElement;
  const savedDpr = renderer?.getPixelRatio();
  const textures = new Map();
  let gpu = null;
  let snap = null;
  let lost = false;
  let useGL = !!renderer && !reduced;
  let currentPrint = null;
  let fallback = false;
  let slowFrames = 0;
  let maxPixels = software ? 640000 : 2810000;
  let ratio = 1;
  let lastBird = '';
  let cx = 0, cy = 0;
  const pointer = new THREE.Vector2();
  const pulse = new THREE.Vector4(0.5, 0.56, 3, 0);

  function resize() {
    const { innerWidth: w, innerHeight: h } = window;
    ratio = w / Math.max(1, h);
    if (!useGL || !renderer || lost || snap) return;
    const dpr = Math.min(Math.sqrt(maxPixels / (w * h)), window.devicePixelRatio || 1, 1.75);
    if (Math.abs(renderer.getPixelRatio() - dpr) > 0.01) renderer.setPixelRatio(dpr);
  }

  function homeDpr() {
    if (renderer && savedDpr !== renderer.getPixelRatio()) renderer.setPixelRatio(savedDpr);
  }

  function setup() {
    const neutral = new THREE.DataTexture(new Uint8Array([95, 104, 0, 255]), 1, 1);
    neutral.needsUpdate = true;
    const emptyAlpha = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    emptyAlpha.needsUpdate = true;
    const flatNormal = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
    flatNormal.needsUpdate = true;

    const uniforms = {};
    for (const key of ['AnimeA', 'RealA', 'FieldA', 'AnimeB', 'RealB', 'FieldB', 'Flow', 'World']) {
      uniforms['u' + key] = { value: neutral };
    }
    uniforms.uArchCol = { value: emptyAlpha };
    uniforms.uArchDepth = { value: emptyAlpha };
    uniforms.uArchNorm = { value: flatNormal };
    for (const key of ['CropA', 'CropB', 'ArchState']) uniforms['u' + key] = { value: new THREE.Vector4() };
    for (const key of ['Time', 'Aspect', 'Mix', 'From', 'To', 'UA', 'UB', 'ClarifyA', 'ClarifyB', 'Exit', 'Veil']) {
      uniforms['u' + key] = { value: 0 };
    }
    uniforms.uCamera = { value: new THREE.Vector2() };
    uniforms.uPointer = { value: new THREE.Vector2() };
    uniforms.uSunA = { value: new THREE.Vector2(0.36, 0.22) };
    uniforms.uSunB = { value: new THREE.Vector2(0.68, 0.24) };
    uniforms.uGesture = { value: pulse };

    const material = new THREE.ShaderMaterial({
      name: 'WudangTaiheHarmonic',
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.NoBlending
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    gpu = { scene, mesh, material, uniforms, neutral, emptyAlpha, flatNormal, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }

  function texture(img, repeat = false) {
    if (!img) return gpu.neutral;
    if (textures.has(img)) return textures.get(img);
    const tx = new THREE.Texture(img);
    tx.flipY = false;
    tx.minFilter = tx.magFilter = THREE.LinearFilter;
    tx.generateMipmaps = false;
    if (repeat) tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.needsUpdate = true;
    textures.set(img, tx);
    return tx;
  }

  function bindShot(suffix, idx, cell, edit, uProg, clarify, crossing) {
    const u = gpu.uniforms;
    const shot = edit.shots[idx];
    const sun = shot?.sun || [0.5, 0.25];
    u['uSun' + suffix].value.set(sun[0], sun[1]);
    u['uClarify' + suffix].value = clarify;
    if (!cell || !cell.anime) {
      u['uAnime' + suffix].value = gpu.neutral;
      u['uReal' + suffix].value = gpu.neutral;
      u['uField' + suffix].value = gpu.neutral;
      u['uCrop' + suffix].value.set(0, 0, 1, 1);
      return;
    }
    const { anime, real, field } = cell;
    const plateAspect = (anime.naturalWidth || 1600) / Math.max(1, anime.naturalHeight || 900);
    const crop = lens(shot, uProg, ratio, plateAspect, reduced, idx === 2 ? crossing : 0);
    u['uAnime' + suffix].value = texture(anime);
    u['uReal' + suffix].value = texture(real || anime);
    u['uField' + suffix].value = texture(field);
    u['uCrop' + suffix].value.fromArray(crop);
  }

  function paint(cut, pos, time, crossing) {
    if (!gpu) setup();
    const edit = media.getEdit();
    const u = gpu.uniforms;

    bindShot('A', cut.a, media.get(cut.a), edit, cut.uA, cut.clarifyA, crossing);
    if (cut.b >= 0) {
      bindShot('B', cut.b, media.get(cut.b), edit, cut.uB, cut.clarifyB, crossing);
    }

    const openBlur = Math.sin(Math.PI * clamp01(cut.openDolly)) * 0.024 * cut.openOpacity;
    const exitBlur = Math.sin(Math.PI * clamp01(crossing)) * 0.036;
    // Soft warm dawn veil clearing gracefully at entry (first 2.0s)
    const openVeil = 1 - ramp(0.0, 0.24, pos);

    u.uFrom.value = cut.a;
    u.uTo.value = cut.b;
    u.uMix.value = cut.blend;
    u.uUA.value = cut.uA;
    u.uUB.value = cut.uB;
    u.uAspect.value = ratio;
    u.uTime.value = time;
    u.uCamera.value.set(0.006 * Math.sin(time * 0.35) - 0.022 * cx, 0.003 * Math.cos(0.48 * time) - 0.014 * cy);
    u.uPointer.value.set(cx, cy);
    u.uFlow.value = texture(media.layer('breath'), true);
    u.uArchCol.value = media.layer('archColor') ? texture(media.layer('archColor')) : gpu.emptyAlpha;
    u.uArchDepth.value = media.layer('archDepth') ? texture(media.layer('archDepth')) : gpu.emptyAlpha;
    u.uArchNorm.value = media.layer('archNormal') ? texture(media.layer('archNormal')) : gpu.flatNormal;
    u.uArchState.value.set(cut.openDolly, cut.openOpacity, cut.closeOpacity, Math.min(0.055, openBlur + exitBlur));
    u.uWorld.value = snap || gpu.neutral;
    u.uExit.value = snap ? crossing : 0;
    u.uVeil.value = reduced ? 0 : openVeil * 0.38;

    const debug = renderer.debug;
    const previous = debug.onShaderError;
    let failed = false;
    try {
      debug.onShaderError = (...args) => { failed = true; previous?.(...args); };
      renderer.setRenderTarget(null);
      renderer.render(gpu.scene, gpu.camera);
    } finally {
      debug.onShaderError = previous;
    }
    if (failed) throw new Error('Taihe harmonic shader unavailable');
  }

  function print(cut, crossing) {
    const edit = media.getEdit();
    const cellA = media.get(cut.a);
    const imgA = cellA ? (cut.clarifyA > 0.5 ? cellA.real : cellA.anime) : null;
    const cellB = cut.b >= 0 ? media.get(cut.b) : null;
    const imgB = cellB ? (cut.clarifyB > 0.5 ? cellB.real : cellB.anime) : null;
    const apply = (img, idx, uProg, alpha) => {
      if (!img) return;
      const box = lens(edit.shots[idx], uProg, ratio, (img.naturalWidth || 1600) / Math.max(1, img.naturalHeight || 900), reduced, idx === 2 ? crossing : 0);
      const [x, y, w, h] = box;
      img.style.transformOrigin = '0 0';
      img.style.transform = `translate3d(${-100 * x / w}%,${-100 * y / h}%,0) scale(${1 / w},${1 / h})`;
      img.style.opacity = String(alpha);
    };
    if (imgA !== currentPrint || (imgB || null) !== base.querySelector('.gate-incoming')) {
      for (const el of base.querySelectorAll('.gate-still')) el.remove();
      if (imgA) { imgA.className = 'gate-still'; base.append(imgA); }
      if (imgB && imgB !== imgA) { imgB.className = 'gate-still gate-incoming'; base.append(imgB); }
      currentPrint = imgA;
    }
    apply(imgA, cut.a, cut.uA, 1);
    if (imgB && imgB !== imgA) apply(imgB, cut.b, cut.uB, cut.blend);
    if (!imgA && !reduced && poster) {
      poster.style.transform = `scale(1.03) translate3d(${cx * -0.6}%,${cy * -0.4}%,0)`;
    }
    if (arch) arch.style.opacity = '0';
    mist.style.opacity = reduced ? '0' : String(Math.sin(Math.PI * crossing) * 0.72);
    gateLayer.style.opacity = String(1 - ramp(0.08, 0.96, crossing));
  }

  function contactPrint() {
    gateLayer.classList.remove('has-film');
    fallback = true;
    useGL = false;
  }

  function render(cut, pos, time, dt, crossing = 0) {
    if (birds) {
      const bird = (1 - ramp(0.18, 0.48, pos)).toFixed(3);
      if (bird !== lastBird) { birds.style.opacity = bird; lastBird = bird; }
      if (reduced) birds.style.opacity = '0';
    }
    // Viscous Monet-style Taiji pointer damping (0.08 per 60fps step)
    const damp = 1 - Math.exp(-Math.max(0.001, dt) * 4.2);
    cx += (pointer.x - cx) * damp;
    cy += (pointer.y - cy) * damp;
    pulse.z += dt;

    if (useGL && cut.a >= 0 && !lost) {
      if (!snap && maxPixels > 320000 && dt > 0.061 && ++slowFrames >= 9) {
        slowFrames = 0;
        maxPixels = Math.max(320000, maxPixels * 0.57);
        resize();
      } else if (dt < 0.044) slowFrames = Math.max(0, slowFrames - 1);
      try {
        paint(cut, pos, time, crossing);
        if (fallback || !gateLayer.classList.contains('has-film')) {
          fallback = false;
          gateLayer.style.opacity = '';
          gateLayer.classList.add('has-film');
        }
        return;
      } catch (error) {
        console.warn('[序] 使用平面画幅', error);
        contactPrint();
      }
    }
    print(cut, crossing);
  }

  function capture() {
    if (!useGL || !gpu || lost) return;
    try {
      renderer.setRenderTarget(null);
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      snap = new THREE.FramebufferTexture(size.x, size.y);
      snap.minFilter = snap.magFilter = THREE.LinearFilter;
      renderer.copyFramebufferToTexture(snap);
    } catch {
      contactPrint();
    }
  }

  function contextLost() {
    lost = true;
    contactPrint();
    onLoss?.();
  }
  canvas?.addEventListener('webglcontextlost', contextLost);
  gateLayer.hidden = false;
  gateLayer.style.opacity = '';
  gateLayer.classList.add('projecting');
  resize();

  function dispose() {
    canvas?.removeEventListener('webglcontextlost', contextLost);
    gateLayer.hidden = true;
    gateLayer.classList.remove('projecting', 'has-film');
    gateLayer.style.opacity = '';
    if (birds) birds.style.opacity = '';
    mist.style.opacity = '0';
    arch?.replaceChildren();
    if (arch) arch.style.opacity = '';
    for (const el of base.querySelectorAll('.gate-still')) el.remove();
    for (const tx of textures.values()) tx.dispose();
    textures.clear();
    gpu?.neutral.dispose();
    gpu?.emptyAlpha.dispose();
    gpu?.flatNormal.dispose();
    gpu?.material.dispose();
    gpu?.mesh.geometry.dispose();
    gpu = null;
    snap?.dispose();
    snap = null;
    homeDpr();
  }

  return {
    pointer, render, resize, capture, homeDpr, dispose,
    canProject: () => useGL && !lost,
    pulse(x, y) { pulse.set(x, y, 0.001, 0.72); }
  };
}
