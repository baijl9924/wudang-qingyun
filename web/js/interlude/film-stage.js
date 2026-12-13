/** Shared WebGL2 Dimensional Tear Cinema MV Stage.
 * Renders 1:1 pixel-locked Anime ↔ 35mm Real dimensional rips, 2-frame B&W sumi-ink impact flashes,
 * 2.39:1 anamorphic letterbox bars, and seamless misty archway crossing into live 3D Act 0 (180M). */
import * as THREE from 'three';
import { vertexShader, fragmentShader } from './film-shader.js?v=4';
import { lens, ramp, cinemaBarHeight } from './interlude-config.js?v=6';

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
    const uniforms = {};
    for (const key of ['AnimeA', 'RealA', 'FieldA', 'AnimeB', 'RealB', 'FieldB', 'Flow', 'World']) {
      uniforms['u' + key] = { value: neutral };
    }
    uniforms.uFgPine = { value: emptyAlpha };
    uniforms.uFgPetals = { value: emptyAlpha };
    for (const key of ['CropA', 'CropB', 'TearA', 'TearB']) uniforms['u' + key] = { value: new THREE.Vector4() };
    for (const key of ['Time', 'Aspect', 'Mix', 'From', 'To', 'UA', 'UB', 'Exit', 'Bars']) {
      uniforms['u' + key] = { value: 0 };
    }
    uniforms.uCamera = { value: new THREE.Vector2() };
    uniforms.uSunA = { value: new THREE.Vector2(0.36, 0.22) };
    uniforms.uSunB = { value: new THREE.Vector2(0.68, 0.24) };
    uniforms.uGesture = { value: pulse };
    const material = new THREE.ShaderMaterial({
      name: 'WudangAnimeTearMV',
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
    gpu = { scene, mesh, material, uniforms, neutral, emptyAlpha, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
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

  function bindShot(suffix, idx, cell, edit, uProg, tear, crossing) {
    const u = gpu.uniforms;
    const shot = edit.shots[idx];
    const sun = shot?.sun || [0.5, 0.25];
    u['uSun' + suffix].value.set(sun[0], sun[1]);
    u['uTear' + suffix].value.set(tear?.progress || 0, tear?.mode || 0, tear?.flash || 0, tear?.impulse || 0);
    if (!cell || !cell.anime) {
      u['uAnime' + suffix].value = gpu.neutral;
      u['uReal' + suffix].value = gpu.neutral;
      u['uField' + suffix].value = gpu.neutral;
      u['uCrop' + suffix].value.set(0, 0, 1, 1);
      return;
    }
    const { anime, real, field } = cell;
    const plateAspect = (anime.naturalWidth || 1600) / Math.max(1, anime.naturalHeight || 900);
    const crop = lens(shot, uProg, ratio, plateAspect, reduced, idx === 3 ? crossing : 0);
    u['uAnime' + suffix].value = texture(anime);
    u['uReal' + suffix].value = texture(real || anime);
    u['uField' + suffix].value = texture(field);
    u['uCrop' + suffix].value.fromArray(crop);
  }

  function paint(cut, pos, time, crossing) {
    if (!gpu) setup();
    const edit = media.getEdit();
    const u = gpu.uniforms;

    bindShot('A', cut.a, media.get(cut.a), edit, cut.uA, cut.tearA, crossing);
    if (cut.b >= 0) {
      bindShot('B', cut.b, media.get(cut.b), edit, cut.uB, cut.tearB, crossing);
    }

    u.uFrom.value = cut.a;
    u.uTo.value = cut.b;
    u.uMix.value = cut.blend;
    u.uUA.value = cut.uA;
    u.uUB.value = cut.uB;
    u.uAspect.value = ratio;
    u.uTime.value = time;
    u.uCamera.value.set(0.008 * Math.sin(time * 0.55) - 0.024 * cx, 0.004 * Math.cos(0.72 * time) - 0.016 * cy);
    u.uFlow.value = texture(media.layer('breath'), true);
    u.uFgPine.value = media.layer('fgPine') ? texture(media.layer('fgPine')) : gpu.emptyAlpha;
    u.uFgPetals.value = media.layer('fgPetals') ? texture(media.layer('fgPetals')) : gpu.emptyAlpha;
    u.uWorld.value = snap || gpu.neutral;
    u.uExit.value = snap ? crossing : 0;
    u.uBars.value = cinemaBarHeight(pos, ratio, crossing, reduced);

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
    if (failed) throw new Error('Anime tear MV shader unavailable');
  }

  function print(cut, crossing) {
    const edit = media.getEdit();
    const cellA = media.get(cut.a);
    const imgA = cellA ? (cut.tearA?.torn ? cellA.real : cellA.anime) : null;
    const cellB = cut.b >= 0 ? media.get(cut.b) : null;
    const imgB = cellB ? (cut.tearB?.torn ? cellB.real : cellB.anime) : null;
    const apply = (img, idx, uProg, alpha) => {
      if (!img) return;
      const box = lens(edit.shots[idx], uProg, ratio, (img.naturalWidth || 1600) / Math.max(1, img.naturalHeight || 900), reduced, idx === 3 ? crossing : 0);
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
      poster.style.transform = `scale(1.035) translate3d(${cx * -0.7}%,${cy * -0.5}%,0)`;
    }
    if (arch) arch.style.opacity = '0';
    mist.style.opacity = reduced ? '0' : String(Math.sin(Math.PI * crossing) * 0.78);
    gateLayer.style.opacity = String(1 - ramp(0.08, 0.96, crossing));
  }

  function contactPrint() {
    gateLayer.classList.remove('has-film');
    fallback = true;
    useGL = false;
  }

  function render(cut, pos, time, dt, crossing = 0) {
    if (birds) {
      const bird = (1 - ramp(0.24, 0.56, pos)).toFixed(3);
      if (bird !== lastBird) { birds.style.opacity = bird; lastBird = bird; }
      if (reduced) birds.style.opacity = '0';
    }
    const damp = 1 - Math.exp(-Math.max(0.001, dt) * 5.2);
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
    pulse(x, y) { pulse.set(x, y, 0.001, 0.94); }
  };
}
