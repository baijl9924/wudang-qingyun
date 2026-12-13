import * as THREE from 'three';
import {
  CLEAR,
  CONVERGE,
  HIT,
  SEAL,
  VIEW,
  type MemoryFlags,
  type MemorySelection,
  type MemoryStats,
} from '../../../topography';
import { createSummitBeamsPhantom } from './summit-beams-phantom';
import { createSummitFeishuSpirit } from './summit-feishu-spirit';
import { buildSummitRecallProfile, paintInk, type SummitRecallProfile } from './summit-ink';
import { createSummitMasterPhantom } from './summit-master-phantom';
import { createSummitStarfall, type SummitStarfallCloudIpPort } from './summit-starfall';
import { createSummitTaijiPhantom } from './summit-taiji-phantom';
import { createSummitWaterVeils } from './summit-veils';

/**
 * Summit Recall Orchestrator (#32 Anime Rework — Style A 清冷仙侠空灵 -> 破晓鎏金大反转)
 *
 * Coordinates the unified 85.5%–99.0% Tianzhu Golden Summit arc:
 *   Beat 1 (85.5%–88.2%) : Twilight prototype Golden Hall & Xuanwu silhouette + glowing Northern Seven
 *                          Mansions star-veins -> 3D dual-star sky/mirror convergence onto 44m pool!
 *   Beat 2 (88.2%)       : Impact pillar, triple physical ripples & full-44m frost-cyan Star-Abyss sweep
 *   Beat 3 (88.2%–92.2%) : Spacious 44m Star-Abyss + dual curved water-silk real-photo wings + genuine
 *                          3D Fresnel interlocking Twelve-Beams Phantom (when unlocked) + 120 stardust motes
 *   Beat 4 (92.2%–96.6%) : Veils & 3D beams dissolve into 120 stardust spirals streaming into Golden Hall
 *                          & Xuanwu -> clouds part wide -> molten dawn pours in & solidifies Golden Summit!
 *   Beat 5 (96.6%–99.0%) : Fully solidified Golden Hall & Xuanwu stand unobstructed; frosted-ivory couplet
 *                          + personal epigraph float clean above centered Taiji seal trigger.
 */

export interface RecallTerrace4UniformsPort {
  readonly uInk: THREE.IUniform<THREE.Texture | null>;
  readonly uMemory: THREE.IUniform<THREE.Vector4>;
  readonly uLanding: THREE.IUniform<THREE.Vector2>;
}

export interface RecallTerrace4PoolPort {
  readonly refl: {
    readonly material: {
      readonly uniforms: RecallTerrace4UniformsPort;
    };
  };
  readonly yPos: number;
}

export interface RecallMirrorWaterPort<
  Pool extends RecallTerrace4PoolPort = RecallTerrace4PoolPort,
> {
  readonly mirrorTerrace4: Pool;
  triggerRipple(targetMirror: Pool, wx: number, wz: number, strength: number, nowSec: number): void;
}

export interface RecallStatePort extends MemoryFlags {
  currentP: number;
  inspecting?: unknown;
  inEpilogue?: boolean;
  interludeActive?: boolean;
  portalZooming?: boolean;
  entered?: boolean;
  audioOn?: boolean;
}

export interface RecallBehaviorStats extends Partial<MemoryStats> {
  readonly topStopId?: string | null;
}

export interface RecallScrollCtrlPort {
  getMemory(): MemorySelection | null | undefined;
  getBehaviorStats?(): RecallBehaviorStats | null | undefined;
  holding(): boolean;
}

export type RecallCloudIpPort = SummitStarfallCloudIpPort;

export interface RecallAdaptiveQualityPort {
  getTier(): string;
}

export interface RecallAudioPort {
  playDaoistQing?(opts?: {
    readonly gain?: number;
    readonly rate?: number;
    readonly pan?: number;
  }): void;
  playSilkWindSwish?(opts?: { readonly pan?: number; readonly intensity?: number }): void;
}

export interface CreateSummitRecallOptions<
  Pool extends RecallTerrace4PoolPort = RecallTerrace4PoolPort,
> {
  readonly scene?: THREE.Scene | null;
  readonly state: RecallStatePort;
  readonly camera: THREE.Camera & { readonly aspect?: number };
  readonly scrollCtrl: RecallScrollCtrlPort;
  readonly cloudIp?: RecallCloudIpPort | null;
  readonly mirrorWater: RecallMirrorWaterPort<Pool>;
  readonly adaptiveQuality?: RecallAdaptiveQualityPort | null;
  readonly prefersReduced?: boolean;
  readonly playWaterDropChime?: ((wx: number, wz: number) => void) | null;
  readonly wudangAudio?: RecallAudioPort | null;
}

export interface SummitRecallController {
  pitch(p: number): number;
  fovBoost(p: number): number;
  chord(): void;
  update(t: number): void;
  dispose(): void;
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function createSummitRecall<Pool extends RecallTerrace4PoolPort = RecallTerrace4PoolPort>({
  scene,
  state,
  camera,
  scrollCtrl,
  cloudIp = null,
  mirrorWater,
  adaptiveQuality = null,
  prefersReduced = false,
  playWaterDropChime = null,
  wudangAudio = null,
}: CreateSummitRecallOptions<Pool>): SummitRecallController {
  const pool = mirrorWater.mirrorTerrace4;
  const { uInk, uMemory, uLanding } = pool.refl.material.uniforms;
  const landing = new THREE.Vector3(uLanding.value.x, pool.yPos, uLanding.value.y);

  const doc = typeof document !== 'undefined' ? document : null;
  const verse = doc?.getElementById('summitVerse') ?? null;
  const verseA =
    verse?.querySelector<HTMLElement>('.sv-a') ??
    (verse?.firstElementChild as HTMLElement | null) ??
    null;
  const verseB = verse?.querySelector<HTMLElement>('.sv-b') ?? null;
  const noteEl = doc?.getElementById('summitNote') ?? null;
  const smooth = THREE.MathUtils.smoothstep;

  const starfall = scene ? createSummitStarfall({ scene, cloudIp, landing }) : null;
  const veils = scene ? createSummitWaterVeils({ scene }) : null;
  const beamsPhantom = scene ? createSummitBeamsPhantom({ scene }) : null;
  const masterPhantom = scene ? createSummitMasterPhantom({ scene }) : null;
  const taijiPhantom = scene ? createSummitTaijiPhantom({ scene }) : null;
  const feishuSpirit = scene ? createSummitFeishuSpirit({ scene }) : null;

  let active = false;
  let contacted = false;
  let detachedCue = false;
  let veilCue = false;
  let convergeCue = false;
  let previous = 0;
  let hushUntil = 0;
  let paintedKey = '';
  let failed = false;
  let lastEpigraph = '';
  let lastUiKey = '';
  let cachedProfileKey = '';
  let cachedProfile: SummitRecallProfile | null = null;

  function ensureAbyssBase(memory: MemorySelection | null | undefined): void {
    if (failed || !memory) return;
    const key = memory.kind || 'steps';
    if (key === paintedKey) return;
    if (!doc) {
      failed = true;
      return;
    }
    try {
      let tex = uInk.value;
      if (!tex) {
        const canvas = doc.createElement('canvas');
        canvas.width = canvas.height = 512;
        tex = uInk.value = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
      }
      paintInk(tex.image as HTMLCanvasElement, key, false);
      tex.needsUpdate = true;
      paintedKey = key;
    } catch (err) {
      failed = true;
      uInk.value?.dispose();
      uInk.value = null;
      console.warn('Summit abyss base unavailable, retaining reflection', err);
    }
  }

  function resolveProfile(memory: MemorySelection | null | undefined): SummitRecallProfile | null {
    if (!memory) return null;
    const stats = scrollCtrl.getBehaviorStats?.() ?? null;
    const nextKey = `${memory.kind}|${memory.squirrel ? 1 : 0}|${state.beamsOpened ? 1 : 0}|${state.masterSeen ? 1 : 0}|${stats?.topStopId ?? ''}|${(stats?.unlockedWonders ?? []).join(',')}`;
    if (cachedProfile && cachedProfileKey === nextKey) return cachedProfile;
    const profile = buildSummitRecallProfile(stats, state, memory);
    cachedProfileKey = nextKey;
    cachedProfile = profile;
    return profile;
  }

  function update(t: number): void {
    const p = state.currentP;
    if (p < 0.045 && !state.interludeActive) {
      contacted = false;
      detachedCue = false;
      veilCue = false;
      convergeCue = false;
      cachedProfileKey = '';
      cachedProfile = null;
    }
    const show = Boolean(
      p > VIEW &&
      p <= SEAL &&
      !state.inspecting &&
      !state.inEpilogue &&
      !state.interludeActive &&
      !state.portalZooming &&
      state.entered,
    );

    const crossingDetach =
      show && previous >= VIEW && previous < 0.859 && p >= 0.859 && !detachedCue;
    const crossingHit = show && previous >= VIEW && previous < HIT && p >= HIT && !contacted;
    const crossingVeil = show && previous >= HIT && previous < 0.885 && p >= 0.885 && !veilCue;
    const crossingConverge =
      show && previous >= HIT && previous < CONVERGE && p >= CONVERGE && !convergeCue;
    previous = p;

    if (show !== active) {
      active = show;
      doc?.body?.classList?.toggle('summit-recall', show);
      if (!show) {
        lastUiKey = '';
        uMemory.value.set(-1, 0, 0, prefersReduced ? 0 : 1);
        doc?.body?.classList?.remove('summit-water', 'summit-finale');
        starfall?.reset();
        if (veils) veils.root.visible = false;
        if (beamsPhantom) beamsPhantom.root.visible = false;
        if (masterPhantom) masterPhantom.root.visible = false;
        if (taijiPhantom) taijiPhantom.root.visible = false;
        if (feishuSpirit) feishuSpirit.root.visible = false;
        if (verse) {
          verse.style.opacity = '0';
          verse.setAttribute('aria-hidden', 'true');
        }
      }
    }
    if (!show) return;

    const memory = scrollCtrl.getMemory();
    const saver = prefersReduced || adaptiveQuality?.getTier() === 'saver';
    const audioReady = Boolean(
      state.audioOn && !(doc?.hidden ?? false) && nowMs() > hushUntil && !scrollCtrl.holding(),
    );

    ensureAbyssBase(memory);
    const profile = resolveProfile(memory);

    if (crossingDetach) {
      detachedCue = true;
      if (audioReady && !prefersReduced) {
        wudangAudio?.playDaoistQing?.({ gain: 0.18, rate: 1.48, pan: 0.1 });
      }
    }
    if (crossingHit) {
      contacted = true;
      starfall?.triggerImpact(t);
      if (!prefersReduced) {
        mirrorWater.triggerRipple(pool, landing.x, landing.z, 1.22, t);
        mirrorWater.triggerRipple(pool, landing.x - 2.8, landing.z + 1.5, 0.74, t + 0.14);
        mirrorWater.triggerRipple(pool, landing.x + 2.8, landing.z + 1.5, 0.74, t + 0.18);
      }
      if (audioReady) playWaterDropChime?.(landing.x, landing.z);
    }
    if (crossingVeil) {
      veilCue = true;
      if (audioReady && !prefersReduced) {
        wudangAudio?.playSilkWindSwish?.({ pan: 0.0, intensity: 0.34 });
      }
    }
    if (crossingConverge) {
      convergeCue = true;
      if (audioReady && !prefersReduced) {
        wudangAudio?.playSilkWindSwish?.({ pan: 0.0, intensity: 0.42 });
      }
    }

    // Full-44m shockwave expansion & parallax Star-Abyss envelope across 88.2% -> 94.6%
    // Clears cleanly right as memory stardust pours molten sunrise gold over the 44m Sky-Mirror!
    const phase = p >= HIT && p < 0.948 ? ((p - HIT) / (0.948 - HIT)) * 2.0 : -1.0;
    const sweepRadius = phase >= 0 ? 0.4 + Math.pow(Math.min(1, phase / 0.72), 0.72) * 22.0 : 0.0;
    const abyssEnv = phase >= 0 ? smooth(p, HIT, 0.889) * (1 - smooth(p, 0.922, 0.944)) : 0.0;

    uMemory.value.set(phase, sweepRadius, failed ? 0 : abyssEnv, prefersReduced ? 0 : 1);

    const aspect = camera.aspect || 1.6;
    // Update 3D volumetric starfall, impact halo, 120 converging stardust motes & tapered spirit filaments
    starfall?.update({
      t,
      p,
      camera,
      show,
      saver,
      reduced: prefersReduced,
      sweepRadius,
    });

    // Update real 3D gliding Red-and-White Flying Squirrel (`wudang_feishu.glb`) when unlocked in Act 3!
    // Never hide unlocked hero 3D phantoms on adaptive `saver` tier (only reduce heavy veil/particle shader cost).
    feishuSpirit?.update({
      t,
      p,
      aspect,
      show,
      hasFeishu: Boolean(memory?.squirrel),
      saver: false,
      reduced: prefersReduced,
    });

    // Determine 3D Spectral Phantoms for Left & Right wings (Twelve Beams, Martial Arts Master, Taiji Bagua)
    const wantBeamsWing = profile?.left?.use3DBeams ? -1 : profile?.right?.use3DBeams ? 1 : 0;
    const wantMasterWing = profile?.left?.use3DMaster ? -1 : profile?.right?.use3DMaster ? 1 : 0;
    const wantTaijiWing = profile?.left?.use3DTaiji ? -1 : profile?.right?.use3DTaiji ? 1 : 0;

    const beamsRes = beamsPhantom?.update({
      t,
      p,
      aspect,
      show,
      wingSign: wantBeamsWing,
      saver: false,
      reduced: prefersReduced,
    });
    const masterRes = masterPhantom?.update({
      t,
      p,
      aspect,
      show,
      wingSign: wantMasterWing,
      saver: false,
      reduced: prefersReduced,
    });
    const taijiRes = taijiPhantom?.update({
      t,
      p,
      aspect,
      show,
      wingSign: wantTaijiWing,
      saver: false,
      reduced: prefersReduced,
    });

    const dimLeft3D = Boolean(
      (wantBeamsWing < 0 && beamsRes?.ready) ||
      (wantMasterWing < 0 && masterRes?.ready) ||
      (wantTaijiWing < 0 && taijiRes?.ready),
    );
    const dimRight3D = Boolean(
      (wantBeamsWing > 0 && beamsRes?.ready) ||
      (wantMasterWing > 0 && masterRes?.ready) ||
      (wantTaijiWing > 0 && taijiRes?.ready),
    );

    // Update dual sweeping 3D curved water-mist silk wings (misty aura behind active 3D phantoms!)
    veils?.update({
      t,
      p,
      aspect,
      show,
      profile,
      saver,
      reduced: prefersReduced,
      dimLeft3D,
      dimRight3D,
    });

    // Update clean poetic verse + personalized journey epigraph + centered Taiji seal state
    const holding = scrollCtrl.holding();
    const inWaterAct = p < 0.96;
    const inFinale = p >= 0.96;
    const epigraph = profile?.epigraph ?? '';
    const uiKey = `${p.toFixed(4)}|${holding ? 1 : 0}|${epigraph}`;
    if (uiKey === lastUiKey) return;
    lastUiKey = uiKey;

    doc?.body?.classList?.toggle('summit-water', inWaterAct);
    doc?.body?.classList?.toggle('summit-finale', inFinale);

    if (noteEl && epigraph !== lastEpigraph) {
      noteEl.textContent = epigraph;
      lastEpigraph = epigraph;
    }

    const fade = holding ? 0 : 1;
    const aOp = fade * smooth(p, CLEAR, 0.974);
    const bOp = fade * smooth(p, 0.971, 0.98);
    const noteOp = fade * smooth(p, 0.976, 0.984);
    if (verse) {
      verse.style.opacity = aOp.toFixed(3);
      verse.style.setProperty('--sv-spread', `${((1 - bOp) * 0.14).toFixed(3)}em`);
      if (verseA) verseA.style.opacity = aOp.toFixed(3);
      if (verseB) verseB.style.opacity = bOp.toFixed(3);
      if (noteEl) noteEl.style.opacity = noteOp.toFixed(3);
      const hidden = bOp < 0.45 ? 'true' : 'false';
      if (verse.getAttribute('aria-hidden') !== hidden) verse.setAttribute('aria-hidden', hidden);
    }
  }

  function dispose(): void {
    uInk.value?.dispose();
    uInk.value = null;
    starfall?.dispose();
    veils?.dispose();
    beamsPhantom?.dispose();
    masterPhantom?.dispose();
    taijiPhantom?.dispose();
    feishuSpirit?.dispose();
  }

  return {
    // Graceful anime gaze: dips ~8.3 deg onto the 44m Sky-Mirror & 3D Beams/Veils, then sweeps up as golden stardust ignites Golden Hall!
    pitch: (p: number) => smooth(p, 0.86, 0.888) * (1 - smooth(p, 0.924, 0.964)) * 0.145,
    // Subtle IMAX wide-angle breath (+1.8 deg) while the 44m Star-Abyss & curved silk wings bloom
    fovBoost: (p: number) => smooth(p, 0.878, 0.896) * (1 - smooth(p, 0.93, 0.964)) * 1.8,
    chord() {
      hushUntil = nowMs() + 5500;
    },
    update,
    dispose,
  };
}
