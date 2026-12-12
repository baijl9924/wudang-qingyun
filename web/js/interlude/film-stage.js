/** Reuse the main WebGL2 renderer. The contact print remains in the DOM
 * under the controls so lack/loss of GL never strands a visitor in darkness. */
import * as THREE from 'three';
import { vertexShader, fragmentShader } from './film-shader.js?v=2';
import { gatePose, lens, ramp } from './interlude-config.js?v=4';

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
  let maxPixels = software ? 630000 : 2810000;
  let ratio = 1;
  let lastBird = '';
  let lastArch = null;
  let cx = 0, cy = 0;
  const pointer = new THREE.Vector2();
  const pulse = new THREE.Vector4(.5, .72, 3, 0);

  function resize() {
    const { innerWidth: w, innerHeight: h } = window;
    ratio = w / Math.max(1, h);
    if (!useGL || !renderer || lost || snap) return;
    const dpr = Math.min(Math.sqrt(maxPixels / (w * h)), window.devicePixelRatio || 1, 1.75);
    if (Math.abs(renderer.getPixelRatio() - dpr) > .01) renderer.setPixelRatio(dpr);
  }

  function homeDpr() {
    if (renderer && savedDpr !== renderer.getPixelRatio()) renderer.setPixelRatio(savedDpr);
  }

  function setup() {
    const neutral = new THREE.DataTexture(new Uint8Array([95, 104, 0, 0]), 1, 1);
    neutral.needsUpdate = true;
    const uniforms = {};
    for (const key of ['PhotoA','PhotoB','FieldA','FieldB','Flow','Gate','World']) uniforms['u'+key] = { value: neutral };
    for (const key of ['CropA', 'CropB', 'Arch']) uniforms['u'+key] = { value: new THREE.Vector4() };
    for (const key of ['Time','Aspect','Mix','From','To','Exit','Reveal']) uniforms['u'+key] = { value: 0 };
    uniforms.uCamera = { value: new THREE.Vector2() };
    uniforms.uSun = { value: new THREE.Vector2() };
    uniforms.uGesture = { value: pulse };
    const material = new THREE.ShaderMaterial({
      name: 'WudangBreathingPrint', uniforms, vertexShader, fragmentShader,
      depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    gpu = { scene, mesh, material, uniforms, neutral, camera: new THREE.OrthographicCamera(-1,1,1,-1,0,1) };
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

  // Both the outgoing and incoming prints retain their own moving crop.
  function input(suffix, i, cell, edit, frame) {
    const u = gpu.uniforms;
    const { img, map, tall } = cell;
    const crop = lens(edit.shots[i], frame, ratio, img.naturalWidth / img.naturalHeight, tall);
    u['uPhoto'+suffix].value = texture(img);
    u['uField'+suffix].value = texture(map);
    u['uCrop'+suffix].value.fromArray(crop);
  }

  function paint(cut, pose, time, crossing) {
    if (!gpu) setup();
    const edit = media.getEdit();
    const u = gpu.uniforms;
    const a = media.get(cut.a);
    input('A', cut.a, a, edit, cut.frame);
    if (cut.b >= 0) input('B', cut.b, media.get(cut.b), edit, cut.frame);
    u.uFrom.value = cut.a;
    u.uTo.value = cut.b;
    u.uMix.value = cut.blend;
    u.uAspect.value = ratio;
    u.uTime.value = time;
    u.uCamera.value.set(.009*Math.sin(time*.41) - .029*cx, .004*Math.cos(.58*time) - .018*cy);
    u.uSun.value.set(a.tall ? .777 : .824, a.tall ? .172 : .215);
    u.uFlow.value = texture(media.layer('breath'), true);
    u.uArch.value.set(pose.w, pose.h, pose.footing, pose.arrive);
    u.uGate.value = texture(media.layer('gate'));
    u.uWorld.value = snap || gpu.neutral;
    u.uExit.value = snap ? crossing : 0;
    u.uReveal.value = Math.sin(Math.PI * crossing);
    // Scope the error hook to this program only. Leave the scene's normal
    // renderer settings, target, shadows and error handling intact.
    const debug = renderer.debug;
    const previous = debug.onShaderError;
    let failed = false;
    try {
      debug.onShaderError = (...args) => { failed = true; previous?.(...args); };
      renderer.render(gpu.scene, gpu.camera);
    } finally { debug.onShaderError = previous; }
    if (failed) throw new Error('Film shader unavailable');
  }

  function mountArch() {
    const gate = media.layer('gate');
    if (!gate || gate === lastArch) return;
    arch.replaceChildren(gate, gate.cloneNode());
    lastArch = gate;
  }

  function print(cut, pose, time, crossing) {
    const a = media.get(cut.a);
    const b = media.get(cut.b);
    const top = (pic, i, alpha) => {
      if (!pic) return;
      const { img, tall } = pic;
      const box = lens(media.getEdit().shots[i],cut.frame,ratio,img.naturalWidth/img.naturalHeight,tall,reduced);
      const [x,y,w,h] = box;
      img.style.transformOrigin = '0 0';
      img.style.transform = `translate3d(${-100*x/w}%,${-100*y/h}%,0) scale(${1/w},${1/h})`;
      img.style.opacity = alpha;
    };
    if (a?.img !== currentPrint || (b?.img || null) !== base.querySelector('.gate-incoming')) {
      for (const el of base.querySelectorAll('.gate-still')) el.remove();
      if (a) { a.img.className = 'gate-still'; base.append(a.img); }
      if (b) { b.img.className = 'gate-still gate-incoming'; base.append(b.img); }
      currentPrint = a?.img;
    }
    top(a, cut.a, 1);
    top(b, cut.b, cut.blend);
    if (!a && !reduced) {
      poster.style.transform = `scale(1.038) translate3d(${cx * -.76}%,${cy * -.58}%,0)`;
    }
    const mirror = cut.a === 3 ? 1 : cut.b === 3 ? cut.blend : 0;
    arch.style.opacity = String(pose.arrive * mirror);
    if (mirror > 0) {
      mountArch();
      for (const [i, image] of Array.from(arch.children).entries()) {
        image.style.height = `${pose.h * 100}%`;
        image.style.top = `${(pose.footing - (i === 0 ? pose.h : 0))*100}%`;
        image.style.width = `${pose.w * 100}%`;
      }
    }
    mist.style.opacity = reduced ? '0' : String(Math.sin(Math.PI * crossing) * .83);
    gateLayer.style.opacity = String(1 - ramp(.06, .96, crossing));
  }

  function contactPrint() {
    gateLayer.classList.remove('has-film');
    fallback = true;
    useGL = false;
  }

  function render(cut, pos, time, dt, crossing = 0, frameDt = dt) {
    const bird = (1-ramp(.53,.88,pos)).toFixed(3);
    if (bird !== lastBird) { birds.style.opacity = bird; lastBird = bird; }
    if (reduced) birds.style.opacity = '0';
    const pose = gatePose(pos, ratio, crossing, reduced);
    const damp = 1-Math.exp(-Math.max(.001,dt)*5);
    cx += (pointer.x-cx)*damp;
    cy += (pointer.y-cy)*damp;
    pulse.z += dt;
    if (useGL && cut.a >= 0 && !lost) {
      if (!snap && maxPixels > 320000 && frameDt > .061 && ++slowFrames >= 9) {
        slowFrames = 0;
        maxPixels = Math.max(320000, maxPixels * .57);
        resize();
      } else if (frameDt < .044) slowFrames = Math.max(0, slowFrames-1);
      try {
        paint(cut,pose,time,crossing);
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
    print(cut,pose,time,crossing);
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
    gateLayer.classList.remove('projecting','has-film');
    gateLayer.style.opacity = '';
    birds.style.opacity = '';
    mist.style.opacity = '0';
    arch.replaceChildren();
    arch.style.opacity = '';
    for (const el of base.querySelectorAll('.gate-still')) el.remove();
    for (const tx of textures.values()) tx.dispose();
    textures.clear();
    gpu?.neutral.dispose();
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
    pulse(x,y) { pulse.set(x, y, .001, .94); }
  };
}
