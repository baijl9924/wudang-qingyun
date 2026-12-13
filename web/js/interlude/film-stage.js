/** Shared WebGL2 Anime Cinema × Dual-Slot Live 3D Stage.
 * Cuts 1–2: Layered Chinese anime key art + alpha foreground ink pine & golden petals
 * Cuts 3–5: Real-time Three.js 3D cuts (Zixiao Hall -> Xuanwu Golden Summit -> Xuanyue Landing)
 * Zero 2D photo sticker cutout — hands off live 3D frame pixel-identically to Act 0 (p=0.00)! */
import * as THREE from 'three';
import { vertexShader, fragmentShader } from './film-shader.js?v=4';
import { lens, ramp, cinemaBarHeight } from './interlude-config.js?v=6';

export function createFilmStage({ renderer, media, cinema3D = null, reduced, software, gateLayer, onLoss }) {
  const base = gateLayer.querySelector('.gate-peaks');
  const birds = gateLayer.querySelector('.gate-geese');
  const mist = gateLayer.querySelector('.portal-flash-veil');
  const arch = gateLayer.querySelector('.gate-arch-wrap');
  const poster = gateLayer.querySelector('.gate-print');
  const canvas = renderer?.domElement;
  const savedDpr = renderer?.getPixelRatio();
  const textures = new Map();
  let gpu = null;
  let lost = false;
  let useGL = !!renderer && !reduced;
  let currentPrint = null;
  let fallback = false;
  let slowFrames = 0;
  let maxPixels = software ? 630000 : 2810000;
  let ratio = 1;
  let lastBird = '';
  let cx = 0, cy = 0;
  const pointer = new THREE.Vector2();
  const pulse = new THREE.Vector4(0.5, 0.72, 3, 0);

  function resize() {
    const { innerWidth: w, innerHeight: h } = window;
    ratio = w / Math.max(1, h);
    if (!useGL || !renderer || lost) return;
    const dpr = Math.min(Math.sqrt(maxPixels / (w * h)), window.devicePixelRatio || 1, 1.75);
    if (Math.abs(renderer.getPixelRatio() - dpr) > 0.01) renderer.setPixelRatio(dpr);
  }

  function homeDpr() {
    if (renderer && savedDpr !== renderer.getPixelRatio()) renderer.setPixelRatio(savedDpr);
  }

  function setup() {
    const neutral = new THREE.DataTexture(new Uint8Array([95, 104, 0, 0]), 1, 1);
    neutral.needsUpdate = true;
    const emptyAlpha = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    emptyAlpha.needsUpdate = true;
    const uniforms = {};
    for (const key of ['PhotoA', 'PhotoB', 'FieldA', 'FieldB', 'LiveA', 'LiveB', 'Flow']) {
      uniforms['u' + key] = { value: neutral };
    }
    uniforms.uFgPine = { value: emptyAlpha };
    uniforms.uFgPetals = { value: emptyAlpha };
    for (const key of ['CropA', 'CropB']) uniforms['u' + key] = { value: new THREE.Vector4() };
    for (const key of ['Time', 'Aspect', 'Mix', 'From', 'To', 'UA', 'UB', 'Exit', 'Bars', 'HasLiveA', 'HasLiveB']) {
      uniforms['u' + key] = { value: 0 };
    }
    uniforms.uCamera = { value: new THREE.Vector2() };
    uniforms.uSunA = { value: new THREE.Vector2(0.82, 0.22) };
    uniforms.uSunB = { value: new THREE.Vector2(0.67, 0.37) };
    uniforms.uGesture = { value: pulse };
    const material = new THREE.ShaderMaterial({
      name: 'WudangAnimeCinema3DPrint',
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

  function bindShot(suffix, slot, idx, shotU, edit, frame, time, dt, crossing) {
    const u = gpu.uniforms;
    const shot = edit.shots[idx];
    const sun = shot?.sun || [0.75, 0.25];
    u['uSun' + suffix].value.set(sun[0], sun[1]);

    if (shot?.live3d && cinema3D) {
      // For Cut 5 (Xuanyue Landing), glide continuously across both tail frames and crossing 0..1 -> pixel-identical p=0.00!
      const liveU = shot.live3d === 'xuanyue'
        ? Math.min(1, shotU * 0.42 + crossing * 0.58)
        : shotU;
      const liveTex = cinema3D.renderCut({ slot, mode: shot.live3d, u: liveU, t: time, dt });
      if (liveTex) {
        u['uLive' + suffix].value = liveTex;
        u['uHasLive' + suffix].value = 1.0;
        u['uPhoto' + suffix].value = gpu.neutral;
        u['uField' + suffix].value = gpu.neutral;
        u['uCrop' + suffix].value.set(0, 0, 1, 1);
        return idx;
      }
    }

    u['uLive' + suffix].value = gpu.neutral;
    u['uHasLive' + suffix].value = 0.0;
    const fallbackIdx = shot?.live3d ? 0 : idx;
    const cell = media.get(fallbackIdx);
    if (!cell || !cell.img) {
      u['uPhoto' + suffix].value = gpu.neutral;
      u['uField' + suffix].value = gpu.neutral;
      u['uCrop' + suffix].value.set(0, 0, 1, 1);
      return fallbackIdx;
    }
    const { img, map, tall } = cell;
    const crop = lens(edit.shots[fallbackIdx], frame, ratio, img.naturalWidth / img.naturalHeight, tall);
    u['uPhoto' + suffix].value = texture(img);
    u['uField' + suffix].value = texture(map);
    u['uCrop' + suffix].value.fromArray(crop);
    return fallbackIdx;
  }

  function paint(cut, pos, time, dt, crossing) {
    if (!gpu) setup();
    const edit = media.getEdit();
    const u = gpu.uniforms;

    const fromId = bindShot('A', 0, cut.a, cut.uA, edit, cut.frame, time, dt, crossing);
    const toId = cut.b >= 0
      ? bindShot('B', 1, cut.b, cut.uB, edit, cut.frame, time, dt, crossing)
      : -1;

    u.uFrom.value = fromId;
    u.uTo.value = toId;
    u.uMix.value = cut.b >= 0 ? cut.blend : 0;
    u.uUA.value = cut.uA;
    u.uUB.value = cut.uB;
    u.uAspect.value = ratio;
    u.uTime.value = time;
    u.uCamera.value.set(0.011 * Math.sin(time * 0.48) - 0.032 * cx, 0.005 * Math.cos(0.64 * time) - 0.020 * cy);
    u.uFlow.value = texture(media.layer('breath'), true);
    u.uFgPine.value = media.layer('fgPine') ? texture(media.layer('fgPine')) : gpu.emptyAlpha;
    u.uFgPetals.value = media.layer('fgPetals') ? texture(media.layer('fgPetals')) : gpu.emptyAlpha;
    u.uExit.value = crossing;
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
    if (failed) throw new Error('Anime cinema 3D shader unavailable');
  }

  function print(cut, time, crossing) {
    const idxA = cut.a >= 2 ? 0 : cut.a;
    const idxB = cut.b >= 2 ? 0 : cut.b;
    const a = media.get(idxA);
    const b = idxB >= 0 ? media.get(idxB) : null;
    const top = (pic, i, alpha) => {
      if (!pic || !pic.img) return;
      const { img, tall } = pic;
      const box = lens(media.getEdit().shots[i], cut.frame, ratio, img.naturalWidth / img.naturalHeight, tall, reduced);
      const [x, y, w, h] = box;
      img.style.transformOrigin = '0 0';
      img.style.transform = `translate3d(${-100 * x / w}%,${-100 * y / h}%,0) scale(${1 / w},${1 / h})`;
      img.style.opacity = alpha;
    };
    if (a?.img !== currentPrint || (b?.img || null) !== base.querySelector('.gate-incoming')) {
      for (const el of base.querySelectorAll('.gate-still')) el.remove();
      if (a?.img) { a.img.className = 'gate-still'; base.append(a.img); }
      if (b?.img) { b.img.className = 'gate-still gate-incoming'; base.append(b.img); }
      currentPrint = a?.img;
    }
    top(a, idxA, 1);
    top(b, idxB, cut.blend);
    if (!a && !reduced && poster) {
      poster.style.transform = `scale(1.038) translate3d(${cx * -0.76}%,${cy * -0.58}%,0)`;
    }
    if (arch) arch.style.opacity = '0';
    mist.style.opacity = reduced ? '0' : String(Math.sin(Math.PI * crossing) * 0.72);
    gateLayer.style.opacity = String(1 - ramp(0.06, 0.96, crossing));
  }

  function contactPrint() {
    gateLayer.classList.remove('has-film');
    fallback = true;
    useGL = false;
  }

  function render(cut, pos, time, dt, crossing = 0) {
    if (birds) {
      const bird = (1 - ramp(0.28, 0.56, pos)).toFixed(3);
      if (bird !== lastBird) { birds.style.opacity = bird; lastBird = bird; }
      if (reduced) birds.style.opacity = '0';
    }
    const damp = 1 - Math.exp(-Math.max(0.001, dt) * 5);
    cx += (pointer.x - cx) * damp;
    cy += (pointer.y - cy) * damp;
    pulse.z += dt;
    if (useGL && cut.a >= 0 && !lost) {
      if (crossing === 0 && maxPixels > 320000 && dt > 0.061 && ++slowFrames >= 9) {
        slowFrames = 0;
        maxPixels = Math.max(320000, maxPixels * 0.57);
        resize();
      } else if (dt < 0.044) slowFrames = Math.max(0, slowFrames - 1);
      try {
        paint(cut, pos, time, dt, crossing);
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
    print(cut, time, crossing);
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
    if (arch) { arch.replaceChildren(); arch.style.opacity = ''; }
    for (const el of base.querySelectorAll('.gate-still')) el.remove();
    for (const tx of textures.values()) tx.dispose();
    textures.clear();
    gpu?.neutral.dispose();
    gpu?.emptyAlpha.dispose();
    gpu?.material.dispose();
    gpu?.mesh.geometry.dispose();
    gpu = null;
    cinema3D?.dispose?.();
    homeDpr();
  }

  return {
    pointer, render, resize, homeDpr, dispose,
    canProject: () => useGL && !lost,
    pulse(x, y) { pulse.set(x, y, 0.001, 0.96); }
  };
}
