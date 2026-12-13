import {
  TERRACE2_Y, TERRACE3_Y, TERRACE4_Y, STAIR_Z1,
  WINDOWS, ZIXIAO_HOTSPOTS, ZIXIAO_CENSER_INFO, DRAGON_INFO, GOLDEN_HALL_INFO, TWELVE_BEAMS_INFO,
  TAIJI_MASTER_INFO, TAIJI_CLOUD_INFO, FEISHU_INFO, XUANWU_INFO, STAGES
} from './scene-data.js?v=11';
import { PENTATONIC_RATES } from '../v7-audio-engine.js?v=9';
import { createBaguaCursorController } from './bagua-cursor.js?v=2';

/**
 * Museum-Cinema Inspection Stage, Raycaster Hover/Click, Keyboard Navigation,
 * 3D Floating Artwork Labels, Auto-Fade Altitude Ruler, Stage Caption & Bagua Cursor.
 */
export function createOpeningHudAndInspect({
  THREE,
  camera,
  renderer,
  acts34,
  zixiaoDiorama = null,
  cloudIp = null,
  artifactGroup,
  windowEntries,
  interactables,
  raycaster,
  mirrorWater,
  wudangAudio,
  state,
  getScrollCtrl
}) {
  const { getActiveTerraceIdx, getActiveMirrorByIdx, hitPlanes, triggerRipple, spawnWaterClickFX, ancientMirror } = mirrorWater;

  const $ = (id) => document.getElementById(id);
  const hoverPill = $('hoverPill'), hoverTitle = $('hoverTitle'), hoverSub = $('hoverSub'), inspectStage = $('inspectStage');
  const insPrevBtn = $('insPrevBtn'), insNextBtn = $('insNextBtn'), insRepaintBtn = $('insRepaintBtn'), insExplodeBtn = $('insExplodeBtn');
  const gateLayer = $('gateLayer'), gateArchWrap = $('gateArchWrap'), gatePeaks = $('gatePeaks'), gateCloudBand = $('gateCloudBand');
  const altRulerEl = $('altRuler'), altReadoutNum = $('altReadoutNum'), altReadoutPlace = $('altReadoutPlace'), altFill = $('altFill');
  const altStops = Array.from(document.querySelectorAll('.alt-stop[data-p]'));
  const altStopPs = altStops.map((b) => Number(b.dataset.p) || 0);
  const stageCaption = $('stageCaption'), scrollCue = $('scrollCue'), floatLabelsEl = $('floatLabels'), wonderToastEl = $('wonderToast');
  const topBarEl = typeof document.querySelector === 'function' ? document.querySelector('.top-bar') : null;

  let lastRippleTs = -10;
  let altWakeTimer = 0, capRestTimer = 0, capMorphTimer = 0, wonderToastTimer = 0;
  let activeStageIdx = -1;
  let inspectReturnFocusEl = null;
  let baguaCursor = null;
  if (inspectStage) inspectStage.inert = true;
  if (floatLabelsEl) floatLabelsEl.inert = true;

  const WONDER_TOAST_MAP = {
    taiji_cloud: '已得云印 ·「太极拨云」云海印记落笺',
    feishu_nanyan: '已得云印 ·「福鼠临崖」朱砂小印落笺',
    xuanwu_summit: '已得云印 ·「玄武既济」鎏金暗纹落笺'
  };

  function showWonderToast(id) {
    if (!wonderToastEl) return;
    const msg = WONDER_TOAST_MAP[id];
    if (!msg) return;
    wonderToastEl.textContent = msg;
    wonderToastEl.classList.add('show');
    clearTimeout(wonderToastTimer);
    wonderToastTimer = setTimeout(() => {
      if (wonderToastEl) wonderToastEl.classList.remove('show');
    }, 3400);
  }

  function clear3DHoverChrome() {
    state.hoveredObj = null;
    if (hoverPill) hoverPill.classList.remove('show');
    if (renderer && renderer.domElement) renderer.domElement.style.cursor = 'default';
    if (baguaCursor) baguaCursor.clear();
  }

  function wakeAltRuler() {
    if (!altRulerEl) return;
    altRulerEl.classList.add('awake');
    clearTimeout(altWakeTimer);
    altWakeTimer = setTimeout(() => {
      if (altRulerEl) altRulerEl.classList.remove('awake');
    }, 1350);
  }

  function wakeStageCaption() {
    if (!stageCaption) return;
    stageCaption.classList.remove('resting');
    clearTimeout(capRestTimer);
    capRestTimer = setTimeout(() => {
      if (stageCaption) stageCaption.classList.add('resting');
    }, 4200);
  }

  const INSPECT_META = {
    artifact:       ['构', '榫卯力学原理示意', '3D · 全木榫卯', '点击下方可动态拆解十二道全木交错梁枋<br />轻滚滚轮或按 ESC 返回云道', ''],
    dragon:         ['香', '元代绝壁石雕圣迹', '实景 · 元代龙梁', '绝壁岚烟渐起，近观元代悬崖雕龙石梁<br />轻滚滚轮或按 ESC 返回云道', '再起绝壁云烟'],
    golden_hall:    ['鼎', '大岳太和宫金殿', '金殿 · 天柱绝顶', '近观永乐铜铸鎏金重檐庑殿与金顶云海<br />轻滚滚轮或按 ESC 返回云道', ''],
    taiji_master:   ['势', '云海借景 · 太极宗师', '云海 · 云深见势', '回望游廊左侧孤崖墨松间宗师起势，点击下方可再引云手山岚<br />轻滚滚轮或按 ESC 返回云道', '再观宗师云手'],
    taiji_cloud:    ['极', '非遗武当 · 太极拨云', '云幕 · 太极拨云', '移动八卦光标可旋开拱门云幕、感悟以柔克刚<br />轻滚滚轮或按 ESC 返回云道', '轻拨太极云幕'],
    feishu:         ['福', '红白鼯鼠 · 灵鼯掠云', '生灵 · 福鼠临崖', '红白鼯鼠正于南岩绝壁苍松间栖息跃翔，点击下方可再引灵鼯掠云<br />轻滚滚轮或按 ESC 返回云道', '再引灵鼯掠云'],
    xuanwu:         ['玄', '真武护山 · 玄墨龟蛇', '云穹 · 玄武既济', '仰观浓淡玄墨云塑龟蛇与天镜倒影水火既济<br />轻滚滚轮或按 ESC 返回云道', '再观玄武云显'],
    zixiao_hotspot: ['殿', '紫霄大殿 · 局部精赏', '', '已聚焦大殿建筑局部并展开高清细部实拍<br />左右切换殿宇三景 · 轻滚或 ESC 返回广场', '重绘丹青'],
    zixiao_censer:  ['鼎', '紫霄崇台 · 丹墀宝鼎', '广场 · 崇台宝鼎', '崇台清烟徐徐升起，仰望重檐紫霄大殿<br />轻滚滚轮或按 ESC 返回广场', '再起崇台清烟'],
    window:         ['赏', '武当实景鉴赏', '', '移动八卦光标可微倾画框并流光细察<br />左右键切换画窗 · 轻滚或 ESC 返回', '重绘丹青']
  };

  function populateInspectStage(info, { kind, winIdx = -1 }) {
    const parts = info.title.split('·').map((s) => s.trim());
    const [seal, idxLabel, idxNumRaw, hint, actionLabel] = INSPECT_META[kind] || INSPECT_META.window;
    const totalCount = kind === 'zixiao_hotspot' ? ZIXIAO_HOTSPOTS.length : WINDOWS.length;
    const idxNum = idxNumRaw || `${String(winIdx + 1).padStart(2, '0')} / ${String(totalCount).padStart(2, '0')}`;

    document.getElementById('insSeal').textContent = seal;
    document.getElementById('insTag').textContent = info.tag;
    document.getElementById('insTitle').textContent = parts.length > 1 ? `${parts[0]}\n${parts[1]}` : info.title;
    document.getElementById('insSub').textContent = info.sub;
    document.getElementById('insQuote').textContent = `“${info.quote}”`;
    document.getElementById('insMeta').textContent = info.meta;
    document.getElementById('insIndexLabel').textContent = idxLabel;
    document.getElementById('insIndexNum').textContent = idxNum;
    const isAct1Win = kind === 'window' && info.actId === 'act1';
    document.getElementById('insHint').innerHTML = isAct1Win ? '推开雕花格扇拨云见山，移动八卦光标可察 2.5D 景深<br />左右键切换画窗 · 轻滚或 ESC 返回' : hint;

    insPrevBtn.style.display = (kind === 'window' || kind === 'zixiao_hotspot') ? 'inline-flex' : 'none';
    insNextBtn.style.display = (kind === 'window' || kind === 'zixiao_hotspot') ? 'inline-flex' : 'none';
    insRepaintBtn.style.display = actionLabel ? 'inline-flex' : 'none';
    if (actionLabel) insRepaintBtn.textContent = isAct1Win ? '推窗拨云' : actionLabel;
    insExplodeBtn.style.display = kind === 'artifact' ? 'inline-flex' : 'none';

    if (!inspectStage.classList.contains('open')) inspectReturnFocusEl = document.activeElement;
    document.body.classList.add('inspecting');
    inspectStage.classList.add('open');
    inspectStage.inert = false;
    inspectStage.setAttribute('aria-hidden', 'false');
    wudangAudio?.setInspectDucking?.(true);
    requestAnimationFrame(() => {
      const btn = document.getElementById('insCloseBtn');
      if (btn && state.inspecting) btn.focus({ preventScroll: true });
    });
  }

  function pauseWalkForInspect() {
    ancientMirror?.cancelDemo?.(true);
    if (state.inspecting) return;
    const sc = getScrollCtrl();
    if (!sc) return;
    sc.cancelEntryGlide();
    sc.cancelScrollTween();
    // Keep walker anchored at current standing spot so exiting inspect glides gaze right back here!
    state.targetP = state.currentP;
    sc.syncWindowScroll(state.currentP * sc.getTrackMaxScroll(), 180);
  }

  function inspectWindow(win, { replayInk = true } = {}) {
    const winIdx = windowEntries.findIndex((e) => e.win.id === win.id);
    if (winIdx === -1) return;
    const entry = windowEntries[winIdx];

    const tanHalf = Math.tan(THREE.MathUtils.degToRad(38.0 * 0.5));
    const isWide = window.innerWidth > 820;
    const wFrac = isWide ? 0.39 : 0.78;
    const hFrac = isWide ? 0.54 : 0.42;
    const maxCorridorDist = Math.abs(entry.normal.z) > 0.7 ? 9.4 : 7.35;
    const dist = Math.min(
      maxCorridorDist,
      Math.max(win.h / (2 * tanHalf * hFrac), win.w / (2 * tanHalf * camera.aspect * wFrac))
    );
    const focusCenter = entry.basePos.clone().addScaledVector(entry.normal, entry.isPortal ? -0.10 : 0.36);
    const camDist = entry.isPortal ? dist * 1.15 : dist;

    pauseWalkForInspect();
    if (replayInk) {
      entry.animVal = 0.0;
    }
    state.wheelExitGuard = performance.now();
    state.inspecting = {
      kind: 'window',
      win,
      entry,
      winIdx,
      viewP: typeof win.stopP === 'number' ? win.stopP : state.currentP,
      camPos: focusCenter.clone().addScaledVector(entry.normal, camDist),
      lookPos: focusCenter.clone()
    };
    populateInspectStage(win, { kind: 'window', winIdx });
    hoverPill.classList.remove('show');
    wudangAudio.playDaoistQing({
      gain: 0.28,
      rate: PENTATONIC_RATES.QING_G4,
      pan: wudangAudio.computePanFrom3D(entry.basePos.x, entry.basePos.z, camera)
    });
  }

  function inspectArtifact() {
    const c = artifactGroup.position.clone();
    pauseWalkForInspect();
    state.wheelExitGuard = performance.now();
    state.inspecting = {
      kind: 'artifact',
      viewP: 0.265,
      camPos: new THREE.Vector3(c.x + 3.35, c.y + 0.46, c.z + 5.65),
      lookPos: new THREE.Vector3(c.x, c.y - 0.22, c.z)
    };
    populateInspectStage(TWELVE_BEAMS_INFO, { kind: 'artifact' });
    hoverPill.classList.remove('show');
    wudangAudio.playWoodMortise({
      exploded: false,
      gain: 0.50,
      pan: wudangAudio.computePanFrom3D(c.x, c.z, camera)
    });
  }

  function inspectDragon() {
    const grp = acts34 && acts34.dragonArtifactGroup;
    const c = grp ? grp.position.clone() : new THREE.Vector3(-5.48, TERRACE3_Y + 2.00, -144.6);
    const fwd = grp
      ? new THREE.Vector3(0, 0, 1).applyQuaternion(grp.quaternion).normalize()
      : new THREE.Vector3(0.35, 0, 0.94);
    pauseWalkForInspect();
    state.wheelExitGuard = performance.now();
    state.inspecting = {
      kind: 'dragon',
      viewP: 0.685,
      camPos: c.clone().addScaledVector(fwd, 6.15).add(new THREE.Vector3(0, 0.54, 0)),
      lookPos: c.clone().add(new THREE.Vector3(0, 0.54, 0))
    };
    if (acts34 && typeof acts34.triggerDragonIncense === 'function') {
      acts34.triggerDragonIncense();
    }
    populateInspectStage(DRAGON_INFO, { kind: 'dragon' });
    hoverPill.classList.remove('show');
    wudangAudio.playTempleBell({
      gain: 0.44,
      rate: PENTATONIC_RATES.BELL_A2,
      pan: wudangAudio.computePanFrom3D(c.x, c.z, camera),
      duckDb: -2.6
    });
  }

  function inspectGoldenHall() {
    const c = (acts34?.goldenHallAnchor || acts34?.goldenHallGroup?.position || new THREE.Vector3(0, TERRACE4_Y, -232.8)).clone();
    pauseWalkForInspect();
    state.wheelExitGuard = performance.now();
    state.inspecting = {
      kind: 'golden_hall', viewP: 0.92,
      camPos: new THREE.Vector3(c.x, c.y + 4.85, c.z + 18.6),
      lookPos: new THREE.Vector3(c.x, c.y + 4.70, c.z),
      orbitCenter: c.clone(), orbitRadius: 18.6, orbitY: c.y + 4.85, orbitAmp: 0.30, orbitT0: state.simTime || 0
    };
    populateInspectStage(GOLDEN_HALL_INFO, { kind: 'golden_hall' });
    hoverPill.classList.remove('show');
    wudangAudio.playTempleBell({
      gain: 0.62, rate: PENTATONIC_RATES.BELL_G2,
      pan: wudangAudio.computePanFrom3D(c.x, c.z, camera), duckDb: -3.4
    });
  }

  function openStaticInspect({ kind, viewP, camPos, lookPos, info, onEnter, playSound }) {
    pauseWalkForInspect();
    state.wheelExitGuard = performance.now();
    state.inspecting = { kind, viewP, camPos, lookPos };
    if (onEnter) onEnter();
    populateInspectStage(info, { kind });
    hoverPill.classList.remove('show');
    if (playSound) playSound();
  }

  function inspectTaijiMaster() {
    openStaticInspect({
      kind: 'taiji_master', viewP: 0.14, info: TAIJI_MASTER_INFO,
      camPos: new THREE.Vector3(-9.2, 3.65, -31.8), lookPos: new THREE.Vector3(-15.2, 4.35, -41.5),
      onEnter: () => cloudIp?.triggerTaijiMasterPulse?.(),
      playSound: () => wudangAudio.playDaoistQing({ gain: 0.30, rate: PENTATONIC_RATES.QING_E4, pan: -0.45 })
    });
  }

  function inspectTaijiCloud() {
    openStaticInspect({
      kind: 'taiji_cloud', viewP: 0.305, info: TAIJI_CLOUD_INFO,
      camPos: new THREE.Vector3(0.0, TERRACE2_Y + 2.30, STAIR_Z1 + 9.4),
      lookPos: new THREE.Vector3(0.0, TERRACE2_Y + 3.05, STAIR_Z1 - 0.36),
      onEnter: () => cloudIp?.triggerTaijiCloudPulse?.({ silent: true }),
      playSound: () => {
        wudangAudio.playDaoistQing({ gain: 0.32, rate: PENTATONIC_RATES.QING_G4, pan: 0 });
        wudangAudio?.playSilkWindSwish?.({ pan: 0, intensity: 0.72 });
      }
    });
  }

  function inspectFeishu() {
    openStaticInspect({
      kind: 'feishu', viewP: 0.655, info: FEISHU_INFO,
      camPos: new THREE.Vector3(-4.55, TERRACE3_Y + 2.48, -132.35),
      lookPos: new THREE.Vector3(-7.65, TERRACE3_Y + 2.18, -135.75),
      onEnter: () => cloudIp?.triggerFeishuGlide?.(),
      playSound: () => {
        const pan = wudangAudio.computePanFrom3D(-7.65, -135.75, camera);
        wudangAudio.playDaoistQing({ gain: 0.30, rate: PENTATONIC_RATES.QING_C5, pan });
        wudangAudio?.playFeishuChirp?.({ pan, intensity: 0.72 });
      }
    });
  }

  function inspectZixiaoHotspot(spot, { replayInk = true } = {}) {
    if (!zixiaoDiorama || !spot) return;
    const spotIdx = ZIXIAO_HOTSPOTS.findIndex((s) => s.id === spot.id);
    if (spotIdx === -1) return;
    const pose = zixiaoDiorama.showDetailForHotspot(spot, { replayInk });
    if (!pose) return;
    pauseWalkForInspect();
    state.wheelExitGuard = performance.now();
    state.inspecting = {
      kind: 'zixiao_hotspot', spot, spotIdx,
      viewP: typeof spot.stopP === 'number' ? spot.stopP : 0.46,
      camPos: pose.camPos, lookPos: pose.lookPos
    };
    populateInspectStage(spot, { kind: 'zixiao_hotspot', winIdx: spotIdx });
    hoverPill.classList.remove('show');
    wudangAudio.playDaoistQing({
      gain: 0.30, rate: PENTATONIC_RATES.QING_G4,
      pan: wudangAudio.computePanFrom3D(pose.lookPos.x, pose.lookPos.z, camera)
    });
  }

  function inspectZixiaoCenser() {
    const c = zixiaoDiorama?.censerPos ? zixiaoDiorama.censerPos.clone() : new THREE.Vector3(0, TERRACE2_Y + 0.06, -83.10);
    openStaticInspect({
      kind: 'zixiao_censer', viewP: 0.46, info: ZIXIAO_CENSER_INFO,
      camPos: new THREE.Vector3(c.x - 0.85, c.y + 1.55, c.z + 4.35),
      lookPos: new THREE.Vector3(c.x, c.y + 1.50, c.z),
      onEnter: () => zixiaoDiorama?.triggerCenserPlume?.(),
      playSound: () => {
        wudangAudio.playTempleBell({ gain: 0.40, rate: PENTATONIC_RATES.BELL_A2, pan: 0, duckDb: -2.4 });
        wudangAudio?.playIncenseCrackle?.({ pan: 0, intensity: 0.62 });
      }
    });
  }

  function inspectXuanwu() {
    openStaticInspect({
      kind: 'xuanwu', viewP: 0.895, info: XUANWU_INFO,
      camPos: new THREE.Vector3(0.0, TERRACE4_Y + 3.45, -197.5),
      lookPos: new THREE.Vector3(0.0, TERRACE4_Y + 10.4, cloudIp?.XUANWU_POS?.z ?? -246.5),
      onEnter: () => cloudIp?.replayXuanwuApparition?.({ forceReset: false }),
      playSound: () => wudangAudio.playTempleBell({ gain: 0.56, rate: PENTATONIC_RATES.BELL_G2, pan: 0, duckDb: -3.2 })
    });
  }

  function closeDrawer() {
    const wasOpen = Boolean(state.inspecting);
    state.inspecting = null;
    state.beamsExploded = false;
    document.body.classList.remove('inspecting');
    inspectStage.classList.remove('open');
    inspectStage.inert = true;
    inspectStage.setAttribute('aria-hidden', 'true');
    if (wasOpen) wudangAudio?.setInspectDucking?.(false);
    if (wasOpen && inspectReturnFocusEl && inspectReturnFocusEl.isConnected && typeof inspectReturnFocusEl.focus === 'function') {
      try { inspectReturnFocusEl.focus({ preventScroll: true }); } catch (_) {}
    }
    inspectReturnFocusEl = null;
  }

  function stepInspect(delta) {
    if (!state.inspecting) return false;
    if (state.inspecting.kind === 'window') {
      const idx = (state.inspecting.winIdx + delta + WINDOWS.length) % WINDOWS.length;
      inspectWindow(WINDOWS[idx], { replayInk: true });
      return true;
    }
    if (state.inspecting.kind === 'zixiao_hotspot') {
      const idx = (state.inspecting.spotIdx + delta + ZIXIAO_HOTSPOTS.length) % ZIXIAO_HOTSPOTS.length;
      inspectZixiaoHotspot(ZIXIAO_HOTSPOTS[idx], { replayInk: true });
      return true;
    }
    return false;
  }

  document.getElementById('insCloseBtn').addEventListener('click', closeDrawer);
  insPrevBtn.addEventListener('click', () => stepInspect(-1));
  insNextBtn.addEventListener('click', () => stepInspect(1));
  insRepaintBtn.addEventListener('click', () => {
    if (!state.inspecting) return;
    if (state.inspecting.kind === 'window' && state.inspecting.entry) {
      state.inspecting.entry.animVal = 0.0;
      wudangAudio.playDaoistQing({ gain: 0.24, rate: PENTATONIC_RATES.QING_A4, pan: 0 });
    } else if (state.inspecting.kind === 'zixiao_hotspot') {
      zixiaoDiorama?.replayDetailInk?.();
      wudangAudio.playDaoistQing({ gain: 0.24, rate: PENTATONIC_RATES.QING_A4, pan: 0 });
    } else if (state.inspecting.kind === 'zixiao_censer') {
      zixiaoDiorama?.triggerCenserPlume?.();
      wudangAudio.playTempleBell({ gain: 0.38, rate: PENTATONIC_RATES.BELL_A2, pan: 0, duckDb: -2.2 });
      wudangAudio?.playIncenseCrackle?.({ pan: 0, intensity: 0.65 });
    } else if (state.inspecting.kind === 'dragon' && acts34 && typeof acts34.triggerDragonIncense === 'function') {
      acts34.triggerDragonIncense();
      wudangAudio.playTempleBell({ gain: 0.42, rate: PENTATONIC_RATES.BELL_A2, pan: 0, duckDb: -2.4 });
    } else if (state.inspecting.kind === 'feishu' && cloudIp) {
      cloudIp.triggerFeishuGlide();
      wudangAudio.playDaoistQing({ gain: 0.28, rate: PENTATONIC_RATES.QING_C5, pan: -0.25 });
      wudangAudio?.playFeishuChirp?.({ pan: -0.25, intensity: 0.72 });
    } else if (state.inspecting.kind === 'xuanwu' && cloudIp) {
      cloudIp.replayXuanwuApparition();
      wudangAudio.playTempleBell({ gain: 0.52, rate: PENTATONIC_RATES.BELL_G2, pan: 0, duckDb: -3.0 });
    } else if (state.inspecting.kind === 'taiji_master' && cloudIp) {
      cloudIp.triggerTaijiMasterPulse();
      wudangAudio.playDaoistQing({ gain: 0.28, rate: PENTATONIC_RATES.QING_E4, pan: -0.45 });
    } else if (state.inspecting.kind === 'taiji_cloud' && cloudIp) {
      cloudIp.triggerTaijiCloudPulse({ silent: true });
      wudangAudio.playDaoistQing({ gain: 0.28, rate: PENTATONIC_RATES.QING_G4, pan: 0 });
      wudangAudio?.playSilkWindSwish?.({ pan: 0, intensity: 0.72 });
    }
  });
  insExplodeBtn.addEventListener('click', () => {
    state.beamsExploded = !state.beamsExploded;
    wudangAudio.playWoodMortise({ exploded: state.beamsExploded, gain: 0.52, pan: 0 });
  });
  document.getElementById('routeBtn').addEventListener('click', () => {
    const sc = getScrollCtrl();
    if (sc && sc.epilogueSectionEl) sc.scrollToEpilogue(false);
  });

  window.addEventListener('keydown', (e) => {
    if (state.interludeActive) return;
    const sc = getScrollCtrl();
    const epilogue = sc ? sc.epilogue : null;
    if (e.key === 'Escape') {
      if (state.inspecting) closeDrawer();
      return;
    }
    if (state.inspecting && e.key === 'Tab' && inspectStage) {
      const focusables = Array.from(
        inspectStage.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')
      ).filter((el) => el.style?.display !== 'none' && (typeof window.getComputedStyle !== 'function' || window.getComputedStyle(el).display !== 'none'));
      if (focusables.length) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const cur = document.activeElement;
        if (e.shiftKey) {
          if (cur === first || !focusables.includes(cur)) { e.preventDefault(); last.focus?.(); }
        } else if (cur === last || !focusables.includes(cur)) {
          e.preventDefault(); first.focus?.();
        }
      }
      return;
    }
    if (epilogue && epilogue.getState().modalOpen) return;
    if (state.inspecting && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      if (stepInspect(e.key === 'ArrowRight' ? 1 : -1)) { e.preventDefault(); return; }
    }
    if (!state.entered || state.portalZooming || state.inspecting || state.inEpilogue || !sc) return;
    if (e.defaultPrevented || (e.key === ' ' && e.target?.closest?.('button, a, summary, [role="button"]'))) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      ancientMirror?.markUserInteracted?.();
      sc.cancelEntryGlide();
      sc.cancelScrollTween();
      if (state.targetP >= 0.945 && sc.epilogueSectionEl) {
        sc.scrollToEpilogue(false);
        return;
      }
      state.targetP = THREE.MathUtils.clamp(state.targetP + (e.key === 'PageDown' ? 0.08 : 0.035), 0, 1);
      sc.syncWindowScroll(state.targetP * sc.getTrackMaxScroll(), 160);
      wakeAltRuler();
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      ancientMirror?.markUserInteracted?.();
      sc.cancelEntryGlide();
      sc.cancelScrollTween();
      state.targetP = THREE.MathUtils.clamp(state.targetP - (e.key === 'PageUp' ? 0.08 : 0.035), 0, 1);
      sc.syncWindowScroll(state.targetP * sc.getTrackMaxScroll(), 160);
      wakeAltRuler();
    }
  });

  // Ensure hidden ancestor groups (e.g., Act 4 goldenHallGroup while still in Act 3!) can NEVER intercept raycasts!
  function isObjectWorldVisible(obj) {
    let cur = obj;
    while (cur) {
      if (cur.visible === false) return false;
      cur = cur.parent;
    }
    return true;
  }

  function findFirstVisibleHit(hits, maxDist) {
    for (const h of hits) {
      if (h.distance >= maxDist) break;
      if (!isObjectWorldVisible(h.object)) continue;
      const k = h.object.userData && h.object.userData.kind;
      if (k === 'golden_hall' && camera.position.z > -184.0) continue;
      if (k === 'xuanwu' && camera.position.z > -184.0) continue;
      if (k === 'zixiao_hotspot' && (camera.position.z > -60.5 || camera.position.z < -94.5)) continue;
      if (k === 'zixiao_censer' && (camera.position.z > -68.5 || camera.position.z < -94.5)) continue;
      return h;
    }
    return null;
  }

  const HOVER_COPY = {
    artifact:      ['一柱十二梁 · 全木榫卯构', '点击近观并拆解十二道全木榫卯梁枋'],
    dragon:        ['元代龙头香 · 绝壁悬石梁', '点击近观元代绝壁龙梁实景'],
    golden_hall:   ['天柱金顶 · 永乐铜殿', '点击细赏明永乐十四年铜铸鎏金金殿'],
    taiji_master:  ['云深见势 · 孤崖云手', '点击远观云崖墨松间太极云手气韵'],
    feishu:        ['南岩小飞鼠 · 灵鼯掠云壑', '点击引动红白鼯鼠栖松跃翔 · 解锁福印'],
    xuanwu:        ['玄武龟蛇 · 水火既济', '点击细赏北方七宿玄武水火既济云象'],
    zixiao_censer: ['紫霄宝鼎 · 崇台清烟', '点击细赏明代皇家道观丹墀礼序']
  };

  const visibleInteractables = [];
  const pendingPointer = { x: 0, y: 0, dirty: false, onCanvas: true, pointerType: 'mouse' };
  function processPendingPointer() {
    if (!pendingPointer.dirty) return;
    pendingPointer.dirty = false;
    if (!state.entered || state.interludeActive || state.portalZooming || state.inEpilogue) return;
    const sc = getScrollCtrl();
    const modalOpen = Boolean(sc && sc.epilogue && sc.epilogue.getState().modalOpen);
    if (modalOpen) return;

    raycaster.setFromCamera(state.mouseNdc, camera);
    const tIdx = getActiveTerraceIdx(camera.position.z);
    const activeMirror = getActiveMirrorByIdx(tIdx);
    const activeHit = hitPlanes[tIdx - 1];
    const wh = raycaster.intersectObject(activeHit);

    if (state.inspecting) { hoverPill.classList.remove('show'); return; }

    visibleInteractables.length = 0;
    for (let i = 0; i < interactables.length; i++) {
      if (isObjectWorldVisible(interactables[i])) visibleInteractables.push(interactables[i]);
    }
    const firstHit = findFirstVisibleHit(raycaster.intersectObjects(visibleInteractables, false), 52);
    if (wh.length > 0 && pendingPointer.onCanvas && pendingPointer.pointerType !== 'touch') {
      state.cursorWorld.copy(wh[0].point);
      if (!firstHit) {
        if (state.simTime - lastRippleTs > 0.18) {
          triggerRipple(activeMirror, state.cursorWorld.x, state.cursorWorld.z, 0.55, state.simTime);
          lastRippleTs = state.simTime;
          if (ancientMirror?.canHoverReveal({ tIdx, pt: wh[0].point, dist: wh[0].distance, firstHit, modalOpen, onCanvas: pendingPointer.onCanvas, pointerType: pendingPointer.pointerType })) {
            ancientMirror.triggerHoverReveal(wh[0].point.x, wh[0].point.z, state.simTime);
          }
        }
      }
    }
    if (firstHit) {
      state.hoveredObj = firstHit.object;
      renderer.domElement.style.cursor = 'pointer';
      const k = state.hoveredObj.userData.kind;
      if (HOVER_COPY[k]) [hoverTitle.textContent, hoverSub.textContent] = HOVER_COPY[k];
      else if (k === 'zixiao_hotspot' && state.hoveredObj.userData.spot) {
        hoverTitle.textContent = state.hoveredObj.userData.spot.title;
        hoverSub.textContent = '点击直接聚焦紫霄大殿该处局部细赏';
      } else if (state.hoveredObj.userData.win) {
        hoverTitle.textContent = state.hoveredObj.userData.win.title;
        hoverSub.textContent = '点击水墨细赏实拍与建筑解读';
      }
      hoverPill.style.left = `${pendingPointer.x}px`;
      hoverPill.style.top = `${pendingPointer.y}px`;
      hoverPill.classList.toggle('flip-left', pendingPointer.x > window.innerWidth - 260);
      hoverPill.classList.add('show');
    } else {
      state.hoveredObj = null;
      renderer.domElement.style.cursor = 'default';
      hoverPill.classList.remove('show');
    }
  }

  window.addEventListener('pointermove', (e) => {
    state.mouseNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    Object.assign(pendingPointer, { x: e.clientX, y: e.clientY, onCanvas: e.target === renderer.domElement, pointerType: e.pointerType || 'mouse', dirty: true });
  });

  ancientMirror?.bindPointerGuards?.(renderer.domElement);
  renderer.domElement.addEventListener('pointerup', (e) => {
    const tap = ancientMirror ? ancientMirror.consumeValidTap(e, renderer.domElement) : { valid: true };
    if (!state.entered || state.interludeActive || state.portalZooming || state.inEpilogue || !tap.valid) return;
    const sc = getScrollCtrl();
    if (sc && sc.epilogue && sc.epilogue.getState().modalOpen) return;
    state.mouseNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(state.mouseNdc, camera);

    if (!state.inspecting) {
      const hit = findFirstVisibleHit(raycaster.intersectObjects(interactables, false), 52);
      if (hit) {
        const obj = hit.object;
        const k = obj.userData.kind;
        if (k === 'artifact') inspectArtifact();
        else if (k === 'dragon') inspectDragon();
        else if (k === 'golden_hall') inspectGoldenHall();
        else if (k === 'taiji_master') inspectTaijiMaster();
        else if (k === 'feishu') inspectFeishu();
        else if (k === 'xuanwu') inspectXuanwu();
        else if (k === 'zixiao_hotspot' && obj.userData.spot) inspectZixiaoHotspot(obj.userData.spot);
        else if (k === 'zixiao_censer') inspectZixiaoCenser();
        else if (obj.userData.win) inspectWindow(obj.userData.win);
        return;
      }

      const tIdx = getActiveTerraceIdx(camera.position.z);
      const activeMirror = getActiveMirrorByIdx(tIdx);
      const activeHit = hitPlanes[tIdx - 1];
      const wh = raycaster.intersectObject(activeHit);
      if (wh.length > 0 && wh[0].distance < 65) {
        const pt = wh[0].point;
        let inWater = false;
        if (tIdx === 1) inWater = (pt.x > -4.2 && pt.x < 5.4 && pt.z < 5.5 && pt.z > -50.0);
        else if (tIdx === 2) inWater = (pt.x > -7.0 && pt.x < 7.0 && pt.z < -67.5 && pt.z > -85.3);
        else if (tIdx === 3) inWater = (pt.x > -4.6 && pt.x < 4.8 && pt.z < -121.2 && pt.z > -162.0);
        else inWater = Math.hypot(pt.x, pt.z - (acts34?.SUMMIT_CENTER_Z ?? -206.2)) < ((acts34?.RIM_RADIUS ?? 22.0) - 0.6);
        if (inWater) {
          const playAudio = ancientMirror ? ancientMirror.shouldPlayClickAudio(state.simTime) : true;
          spawnWaterClickFX(pt.x, activeMirror.yPos, pt.z, activeMirror, state.simTime, { revealAncient: tIdx === 1, playAudio });
        }
      }
    } else {
      closeDrawer();
    }
  });

  // 3D-Projected Clickable Floating Artwork Cues
  const floatLabelNodes = windowEntries.map((we) => {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'fl-tag'; el.tabIndex = -1;
    const shortTitle = we.win.shortLabel || we.win.title.split('·')[0].trim();
    const altMatch = we.win.tag.match(/(\d+M)/);
    const altStr = altMatch ? altMatch[1] : `${we.win.altitudeM || 720}M`;
    const subLine = we.win.shortLabel ? '点击入画细赏远眺实景' : `${we.isPortal ? '推窗' : '点击'}入画细赏 · ${altStr}`;
    el.innerHTML = `<em>${shortTitle}</em><small><i class="fl-dot"></i>${subLine}</small>`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.entered && !state.interludeActive && !state.portalZooming && !state.inspecting && !state.inEpilogue) {
        inspectWindow(we.win);
      }
    });
    if (floatLabelsEl) floatLabelsEl.appendChild(el);
    return { el, kind: 'window', we, cachedW: 160, cachedH: 74, visible: false };
  });

  if (floatLabelsEl) {
    const landmarkLabelSpecs = [
      ['artifact', '一柱十二梁', '点击拆解 3D 榫卯 · 600M', inspectArtifact],
      ['dragon', '南岩龙头香', '近观元代绝壁龙梁 · 1050M', inspectDragon],
      ['golden_hall', '天柱金殿', '明永乐铜铸金殿 · 1612M', inspectGoldenHall],
      ['taiji_master', '云深见势', '孤崖墨松 · 宗师起势 · 600M', inspectTaijiMaster],
      ['taiji_cloud', '太极拨云', '轻划云幕推雾见宫 · 720M', inspectTaijiCloud],
      ['feishu', '南岩小飞鼠', '轻点引灵鼯掠云 · 1050M', inspectFeishu],
      ['xuanwu', '玄武龟蛇', '水火既济云穹显象 · 1612M', inspectXuanwu],
      ['zixiao_censer', '紫霄宝鼎', '崇台丹墀清烟 · 780M', inspectZixiaoCenser]
    ];
    for (const [kind, title, sub, onClick] of landmarkLabelSpecs) {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'fl-tag'; el.tabIndex = -1;
      el.innerHTML = `<em>${title}</em><small><i class="fl-dot"></i>${sub}</small>`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.entered && !state.interludeActive && !state.portalZooming && !state.inspecting && !state.inEpilogue) {
          onClick();
        }
      });
      floatLabelsEl.appendChild(el);
      floatLabelNodes.push({ el, kind, cachedW: 160, cachedH: 74, visible: false });
    }
    if (zixiaoDiorama && Array.isArray(zixiaoDiorama.hotspotEntries)) {
      for (const he of zixiaoDiorama.hotspotEntries) {
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'fl-tag'; el.tabIndex = -1;
        el.innerHTML = `<em>${he.spot.shortLabel}</em><small><i class="fl-dot"></i>轻点局部放大 · 780M</small>`;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          if (state.entered && !state.interludeActive && !state.portalZooming && !state.inspecting && !state.inEpilogue) {
            inspectZixiaoHotspot(he.spot);
          }
        });
        floatLabelsEl.appendChild(el);
        floatLabelNodes.push({ el, kind: 'zixiao_hotspot', he, cachedW: 160, cachedH: 74, visible: false });
      }
    }
  }

  // Cache static DOM dimensions outside the 60fps write loop (eliminates per-frame Forced Reflow)
  let labelMetricsDirty = true;
  let cachedTopBarSafeY = window.innerWidth <= 820 ? 72 : 84;
  let lastLabelsAriaHidden = null;
  function invalidateLabelMetrics() {
    labelMetricsDirty = true;
  }
  window.addEventListener('resize', invalidateLabelMetrics, { passive: true });
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(invalidateLabelMetrics).catch(() => {});
  }
  function refreshLabelMetricsIfNeeded() {
    if (!labelMetricsDirty) return;
    labelMetricsDirty = false;
    const topBarRect = topBarEl && typeof topBarEl.getBoundingClientRect === 'function'
      ? topBarEl.getBoundingClientRect()
      : null;
    cachedTopBarSafeY = topBarRect && topBarRect.bottom > 20 && topBarRect.bottom < 160
      ? Math.ceil(topBarRect.bottom) + 14
      : (window.innerWidth <= 820 ? 72 : 84);
    for (const item of floatLabelNodes) {
      const rawW = item.el.offsetWidth;
      const rawH = item.el.offsetHeight;
      item.cachedW = (rawW > 40 && rawW < 520) ? rawW : 160;
      item.cachedH = (rawH > 24 && rawH < 200) ? rawH : 74;
    }
  }

  const projVec = new THREE.Vector3();
  function updateFloatingArtworkLabels() {
    processPendingPointer();
    if (!floatLabelsEl) return;
    const sc = getScrollCtrl();
    const modalOpen = Boolean(sc && sc.epilogue && sc.epilogue.getState().modalOpen);
    const show = state.entered && !state.interludeActive && !state.portalZooming && !state.inspecting && !state.inEpilogue && !modalOpen;
    if (show) refreshLabelMetricsIfNeeded();
    const ariaHidden = show ? 'false' : 'true';
    if (ariaHidden !== lastLabelsAriaHidden) {
      lastLabelsAriaHidden = ariaHidden;
      floatLabelsEl.setAttribute('aria-hidden', ariaHidden);
      floatLabelsEl.inert = !show;
    }
    const topBarSafeY = cachedTopBarSafeY;
    const hideTag = (item) => {
      if (!item.visible) return;
      item.visible = false; item.el.style.opacity = '0';
      item.el.classList.remove('is-live'); item.el.tabIndex = -1;
    };
    for (const item of floatLabelNodes) {
      if (!show) { hideTag(item); continue; }
      let maxDist = 23.5;
      let minDist = 4.2;
      if (item.kind === 'artifact') {
        projVec.set(artifactGroup.position.x, artifactGroup.position.y + 1.54, artifactGroup.position.z);
      } else if (item.kind === 'dragon') {
        if (camera.position.z > -123.5 || camera.position.z < -172.0) { hideTag(item); continue; }
        const dp = acts34 && acts34.dragonArtifactGroup ? acts34.dragonArtifactGroup.position : new THREE.Vector3(-5.48, TERRACE3_Y + 2.00, -144.6);
        projVec.set(dp.x, dp.y + 2.82, dp.z);
        maxDist = 29.0;
      } else if (item.kind === 'golden_hall') {
        if (camera.position.z > -184.0) { hideTag(item); continue; }
        const hp = acts34?.goldenHallAnchor || acts34?.goldenHallGroup?.position || new THREE.Vector3(0, TERRACE4_Y, -232.8);
        projVec.set(hp.x - 8.4, hp.y + 6.8, hp.z);
        maxDist = 44.0;
      } else if (item.kind === 'taiji_master') {
        if (!cloudIp || !cloudIp.masterVignette || !cloudIp.masterVignette.visible) { hideTag(item); continue; }
        projVec.set(-15.2, 6.85, -41.5);
        maxDist = 44.0;
        minDist = 14.0;
      } else if (item.kind === 'taiji_cloud') {
        projVec.set(0.0, TERRACE2_Y + 5.72, STAIR_Z1 + 0.15);
        maxDist = 28.0;
        minDist = 3.0;
      } else if (item.kind === 'feishu') {
        if (camera.position.z > -104.2 || camera.position.z < -172.0) { hideTag(item); continue; }
        projVec.set(-7.65, TERRACE3_Y + 3.28, -135.75);
        maxDist = 34.0;
        minDist = 5.0;
      } else if (item.kind === 'xuanwu') {
        if (!cloudIp || !cloudIp.xuanwuMesh || !cloudIp.xuanwuMesh.visible || camera.position.z > -166.0) { hideTag(item); continue; }
        projVec.set(7.4, TERRACE4_Y + 12.2, cloudIp?.XUANWU_POS?.z ?? -246.5);
        maxDist = 62.0;
      } else if (item.kind === 'zixiao_censer') {
        if (!zixiaoDiorama || !zixiaoDiorama.censerPos || camera.position.z > -72.2 || camera.position.z < -83.2) { hideTag(item); continue; }
        const cp = zixiaoDiorama.censerPos;
        projVec.set(cp.x + 1.65, cp.y + 1.68, cp.z);
        maxDist = 24.0;
        minDist = 3.5;
      } else if (item.kind === 'zixiao_hotspot') {
        if (camera.position.z > -60.5 || camera.position.z < -91.5) { hideTag(item); continue; }
        const wp = item.he.worldPos;
        projVec.set(wp.x, wp.y + 0.18, wp.z);
        maxDist = 50.0;
        minDist = 4.5;
      } else {
        const w = item.we.win;
        if ((w.actId === 'act2' && camera.position.z > -65.5) || (w.actId === 'act3' && camera.position.z > -104.2) || (w.actId === 'act4' && camera.position.z > -164.0)) {
          hideTag(item);
          continue;
        }
        projVec.set(w.pos[0], w.pos[1] + w.h * 0.5 + (w.actId === 'act3' ? 0.16 : 0.44), w.pos[2]);
      }
      const dist = projVec.distanceTo(camera.position);
      projVec.project(camera);
      if (projVec.z >= 1 || dist > maxDist || dist < minDist) { hideTag(item); continue; }
      let sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
      const scVal = THREE.MathUtils.clamp(1.06 - dist * 0.014, 0.80, 1.0);
      const halfW = Math.max(70, item.cachedW * scVal * 0.5);
      const labelTopY = sy - item.cachedH * scVal;
      const isFarWonder = item.kind === 'taiji_master' || item.kind === 'feishu' || item.kind === 'xuanwu';
      const safeTop = topBarSafeY;
      if (sy < 96 || labelTopY < safeTop || sy > window.innerHeight - 95) {
        hideTag(item);
        continue;
      }
      if (isFarWonder) {
        if (sx < 0 || sx > window.innerWidth) {
          hideTag(item);
          continue;
        }
        const minX = halfW + 18;
        const maxX = Math.max(minX, window.innerWidth - halfW - 108);
        sx = THREE.MathUtils.clamp(sx, minX, maxX);
      } else if (sx - halfW < 16 || sx + halfW > window.innerWidth - 108) {
        hideTag(item);
        continue;
      }
      const fadeStart = maxDist - 6.0;
      const topFade = THREE.MathUtils.smoothstep(labelTopY, topBarSafeY, topBarSafeY + 26);
      // Act 2 & Act 4 labels bloom ONLY AFTER their respective poetry curtains dissolve (zero text collision!)
      const isAct2Tag = item.kind === 'zixiao_censer' || item.kind === 'zixiao_hotspot';
      const isAct4Tag = item.kind === 'xuanwu' || item.kind === 'golden_hall';
      const act2Gate = item.kind === 'zixiao_hotspot'
        ? (1.0 - THREE.MathUtils.smoothstep(camera.position.z, -66.5, -60.5)) * (1.0 - THREE.MathUtils.smoothstep(state.act2CurtainVis || 0, 0.0, 0.08))
        : (isAct2Tag ? (1.0 - THREE.MathUtils.smoothstep(camera.position.z, -74.0, -72.2)) * (1.0 - THREE.MathUtils.smoothstep(state.act2CurtainVis || 0, 0.0, 0.08)) : 1.0);
      const act4Gate = isAct4Tag
        ? (1.0 - THREE.MathUtils.smoothstep(state.act4CurtainVis || 0, 0.0, 0.08))
        : 1.0;
      const op = THREE.MathUtils.smoothstep(dist, minDist, minDist + 3.0) * (1.0 - THREE.MathUtils.smoothstep(dist, fadeStart, maxDist)) * topFade * act2Gate * act4Gate * 0.94;
      item.visible = true;
      item.el.style.opacity = op.toFixed(3);
      const isLive = op > 0.25;
      item.el.classList.toggle('is-live', isLive);
      item.el.tabIndex = isLive ? 0 : -1;
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scVal.toFixed(3)})`;
    }
  }

  // Custom Daoist Taiji-Bagua SVG Cursor Controller (Yin-Yang counter-rotation + HUD quiet states)
  baguaCursor = createBaguaCursorController({
    state,
    getScrollCtrl,
    topBarEl,
    altRulerEl,
    stageCaption,
    scrollCue,
    inspectStage
  });
  const updateBaguaCursor = (dt) => baguaCursor.update(dt);

  function updateStageUI(p, alt) {
    state.lastKnownAlt = alt;
    altReadoutNum.textContent = `ALT ${alt}M`;
    const cp = THREE.MathUtils.clamp(p, 0, 1);
    let fillFrac = cp;
    if (altStopPs.length > 1) {
      let seg = altStopPs.length - 2;
      for (let i = 0; i < altStopPs.length - 1; i++) {
        if (cp <= altStopPs[i + 1]) { seg = i; break; }
      }
      const p0 = altStopPs[seg], p1 = altStopPs[seg + 1];
      const localU = p1 > p0 ? THREE.MathUtils.clamp((cp - p0) / (p1 - p0), 0, 1) : 0;
      fillFrac = (seg + localU) / (altStopPs.length - 1);
    }
    altFill.style.transform = `scaleY(${fillFrac.toFixed(4)})`;
    if (p > 0.045 && scrollCue) scrollCue.classList.remove('show');

    const st = STAGES.find((s) => p <= s.maxP) || STAGES[STAGES.length - 1];
    if (st.idx !== activeStageIdx) {
      activeStageIdx = st.idx;
      altReadoutPlace.textContent = st.place;
      const stopTarget = st.stopIdx ?? st.idx;
      altStops.forEach((b, i) => b.classList.toggle('active', i === stopTarget));
      wakeAltRuler();
      wakeStageCaption();
      stageCaption.classList.add('morphing');
      clearTimeout(capMorphTimer);
      capMorphTimer = setTimeout(() => {
        document.getElementById('capKicker').textContent = st.kicker;
        document.getElementById('capTitle').textContent = st.title;
        document.getElementById('capDesc').textContent = st.desc;
        stageCaption.classList.remove('morphing');
        if (baguaCursor) baguaCursor.invalidateHudCache();
      }, 220);
    }
  }

  // Silent personal dwell memory across all 10 windows + 6 3D architectural/IP landmarks (for Shichen destiny)
  const KIND_ID_MAP = {
    artifact: 'twelve_beams',
    dragon: DRAGON_INFO.id,
    golden_hall: GOLDEN_HALL_INFO.id,
    taiji_master: TAIJI_MASTER_INFO.id,
    taiji_cloud: TAIJI_CLOUD_INFO.id,
    feishu: FEISHU_INFO.id,
    xuanwu: XUANWU_INFO.id,
    zixiao_censer: ZIXIAO_CENSER_INFO.id
  };
  function trackDwell(dt, vel) {
    if (!state.entered || state.interludeActive || state.portalZooming || state.inEpilogue) return;
    if (activeStageIdx >= 0) state.dwellByStage[activeStageIdx] = (state.dwellByStage[activeStageIdx] || 0) + dt;
    if (state.inspecting) {
      const iid = state.inspecting.kind === 'window' && state.inspecting.win
        ? state.inspecting.win.id
        : (state.inspecting.kind === 'zixiao_hotspot' && state.inspecting.spot
          ? state.inspecting.spot.id
          : KIND_ID_MAP[state.inspecting.kind]);
      if (iid) state.dwellByWindow[iid] = (state.dwellByWindow[iid] || 0) + dt * 2.2;
    } else if (vel < 0.06) {
      let bestId = null, bestD = 18.0;
      for (const we of windowEntries) {
        const d = camera.position.distanceTo(we.basePos);
        if (d < bestD) { bestD = d; bestId = we.win.id; }
      }
      if (zixiaoDiorama && Array.isArray(zixiaoDiorama.hotspotEntries) && camera.position.z < -66 && camera.position.z > -94) {
        for (const he of zixiaoDiorama.hotspotEntries) {
          const d = camera.position.distanceTo(he.worldPos) * 0.62;
          if (d < bestD) { bestD = d; bestId = he.spot.id; }
        }
      }
      const lms = [
        ['twelve_beams', artifactGroup.position, 14.0],
        [DRAGON_INFO.id, acts34?.dragonArtifactGroup?.position, 16.0],
        [GOLDEN_HALL_INFO.id, acts34?.goldenHallAnchor || acts34?.goldenHallGroup?.position, 34.0],
        [TAIJI_MASTER_INFO.id, cloudIp?.MASTER_POS, 26.0],
        [FEISHU_INFO.id, cloudIp?.FEISHU_PERCH_POS, 22.0],
        [XUANWU_INFO.id, cloudIp?.XUANWU_POS, 47.0],
        [ZIXIAO_CENSER_INFO.id, zixiaoDiorama?.censerPos, 16.0]
      ];
      for (const [id, pos, maxD] of lms) {
        if (!pos) continue;
        const d = camera.position.distanceTo(pos);
        if (d < maxD && d * (18.0 / maxD) < bestD) { bestD = d * (18.0 / maxD); bestId = id; }
      }
      if (bestId) state.dwellByWindow[bestId] = (state.dwellByWindow[bestId] || 0) + dt;
    }
  }

  return {
    hoverPill, hoverTitle, hoverSub, inspectStage,
    insPrevBtn, insNextBtn, insRepaintBtn, insExplodeBtn,
    gateLayer, gateArchWrap, gatePeaks, gateCloudBand,
    altRulerEl, stageCaption, scrollCue, floatLabelsEl,
    wakeAltRuler, wakeStageCaption,
    populateInspectStage,
    inspectWindow, inspectArtifact, inspectDragon, inspectGoldenHall,
    inspectTaijiMaster, inspectTaijiCloud, inspectFeishu, inspectXuanwu,
    inspectZixiaoHotspot, inspectZixiaoCenser,
    showWonderToast,
    closeDrawer, clear3DHoverChrome,
    updateFloatingArtworkLabels, updateBaguaCursor, trackDwell,
    getActiveStageIdx: () => activeStageIdx,
    updateStageUI
  };
}
