import * as THREE from 'three';

/**
 * Multi-Cut Live Real-Time 3D Cinema Fly-Through Renderer:
 *   - 'zixiao'  (Cut 3 · 780M): Sweeping crane skim over Zixiao Mirror Pool up past peacock-blue eaves
 *   - 'summit'  (Cut 4 · 1612M): Epic low-to-high orbit framing real 3D Tianzhu Golden Hall + Celestial Xuanwu
 *   - 'xuanyue' (Cut 5 · 180M): Smooth aerial descent landing pixel-identically onto Act 0 (p=0.00) Xuanyue Mirror Pool
 *
 * Uses two reusable 4x-MSAA WebGLRenderTargets (rtA / rtB) so transitions between
 * two live 3D cuts (Zixiao -> Summit -> Xuanyue) ink-wipe live 3D to live 3D cleanly at 60fps.
 */
export function createCinema3DCutRenderer({
  renderer,
  scene,
  camera,
  materials,
  mirrorWater,
  zixiaoDiorama,
  acts34,
  cloudIp,
  envSystem,
  ensureEnvironmentIbl,
  ensureSunriseHdri,
  state
}) {
  const targets = [null, null];
  let rtW = 0;
  let rtH = 0;
  const savedPos = new THREE.Vector3();
  const savedQuat = new THREE.Quaternion();
  const savedFogCol = new THREE.Color();
  const savedBgCol = new THREE.Color();
  const savedSunDir = new THREE.Vector3();
  const savedSunCol = new THREE.Color();
  const savedDirPos = new THREE.Vector3();
  const savedDirTgt = new THREE.Vector3();
  const savedDirCol = new THREE.Color();
  const curPos = new THREE.Vector3();
  const curLook = new THREE.Vector3();
  const fogAct1 = new THREE.Color(0xcadbe7);
  const fogAct2 = new THREE.Color(0xd2dce2);
  const fogAct4 = new THREE.Color(0xd9c2a8);
  const dummyRay = new THREE.Raycaster();
  const zeroNdc = new THREE.Vector2(0, 0);

  const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const easeOut = (x) => 1 - Math.pow(1 - THREE.MathUtils.clamp(x, 0, 1), 3);

  function ensureTarget(slot) {
    if (!renderer) return null;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const w = Math.max(320, Math.min(1440, Math.round(size.x * 0.90)));
    const h = Math.max(180, Math.min(810, Math.round(size.y * 0.90)));
    if (targets[slot] && rtW === w && rtH === h) return targets[slot];
    if (rtW !== w || rtH !== h) {
      targets[0]?.dispose();
      targets[1]?.dispose();
      targets[0] = targets[1] = null;
      rtW = w;
      rtH = h;
    }
    targets[slot] = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      colorSpace: THREE.SRGBColorSpace,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0,
      depthBuffer: true,
      stencilBuffer: false
    });
    return targets[slot];
  }

  function warm() {
    zixiaoDiorama?.ensurePreloaded?.();
    acts34?.ensureAssetsForProgress?.(1.0);
    acts34?.ensureAct4AssetsLoaded?.();
    envSystem?.ensureDistantPeakPhotos?.(2);
    ensureEnvironmentIbl?.();
    ensureSunriseHdri?.();
    // Kick off demand-driven Xuanwu GLB fetch silently right when prologue starts (8s ahead of Cut 4!)
    if (cloudIp && camera) {
      try {
        cloudIp.update({
          t: 0, dt: 0.016, gateActive: true, camera, raycaster: dummyRay, mouseNdc: zeroNdc,
          currentP: 0.65, routeP: 0.65, summitMix: 0, curFog: fogAct1, inspectKind: 'xuanwu', reducedMotion: true
        });
        cloudIp.update({
          t: 0, dt: 0.016, gateActive: false, camera, raycaster: dummyRay, mouseNdc: zeroNdc,
          currentP: 0, routeP: 0, summitMix: 0, curFog: fogAct1, inspectKind: null, reducedMotion: true
        });
      } catch (_) {}
    }
  }

  function applyAtmosphere({ fogCol, fogDensity, morningMix, dawnMix, rimWarm, sunDir, dirCol, dirInt, hemiInt, t }) {
    if (scene.fog) {
      scene.fog.color.copy(fogCol);
      scene.fog.density = fogDensity;
    }
    if (scene.background?.isColor) scene.background.copy(fogCol);
    const { skyDomeMat, dirLight, hemiLight, curSunDir, archMats } = materials || {};
    if (curSunDir && sunDir) curSunDir.copy(sunDir).normalize();
    if (skyDomeMat?.uniforms) {
      skyDomeMat.uniforms.uTime.value = t;
      skyDomeMat.uniforms.uMorningMix.value = morningMix;
      skyDomeMat.uniforms.uDawnMix.value = dawnMix;
      if (skyDomeMat.uniforms.uRimWarm) skyDomeMat.uniforms.uRimWarm.value = rimWarm;
      if (skyDomeMat.uniforms.uColdMist) skyDomeMat.uniforms.uColdMist.value = 0.0;
      if (skyDomeMat.uniforms.uFogColor) skyDomeMat.uniforms.uFogColor.value.copy(fogCol);
    }
    if (dirLight) {
      dirLight.color.setHex(dirCol);
      dirLight.intensity = dirInt;
      dirLight.target.position.set(camera.position.x, camera.position.y, camera.position.z - 14.0);
      if (sunDir) {
        dirLight.position.set(
          camera.position.x + sunDir.x * 36.0,
          camera.position.y + sunDir.y * 36.0,
          camera.position.z - 14.0 + sunDir.z * 36.0
        );
      }
    }
    if (hemiLight) hemiLight.intensity = hemiInt;
    if (archMats) {
      for (const am of archMats) {
        am.uniforms.uFogColor.value.copy(fogCol);
        am.uniforms.uFogDensity.value = fogDensity;
        am.uniforms.uMorningMix.value = morningMix;
        am.uniforms.uDawnMix.value = dawnMix;
      }
    }
    if (envSystem?.mountainMats) {
      for (const mm of envSystem.mountainMats) {
        mm.uniforms.uTime.value = t;
        mm.uniforms.uFogColor.value.copy(fogCol);
        mm.uniforms.uMorningMix.value = morningMix;
        if (mm.uniforms.uDawnMix) mm.uniforms.uDawnMix.value = dawnMix;
      }
    }
    const mirrors = mirrorWater?.mirrorTerraces || [];
    for (const m of mirrors) {
      if (!m?.refl?.material?.uniforms) continue;
      const u = m.refl.material.uniforms;
      u.uTime.value = t;
      u.uFogColor.value.copy(fogCol);
      u.uFogDensity.value = fogDensity;
      u.uMorningMix.value = Math.max(morningMix, dawnMix);
    }
  }

  function renderCut({ slot = 0, mode = 'zixiao', u = 0, t = 0, dt = 0.016 }) {
    if (!renderer || !scene || !camera) return null;
    const target = ensureTarget(slot);
    if (!target) return null;

    ensureEnvironmentIbl?.();

    // Save main scene camera, lighting, fog & sky state
    savedPos.copy(camera.position);
    savedQuat.copy(camera.quaternion);
    const savedFov = camera.fov;
    const savedAspect = camera.aspect;
    const savedFogDensity = scene.fog ? scene.fog.density : 0.0046;
    if (scene.fog) savedFogCol.copy(scene.fog.color);
    if (scene.background?.isColor) savedBgCol.copy(scene.background);
    const { skyDomeMat, dirLight, hemiLight, curSunDir, curSunColor } = materials || {};
    const savedMorning = skyDomeMat?.uniforms?.uMorningMix?.value ?? 0;
    const savedDawn = skyDomeMat?.uniforms?.uDawnMix?.value ?? 0;
    const savedRim = skyDomeMat?.uniforms?.uRimWarm?.value ?? 0;
    if (curSunDir) savedSunDir.copy(curSunDir);
    if (curSunColor) savedSunCol.copy(curSunColor);
    const savedDirInt = dirLight ? dirLight.intensity : 2.22;
    const savedHemiInt = hemiLight ? hemiLight.intensity : 1.06;
    if (dirLight) {
      savedDirCol.copy(dirLight.color);
      savedDirPos.copy(dirLight.position);
      savedDirTgt.copy(dirLight.target.position);
    }
    const savedActiveIdx = mirrorWater?.getActiveTerraceIdx?.(savedPos.z) || 1;
    const savedActs34Vis = acts34?.group ? acts34.group.visible : false;
    const prevTarget = renderer.getRenderTarget();

    try {
      camera.aspect = rtW / Math.max(1, rtH);
      const safeDt = Math.min(0.05, dt || 0.016);
      const proxyState = { ...state, inspecting: null, act2CurtainVis: 1.0, act4CurtainVis: 0.0, hoveredObj: null };

      if (mode === 'zixiao' && zixiaoDiorama) {
        // CUT 3 (780M): Sweeping low-to-high crane skim over Zixiao Mirror Pool up past peacock-blue eaves
        const s = easeIO(THREE.MathUtils.clamp(u, 0, 1));
        const arc = Math.sin(s * Math.PI);
        curPos.set(
          THREE.MathUtils.lerp(-4.6, 3.8, s),
          THREE.MathUtils.lerp(4.95, 9.85, s) - arc * 0.45,
          THREE.MathUtils.lerp(-68.0, -79.4, s)
        );
        curLook.set(THREE.MathUtils.lerp(0.65, -0.55, s), THREE.MathUtils.lerp(7.9, 10.9, s), -95.12);
        camera.fov = THREE.MathUtils.lerp(56.0, 44.0, s);
        camera.position.copy(curPos);
        camera.lookAt(curLook);
        camera.updateProjectionMatrix();

        if (acts34?.group) acts34.group.visible = false;
        mirrorWater?.setActiveTerrace?.(2, camera.position.z);
        applyAtmosphere({
          fogCol: fogAct2, fogDensity: 0.0036, morningMix: 0.85, dawnMix: 0.12, rimWarm: 0.25,
          sunDir: new THREE.Vector3(-0.44, 0.72, 0.28), dirCol: 0xfff0d4, dirInt: 2.34, hemiInt: 1.18, t
        });
        zixiaoDiorama.update({ t, dt: safeDt, camera, curFog: fogAct2, curFogDensity: 0.0036, state: proxyState });
      } else if (mode === 'summit' && acts34) {
        // CUT 4 (1612M): Hero crane-orbit over 1612m Sky-Mirror Pool framing BOTH real 3D Tianzhu Golden Hall & towering Celestial Xuanwu!
        const s = easeIO(THREE.MathUtils.clamp(u, 0, 1));
        const T4 = 16.0;
        curPos.set(
          THREE.MathUtils.lerp(-5.2, 4.8, s),
          THREE.MathUtils.lerp(T4 + 2.8, T4 + 4.2, s),
          THREE.MathUtils.lerp(-196.5, -206.5, s)
        );
        curLook.set(
          THREE.MathUtils.lerp(0.4, -0.4, s),
          THREE.MathUtils.lerp(T4 + 5.6, T4 + 7.2, s),
          THREE.MathUtils.lerp(-234.0, -239.0, s)
        );
        camera.fov = THREE.MathUtils.lerp(52.0, 45.0, s);
        camera.position.copy(curPos);
        camera.lookAt(curLook);
        camera.updateProjectionMatrix();

        acts34.ensureAssetsForProgress?.(1.0);
        if (acts34.group) acts34.group.visible = true;
        zixiaoDiorama?.update?.({ t, dt: safeDt, camera, curFog: fogAct4, curFogDensity: 0.0022, state: proxyState });
        mirrorWater?.setActiveTerrace?.(4, camera.position.z);
        applyAtmosphere({
          fogCol: fogAct4, fogDensity: 0.0022, morningMix: 0.45, dawnMix: 1.0, rimWarm: 1.0,
          sunDir: new THREE.Vector3(-0.32, 0.44, -0.82), dirCol: 0xffd79e, dirInt: 2.48, hemiInt: 1.28, t
        });
        const fullDawn = {
          cloudRimMix: 1.0, ridgeGlintMix: 1.0, hallBodyMix: 1.0, mirrorGlowMix: 1.0,
          xuanwuSilhouetteMix: 1.0, xuanwuMix: 1.0, quietSummitMix: 0.25, coldMistDensity: 0.0022
        };
        acts34.setFog?.(fogAct4, 0.0022, 0.92);
        acts34.update(t, safeDt, camera.position, { nanyanMix: 0, mistGateMix: 0, summitMix: 1.0, dawn: fullDawn });
        cloudIp?.update?.({
          t, dt: safeDt, gateActive: true, camera, raycaster: dummyRay, mouseNdc: zeroNdc,
          currentP: 0.90, routeP: 0.90, summitMix: 1.0, dawn: fullDawn, curFog: fogAct4,
          inspectKind: 'xuanwu', reducedMotion: true, programmaticJump: true
        });
      } else {
        // CUT 5 (180M Xuanyue Landing): Smooth eye-level corridor glide under vermilion eaves landing 1:1 onto p=0.00 ([0, 1.42, 5.4], fov=44.5)!
        const s = easeOut(THREE.MathUtils.clamp(u, 0, 1));
        curPos.set(
          0.0,
          THREE.MathUtils.lerp(2.42, 1.42, s),
          THREE.MathUtils.lerp(11.4, 5.4, s)
        );
        curLook.set(
          0.0,
          THREE.MathUtils.lerp(1.92, 1.72, s),
          THREE.MathUtils.lerp(-22.0, -26.0, s)
        );
        camera.fov = THREE.MathUtils.lerp(50.5, 44.5, s);
        camera.position.copy(curPos);
        camera.lookAt(curLook);
        camera.updateProjectionMatrix();

        if (acts34?.group) acts34.group.visible = false;
        zixiaoDiorama?.update?.({ t, dt: safeDt, camera, curFog: fogAct1, curFogDensity: 0.0044, state: proxyState });
        mirrorWater?.setActiveTerrace?.(1, camera.position.z);
        applyAtmosphere({
          fogCol: fogAct1, fogDensity: 0.0044, morningMix: 0.0, dawnMix: 0.0, rimWarm: 0.0,
          sunDir: new THREE.Vector3(-0.64, 0.50, 0.36), dirCol: 0xfff0d1, dirInt: 2.22, hemiInt: 1.06, t
        });
        cloudIp?.update?.({
          t, dt: safeDt, gateActive: false, camera, raycaster: dummyRay, mouseNdc: zeroNdc,
          currentP: 0.0, routeP: 0.0, summitMix: 0.0, curFog: fogAct1, inspectKind: null, reducedMotion: true
        });
      }

      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(prevTarget);
      return target.texture;
    } catch {
      renderer.setRenderTarget(prevTarget);
      return null;
    } finally {
      camera.position.copy(savedPos);
      camera.quaternion.copy(savedQuat);
      camera.fov = savedFov;
      camera.aspect = savedAspect;
      camera.updateProjectionMatrix();
      if (scene.fog) {
        scene.fog.color.copy(savedFogCol);
        scene.fog.density = savedFogDensity;
      }
      if (scene.background?.isColor) scene.background.copy(savedBgCol);
      if (skyDomeMat?.uniforms) {
        skyDomeMat.uniforms.uMorningMix.value = savedMorning;
        skyDomeMat.uniforms.uDawnMix.value = savedDawn;
        if (skyDomeMat.uniforms.uRimWarm) skyDomeMat.uniforms.uRimWarm.value = savedRim;
        if (skyDomeMat.uniforms.uFogColor) skyDomeMat.uniforms.uFogColor.value.copy(savedFogCol);
      }
      if (curSunDir) curSunDir.copy(savedSunDir);
      if (curSunColor) curSunColor.copy(savedSunCol);
      if (dirLight) {
        dirLight.color.copy(savedDirCol);
        dirLight.intensity = savedDirInt;
        dirLight.position.copy(savedDirPos);
        dirLight.target.position.copy(savedDirTgt);
      }
      if (hemiLight) hemiLight.intensity = savedHemiInt;
      if (acts34?.group) acts34.group.visible = savedActs34Vis;
      zixiaoDiorama?.update?.({
        t, dt: 0.016, camera,
        curFog: savedFogCol,
        curFogDensity: savedFogDensity,
        state: { ...state, inspecting: null, act2CurtainVis: 1.0, hoveredObj: null }
      });
      // Ensure Xuanwu hides cleanly whenever we return from Cut 4 so it never lingers at Act 0
      if (mode === 'summit' && cloudIp) {
        try {
          cloudIp.update({
            t, dt: 0.016, gateActive: false, camera, raycaster: dummyRay, mouseNdc: zeroNdc,
            currentP: 0.0, routeP: 0.0, summitMix: 0.0, curFog: savedFogCol, inspectKind: null, reducedMotion: true
          });
        } catch (_) {}
      }
      mirrorWater?.setActiveTerrace?.(savedActiveIdx, savedPos.z);
    }
  }

  function dispose() {
    targets[0]?.dispose();
    targets[1]?.dispose();
    targets[0] = targets[1] = null;
    rtW = rtH = 0;
  }

  return { warm, renderCut, dispose };
}
