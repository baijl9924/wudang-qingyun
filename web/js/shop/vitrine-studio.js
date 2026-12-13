/**
 * Wudang Craft Atelier — Three.js 3D Turntable Vitrine Stage Controller
 * Manages renderer, dark-museum softbox PMREM, studio lights, marble plinth,
 * orbit/drag rotation, lazy GLB loading, Twelve-Beams explode, postcard flip,
 * resize observer, RAF loop, and clean WebGL disposal.
 */

import * as THREE from 'three';
import { createWudangGltfLoader } from '../opening/gltf-loader.js?v=1';
import {
  sanitizeGlbUrl, isReducedMotion, createPlinthTopTexture,
  createVitrinePbrMaps, buildFigurineMaterials, disposeObjectResources
} from './vitrine-materials.js?v=1';
import { create3DPostcardExhibit } from './vitrine-postcard-3d.js?v=3';

export function createVitrineStudio({
  state, getActiveItem, getSelectedFinish, getUnlockedWonders, getLiveShichenState = () => null,
  getCanvasWrap, getStageCol, getLightBtn,
  setLoaderState, hideLoader,
  syncAutoRotateUI, syncExplodeButtonInPlace, syncFlipButtonInPlace,
  playUiFoley, onDisposeExternal
}) {
  let renderer = null, scene = null, camera = null;
  let pmremRT = null, plinthTopTex = null, pbrMaps = {};
  let keyLight = null, rimLight = null, fillLight = null, hemiLight = null;
  let plinthGroup = null, flightStandGroup = null, modelStage = null, gltfLoader = null;
  let resizeObserver = null, resizeListener = null;
  let rafId = 0, lastFrameTs = 0, loadSeq = 0, stageInitialized = false;
  let activeModelWrap = null, activeModelItem = null;
  let activeMovables = [], activeGuideLines = null, activeGuideMat = null;
  const glbCache = new Map();
  const glbPending = new Map();

  const flipAnim = {
    active: false, startMs: 0, durationMs: 420,
    fromY: 0, toY: 0, fromPitch: 0.13, toPitch: 0.13
  };

  const orbit = {
    rotY: -0.22, targetRotY: -0.22, velY: 0,
    pitch: 0.22, targetPitch: 0.22,
    zoom: 1.0, targetZoom: 1.0,
    dragging: false, pointerId: null, pointerType: 'mouse',
    startX: 0, startY: 0, axisLocked: false,
    lastX: 0, lastY: 0, lastTs: 0
  };

  function isOccluded() {
    if (typeof document === 'undefined') return false;
    return Boolean(
      document.hidden
      || document.body.classList.contains('shichen-open')
      || document.body.classList.contains('lightbox-open')
    );
  }

  function clearActiveModel() {
    if (!modelStage) return;
    if (activeModelWrap) {
      if (typeof activeModelWrap.userData?.markDisposed === 'function') {
        activeModelWrap.userData.markDisposed();
      }
      const isCard = Boolean(activeModelWrap.userData?.isPostcardExhibit);
      modelStage.remove(activeModelWrap);
      disposeObjectResources(activeModelWrap, { disposeGeometry: isCard, onlyShopOwned: true });
      activeModelWrap = null;
    }
    activeModelItem = null;
    if (activeGuideLines) { activeGuideLines.geometry.dispose(); activeGuideLines = null; }
    if (activeGuideMat) { activeGuideMat.dispose(); activeGuideMat = null; }
    activeMovables = [];
  }

  function handleVisibilityChange() {
    if (!document.hidden && state.inView && !state.disposed) wakeLoop();
  }

  function handlePageShow(e) {
    if (e && e.persisted && !state.disposed && state.inView) {
      renderOneFrame();
      wakeLoop();
    }
  }

  function rebuildEnvironment() {
    if (!renderer || !scene) return;
    if (pmremRT) {
      try { pmremRT.dispose(); } catch (_) {}
      pmremRT = null;
    }
    // Custom Dark-Museum Luxury Softbox Studio PMREM (replaces flat white RoomEnvironment!)
    const pmremGen = new THREE.PMREMGenerator(renderer);
    const studioScene = new THREE.Scene();
    studioScene.background = new THREE.Color(0x0b0e15);
    const addStrip = (w, h, colorHex, intensity, pos, lookAt) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex).multiplyScalar(intensity), side: THREE.DoubleSide })
      );
      m.position.set(pos[0], pos[1], pos[2]);
      m.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      studioScene.add(m);
    };
    addStrip(3.8, 9.5, 0xfff2da, 5.8, [7.2, 4.6, 5.6], [0, 0.8, 0]);
    addStrip(8.0, 5.5, 0xedf4ff, 3.0, [0.0, 8.6, 1.0], [0, 0.5, 0]);
    addStrip(2.8, 8.5, 0xffd07a, 6.4, [-6.4, 3.8, -5.8], [0, 0.8, 0]);
    addStrip(4.6, 6.0, 0x8fc0d8, 2.2, [-6.8, 2.2, 4.6], [0, 0.7, 0]);
    addStrip(14.0, 14.0, 0x1e2530, 0.7, [0, -5.2, 0], [0, 0, 0]);

    pmremRT = pmremGen.fromScene(studioScene, 0.032);
    studioScene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    pmremGen.dispose();
    scene.environment = pmremRT.texture;
    scene.environmentIntensity = 1.06;
  }

  function dispose() {
    state.disposed = true;
    stopLoop();
    try {
      if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
      if (resizeListener) { window.removeEventListener('resize', resizeListener); resizeListener = null; }
      if (typeof onDisposeExternal === 'function') onDisposeExternal();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('pagehide', handlePageHide);
      clearActiveModel();
      glbPending.clear();
      for (const cachedScene of glbCache.values()) {
        disposeObjectResources(cachedScene, { disposeGeometry: true, onlyShopOwned: false });
      }
      glbCache.clear();
      if (plinthGroup) disposeObjectResources(plinthGroup, { disposeGeometry: true, onlyShopOwned: false });
      if (pmremRT) { pmremRT.dispose(); pmremRT = null; }
      if (plinthTopTex) { plinthTopTex.dispose(); plinthTopTex = null; }
      for (const tx of Object.values(pbrMaps || {})) {
        if (tx && typeof tx.dispose === 'function') tx.dispose();
      }
      pbrMaps = {};
      if (renderer) { renderer.dispose(); renderer = null; }
    } catch (_) {}
  }

  function handlePageHide(e) {
    // Preserve full WebGL state when browser stores page in bfcache
    if (e && e.persisted) { stopLoop(); return; }
    dispose();
  }

  function initThreeStage(canvasWrap) {
    if (renderer || state.disposed) return;
    if (typeof WebGLRenderingContext === 'undefined') {
      setLoaderState('当前浏览器未启用 WebGL，可浏览右侧展品工艺规制', { spinner: false, retry: false });
      return;
    }
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (_) {
      setLoaderState('当前设备暂无法创建三维展台，可浏览右侧展品工艺规制', { spinner: false, retry: false });
      return;
    }

    const isMobileVitrine = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || window.innerWidth < 820;
    const w = Math.max(240, canvasWrap.clientWidth || 640);
    const h = Math.max(240, canvasWrap.clientHeight || 440);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileVitrine ? 1.5 : 2));
    renderer.setSize(w, h, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    canvasWrap.appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      state.contextLost = true;
      stopLoop();
      setLoaderState('三维画布上下文已暂停，稍候自动恢复', { spinner: false, retry: false });
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      if (state.disposed) return;
      state.contextLost = false;
      rebuildEnvironment();
      if (plinthTopTex) plinthTopTex.needsUpdate = true;
      if (activeModelWrap?.userData?.isPostcardExhibit && typeof activeModelWrap.userData.repaint === 'function') {
        activeModelWrap.userData.repaint();
      }
      if (activeModelWrap) hideLoader();
      else loadModelForActiveItem();
      renderOneFrame();
      wakeLoop();
    });

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    camera.position.set(0, 1.35, 5.65);
    camera.lookAt(0, 0.56, 0);

    rebuildEnvironment();
    pbrMaps = createVitrinePbrMaps();

    hemiLight = new THREE.HemisphereLight(0xf5e8d2, 0x161d28, 0.52);
    scene.add(hemiLight);

    keyLight = new THREE.DirectionalLight(0xfff1d6, 2.45);
    keyLight.position.set(3.6, 5.4, 4.4);
    keyLight.castShadow = true;
    const shadowRes = isMobileVitrine ? 1024 : 2048;
    keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    Object.assign(keyLight.shadow.camera, { near: 1, far: 14, left: -2.6, right: 2.6, top: 2.6, bottom: -2.6 });
    keyLight.shadow.bias = -0.00018;
    keyLight.shadow.normalBias = 0.036;
    scene.add(keyLight);

    rimLight = new THREE.DirectionalLight(0xe4bc6c, 1.85);
    rimLight.position.set(-4.2, 3.2, -3.8);
    scene.add(rimLight);

    fillLight = new THREE.DirectionalLight(0x8cb8d4, 0.68);
    fillLight.position.set(-3.0, 1.7, 3.6);
    scene.add(fillLight);

    plinthGroup = new THREE.Group();
    plinthTopTex = createPlinthTopTexture();
    const lacquerMat = new THREE.MeshPhysicalMaterial({
      color: 0x141922, roughness: 0.28, metalness: 0.18, clearcoat: 0.65, clearcoatRoughness: 0.24
    });
    const topDiskMat = new THREE.MeshPhysicalMaterial({
      map: plinthTopTex, roughness: 0.34, metalness: 0.22, clearcoat: 0.55, clearcoatRoughness: 0.22
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af6a, roughness: 0.26, metalness: 0.88 });

    const upperDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(1.12, 1.18, 0.13, 48),
      [lacquerMat, topDiskMat, lacquerMat]
    );
    upperDeck.position.y = -0.065;
    upperDeck.receiveShadow = true;

    const lowerBase = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.28, 0.13, 48), lacquerMat);
    lowerBase.position.y = -0.195;
    lowerBase.receiveShadow = true;

    const brassRim = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.014, 12, 64), brassMat);
    brassRim.rotation.x = Math.PI / 2;
    brassRim.position.y = -0.002;

    const brassBaseRim = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.011, 10, 64), brassMat);
    brassBaseRim.rotation.x = Math.PI / 2;
    brassBaseRim.position.y = -0.13;

    plinthGroup.add(upperDeck, lowerBase, brassRim, brassBaseRim);
    scene.add(plinthGroup);

    flightStandGroup = new THREE.Group();
    // Flush magnetic brass flight stand cupping Feishu's belly cleanly at Y=0.568 (ZERO chest impalement!)
    const standCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.18),
      new THREE.Vector3(0, 0.24, -0.22),
      new THREE.Vector3(0, 0.45, -0.10),
      new THREE.Vector3(0, 0.565, 0.00)
    ]);
    const rodMesh = new THREE.Mesh(new THREE.TubeGeometry(standCurve, 24, 0.017, 10, false), brassMat);
    const socketMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 0.04, 24), brassMat);
    socketMesh.position.set(0, 0.02, -0.18);
    const cradleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.026, 0.022, 16), brassMat);
    cradleCap.position.set(0, 0.568, 0.00);
    flightStandGroup.add(rodMesh, socketMesh, cradleCap);
    flightStandGroup.visible = false;
    plinthGroup.add(flightStandGroup);

    modelStage = new THREE.Group();
    plinthGroup.add(modelStage);

    gltfLoader = createWudangGltfLoader();

    canvasWrap.addEventListener('pointerdown', (e) => {
      if (orbit.dragging || !e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      flipAnim.active = false;
      orbit.dragging = true;
      orbit.pointerId = e.pointerId;
      orbit.pointerType = e.pointerType || 'mouse';
      orbit.startX = e.clientX;
      orbit.startY = e.clientY;
      orbit.axisLocked = orbit.pointerType !== 'touch';
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.lastTs = performance.now();
      orbit.velY = 0;
      if (orbit.axisLocked) {
        canvasWrap.classList.add('is-dragging');
        try { canvasWrap.setPointerCapture(e.pointerId); } catch (_) {}
      }
      wakeLoop();
    });

    canvasWrap.addEventListener('pointermove', (e) => {
      if (!orbit.dragging || e.pointerId !== orbit.pointerId) return;
      if (!orbit.axisLocked) {
        const adx = Math.abs(e.clientX - orbit.startX);
        const ady = Math.abs(e.clientY - orbit.startY);
        if (adx < 5 && ady < 5) return;
        if (ady > adx * 1.15) {
          orbit.dragging = false;
          orbit.pointerId = null;
          return;
        }
        orbit.axisLocked = true;
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;
        orbit.lastTs = performance.now();
        canvasWrap.classList.add('is-dragging');
        try { canvasWrap.setPointerCapture(e.pointerId); } catch (_) {}
        return;
      }
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      const now = performance.now();
      const dt = Math.max(0.008, Math.min(0.06, (now - orbit.lastTs) / 1000));
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.lastTs = now;

      const dRot = dx * 0.011;
      orbit.targetRotY += dRot;
      orbit.rotY = orbit.targetRotY;
      orbit.velY = orbit.velY * 0.5 + (dRot / dt) * 0.5;
      orbit.targetPitch = THREE.MathUtils.clamp(orbit.targetPitch + dy * 0.0055, -0.22, 0.72);
      wakeLoop();
    });

    const endDrag = (e) => {
      if (!orbit.dragging || e.pointerId !== orbit.pointerId) return;
      const wasLocked = orbit.axisLocked;
      orbit.dragging = false;
      orbit.pointerId = null;
      canvasWrap.classList.remove('is-dragging');
      try {
        if (canvasWrap.hasPointerCapture(e.pointerId)) canvasWrap.releasePointerCapture(e.pointerId);
      } catch (_) {}
      // Do not inject rotational flick inertia when browser cancels pointer for vertical touch scrolling
      if (wasLocked && e.type !== 'pointercancel' && e.type !== 'lostpointercapture' && (performance.now() - orbit.lastTs <= 90)) {
        orbit.targetRotY += THREE.MathUtils.clamp(orbit.velY * 0.16, -0.9, 0.9);
      }
      wakeLoop();
    };
    canvasWrap.addEventListener('pointerup', endDrag);
    canvasWrap.addEventListener('pointercancel', endDrag);
    canvasWrap.addEventListener('lostpointercapture', endDrag);

    canvasWrap.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      orbit.targetZoom = THREE.MathUtils.clamp(orbit.targetZoom + (e.deltaY > 0 ? 0.12 : -0.12), 0.72, 1.38);
      wakeLoop();
    }, { passive: false });

    const onResize = () => {
      if (state.disposed || state.contextLost || !renderer || !camera || !canvasWrap) return;
      const rw = Math.max(240, canvasWrap.clientWidth || 640);
      const rh = Math.max(240, canvasWrap.clientHeight || 440);
      const dprCap = (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || window.innerWidth < 820) ? 1.5 : 2;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
      renderOneFrame();
    };
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(canvasWrap);
    } else {
      resizeListener = onResize;
      window.addEventListener('resize', resizeListener);
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('pagehide', handlePageHide);
  }

  function ensureStageReady() {
    const canvasWrap = getCanvasWrap();
    if (stageInitialized || state.disposed || !canvasWrap) return;
    stageInitialized = true;
    initThreeStage(canvasWrap);
    applyStudioLighting();
    loadModelForActiveItem();
  }

  function applyStudioLighting() {
    if (!keyLight || !rimLight || !fillLight || !hemiLight) return;
    const cool = state.lightMode === 'cool';
    keyLight.color.setHex(cool ? 0xeaf4ff : 0xfff1d6);
    keyLight.intensity = cool ? 2.28 : 2.52;
    rimLight.color.setHex(cool ? 0x92c8e0 : 0xe4bc6c);
    rimLight.intensity = cool ? 1.80 : 1.88;
    fillLight.color.setHex(cool ? 0xc2dce8 : 0x8cb8d4);
    hemiLight.color.setHex(cool ? 0xdcebf5 : 0xf5e8d2);
    const stageCol = getStageCol();
    const lightBtn = getLightBtn();
    if (stageCol) stageCol.classList.toggle('light-cool', cool);
    if (lightBtn) {
      lightBtn.textContent = cool ? '清岚光' : '暖金光';
      lightBtn.setAttribute('aria-pressed', cool ? 'true' : 'false');
    }
    renderOneFrame();
  }

  function applyFinishToActiveModel(item, finishId) {
    if (!activeModelWrap || !activeModelItem || activeModelItem.id !== item.id) return;
    if (item.kind === 'postcard' && typeof activeModelWrap.userData?.updateMotif === 'function') {
      activeModelWrap.userData.updateMotif(finishId);
      wakeLoop();
      return;
    }
    disposeObjectResources(activeModelWrap, { disposeGeometry: false, onlyShopOwned: true });
    const matPicker = buildFigurineMaterials(item.id, finishId, pbrMaps);
    activeModelWrap.traverse((obj) => {
      if (!obj.isMesh) return;
      if (!obj.userData.origMatName) {
        const m = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        obj.userData.origMatName = m?.name || '';
      }
      obj.material = matPicker(obj.name || '', obj.userData.origMatName);
      obj.castShadow = true;
      obj.receiveShadow = true;
    });
    renderOneFrame();
  }

  function mountPostcardExhibit(item) {
    clearActiveModel();
    const fin = getSelectedFinish(item);
    const wrap = create3DPostcardExhibit(fin.id, getUnlockedWonders, () => renderOneFrame(), getLiveShichenState);
    activeModelWrap = wrap;
    activeModelItem = item;
    modelStage.add(wrap);
    if (flightStandGroup) flightStandGroup.visible = false;

    state.exploded = false;
    state.explodeVal = 0;
    state.postcardBack = false;
    orbit.targetRotY = item.camera?.initRotY ?? 0.28;
    orbit.rotY = isReducedMotion() ? orbit.targetRotY : orbit.targetRotY - 0.28;
    orbit.targetPitch = item.camera?.initPitch ?? 0.14;
    orbit.targetZoom = 1.0;

    hideLoader();
    renderOneFrame();
    wakeLoop();
  }

  function mountParsedModel(item, parsedScene) {
    clearActiveModel();
    const clone = parsedScene.clone(true);
    clone.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(clone);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    rawBox.getSize(rawSize);
    rawBox.getCenter(rawCenter);

    const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
    const s = (item.camera?.scaleTarget || 2.15) / maxDim;
    const cradleY = item.camera?.flightStand ? 0.578 : 0.0;
    const zOff = Number(item.camera?.zOffset || 0);
    clone.scale.setScalar(s);
    clone.position.set(-rawCenter.x * s, -rawBox.min.y * s + (item.camera?.elevY || 0) - cradleY, -rawCenter.z * s + zOff);

    const wrap = new THREE.Group();
    wrap.position.set(0, cradleY, 0);
    wrap.userData.baseY = cradleY;
    wrap.add(clone);

    activeMovables = [];
    if (item.camera?.explodable) {
      const guideVerts = [];
      clone.traverse((obj) => {
        if (!obj.isMesh) return;
        const ex = obj.userData || {};
        if (ex.kind === 'beam') {
          const dir = Array.isArray(ex.dir) ? ex.dir : [1, 0];
          const basePos = obj.position.clone();
          const tier = Number(ex.tier || 0);
          const yCoord = Number(ex.y ?? basePos.y);
          activeMovables.push({ obj, kind: 'beam', tier, dirX: dir[0], dirZ: dir[1], basePos });
          // Emit one dashed guide line per beam (skip wedge child duplicates)
          if (!String(obj.name || '').includes('Wedge')) {
            guideVerts.push(0, yCoord, 0, dir[0] * 0.52, yCoord + (tier - 1) * 0.14, dir[1] * 0.52);
          }
        } else if (ex.kind === 'crown') {
          activeMovables.push({ obj, kind: 'crown', basePos: obj.position.clone() });
        }
      });

      if (guideVerts.length) {
        activeGuideMat = new THREE.LineDashedMaterial({
          color: 0xf2cf82, dashSize: 0.055, gapSize: 0.036, transparent: true, opacity: 0, depthWrite: false
        });
        const gGeo = new THREE.BufferGeometry();
        gGeo.setAttribute('position', new THREE.Float32BufferAttribute(guideVerts, 3));
        activeGuideLines = new THREE.LineSegments(gGeo, activeGuideMat);
        activeGuideLines.computeLineDistances();
        activeGuideLines.visible = false;
        clone.add(activeGuideLines);
      }
    }

    activeModelWrap = wrap;
    activeModelItem = item;
    modelStage.add(wrap);
    if (flightStandGroup) flightStandGroup.visible = Boolean(item.camera?.flightStand);

    const fin = getSelectedFinish(item);
    applyFinishToActiveModel(item, fin.id);

    state.exploded = false;
    state.explodeVal = 0;
    state.postcardBack = false;
    orbit.targetRotY = item.camera?.initRotY ?? 0.35;
    orbit.rotY = isReducedMotion() ? orbit.targetRotY : orbit.targetRotY - 0.28;
    orbit.targetPitch = item.camera?.initPitch ?? 0.22;
    orbit.targetZoom = 1.0;

    hideLoader();
    renderOneFrame();
    wakeLoop();
  }

  function loadModelForActiveItem() {
    const item = getActiveItem();
    if (!item || !modelStage) return;
    const seq = ++loadSeq;

    if (item.kind === 'postcard') {
      mountPostcardExhibit(item);
      return;
    }

    if (!gltfLoader) return;
    const url = sanitizeGlbUrl(item.glbUrl);
    if (!url) {
      setLoaderState('展品模型路径校验未通过', { spinner: false, retry: false });
      return;
    }
    if (glbCache.has(url)) {
      mountParsedModel(item, glbCache.get(url));
      return;
    }

    // Clear previous exhibit cleanly before async load so stale meshes cannot be mutated mid-flight
    flipAnim.active = false;
    clearActiveModel();
    if (flightStandGroup) flightStandGroup.visible = false;
    renderOneFrame();
    setLoaderState(`正在入柜《${item.title.split('·')[0].trim()}》3D 原模…`, { spinner: true, retry: false });

    let pendingPromise = glbPending.get(url);
    if (!pendingPromise) {
      pendingPromise = new Promise((resolve, reject) => {
        gltfLoader.load(
          url,
          (gltf) => {
            glbPending.delete(url);
            if (!gltf || !gltf.scene) { reject(new Error('Empty GLTF scene')); return; }
            if (state.disposed) {
              disposeObjectResources(gltf.scene, { disposeGeometry: true, onlyShopOwned: false });
              reject(new Error('Disposed'));
              return;
            }
            glbCache.set(url, gltf.scene);
            resolve(gltf.scene);
          },
          undefined,
          (err) => {
            glbPending.delete(url);
            reject(err || new Error('GLB load failed'));
          }
        );
      });
      glbPending.set(url, pendingPromise);
    }

    pendingPromise.then(
      (sceneObj) => {
        if (state.disposed || seq !== loadSeq) return;
        mountParsedModel(item, sceneObj);
      },
      () => {
        if (!state.disposed && seq === loadSeq) {
          setLoaderState('三维展品加载受阻，可点击重试或先浏览右侧工艺说明', { spinner: false, retry: true });
        }
      }
    );
  }

  function applyExplodePositions(ev) {
    const tierEase = [
      THREE.MathUtils.smoothstep(ev, 0.00, 0.70),
      THREE.MathUtils.smoothstep(ev, 0.14, 0.84),
      THREE.MathUtils.smoothstep(ev, 0.26, 0.96)
    ];
    const crownE = THREE.MathUtils.smoothstep(ev, 0.34, 1.00);
    for (const m of activeMovables) {
      if (m.kind === 'beam') {
        const te = tierEase[Math.min(2, Math.max(0, m.tier))] || tierEase[0];
        m.obj.position.x = m.basePos.x + m.dirX * te * 0.48;
        m.obj.position.z = m.basePos.z + m.dirZ * te * 0.48;
        m.obj.position.y = m.basePos.y + (m.tier - 1) * te * 0.14;
      } else if (m.kind === 'crown') {
        m.obj.position.y = m.basePos.y + crownE * 0.34;
      }
    }
    if (activeGuideLines && activeGuideMat) {
      const op = THREE.MathUtils.smoothstep(ev, 0.08, 0.55) * 0.88;
      activeGuideMat.opacity = op;
      activeGuideLines.visible = op > 0.01;
    }
  }

  function renderOneFrame() {
    if (state.disposed || state.contextLost || !renderer || !scene || !camera) return;
    const item = activeModelItem || getActiveItem();
    if (plinthGroup) plinthGroup.rotation.y = orbit.rotY;
    const aspect = camera.aspect || 1;
    const portraitPull = aspect < 1.0 ? Math.min(1.36, 1.0 / Math.max(0.72, aspect)) : 1.0;
    const baseDist = item?.camera?.dist ?? 5.15;
    const baseLookY = item?.camera?.lookY ?? 0.78;
    const radius = (baseDist + state.explodeVal * 0.85) * orbit.zoom * portraitPull;
    const lookY = baseLookY + state.explodeVal * 0.16;
    camera.position.set(0, lookY + Math.sin(orbit.pitch) * radius, Math.cos(orbit.pitch) * radius);
    camera.lookAt(0, lookY, 0);
    renderer.render(scene, camera);
  }

  function stepLoop(now) {
    if (state.disposed || state.contextLost || !state.inView || isOccluded() || !renderer || !scene || !camera) {
      rafId = 0;
      return;
    }

    const dt = lastFrameTs ? Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000)) : 0.016;
    lastFrameTs = now;

    if (flipAnim.active) {
      const u = Math.min(1, Math.max(0, (now - flipAnim.startMs) / flipAnim.durationMs));
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      orbit.rotY = orbit.targetRotY = flipAnim.fromY + (flipAnim.toY - flipAnim.fromY) * ease;
      orbit.pitch = orbit.targetPitch = flipAnim.fromPitch + (flipAnim.toPitch - flipAnim.fromPitch) * ease;
      if (u >= 1) {
        orbit.rotY = orbit.targetRotY = flipAnim.toY;
        orbit.pitch = orbit.targetPitch = flipAnim.toPitch;
        flipAnim.active = false;
      }
    } else {
      if (!orbit.dragging && state.autoRotate) orbit.targetRotY += dt * 0.30;
      const damp = 1 - Math.exp(-7.5 * dt);
      orbit.rotY += (orbit.targetRotY - orbit.rotY) * damp;
      orbit.pitch += (orbit.targetPitch - orbit.pitch) * damp;
    }
    orbit.zoom += (orbit.targetZoom - orbit.zoom) * (1 - Math.exp(-8.0 * dt));

    const mounted = activeModelItem || getActiveItem();
    if (mounted?.kind === 'postcard' && !flipAnim.active) {
      const facingBack = Math.cos(orbit.rotY) < 0;
      if (facingBack !== state.postcardBack) {
        state.postcardBack = facingBack;
        syncFlipButtonInPlace();
      }
    }
    const bobbing = Boolean(activeModelWrap && mounted?.camera?.flightStand && !isReducedMotion());
    const baseY = activeModelWrap?.userData?.baseY || 0;
    if (bobbing) {
      // Pivot gracefully right around the brass cradle cup at Y=0.578 (ZERO underside sliding or air gap!)
      activeModelWrap.position.y = baseY;
      activeModelWrap.rotation.x = Math.sin(now * 0.0020) * 0.036;
      activeModelWrap.rotation.z = Math.cos(now * 0.0015) * 0.032;
    } else if (activeModelWrap) {
      activeModelWrap.position.y = baseY;
      activeModelWrap.rotation.x = 0;
      activeModelWrap.rotation.z = 0;
    }

    const targetEv = state.exploded ? 1.0 : 0.0;
    if (activeMovables.length > 0) {
      state.explodeVal += (targetEv - state.explodeVal) * (1 - Math.exp(-4.6 * dt));
      applyExplodePositions(state.explodeVal);
    }

    renderOneFrame();

    // Sleep when settled & idle (saves battery/GPU when autoRotate is paused or reduced-motion is enabled)
    const settled = !flipAnim.active && !state.autoRotate && !orbit.dragging && !bobbing
      && Math.abs(orbit.targetRotY - orbit.rotY) < 0.0005
      && Math.abs(orbit.targetPitch - orbit.pitch) < 0.0005
      && Math.abs(orbit.targetZoom - orbit.zoom) < 0.0005
      && Math.abs(targetEv - state.explodeVal) < 0.0005;

    if (settled) {
      orbit.rotY = orbit.targetRotY;
      orbit.pitch = orbit.targetPitch;
      orbit.zoom = orbit.targetZoom;
      state.explodeVal = targetEv;
      renderOneFrame();
      rafId = 0;
      return;
    }

    rafId = requestAnimationFrame(stepLoop);
  }

  function wakeLoop() {
    if (rafId || state.disposed || state.contextLost || !state.inView || isOccluded() || !renderer) return;
    lastFrameTs = 0;
    rafId = requestAnimationFrame(stepLoop);
  }

  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function toggleTwelveBeamsExplode() {
    const item = getActiveItem();
    if (!item?.camera?.explodable) return;
    state.exploded = !state.exploded;
    syncExplodeButtonInPlace();
    playUiFoley('wood');
    if (isReducedMotion()) {
      state.explodeVal = state.exploded ? 1.0 : 0.0;
      applyExplodePositions(state.explodeVal);
      renderOneFrame();
      return;
    }
    wakeLoop();
  }

  function togglePostcardFlip() {
    const item = getActiveItem();
    if (item?.kind !== 'postcard') return;
    // Pause auto-rotation when inspecting front/back face so the card stays readable
    if (state.autoRotate) {
      state.autoRotate = false;
      syncAutoRotateUI();
    }
    const nextBack = !(Math.cos(orbit.rotY) < 0);
    state.postcardBack = nextBack;
    syncFlipButtonInPlace();

    const baseFront = item.camera?.initRotY ?? 0.26;
    const targetBase = nextBack ? (Math.PI - 0.16) : baseFront;
    let delta = ((targetBase - orbit.rotY) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    if (delta > Math.PI * 1.5) delta -= Math.PI * 2;
    if (Math.abs(delta) < 0.2) delta = Math.PI;
    const toY = orbit.rotY + delta;
    const toPitch = nextBack ? 0.08 : (item.camera?.initPitch ?? 0.13);

    playUiFoley('paper');
    if (isReducedMotion()) {
      flipAnim.active = false;
      orbit.rotY = orbit.targetRotY = toY;
      orbit.pitch = orbit.targetPitch = toPitch;
      renderOneFrame();
      return;
    }

    Object.assign(flipAnim, {
      active: true, startMs: performance.now(), durationMs: 420,
      fromY: orbit.rotY, toY, fromPitch: orbit.pitch, toPitch
    });
    wakeLoop();
  }

  function zoomBy(delta) {
    orbit.targetZoom = THREE.MathUtils.clamp(orbit.targetZoom + delta, 0.72, 1.38);
    wakeLoop();
  }

  function resetView() {
    const item = getActiveItem();
    flipAnim.active = false;
    const baseRot = item?.camera?.initRotY ?? 0.35;
    orbit.targetRotY = baseRot + Math.round((orbit.rotY - baseRot) / (Math.PI * 2)) * Math.PI * 2;
    orbit.targetPitch = item?.camera?.initPitch ?? 0.20;
    orbit.targetZoom = 1.0;
    if (state.postcardBack) {
      state.postcardBack = false;
      syncFlipButtonInPlace();
    }
    if (isReducedMotion()) {
      orbit.rotY = orbit.targetRotY;
      orbit.pitch = orbit.targetPitch;
      orbit.zoom = orbit.targetZoom;
      renderOneFrame();
      return;
    }
    wakeLoop();
  }

  function cancelFlipAnim() { flipAnim.active = false; }

  function repaintPostcardIfActive() {
    if (activeModelWrap?.userData?.isPostcardExhibit && typeof activeModelWrap.userData.repaint === 'function') {
      activeModelWrap.userData.repaint();
    }
  }

  return {
    ensureStageReady, isStageInitialized: () => stageInitialized,
    applyStudioLighting, applyFinishToActiveModel, loadModelForActiveItem,
    toggleTwelveBeamsExplode, togglePostcardFlip, zoomBy, resetView,
    cancelFlipAnim, repaintPostcardIfActive, wakeLoop, stopLoop, dispose
  };
}
