import * as THREE from 'three';
import { STAIR_Z1, TERRACE4_Y, type SummitDawnState } from '../../../topography';
import { loadCachedSanctuaryGltf, notifySanctuaryWarmup } from '../craft/asset-cache';
import { createWudangGltfLoader } from '../craft/gltf-loader';
import { buildNanyanFeishuEcosystem, type FeishuFlockEntry } from './feishu-ecosystem';
import {
  createSongInkCloudMaterial,
  createTaijiQiRibbonMaterial,
  createXuanwuMistVeilMaterial,
  createXuanwuMonumentMaterial,
} from './ip-shaders';

/**
 * Sculpted 3D Wudang Cultural Figures & Celestial Apparitions Module
 * (Procedural Python/NumPy SDF Sculpted GLBs + Bespoke GLSL Shaders):
 *   1A. Act 1 Left Cloud-Sea 3D Song-Ink Taiji Grandmaster Sculpture (云深见势 · 武当宗师一招半式)
 *   1B. Archway Taiji Cloud-Parting Vortex (太极云桥 → 紫霄拱门内：张三丰太极拨云手)
 *   2.  Act 3 Nanyan Trio of Sculpted 3D Red-and-White Flying Squirrels (南岩三鼯掠云 · 武当萌宠IP)
 *       with close-up buoyant Hero Inspection showcase & velvet peach-fuzz fur shader.
 *   3.  Act 4 Tianzhu 1612m Climax Monumental 3D Xuanwu Tortoise & Serpent Sculpture
 *       (天柱金顶 · 明代鎏金铜塑意象玄墨龟蛇 · 水火既济 · 北方玄武七宿).
 */

export type CloudWonderId = 'taiji_cloud' | 'feishu_nanyan' | 'xuanwu_summit';

/** Bounded retries after a transient GLB failure before cooling down for this cycle. */
const MAX_APPARITION_LOAD_ATTEMPTS = 3;
const APPARITION_RETRY_BASE_DELAY_MS = 5000;
const APPARITION_EXHAUSTED_COOLDOWN_MS = 30_000;

interface ApparitionLoadState {
  pending: boolean;
  done: boolean;
  attempts: number;
  exhaustedUntil: number;
  retryTimer: ReturnType<typeof setTimeout> | null;
  readonly restart: () => void;
}

export type CloudIpFoleyType = 'silk_wind' | 'feishu_whoosh' | 'feishu_chirp' | 'xuanwu_breath';

export type CloudIpFoleyHandler = (
  type: CloudIpFoleyType,
  opts?: { readonly pan?: number; readonly intensity?: number },
) => void;

export interface ArchPortalMaterialPort {
  readonly uniforms?: {
    readonly uCursorUv?: THREE.IUniform<THREE.Vector3>;
    readonly uVortexVel?: THREE.IUniform<number>;
    readonly uTaijiPhase?: THREE.IUniform<number>;
  };
}

export interface BuildCloudIpApparitionsOptions {
  readonly scene: THREE.Scene;
  readonly archPortalMat?: ArchPortalMaterialPort | null;
  readonly archPortalMesh?: THREE.Object3D | null;
  readonly interactables: THREE.Object3D[];
  readonly fogAct1: THREE.Color;
  readonly loadMgr?: THREE.LoadingManager | null;
  readonly maxAniso?: number;
  readonly isMobile?: boolean;
  readonly onUnlockWonder?: (id: CloudWonderId) => void;
  readonly onPlayFoley?: CloudIpFoleyHandler | null;
}

export interface CloudIpUpdateOptions {
  readonly t: number;
  readonly dt: number;
  readonly gateActive: boolean;
  readonly camera: THREE.Camera;
  readonly raycaster: THREE.Raycaster;
  readonly mouseNdc: THREE.Vector2;
  readonly currentP: number;
  readonly routeP?: number;
  readonly summitMix: number;
  readonly dawn?:
    | (Pick<SummitDawnState, 'xuanwuSilhouetteMix' | 'xuanwuMix' | 'quietSummitMix'> & {
        readonly starChargeMix?: number;
      })
    | null;
  readonly reducedMotion?: boolean;
  readonly lowTier?: boolean;
  readonly programmaticJump?: boolean;
  readonly curFog?: THREE.Color | null;
  readonly inspectKind?: string | null;
}

export interface CloudIpApparitionsController {
  readonly root: THREE.Group;
  readonly masterVignette: THREE.Group;
  readonly masterHit: THREE.Mesh;
  readonly MASTER_POS: THREE.Vector3;
  readonly feishuGroup: THREE.Group;
  readonly feishuFlock: readonly FeishuFlockEntry[];
  readonly feishuHit: THREE.Mesh;
  readonly FEISHU_PERCH_POS: THREE.Vector3;
  readonly xuanwuMesh: THREE.Group;
  readonly xuanwuHit: THREE.Mesh;
  readonly XUANWU_POS: THREE.Vector3;
  readonly starPoints: THREE.Points;
  getXuanwuVisibility(): number;
  getXuanwuSilhouetteStrength(): number;
  ensureAct1Loaded(): void;
  triggerTaijiMasterPulse(): void;
  triggerTaijiCloudPulse(options?: { readonly silent?: boolean }): void;
  triggerFeishuGlide(): void;
  replayXuanwuApparition(options?: { readonly forceReset?: boolean }): void;
  getUnlockedWonders(): CloudWonderId[];
  update(options: CloudIpUpdateOptions): void;
  dispose(): void;
}

interface XuanwuVeilEntry {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  readonly baseX: number;
  readonly baseOp: number;
  readonly seed: number;
  readonly driftAmp: number;
  readonly idx: number;
}

export function buildCloudIpApparitions({
  scene,
  archPortalMat = null,
  archPortalMesh = null,
  interactables,
  fogAct1,
  isMobile = false,
  onUnlockWonder = () => {},
  onPlayFoley = null,
}: BuildCloudIpApparitionsOptions): CloudIpApparitionsController {
  const root = new THREE.Group();
  root.name = 'WudangCloudIpApparitions';
  scene.add(root);

  let isDisposed = false;
  // Non-blocking demand-driven loader for Act 1/3/4 GLBs (zero eager cold-start bandwidth!)
  const deferredGltfLoader = createWudangGltfLoader();

  function disposeObjectTree(obj: THREE.Object3D | null): void {
    if (!obj) return;
    obj.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.geometry && typeof o.geometry.dispose === 'function') o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m && typeof m.dispose === 'function') m.dispose();
        }
      }
    });
  }

  // Each apparition GLB retries independently with bounded backoff: one
  // transient network/CDN failure must not latch the Taiji master, Xuanwu,
  // or feishu models out for the whole session while update() keeps calling
  // the ensure*Loaded() gates (same pattern as the summit golden hall and
  // recall phantoms). The shared asset cache clears its pending entry on
  // error, so a later attempt really re-fetches.
  const makeApparitionLoad = (restart: () => void): ApparitionLoadState => ({
    pending: false,
    done: false,
    attempts: 0,
    exhaustedUntil: 0,
    retryTimer: null,
    restart,
  });
  const cancelApparitionRetry = (load: ApparitionLoadState): void => {
    if (load.retryTimer !== null) {
      clearTimeout(load.retryTimer);
      load.retryTimer = null;
    }
  };
  // retryTimer !== null means a backoff is already armed: update() calls
  // ensure*Loaded() every frame, so without this gate the frame after a
  // failure would re-enter immediately, burn the attempt budget in a few
  // frames, and overwrite (leak) the armed timer.
  const canStartApparitionLoad = (load: ApparitionLoadState): boolean =>
    !isDisposed &&
    !load.done &&
    !load.pending &&
    load.retryTimer === null &&
    Date.now() >= load.exhaustedUntil;
  const markApparitionLoadDone = (load: ApparitionLoadState): void => {
    load.pending = false;
    load.done = true;
    load.attempts = 0;
    load.exhaustedUntil = 0;
    cancelApparitionRetry(load);
  };
  const markApparitionLoadFailed = (load: ApparitionLoadState): void => {
    load.pending = false;
    if (isDisposed || load.done) return;
    load.attempts += 1;
    if (load.attempts >= MAX_APPARITION_LOAD_ATTEMPTS) {
      load.attempts = 0;
      load.exhaustedUntil = Date.now() + APPARITION_EXHAUSTED_COOLDOWN_MS;
      cancelApparitionRetry(load);
      return;
    }
    cancelApparitionRetry(load);
    load.retryTimer = setTimeout(() => {
      load.retryTimer = null;
      load.restart();
    }, APPARITION_RETRY_BASE_DELAY_MS * load.attempts);
  };
  const unlocked = new Set<CloudWonderId>();
  function markUnlocked(id: CloudWonderId): boolean {
    if (unlocked.has(id)) return false;
    unlocked.add(id);
    try {
      onUnlockWonder(id);
    } catch {
      // Ignore callback errors
    }
    return true;
  }

  /* ==========================================================================
     1A. ACT 1 LEFT CLOUD-SEA 3D SONG-INK TAIJI MASTER SCULPTURE
     Positioned squarely along the sightline through the open 6.8m colonnade
     bay (z = -26.2 .. -33.0) for unobstructed Song-garden '框景 / 借景' framing.
     ========================================================================== */
  // Framed squarely through the open 6.8m colonnade bay (z = -26.2..-33.0) at p=0.09..0.185 (including Taizipo p=0.16 hero stop), below the corridor eave lip & 0° synced with hud-inspect-adapter.ts!
  const MASTER_POS = new THREE.Vector3(-14.2, 1.45, -46.8);
  const masterVignette = new THREE.Group();
  masterVignette.name = 'CloudSeaTaijiMaster';
  masterVignette.position.copy(MASTER_POS);
  masterVignette.rotation.y = 0.62;
  masterVignette.scale.setScalar(1.05);
  masterVignette.visible = false;
  root.add(masterVignette);

  const masterMaterials = {
    figure: createSongInkCloudMaterial({ isSash: false, isCliff: false, fogColor: fogAct1 }),
    sash: createSongInkCloudMaterial({ isSash: true, isCliff: false, fogColor: fogAct1 }),
    cliff: createSongInkCloudMaterial({ isSash: false, isCliff: true, fogColor: fogAct1 }),
    qi: createTaijiQiRibbonMaterial({ fogColor: fogAct1 }),
  };

  const masterLoad = makeApparitionLoad(ensureMasterLoaded);
  function ensureMasterLoaded(): void {
    if (!canStartApparitionLoad(masterLoad)) return;
    masterLoad.pending = true;
    loadCachedSanctuaryGltf(
      '/models/wudang_taiji_master.glb',
      (gltf) => {
        if (isDisposed) return;
        if (!gltf || !gltf.scene) {
          markApparitionLoadFailed(masterLoad);
          return;
        }
        const model = gltf.scene.clone(true);
        let matchedAny = false;
        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
          const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
          if (obj.name === 'Master_Figure' && hasBaked) {
            obj.material = masterMaterials.figure;
            obj.renderOrder = 2;
            matchedAny = true;
          } else if (obj.name === 'Master_Sashes' && hasBaked) {
            obj.material = masterMaterials.sash;
            obj.renderOrder = 3;
            matchedAny = true;
          } else if (obj.name === 'Cliff_And_Pine' && hasBaked) {
            obj.material = masterMaterials.cliff;
            obj.renderOrder = 1;
            matchedAny = true;
          } else if (obj.name === 'Taiji_Qi_Ribbons' && obj.geometry.attributes.uv1) {
            obj.material = masterMaterials.qi;
            obj.renderOrder = 4;
            matchedAny = true;
          }
        });
        if (matchedAny) {
          masterVignette.add(model);
          markApparitionLoadDone(masterLoad);
          notifySanctuaryWarmup(masterVignette);
        } else {
          markApparitionLoadFailed(masterLoad);
        }
      },
      () => markApparitionLoadFailed(masterLoad),
    );
  }

  const masterHit = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 7.6, 4.2),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  masterHit.position.set(MASTER_POS.x + 0.3, MASTER_POS.y + 2.4, MASTER_POS.z);
  masterHit.rotation.y = 0.62;
  masterHit.userData = { kind: 'taiji_master' };
  root.add(masterHit);
  interactables.push(masterHit);

  let masterPulse = 0;
  let masterOpacity = 0;
  let masterSashPhase = 0;
  let masterQiPhase = 0;

  function triggerTaijiMasterPulse(): void {
    ensureMasterLoaded();
    masterPulse = 1.0;
    markUnlocked('taiji_cloud');
  }

  const masterMatList = Object.values(masterMaterials);
  let xuanwuMatList: THREE.ShaderMaterial[] | null = null;
  let xuanwuWasVis = true;

  function updateMasterVignette(
    t: number,
    dt: number,
    gateActive: boolean,
    camera: THREE.Camera,
    curFog: THREE.Color | null | undefined,
    inspectKind: string | null | undefined,
  ): void {
    const inAct1View = camera.position.z > -44.0 && camera.position.z < 12.0;
    const isInspecting = inspectKind === 'taiji_master';
    if ((gateActive && inAct1View) || isInspecting) ensureMasterLoaded();
    if (!inAct1View && !isInspecting && masterOpacity < 0.005) {
      masterVignette.visible = false;
      masterHit.visible = false;
      return;
    }
    masterPulse = Math.max(0, masterPulse - dt * 0.38);
    // Monotonic phase integration prevents wave reversal on pulse decay!
    masterSashPhase += dt * (0.95 + masterPulse * 0.55);
    masterQiPhase += dt * (0.85 + masterPulse * 0.65);

    const distFade = inAct1View
      ? THREE.MathUtils.smoothstep(-camera.position.z, 1.5, 9.0) *
        (1.0 - THREE.MathUtils.smoothstep(-camera.position.z, 35.0, 44.0))
      : 0.0;
    const breath = 0.88 + 0.12 * Math.sin(t * 0.48);
    const targetOp = isInspecting ? 1.0 : Math.min(1.0, distFade * breath + masterPulse * 0.25);
    masterOpacity = THREE.MathUtils.damp(masterOpacity, targetOp, 3.4, dt);

    for (const m of masterMatList) {
      m.uniforms.uTime!.value = t;
      m.uniforms.uPulse!.value = masterPulse + (isInspecting ? 0.22 : 0.0);
      m.uniforms.uOpacity!.value = masterOpacity;
      if (m.uniforms.uSashPhase) m.uniforms.uSashPhase.value = masterSashPhase;
      if (m.uniforms.uQiPhase) m.uniforms.uQiPhase.value = masterQiPhase;
      if (curFog) (m.uniforms.uFogColor!.value as THREE.Color).copy(curFog);
    }
    // Subtle meditative floating sway of the entire cloud crag
    masterVignette.position.y = MASTER_POS.y + Math.sin(t * 0.55) * 0.08;
    const vis = masterOpacity > 0.015;
    masterVignette.visible = vis;
    masterHit.visible = vis;
  }

  /* ==========================================================================
     1B. ARCHWAY TAIJI CLOUD-PARTING VORTEX (张三丰 · 紫霄拱门太极拨云手)
     ========================================================================== */
  let taijiLastUvX = -1;
  let taijiLastUvY = -1;
  let taijiVortexVel = 0;
  let taijiSwipeAccum = 0;
  let taijiPulseBoost = 0;
  let archTaijiPhase = 0;
  let lastSilkSwishTs = -10;

  function triggerTaijiCloudPulse({ silent = false }: { readonly silent?: boolean } = {}): void {
    taijiPulseBoost = 1.0;
    markUnlocked('taiji_cloud');
    if (!silent && typeof onPlayFoley === 'function') {
      onPlayFoley('silk_wind', { pan: 0, intensity: 0.72 });
    }
  }

  function updateArchPortalTaiji({
    t,
    dt,
    gateActive,
    camera,
    raycaster,
    mouseNdc,
  }: {
    readonly t: number;
    readonly dt: number;
    readonly gateActive: boolean;
    readonly camera: THREE.Camera;
    readonly raycaster: THREE.Raycaster;
    readonly mouseNdc: THREE.Vector2;
  }): void {
    if (!archPortalMat?.uniforms?.uCursorUv) return;
    const uCur = archPortalMat.uniforms.uCursorUv.value;
    const inPortalRange = Boolean(
      gateActive &&
      archPortalMesh &&
      archPortalMesh.visible &&
      camera.position.z < -42.0 &&
      camera.position.z > STAIR_Z1 - 1.5,
    );

    let hitActive = false;
    if (inPortalRange && archPortalMesh) {
      raycaster.setFromCamera(mouseNdc, camera);
      const hit = raycaster.intersectObject(archPortalMesh, false)[0];
      if (hit && hit.uv) {
        hitActive = true;
        if (taijiLastUvX >= 0) {
          const moveDist = Math.hypot(hit.uv.x - taijiLastUvX, hit.uv.y - taijiLastUvY);
          if (moveDist > 0.002 && moveDist < 0.35) {
            taijiVortexVel = Math.min(1.6, taijiVortexVel + moveDist * 5.2);
            taijiSwipeAccum += moveDist;
            const justUnlocked = taijiSwipeAccum > 0.24 && !unlocked.has('taiji_cloud');
            if (justUnlocked) {
              lastSilkSwishTs = t;
              markUnlocked('taiji_cloud');
            } else if (
              moveDist > 0.028 &&
              t - lastSilkSwishTs > 0.95 &&
              typeof onPlayFoley === 'function'
            ) {
              lastSilkSwishTs = t;
              onPlayFoley('silk_wind', {
                pan: (hit.uv.x - 0.5) * 1.1,
                intensity: Math.min(1.0, 0.35 + moveDist * 4.2),
              });
            }
          }
        }
        taijiLastUvX = hit.uv.x;
        taijiLastUvY = hit.uv.y;
        uCur.x = THREE.MathUtils.damp(uCur.x, hit.uv.x, 9.0, dt);
        uCur.y = THREE.MathUtils.damp(uCur.y, hit.uv.y, 9.0, dt);
        uCur.z = THREE.MathUtils.damp(uCur.z, 1.0, 6.5, dt);
      }
    }

    if (!hitActive) {
      taijiLastUvX = -1;
      taijiLastUvY = -1;
      uCur.z = THREE.MathUtils.damp(uCur.z, 0.0, 3.8, dt);
    }

    taijiVortexVel = Math.max(0, taijiVortexVel - dt * 1.15);
    taijiPulseBoost = Math.max(0, taijiPulseBoost - dt * 0.55);
    const totalVel = Math.min(1.8, taijiVortexVel + taijiPulseBoost * 1.15);
    if (archPortalMat.uniforms.uVortexVel) {
      archPortalMat.uniforms.uVortexVel.value = totalVel;
    }
    // Monotonically integrated Taiji spin phase — accelerates on swipe, gently slows on release, NEVER spins backward!
    archTaijiPhase += dt * (0.14 + Math.min(totalVel, 1.4) * 0.55);
    if (archPortalMat.uniforms.uTaijiPhase) {
      archPortalMat.uniforms.uTaijiPhase.value = archTaijiPhase;
    }
  }

  /* ==========================================================================
     2. ACT 3 NANYAN DYNAMIC FLYING SQUIRREL ECOSYSTEM (南岩小飞鼠 · 灵鼯掠云)
        Delegated to cohesive 5-state feishu-ecosystem.ts with unified GPU rigging.
     ========================================================================== */
  const feishuSys = buildNanyanFeishuEcosystem({
    scene,
    root,
    interactables,
    fogAct1,
    deferredGltfLoader,
    isDisposedFn: () => isDisposed,
    markUnlocked,
    onPlayFoley,
  });
  const {
    feishuGroup,
    feishuFlock,
    feishuHit,
    FEISHU_PERCH_POS,
    triggerFeishuGlide,
    updateFeishu,
  } = feishuSys;

  /* ==========================================================================
     3. ACT 4 TIANZHU 1612M CLIMAX MONUMENTAL 3D XUANWU TORTOISE & SERPENT
        (天柱金顶 · 明代玄墨龟蛇云象 · 先虚后实 · 北方玄武七宿):
        Cool twilight ethereal silver-cyan 3D silhouette + Seven Mansions arc
        condensing smoothly through living rolling mountain clouds into a
        half-veiled Xuan-indigo & sunrise-gold sculpted monument at dawn!
     ========================================================================== */
  const XUANWU_POS = new THREE.Vector3(0.0, TERRACE4_Y + 10.95, -246.8);
  const xuanwuMesh = new THREE.Group();
  xuanwuMesh.name = 'TianzhuMonumentalXuanwu';
  xuanwuMesh.position.copy(XUANWU_POS);
  xuanwuMesh.rotation.x = 0.08;
  xuanwuMesh.scale.setScalar(2.16);
  xuanwuMesh.visible = false;
  root.add(xuanwuMesh);

  const xuanwuMats = {
    carapace: createXuanwuMonumentMaterial({ partKind: 0, fogColor: fogAct1 }),
    body: createXuanwuMonumentMaterial({ partKind: 1, fogColor: fogAct1 }),
    serpent: createXuanwuMonumentMaterial({ partKind: 2, fogColor: fogAct1 }),
    cloud: createXuanwuMonumentMaterial({ partKind: 3, fogColor: fogAct1 }),
  };
  const xuanwuDepthMats = {
    carapace: createXuanwuMonumentMaterial({ partKind: 0, fogColor: fogAct1, depthPrePass: true }),
    body: createXuanwuMonumentMaterial({ partKind: 1, fogColor: fogAct1, depthPrePass: true }),
    serpent: createXuanwuMonumentMaterial({ partKind: 2, fogColor: fogAct1, depthPrePass: true }),
  };

  // Primary cloud-throne mist veil built eagerly (preserves cold-start RNG sequence)
  const mistVeilSpecs = [
    // [lx, ly, lz, w, h, baseOp, seed, driftAmp]
    [0.0, 0.28, 1.85, 16.4, 4.8, 0.34, 0.4, 0.55],
  ] as const;
  const extraMistVeilSpecs = [
    [-3.6, 0.92, 1.35, 11.2, 4.4, 0.28, 1.9, 0.7],
    [3.6, 1.02, 1.45, 11.2, 4.4, 0.28, 3.1, 0.7],
  ] as const;
  const xuanwuVeils: XuanwuVeilEntry[] = mistVeilSpecs.map(
    ([lx, ly, lz, w, h, baseOp, seed, driftAmp], i) => {
      const mat = createXuanwuMistVeilMaterial({ fogColor: fogAct1, seed });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(lx, ly, lz);
      mesh.renderOrder = 7;
      xuanwuMesh.add(mesh);
      return { mesh, mat, baseX: lx, baseOp, seed, driftAmp, idx: i };
    },
  );

  const xuanwuLoad = makeApparitionLoad(ensureXuanwuLoaded);
  let xuanwuExtraVeilsAdded = false;
  function ensureXuanwuLoaded(): void {
    if (!canStartApparitionLoad(xuanwuLoad)) return;
    xuanwuLoad.pending = true;
    deferredGltfLoader.load(
      '/models/wudang_xuanwu.glb',
      (gltf) => {
        if (!gltf || !gltf.scene) {
          markApparitionLoadFailed(xuanwuLoad);
          return;
        }
        if (isDisposed) {
          disposeObjectTree(gltf.scene);
          return;
        }
        const model = gltf.scene;
        let matchedAny = false;
        const depthMeshes: Array<{ readonly parent: THREE.Object3D; readonly mesh: THREE.Mesh }> =
          [];
        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
          const hasBaked = Boolean(obj.geometry.attributes.color && obj.geometry.attributes.uv1);
          const attachDepthPass = (key: keyof typeof xuanwuDepthMats): void => {
            const dm = new THREE.Mesh(obj.geometry, xuanwuDepthMats[key]);
            dm.position.copy(obj.position);
            dm.quaternion.copy(obj.quaternion);
            dm.scale.copy(obj.scale);
            dm.renderOrder = 3;
            depthMeshes.push({ parent: obj.parent ?? model, mesh: dm });
          };
          if (obj.name === 'Tortoise_Carapace' && hasBaked) {
            obj.material = xuanwuMats.carapace;
            obj.renderOrder = 4;
            attachDepthPass('carapace');
            matchedAny = true;
          } else if (obj.name === 'Tortoise_Body_Head' && hasBaked) {
            obj.material = xuanwuMats.body;
            obj.renderOrder = 5;
            attachDepthPass('body');
            matchedAny = true;
          } else if (obj.name === 'Serpent_Coil' && hasBaked) {
            obj.material = xuanwuMats.serpent;
            obj.renderOrder = 6;
            attachDepthPass('serpent');
            matchedAny = true;
          } else if (obj.name === 'Cloud_Throne' && hasBaked) {
            obj.material = xuanwuMats.cloud;
            obj.renderOrder = 1;
            // Cloud_Throne fragment shader unconditionally discards 100% of pixels; skip drawing it!
            obj.visible = false;
            matchedAny = true;
          }
        });
        for (const d of depthMeshes) d.parent.add(d.mesh);
        if (matchedAny) {
          // Extra veils are scene dressing, not part of the GLB: add them
          // once, only for a valid scene, so invalid-scene retries neither
          // stack duplicates nor dress an absent Xuanwu.
          if (!xuanwuExtraVeilsAdded) {
            xuanwuExtraVeilsAdded = true;
            extraMistVeilSpecs.forEach(([lx, ly, lz, w, h, baseOp, seed, driftAmp], k) => {
              const mat = createXuanwuMistVeilMaterial({ fogColor: fogAct1, seed });
              const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
              mesh.position.set(lx, ly, lz);
              mesh.renderOrder = 7;
              mesh.visible = false;
              xuanwuMesh.add(mesh);
              xuanwuVeils.push({ mesh, mat, baseX: lx, baseOp, seed, driftAmp, idx: k + 1 });
            });
          }
          xuanwuMesh.add(model);
          markApparitionLoadDone(xuanwuLoad);
          notifySanctuaryWarmup(xuanwuMesh);
        } else {
          // Non-cached loader: release the invalid GLB before retrying.
          disposeObjectTree(model);
          markApparitionLoadFailed(xuanwuLoad);
        }
      },
      undefined,
      () => markApparitionLoadFailed(xuanwuLoad),
    );
  }

  // Delicate 3D Northern Seven Mansions Constellation Arc (北方玄武七宿：斗、牛、女、虚、危、室、壁) arching above Xuanwu
  const constellationPts: ReadonlyArray<readonly [number, number, number]> = [
    [-5.2, 3.05, -0.72], // 斗宿
    [-3.45, 3.85, -0.42], // 牛宿
    [-1.72, 4.24, -0.18], // 女宿
    [0.0, 4.42, -0.06], // 虚宿
    [1.72, 4.2, -0.2], // 危宿
    [3.45, 3.8, -0.45], // 室宿
    [5.1, 3.0, -0.75], // 壁宿
  ];
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(constellationPts.flat(), 3));
  const starPhases = new Float32Array(constellationPts.map((_, i) => i * 1.13));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const initialStarDpr =
    typeof window !== 'undefined'
      ? Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2.0)
      : isMobile
        ? 1.35
        : 1.95;
  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: initialStarDpr },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      void main() {
        vTwinkle = 0.78 + 0.22 * sin(uTime * 2.1 + aPhase * 2.7);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(
          (132.0 / max(-mv.z, 1.0)) * uPixelRatio * (0.88 + 0.16 * vTwinkle),
          4.0 * uPixelRatio,
          14.0 * uPixelRatio
        );
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        // Delicate luminous pinpoint starlight with soft pearlescent corona
        float core = exp(-d * d * 20.0) * 1.75;
        float halo = exp(-d * d * 4.5) * 0.55;
        vec3 col = mix(vec3(0.88, 0.94, 1.0), vec3(1.0, 0.97, 0.88), clamp(core * 0.85, 0.0, 1.0));
        float a = (core + halo) * vTwinkle * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.96));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.onBeforeRender = (renderer) => {
    starMat.uniforms.uPixelRatio!.value = renderer.getPixelRatio();
  };
  starPoints.renderOrder = 9;
  xuanwuMesh.add(starPoints);

  const lineMat = new THREE.LineBasicMaterial({
    color: 0xd8e4f4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const starLine = new THREE.Line(starGeo, lineMat);
  starLine.renderOrder = 8;
  xuanwuMesh.add(starLine);

  const xuanwuHit = new THREE.Mesh(
    new THREE.BoxGeometry(22.0, 10.5, 9.0),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  xuanwuHit.position.set(XUANWU_POS.x, XUANWU_POS.y + 3.2, XUANWU_POS.z);
  xuanwuHit.userData = { kind: 'xuanwu' };
  xuanwuHit.visible = false;
  root.add(xuanwuHit);
  interactables.push(xuanwuHit);

  let xuanwuBreathPlayed = false;
  let xuanwuReveal = 0;
  let xuanwuHoldClock = 0;
  let xuanwuStrength = 0;
  let xuanwuCondensedVis = 0;
  let xuanwuInspectMix = 0;
  let xuanwuIsReplay = false;
  let lastXuanwuBreathTs = -99;
  let xuanwuClock = 0;

  function playXuanwuBreathCooled(force = false): void {
    if (typeof onPlayFoley !== 'function') return;
    if (!force && xuanwuClock - lastXuanwuBreathTs < 14.0) return;
    lastXuanwuBreathTs = xuanwuClock;
    onPlayFoley('xuanwu_breath', {});
  }

  function replayXuanwuApparition({
    forceReset = true,
  }: { readonly forceReset?: boolean } = {}): void {
    ensureXuanwuLoaded();
    xuanwuBreathPlayed = true;
    markUnlocked('xuanwu_summit');
    if (forceReset || xuanwuReveal < 0.7) {
      xuanwuIsReplay = true;
      xuanwuReveal = forceReset ? 0.06 : Math.max(0.06, xuanwuReveal);
      xuanwuHoldClock = 0;
      playXuanwuBreathCooled(forceReset);
    }
  }

  function updateXuanwu(
    t: number,
    dt: number,
    gateActive: boolean,
    camera: THREE.Camera,
    currentP: number,
    summitMix: number,
    curFog: THREE.Color | null | undefined,
    inspectKind: string | null | undefined,
    {
      routeP = currentP,
      dawn = null,
      reducedMotion = false,
      lowTier = false,
      programmaticJump = false,
    }: {
      readonly routeP?: number;
      readonly dawn?:
        | (Pick<SummitDawnState, 'xuanwuSilhouetteMix' | 'xuanwuMix' | 'quietSummitMix'> & {
            readonly starChargeMix?: number;
          })
        | null;
      readonly reducedMotion?: boolean;
      readonly lowTier?: boolean;
      readonly programmaticJump?: boolean;
    } = {},
  ): void {
    xuanwuClock = t;
    const isInspecting = inspectKind === 'xuanwu';
    const progressP = isInspecting ? currentP : routeP;
    const rawDawnSil =
      dawn && Number.isFinite(dawn.xuanwuSilhouetteMix)
        ? dawn.xuanwuSilhouetteMix
        : THREE.MathUtils.smoothstep(progressP, 0.82, 0.856);
    // Downstream visual silhouette lift strictly above p=0.806 so visAt80===0 holds while summit arrival (p=0.818+) glows clearly!
    const earlySil = THREE.MathUtils.smoothstep(progressP, 0.806, 0.818);
    const dawnSilhouette = Math.max(rawDawnSil, earlySil);
    const dawnXuanwu = dawn ? dawn.xuanwuMix : THREE.MathUtils.smoothstep(progressP, 0.834, 0.902);
    const dawnQuiet = dawn
      ? dawn.quietSummitMix
      : THREE.MathUtils.smoothstep(progressP, 0.896, 0.92);
    // Strict demand-driven load: pre-fetched cleanly by mid-ascent (p >= 0.42) so Xuanwu is ready on arrival at Terrace 4!
    if ((gateActive && progressP >= 0.42) || isInspecting) ensureXuanwuLoaded();

    // Smooth distance gate (~67m -> 60m from Xuanwu) so luminous apparition renders cleanly from Terrace 4 arrival onward
    const distGate = isInspecting
      ? 1.0
      : THREE.MathUtils.smoothstep(-camera.position.z, 179.0, 185.5);
    const scrollSilhouette = isInspecting ? 1.0 : dawnSilhouette * distGate;
    // Native Cool Star-Abyss (p=0.855 -> ethereal cloud-filigree silhouette, targetReveal ~ 0.46)
    // -> Molten Golden Sunrise Climax (p=0.914..0.944 -> full 1.0 sculpted backlit cloud monument)!
    // Strictly 0 when progressP <= 0.806 -> visAt80 === 0 guaranteed!
    const climaxRamp =
      scrollSilhouette > 0.001
        ? THREE.MathUtils.smoothstep(progressP, 0.914, 0.944) * distGate
        : 0.0;
    const scrollCondense = isInspecting ? 1.0 : Math.max(dawnXuanwu * distGate, climaxRamp);
    const targetReveal = isInspecting
      ? 1.0
      : THREE.MathUtils.clamp(scrollSilhouette * 0.46 + scrollCondense * 0.54, 0.0, 1.0);

    xuanwuInspectMix = reducedMotion
      ? isInspecting
        ? 1.0
        : 0.0
      : THREE.MathUtils.damp(xuanwuInspectMix, isInspecting ? 1.0 : 0.0, 4.0, dt);

    if (!isInspecting && progressP < 0.818) {
      xuanwuBreathPlayed = false;
      xuanwuIsReplay = false;
    }

    const activeDrive = targetReveal > 0.002 || xuanwuIsReplay || isInspecting;
    if (!activeDrive && xuanwuStrength < 0.006 && xuanwuReveal < 0.006) {
      xuanwuReveal = 0.0;
      xuanwuStrength = 0.0;
      xuanwuCondensedVis = 0.0;
      xuanwuHoldClock = 0.0;
      if (xuanwuWasVis) {
        xuanwuWasVis = false;
        xuanwuMesh.visible = false;
        xuanwuHit.visible = false;
        for (const v of xuanwuVeils) v.mesh.visible = false;
      }
      return;
    }
    xuanwuWasVis = true;

    // Continuous scroll-led reveal (catches up cleanly on programmatic jumps & condenses smoothly on scroll!)
    if (xuanwuIsReplay) {
      const replayDur = reducedMotion ? 0.35 : 3.0;
      xuanwuReveal = Math.min(1.0, xuanwuReveal + dt / replayDur);
      if (xuanwuReveal >= 0.98) xuanwuIsReplay = false;
    } else if (reducedMotion || programmaticJump) {
      xuanwuReveal = targetReveal;
    } else if (targetReveal > xuanwuReveal) {
      const damped = THREE.MathUtils.damp(xuanwuReveal, targetReveal, 4.8, dt);
      xuanwuReveal = Math.min(targetReveal, Math.min(damped, xuanwuReveal + dt / 0.75));
    } else {
      xuanwuReveal = THREE.MathUtils.damp(xuanwuReveal, targetReveal, 4.2, dt);
    }

    if (xuanwuReveal >= 0.96 && (isInspecting || scrollCondense >= 0.85)) {
      xuanwuHoldClock += dt;
    } else if (!isInspecting && targetReveal < 0.25) {
      xuanwuHoldClock = 0.0;
    }

    const breath = reducedMotion ? 0.96 : 0.94 + 0.06 * Math.sin(t * 0.45);
    const holdPhase = isInspecting
      ? 0.96 + (reducedMotion ? 0.0 : 0.03 * Math.sin(t * 0.45))
      : xuanwuHoldClock < 5.5
        ? 0.92 * breath
        : THREE.MathUtils.lerp(
            0.92,
            0.88,
            THREE.MathUtils.clamp((xuanwuHoldClock - 5.5) / 3.5, 0, 1),
          ) * breath;
    // Pure zero-floor presence ramp: strictly 0 when scrollSilhouette === 0 (p <= 0.82),
    // majestically present as ethereal cloud-gold filigree at Shot A (p=0.855) & sculptural ivory-gold monument at Shot B (p=0.935)!
    const silLift = scrollSilhouette > 0.0 ? Math.pow(scrollSilhouette, 0.45) : 0.0;
    const scrollPresence = isInspecting
      ? 1.0
      : THREE.MathUtils.clamp(silLift * 0.74 + scrollCondense * 0.26, 0.0, 1.0);
    const revealPresence = isInspecting
      ? Math.max(0.25, THREE.MathUtils.smoothstep(xuanwuReveal, 0.0, 0.35))
      : 1.0;
    const targetStr = holdPhase * scrollPresence * revealPresence;
    xuanwuStrength =
      reducedMotion || programmaticJump
        ? targetStr
        : THREE.MathUtils.damp(xuanwuStrength, targetStr, isInspecting ? 3.8 : 4.6, dt);
    xuanwuCondensedVis = xuanwuStrength * THREE.MathUtils.smoothstep(xuanwuReveal, 0.12, 0.68);

    // Fire sub-harmonic breath ONCE only after Xuanwu visibly condenses (never on distant mist silhouette or programmatic jump!)
    if (
      !xuanwuBreathPlayed &&
      scrollCondense >= 0.24 &&
      (programmaticJump || xuanwuCondensedVis >= 0.32)
    ) {
      xuanwuBreathPlayed = true;
      if (!programmaticJump) playXuanwuBreathCooled(false);
    }
    if (xuanwuReveal >= 0.68 && xuanwuCondensedVis >= 0.45) markUnlocked('xuanwu_summit');

    const animT = reducedMotion ? 0.0 : t;
    if (!xuanwuMatList) {
      xuanwuMatList = [...Object.values(xuanwuMats), ...Object.values(xuanwuDepthMats)];
    }
    for (const m of xuanwuMatList) {
      m.uniforms.uTime!.value = animT;
      m.uniforms.uReveal!.value = xuanwuReveal;
      m.uniforms.uStrength!.value = xuanwuStrength;
      m.uniforms.uInspectMix!.value = xuanwuInspectMix;
      if (curFog) (m.uniforms.uFogColor!.value as THREE.Color).copy(curFog);
    }

    const veilWarmMix = THREE.MathUtils.smoothstep(xuanwuReveal, 0.52, 0.94);
    const veilVis = lowTier
      ? 0.0
      : Math.max(THREE.MathUtils.smoothstep(summitMix, 0.12, 0.65), scrollSilhouette * 0.72) *
        Math.max(xuanwuStrength, 0.16 * scrollSilhouette);
    const showVeils = veilVis > 0.008;
    for (const v of xuanwuVeils) {
      v.mesh.visible = showVeils;
      if (showVeils) {
        v.mat.uniforms.uTime!.value = animT;
        v.mat.uniforms.uOpacity!.value =
          v.baseOp * (0.64 + 0.48 * veilWarmMix) * veilVis * (1.0 - xuanwuInspectMix * 0.68);
        if (v.mat.uniforms.uWarmMix) v.mat.uniforms.uWarmMix.value = veilWarmMix;
        if (curFog) (v.mat.uniforms.uFogColor!.value as THREE.Color).copy(curFog);
        v.mesh.position.x =
          v.baseX + (reducedMotion ? 0.0 : Math.sin(t * 0.18 + v.seed) * v.driftAmp);
      }
    }

    // Northern Seven Mansions (玄武七宿：斗牛女虚危室壁): luminous star points + delicate astronomical arc in twilight, dissolving cleanly as sunrise breaks!
    const starCharge = Math.max(
      dawn && typeof dawn.starChargeMix === 'number' && Number.isFinite(dawn.starChargeMix)
        ? dawn.starChargeMix
        : THREE.MathUtils.smoothstep(progressP, 0.826, 0.858),
      THREE.MathUtils.smoothstep(progressP, 0.808, 0.82),
    );
    const nightFadeOut = isInspecting
      ? 1.0
      : 1.0 - THREE.MathUtils.smoothstep(scrollCondense, 0.28, 0.72);
    const starGate = isInspecting
      ? 1.0
      : Math.max(
          starCharge * distGate,
          THREE.MathUtils.lerp(0.55, 1.0, dawnQuiet) *
            THREE.MathUtils.smoothstep(xuanwuReveal, 0.42, 0.95),
        );
    const starOp =
      Math.max(
        starCharge * distGate * 0.9,
        THREE.MathUtils.smoothstep(xuanwuReveal, 0.42, 0.92) * xuanwuStrength * starGate * 0.84,
      ) * nightFadeOut;
    starMat.uniforms.uTime!.value = animT;
    starMat.uniforms.uOpacity!.value = starOp;
    lineMat.opacity = starOp * (isInspecting ? 0.24 : 0.16);

    xuanwuMesh.position.y = XUANWU_POS.y + (reducedMotion ? 0.0 : Math.sin(t * 0.38) * 0.18);
    xuanwuMesh.rotation.y = reducedMotion ? 0.0 : Math.sin(t * 0.2) * 0.04;

    const vis = (xuanwuStrength > 0.006 && xuanwuReveal > 0.006) || starOp > 0.01;
    xuanwuMesh.visible = vis;
    xuanwuHit.visible = vis && (isInspecting || xuanwuCondensedVis >= 0.32);
  }

  function update({
    t,
    dt,
    gateActive,
    camera,
    raycaster,
    mouseNdc,
    currentP,
    routeP = currentP,
    summitMix,
    dawn = null,
    reducedMotion = false,
    lowTier = false,
    programmaticJump = false,
    curFog,
    inspectKind = null,
  }: CloudIpUpdateOptions): void {
    if (isDisposed) return;
    updateMasterVignette(t, dt, gateActive, camera, curFog, inspectKind);
    updateArchPortalTaiji({ t, dt, gateActive, camera, raycaster, mouseNdc });
    updateFeishu(t, dt, gateActive, currentP, camera, curFog, inspectKind);
    updateXuanwu(t, dt, gateActive, camera, currentP, summitMix, curFog, inspectKind, {
      routeP,
      dawn,
      reducedMotion,
      lowTier,
      programmaticJump,
    });
  }

  function dispose(): void {
    if (isDisposed) return;
    isDisposed = true;
    cancelApparitionRetry(masterLoad);
    cancelApparitionRetry(xuanwuLoad);
    disposeObjectTree(root);
    for (const m of Object.values(masterMaterials)) m.dispose?.();
    feishuSys.dispose();
    for (const m of [...Object.values(xuanwuMats), ...Object.values(xuanwuDepthMats)]) {
      m.dispose?.();
    }
    for (const v of xuanwuVeils) v.mat?.dispose?.();
    starGeo.dispose();
    starMat.dispose();
    lineMat.dispose();
  }

  return {
    root,
    masterVignette,
    masterHit,
    MASTER_POS,
    feishuGroup,
    feishuFlock,
    feishuHit,
    FEISHU_PERCH_POS,
    xuanwuMesh,
    xuanwuHit,
    XUANWU_POS,
    starPoints,
    getXuanwuVisibility: () => xuanwuCondensedVis,
    getXuanwuSilhouetteStrength: () => xuanwuStrength,
    ensureAct1Loaded: () => ensureMasterLoaded(),
    triggerTaijiMasterPulse,
    triggerTaijiCloudPulse,
    triggerFeishuGlide,
    replayXuanwuApparition,
    getUnlockedWonders: () => Array.from(unlocked),
    update,
    dispose,
  };
}
