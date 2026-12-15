import * as THREE from 'three';
import type {
  Acts3And4Controller,
  CloudIpApparitionsController,
  WindowEntry,
  ZixiaoRoyalPlaza,
} from '../packages/sanctuary';
import {
  STAIR_Z1,
  TERRACE2_Y,
  TERRACE3_Y,
  TERRACE4_Y,
  type CorridorWindow,
  type ZixiaoHotspot,
} from '../packages/topography';
import type { AppState } from './store';

interface FloatLabelNode {
  readonly el: HTMLButtonElement;
  readonly kind: string;
  readonly we?: WindowEntry;
  readonly hotspotPos?: THREE.Vector3;
  cachedW: number;
  cachedH: number;
  visible: boolean;
  lastOpacity: string;
  lastTransform: string;
  lastLive: boolean;
}

export interface FloatingLabelsCallbacks {
  readonly inspectWindow: (win: CorridorWindow) => void;
  readonly inspectArtifact: () => void;
  readonly inspectDragon: () => void;
  readonly inspectGoldenHall: () => void;
  readonly inspectTaijiMaster: () => void;
  readonly inspectTaijiCloud: () => void;
  readonly inspectFeishu: () => void;
  readonly inspectXuanwu: () => void;
  readonly inspectZixiaoCenser: () => void;
  readonly inspectZixiaoHotspot: (spot: ZixiaoHotspot) => void;
}

export interface FloatingLabelsOptions {
  readonly state: AppState;
  readonly camera: THREE.PerspectiveCamera;
  readonly floatLabelsEl: HTMLElement | null;
  readonly topBarEl: Element | null;
  readonly acts34: Acts3And4Controller | null;
  readonly zixiaoDiorama: ZixiaoRoyalPlaza | null;
  readonly cloudIp: CloudIpApparitionsController | null;
  readonly artifactGroup: THREE.Group;
  readonly windowEntries: readonly WindowEntry[];
  readonly isOverlayModalOpen: () => boolean;
  readonly callbacks: FloatingLabelsCallbacks;
}

export interface FloatingLabelsController {
  update(): void;
  dispose(): void;
}

function createFloatTagButton(titleText: string, subText: string): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'fl-tag';
  el.tabIndex = -1;
  const em = document.createElement('em');
  em.textContent = titleText;
  const small = document.createElement('small');
  const dot = document.createElement('i');
  dot.className = 'fl-dot';
  small.append(dot, subText);
  el.append(em, small);
  return el;
}

/**
 * 3D-Projected Clickable Floating Artwork & Wonder Labels Controller.
 * Caches label layout dimensions and dirty-checks opacity, transform, and live-state
 * DOM mutations so stationary frames perform zero redundant style writes.
 */
export function createFloatingLabelsController({
  state,
  camera,
  floatLabelsEl,
  topBarEl,
  acts34,
  zixiaoDiorama,
  cloudIp,
  artifactGroup,
  windowEntries,
  isOverlayModalOpen,
  callbacks,
}: FloatingLabelsOptions): FloatingLabelsController {
  let disposed = false;
  const cleanups: Array<() => void> = [];
  const listen = <T extends EventTarget>(
    target: T | null | undefined,
    type: string,
    handler: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean,
  ): void => {
    if (!target) return;
    target.addEventListener(type, handler, options);
    cleanups.push(() => target.removeEventListener(type, handler, options));
  };

  const canActivateTag = (): boolean =>
    Boolean(
      state.runtime.entered &&
      !state.runtime.interludeActive &&
      !state.route.portalZooming &&
      !state.interaction.inspecting &&
      !state.runtime.inEpilogue &&
      !isOverlayModalOpen(),
    );

  const floatLabelNodes: FloatLabelNode[] = [];
  const makeNode = (
    el: HTMLButtonElement,
    kind: string,
    extra?: { readonly we?: WindowEntry; readonly hotspotPos?: THREE.Vector3 },
  ): FloatLabelNode => ({
    el,
    kind,
    we: extra?.we,
    hotspotPos: extra?.hotspotPos,
    cachedW: 160,
    cachedH: 74,
    visible: false,
    lastOpacity: '0',
    lastTransform: '',
    lastLive: false,
  });

  if (typeof document !== 'undefined') {
    for (const we of windowEntries) {
      const shortTitle = we.win.shortLabel ?? (we.win.title.split('·')[0]?.trim() || we.win.title);
      const altMatch = we.win.tag.match(/(\d+M)/);
      const altStr = altMatch?.[1] ?? `${we.win.altitudeM || 720}M`;
      const subLine = we.win.shortLabel
        ? `轻点远眺实景 · ${altStr}`
        : `${we.isPortal ? '推窗' : '轻点'}入画细赏 · ${altStr}`;
      const el = createFloatTagButton(shortTitle, subLine);
      listen(el, 'click', (e) => {
        e.stopPropagation();
        if (canActivateTag()) callbacks.inspectWindow(we.win);
      });
      floatLabelsEl?.appendChild(el);
      floatLabelNodes.push(makeNode(el, 'window', { we }));
    }

    if (floatLabelsEl) {
      const landmarkLabelSpecs: ReadonlyArray<readonly [string, string, string, () => void]> = [
        ['artifact', '一柱十二梁', '轻点拆解 3D 榫卯 · 600M', callbacks.inspectArtifact],
        ['dragon', '南岩龙头香', '轻点细赏元代龙梁 · 1050M', callbacks.inspectDragon],
        ['golden_hall', '天柱金殿', '轻点细赏永乐铜殿 · 1612M', callbacks.inspectGoldenHall],
        ['taiji_master', '云深见势', '轻点细赏孤崖云手 · 600M', callbacks.inspectTaijiMaster],
        ['taiji_cloud', '太极拨云', '轻划云幕推雾见宫 · 720M', callbacks.inspectTaijiCloud],
        ['feishu', '南岩小飞鼠', '轻点引灵鼯掠云 · 1050M', callbacks.inspectFeishu],
        ['xuanwu', '玄武龟蛇', '轻点细赏玄武云象 · 1612M', callbacks.inspectXuanwu],
        ['zixiao_censer', '紫霄宝鼎', '轻点细赏崇台宝鼎 · 780M', callbacks.inspectZixiaoCenser],
      ];
      for (const [kind, title, sub, onClick] of landmarkLabelSpecs) {
        const el = createFloatTagButton(title, sub);
        listen(el, 'click', (e) => {
          e.stopPropagation();
          if (canActivateTag()) onClick();
        });
        floatLabelsEl.appendChild(el);
        floatLabelNodes.push(makeNode(el, kind));
      }

      if (zixiaoDiorama && Array.isArray(zixiaoDiorama.hotspotEntries)) {
        for (const he of zixiaoDiorama.hotspotEntries) {
          const el = createFloatTagButton(he.spot.shortLabel, '轻点局部放大 · 780M');
          listen(el, 'click', (e) => {
            e.stopPropagation();
            if (canActivateTag()) callbacks.inspectZixiaoHotspot(he.spot);
          });
          floatLabelsEl.appendChild(el);
          floatLabelNodes.push(makeNode(el, 'zixiao_hotspot', { hotspotPos: he.worldPos }));
        }
      }
    }
  }

  let labelMetricsDirty = true;
  let cachedTopBarSafeY = typeof window !== 'undefined' && window.innerWidth <= 820 ? 72 : 84;
  let lastLabelsAriaHidden: string | null = null;
  function invalidateLabelMetrics(): void {
    labelMetricsDirty = true;
  }
  if (typeof window !== 'undefined') {
    listen(window, 'resize', invalidateLabelMetrics, { passive: true });
  }
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready
      .then(() => {
        if (!disposed) invalidateLabelMetrics();
      })
      .catch(() => {});
  }

  function refreshLabelMetricsIfNeeded(): void {
    if (!labelMetricsDirty) return;
    labelMetricsDirty = false;
    const topBarRect =
      topBarEl && typeof topBarEl.getBoundingClientRect === 'function'
        ? topBarEl.getBoundingClientRect()
        : null;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    cachedTopBarSafeY =
      topBarRect && topBarRect.bottom > 20 && topBarRect.bottom < 160
        ? Math.ceil(topBarRect.bottom) + 14
        : winW <= 820
          ? 72
          : 84;
    for (const item of floatLabelNodes) {
      const rawW = item.el.offsetWidth;
      const rawH = item.el.offsetHeight;
      item.cachedW = rawW > 40 && rawW < 520 ? rawW : 160;
      item.cachedH = rawH > 24 && rawH < 200 ? rawH : 74;
    }
  }

  const projVec = new THREE.Vector3();
  const dragonFallbackPos = new THREE.Vector3(-5.48, TERRACE3_Y + 2.0, -144.6);
  const hallFallbackPos = new THREE.Vector3(0, TERRACE4_Y, -232.8);

  const hideTag = (item: FloatLabelNode): void => {
    if (!item.visible) return;
    item.visible = false;
    if (item.lastOpacity !== '0') {
      item.lastOpacity = '0';
      item.el.style.opacity = '0';
    }
    if (item.lastLive) {
      item.lastLive = false;
      item.el.classList.remove('is-live');
      item.el.tabIndex = -1;
    }
  };

  function update(): void {
    if (!floatLabelsEl) return;
    const show = Boolean(
      state.runtime.entered &&
      (state.route.currentP <= 0.855 || state.route.currentP >= 0.96) &&
      !state.runtime.interludeActive &&
      !state.route.portalZooming &&
      !state.interaction.inspecting &&
      !state.runtime.inEpilogue &&
      !isOverlayModalOpen(),
    );
    if (show) refreshLabelMetricsIfNeeded();
    const ariaHidden = show ? 'false' : 'true';
    if (ariaHidden !== lastLabelsAriaHidden) {
      lastLabelsAriaHidden = ariaHidden;
      floatLabelsEl.setAttribute('aria-hidden', ariaHidden);
      floatLabelsEl.inert = !show;
    }

    const topBarSafeY = cachedTopBarSafeY;
    const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const winH = typeof window !== 'undefined' ? window.innerHeight : 720;

    for (const item of floatLabelNodes) {
      if (!show) {
        hideTag(item);
        continue;
      }
      let maxDist = 23.5;
      let minDist = 4.2;

      if (item.kind === 'artifact') {
        projVec.set(
          artifactGroup.position.x,
          artifactGroup.position.y + 1.54,
          artifactGroup.position.z,
        );
      } else if (item.kind === 'dragon') {
        if (camera.position.z > -123.5 || camera.position.z < -172.0) {
          hideTag(item);
          continue;
        }
        const dp = acts34?.dragonArtifactGroup?.position ?? dragonFallbackPos;
        projVec.set(dp.x, dp.y + 2.82, dp.z);
        maxDist = 29.0;
      } else if (item.kind === 'golden_hall') {
        if (camera.position.z > -184.0) {
          hideTag(item);
          continue;
        }
        const hp = acts34?.goldenHallAnchor ?? acts34?.goldenHallGroup?.position ?? hallFallbackPos;
        projVec.set(hp.x - 8.4, hp.y + 6.8, hp.z);
        maxDist = 44.0;
      } else if (item.kind === 'taiji_master') {
        if (!cloudIp || !cloudIp.masterVignette || !cloudIp.masterVignette.visible) {
          hideTag(item);
          continue;
        }
        const mp = cloudIp.MASTER_POS;
        // Pull inward into the open colonnade bay & below the dark wooden roof eave
        // so the cue stays in the central sightline band beside the misty Taiji Master.
        projVec.set(mp.x + 4.0, mp.y + 2.35, mp.z);
        maxDist = 44.0;
        minDist = 14.0;
      } else if (item.kind === 'taiji_cloud') {
        projVec.set(0.0, TERRACE2_Y + 5.72, STAIR_Z1 + 0.15);
        maxDist = 28.0;
        minDist = 3.0;
      } else if (item.kind === 'feishu') {
        if (camera.position.z > -104.2 || camera.position.z < -172.0) {
          hideTag(item);
          continue;
        }
        projVec.set(-7.65, TERRACE3_Y + 3.28, -135.75);
        maxDist = 34.0;
        minDist = 5.0;
      } else if (item.kind === 'xuanwu') {
        const xwVis = cloudIp?.getXuanwuVisibility() ?? (cloudIp?.xuanwuMesh?.visible ? 1.0 : 0.0);
        if (
          !cloudIp ||
          !cloudIp.xuanwuMesh ||
          !cloudIp.xuanwuMesh.visible ||
          xwVis < 0.34 ||
          camera.position.z > -166.0
        ) {
          hideTag(item);
          continue;
        }
        projVec.set(7.4, TERRACE4_Y + 12.2, cloudIp.XUANWU_POS?.z ?? -246.5);
        maxDist = 64.0;
      } else if (item.kind === 'zixiao_censer') {
        if (
          !zixiaoDiorama ||
          !zixiaoDiorama.censerPos ||
          camera.position.z > -62.5 ||
          camera.position.z < -83.2
        ) {
          hideTag(item);
          continue;
        }
        const cp = zixiaoDiorama.censerPos;
        projVec.set(cp.x + 1.65, cp.y + 1.68, cp.z);
        maxDist = 26.0;
        minDist = 3.5;
      } else if (item.kind === 'zixiao_hotspot' && item.hotspotPos) {
        if (camera.position.z > -69.8 || camera.position.z < -91.5) {
          hideTag(item);
          continue;
        }
        projVec.set(item.hotspotPos.x, item.hotspotPos.y + 0.18, item.hotspotPos.z);
        maxDist = 50.0;
        minDist = 4.5;
      } else if (item.we) {
        const w = item.we.win;
        if (
          (w.actId === 'act2' && camera.position.z > -65.5) ||
          (w.actId === 'act3' && camera.position.z > -104.2) ||
          (w.actId === 'act4' && camera.position.z > -164.0)
        ) {
          hideTag(item);
          continue;
        }
        if (w.actId === 'act1') {
          // Lower cleanly off the glazed roof eave onto the solid cinnabar wall above the window lintel
          // and pull gently inward so Act 1 cues sit level with 云深见势 without clipping the altitude ruler.
          projVec.set(w.pos[0] - 1.15, w.pos[1] + w.h * 0.5 - 0.58, w.pos[2]);
        } else {
          projVec.set(
            w.pos[0],
            w.pos[1] + w.h * 0.5 + (w.actId === 'act3' ? 0.16 : 0.44),
            w.pos[2],
          );
        }
      } else {
        hideTag(item);
        continue;
      }

      const dist = projVec.distanceTo(camera.position);
      projVec.project(camera);
      if (projVec.z >= 1 || dist > maxDist || dist < minDist) {
        hideTag(item);
        continue;
      }

      let sx = (projVec.x * 0.5 + 0.5) * winW;
      const sy = (-projVec.y * 0.5 + 0.5) * winH;
      const scVal = THREE.MathUtils.clamp(1.06 - dist * 0.014, 0.8, 1.0);
      const halfW = Math.max(70, item.cachedW * scVal * 0.5);
      const labelTopY = sy - item.cachedH * scVal;
      const isFarWonder =
        item.kind === 'taiji_master' || item.kind === 'feishu' || item.kind === 'xuanwu';
      if (sy < 96 || labelTopY < topBarSafeY || sy > winH - 95) {
        hideTag(item);
        continue;
      }
      if (isFarWonder) {
        if (sx < 0 || sx > winW) {
          hideTag(item);
          continue;
        }
        const minX = halfW + 18;
        const maxX = Math.max(minX, winW - halfW - 108);
        sx = THREE.MathUtils.clamp(sx, minX, maxX);
      } else if (sx - halfW < 16 || sx + halfW > winW - 108) {
        hideTag(item);
        continue;
      }

      const fadeStart = maxDist - 6.0;
      const topFade = THREE.MathUtils.smoothstep(labelTopY, topBarSafeY, topBarSafeY + 26);
      const isAct2Tag = item.kind === 'zixiao_censer' || item.kind === 'zixiao_hotspot';
      const isAct4Tag = item.kind === 'xuanwu' || item.kind === 'golden_hall';
      const act2CurtainClear =
        1.0 - THREE.MathUtils.smoothstep(state.interaction.act2CurtainVis || 0, 0.0, 0.08);
      // Act 2 entry pacing: foreground 紫霄宝鼎 reveals first upon entering the courtyard (-62.5 -> -67.5),
      // while the 3 Zixiao Main Hall detail tags reveal slightly ahead of the 780M stop (-69.8 -> -73.2).
      const act2Gate =
        item.kind === 'zixiao_censer'
          ? (1.0 - THREE.MathUtils.smoothstep(camera.position.z, -67.5, -62.5)) * act2CurtainClear
          : isAct2Tag
            ? (1.0 - THREE.MathUtils.smoothstep(camera.position.z, -73.2, -69.8)) * act2CurtainClear
            : 1.0;
      const xuanwuVisGate =
        item.kind === 'xuanwu'
          ? THREE.MathUtils.smoothstep(cloudIp?.getXuanwuVisibility() ?? 1.0, 0.36, 0.68)
          : 1.0;
      const act4Gate = isAct4Tag
        ? (1.0 - THREE.MathUtils.smoothstep(state.interaction.act4CurtainVis || 0, 0.0, 0.08)) *
          xuanwuVisGate
        : 1.0;

      const op =
        THREE.MathUtils.smoothstep(dist, minDist, minDist + 3.0) *
        (1.0 - THREE.MathUtils.smoothstep(dist, fadeStart, maxDist)) *
        topFade *
        act2Gate *
        act4Gate *
        0.94;
      item.visible = true;
      const opStr = op.toFixed(3);
      if (opStr !== item.lastOpacity) {
        item.lastOpacity = opStr;
        item.el.style.opacity = opStr;
      }
      const isLive = op > 0.25;
      if (isLive !== item.lastLive) {
        item.lastLive = isLive;
        item.el.classList.toggle('is-live', isLive);
        item.el.tabIndex = isLive ? 0 : -1;
      }
      const nextTransform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scVal.toFixed(3)})`;
      if (nextTransform !== item.lastTransform) {
        item.lastTransform = nextTransform;
        item.el.style.transform = nextTransform;
      }
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const cleanup of cleanups) cleanup();
    cleanups.length = 0;
    for (const node of floatLabelNodes) node.el.remove();
    floatLabelNodes.length = 0;
  }

  return { update, dispose };
}
