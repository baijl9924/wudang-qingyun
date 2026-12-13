import { VIEW, HIT, CLEAR, SEAL } from './summit-walk.js?v=1';
import { paintInk } from './summit-ink.js?v=1';

export function createSummitRecall({
  THREE, state, camera, scrollCtrl, cloudIp, mirrorWater, adaptiveQuality, prefersReduced, playWaterDropChime
}) {
  const pool = mirrorWater.mirrorTerrace4;
  const { uInk, uMemory, uLanding } = pool.refl.material.uniforms;
  const landing = new THREE.Vector3(uLanding.value.x, pool.yPos, uLanding.value.y);
  const star = document.getElementById('summitStar');
  const verse = document.getElementById('summitVerse');
  const smooth = THREE.MathUtils.smoothstep;
  const source = new THREE.Vector3(), start = new THREE.Vector3(), end = new THREE.Vector3();
  let captured = false, contacted = false, active = false, previous = 0, hushUntil = 0;
  let painted = '', failed = false, lastPaint = -1, lastHold = false;
  function prepare(memory, saver) {
    if (failed || !memory) return;
    const key = memory.kind + (memory.squirrel && !saver ? '+' : '');
    if (key === painted) return;
    try {
      let tex = uInk.value;
      if (!tex) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 512;
        tex = uInk.value = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
      }
      paintInk(tex.image, memory.kind, memory.squirrel && !saver);
      tex.needsUpdate = true;
      painted = key;
    } catch (err) {
      failed = true;
      uInk.value?.dispose();
      uInk.value = null;
      console.warn('Summit ink unavailable, retaining the original reflection', err);
    }
  }
  function captureSource() {
    const points = cloudIp.starPoints;
    // Keep the original constellation intact. Use a ray through the cloud gap
    // when the stars are dim or outside the current safe frame.
    source.set(0.16, 0.48, 0.5).unproject(camera);
    source.sub(camera.position).normalize().multiplyScalar(24).add(camera.position);
    if (!points.parent.visible || points.material.uniforms.uOpacity.value < 0.12) return;
    points.updateWorldMatrix(true, false);
    const attr = points.geometry.attributes.position;
    let best = Infinity;
    for (let i = 0; i < attr.count; i++) {
      start.fromBufferAttribute(attr, i).applyMatrix4(points.matrixWorld);
      end.copy(start).project(camera);
      const score = Math.abs(end.x - 0.16) + Math.abs(end.y - 0.55);
      if (score < best && Math.abs(end.x) < 0.72 && end.y > 0.2 && end.y < 0.72 && Math.abs(end.z) < 1) {
        best = score;
        source.copy(start);
      }
    }
  }
  function light(p, saver) {
    if (!star) return;
    const show = !prefersReduced && p < HIT;
    if (!show) { star.style.opacity = '0'; return; }
    if (!captured) { captureSource(); captured = true; }
    start.copy(source).project(camera);
    end.copy(landing).project(camera);
    const u = smooth(p, 0.928, HIT);
    const bow = Math.sin(Math.PI * u);
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    const x = (1 + start.x * (1-u) + end.x * u) * vw * 0.5 + bow * Math.min(vw * 0.22, vh * 0.32);
    const y = (1 - start.y * (1-u) - end.y * u) * vh * 0.5;
    star.style.opacity = smooth(p, VIEW, 0.926);
    star.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${u * 62 - 19}deg)`;
    star.style.setProperty('--trail', saver ? '0px' : `${bow * 46}px`);
  }
  function update(t) {
    const p = state.currentP;
    if (p < 0.045 && !state.interludeActive) contacted = false;
    const show = p > VIEW && p <= SEAL && !state.inspecting && !state.inEpilogue &&
      !state.interludeActive && !state.portalZooming && state.entered;
    const crossing = show && previous >= VIEW && previous < HIT && p >= HIT && !contacted;
    previous = p;
    if (show !== active) {
      active = show;
      document.body.classList.toggle('summit-recall', show);
      if (!show) {
        lastPaint = -1;
        uMemory.value.x = -1;
        captured = false;
        document.body.classList.remove('summit-water');
        verse?.setAttribute('aria-hidden', 'true');
      }
    }
    if (!show) return;
    const memory = scrollCtrl.getMemory();
    const saver = prefersReduced || adaptiveQuality.getTier() !== 'high';
    prepare(memory, saver);
    if (p < HIT || lastPaint < HIT) light(p, saver);
    if (crossing) {
      contacted = true;
      if (!prefersReduced) mirrorWater.triggerRipple(pool, landing.x, landing.z, 1.08, t);
      if (state.audioOn && !document.hidden && performance.now() > hushUntil && !scrollCtrl.holding()) {
        playWaterDropChime(landing.x, landing.z);
      }
    }
    const phase = p >= HIT && p < CLEAR ? (p - HIT) * 100 : -1;
    const layer = failed || !memory ? -1 : memory.kind === 'beams' ? 1 : 0;
    const detail = prefersReduced ? -1 : !saver && memory?.squirrel ? 1 : 0;
    uMemory.value.set(phase, Math.min(9.5, camera.aspect * 7.95), layer, detail);
    const holding = scrollCtrl.holding();
    if (p === lastPaint && holding === lastHold) return;
    lastPaint = p;
    lastHold = holding;
    const ink = p < CLEAR;
    document.body.classList.toggle('summit-water', ink);
    const fade = holding ? 0 : 1;
    const a = fade * smooth(p, CLEAR, 0.977);
    const b = fade * smooth(p, 0.975, 0.982);
    if (verse) {
      verse.style.opacity = a;
      if (verse.lastElementChild) verse.lastElementChild.style.opacity = b;
      const hidden = b < 0.5 ? 'true' : 'false';
      if (verse.getAttribute('aria-hidden') !== hidden) verse.setAttribute('aria-hidden', hidden);
    }
  }
  return {
    pitch: p => smooth(p, 0.927, HIT) * (1 - smooth(p, CLEAR, SEAL)) * 0.087,
    chord() { hushUntil = performance.now() + 5500; },
    update, dispose() { uInk.value?.dispose(); }
  };
}
