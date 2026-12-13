import type { MemoryFlags, MemoryKind, MemorySelection, MemoryStats } from '../../../topography';

/**
 * Summit Recall Real-Photo Memory Profile & Submerged 44m Celestial Mountain Astrolabe Base
 * (#32 Anime Rework — Style A 清冷仙侠空灵).
 *
 * When a visitor unlocks 「一柱十二梁」, `use3DBeams: true` mounts the real 3D Fresnel
 * interlocking `twelve_beams_baked.glb` sculpture (`summit-beams-phantom.ts`) over a
 * whisper-soft real photograph — NEVER a flat 2D wireframe diagram!
 */

export type RecallWingKind = MemoryKind | 'nanyan' | 'cloudsea';

export interface RecallWingSpec {
  readonly kind: RecallWingKind;
  readonly url: string;
  readonly use3DBeams?: boolean;
  readonly use3DMaster?: boolean;
  readonly use3DTaiji?: boolean;
  readonly uvCrop?: readonly [number, number, number, number];
  readonly shortPhrase: string;
  readonly label: string;
}

export interface SummitRecallProfile {
  readonly key: string;
  readonly left: RecallWingSpec;
  readonly right: RecallWingSpec;
  readonly epigraph: string;
  readonly squirrel: boolean;
}

const MEMORY_ASSETS: Record<RecallWingKind, RecallWingSpec> = {
  beams: {
    kind: 'beams',
    url: '/real_v7/prologue_mix/tianzhu.webp',
    use3DBeams: true,
    shortPhrase: '亲解五云十二梁',
    label: '一柱十二梁 · 榫卯营造',
  },
  sleeve: {
    kind: 'sleeve',
    url: '/real_v7/prologue_mix/anime-master.webp',
    use3DMaster: true,
    shortPhrase: '曾观孤崖太极势',
    label: '孤崖太极 · 拂尘清风',
  },
  cloud: {
    kind: 'cloud',
    url: '/real_v7/prologue_mix/zixiao.webp',
    use3DTaiji: true,
    shortPhrase: '曾拨紫霄云幕',
    label: '紫霄拨云 · 晨练太极',
  },
  wall: {
    kind: 'wall',
    url: '/real_v7/prologue_mix/anime-peaks.webp',
    shortPhrase: '曾立九曲丹墙',
    label: '太子坡 · 红墙翠瓦',
  },
  roof: {
    kind: 'roof',
    url: '/gallery_real/zixiao_2025_a.webp',
    shortPhrase: '曾仰紫霄重檐',
    label: '紫霄福地 · 孔雀琉璃',
  },
  nanyan: {
    kind: 'nanyan',
    url: '/real_v7/photos/nanyan_dragon_hd.webp',
    uvCrop: [0.04, 0.14, 0.72, 0.76],
    shortPhrase: '曾探南岩绝壁',
    label: '南岩绝壁 · 龙头石梁',
  },
  steps: {
    kind: 'steps',
    url: '/real_v7/prologue_mix/anime-mirror.webp',
    shortPhrase: '循山岚拾级入画',
    label: '青绿云镜 · 问道山川',
  },
  cloudsea: {
    kind: 'cloudsea',
    url: '/real_v7/official/yunwai_qingdu_cloudsea.webp',
    shortPhrase: '独观天柱破晓',
    label: '大岳太和 · 云海天柱',
  },
};

function resolveAsset(kind: string | undefined): RecallWingSpec {
  if (kind && Object.prototype.hasOwnProperty.call(MEMORY_ASSETS, kind)) {
    return MEMORY_ASSETS[kind as RecallWingKind];
  }
  return MEMORY_ASSETS.steps;
}

/**
 * Derive a dual-wing personalized recall profile + concise 1-line Song epigraph
 * from the visitor's real journey snapshot and selectMemory() output.
 */
export function buildSummitRecallProfile(
  stats: Partial<MemoryStats> | null | undefined,
  flags: MemoryFlags | null | undefined,
  memory: Partial<MemorySelection> | null | undefined,
): SummitRecallProfile {
  const primary = resolveAsset(memory?.kind);
  const primaryKind = primary.kind;
  const dwell = stats?.dwellByWindow ?? {};
  const wonders = stats?.unlockedWonders ?? [];
  const stops = stats?.stops ?? [];

  let wallSec = 0;
  let roofSec = 0;
  let nanyanSec = 0;
  for (const stop of stops) {
    const w = dwell[stop.id] ?? 0;
    if (stop.motifId === 'taizipo_redwall') wallSec += w;
    else if (stop.motifId === 'zixiao_music') roofSec += w;
    else if (stop.motifId === 'nanyan_cliff') nanyanSec += w;
  }

  // Pick a distinct complementary memory for the right curved water-silk wing.
  // Unlocked 3D spectral phantoms (Twelve Beams, Martial Arts Master, Taiji Bagua) ALWAYS
  // outrank passive 2D dwell scenery so lingering in Act 1/2/3 never evicts a 3D phantom!
  const candidates: Array<{ readonly kind: RecallWingKind; readonly score: number }> = [];
  if (primaryKind !== 'beams' && flags?.beamsOpened) {
    candidates.push({ kind: 'beams', score: 1020 + (dwell['twelve_beams'] ?? 0) });
  }
  if (primaryKind !== 'sleeve' && flags?.masterSeen) {
    candidates.push({ kind: 'sleeve', score: 1010 + (dwell['taiji_master'] ?? 0) });
  }
  if (primaryKind !== 'cloud' && wonders.includes('taiji_cloud')) {
    candidates.push({ kind: 'cloud', score: 1000 + (dwell['taiji_cloud'] ?? 0) });
  }
  if (primaryKind !== 'nanyan' && (wonders.includes('feishu_nanyan') || nanyanSec > 0.6)) {
    candidates.push({
      kind: 'nanyan',
      score: 12 + nanyanSec + (wonders.includes('feishu_nanyan') ? 8 : 0),
    });
  }
  if (primaryKind !== 'roof' && roofSec > 0.6) {
    candidates.push({ kind: 'roof', score: 8 + roofSec });
  }
  if (primaryKind !== 'wall' && wallSec > 0.6) {
    candidates.push({ kind: 'wall', score: 8 + wallSec });
  }
  candidates.sort((a, b) => b.score - a.score);

  const topCandidate = candidates[0];
  const secondaryKind: RecallWingKind = topCandidate
    ? topCandidate.kind
    : primaryKind === 'steps'
      ? 'cloudsea'
      : primaryKind === 'roof'
        ? 'cloudsea'
        : 'steps';
  const secondary = MEMORY_ASSETS[secondaryKind] ?? MEMORY_ASSETS.cloudsea;

  // Compose a restrained 10-16 character museum epigraph reflecting actual journey
  let epigraph: string;
  if (memory?.squirrel) {
    epigraph =
      primaryKind === 'steps'
        ? '循云阶而上 · 邂逅绝壁灵鼯'
        : `${primary.shortPhrase} · 邂逅绝壁灵鼯`;
  } else if (candidates.length > 0) {
    epigraph = `${primary.shortPhrase} · ${secondary.shortPhrase}`;
  } else if (primaryKind !== 'steps') {
    epigraph = `${primary.shortPhrase} · 独观天柱破晓`;
  } else {
    epigraph = '越玄岳千六百米 · 独观天柱破晓';
  }

  return {
    key: `${primary.kind}|${secondary.kind}|${memory?.squirrel ? '1' : '0'}`,
    left: primary,
    right: secondary,
    epigraph,
    squirrel: Boolean(memory?.squirrel),
  };
}

/**
 * Submerged 512x512 celestial astrolabe & layered Song mountain ridge base texture
 * painted into the 44m Sky-Mirror water uniform `uInk`.
 */
export function paintInk(
  canvas: HTMLCanvasElement,
  kind: string = 'steps',
  _squirrel: boolean = false,
): void {
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D context unavailable');
  const S = canvas.width || 512;
  g.clearRect(0, 0, S, S);
  const cx = S * 0.5;
  const cy = S * 0.5;

  // Radial Song-celadon mountain silhouettes & celestial astrolabe rings (seamless on 44m pool!)
  const radBg = g.createRadialGradient(cx, cy, S * 0.04, cx, cy, S * 0.5);
  radBg.addColorStop(0, 'rgba(180, 230, 248, 0.16)');
  radBg.addColorStop(0.55, 'rgba(34, 82, 104, 0.28)');
  radBg.addColorStop(1, 'rgba(14, 34, 46, 0.0)');
  g.fillStyle = radBg;
  g.fillRect(0, 0, S, S);

  // Delicate concentric Daoist celestial rings & 8-direction azimuth ticks
  const rings: ReadonlyArray<readonly [number, number, number[]]> = [
    [0.16, 0.42, []],
    [0.29, 0.3, [4, 7]],
    [0.41, 0.36, []],
    [0.47, 0.22, [2, 6]],
  ];
  for (const [frac, alpha, dash] of rings) {
    g.save();
    g.beginPath();
    g.setLineDash(dash);
    g.strokeStyle =
      frac === 0.29 ? `rgba(235, 210, 152, ${alpha})` : `rgba(212, 240, 252, ${alpha})`;
    g.lineWidth = frac === 0.41 ? 1.6 : 1.1;
    g.arc(cx, cy, S * frac, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const major = i % 3 === 0;
    const r0 = S * (major ? 0.37 : 0.395);
    const r1 = S * 0.435;
    g.beginPath();
    g.strokeStyle = major ? 'rgba(235, 210, 152, 0.52)' : 'rgba(205, 236, 248, 0.28)';
    g.lineWidth = major ? 1.5 : 0.9;
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.stroke();
  }

  // Layered flowing Song mountain ridges circling the outer rim
  const layers = kind === 'beams' ? 3 : 2;
  for (let li = 0; li < layers; li++) {
    g.beginPath();
    const baseR = S * (0.24 + li * 0.085);
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * Math.PI * 2;
      const ridge =
        Math.sin(a * 5 + li * 1.9) * 14 +
        Math.cos(a * 9 - li * 2.4) * 8 +
        Math.sin(a * 13 + li) * 4;
      const r = baseR + ridge;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (k === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.strokeStyle = li === 0 ? 'rgba(220, 244, 255, 0.34)' : 'rgba(235, 210, 152, 0.26)';
    g.lineWidth = 1.4;
    g.stroke();
  }
}
