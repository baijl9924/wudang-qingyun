/**
 * Summit Recall Real-Photo Memory Profile & Submerged 44m Celestial Mountain Astrolabe Base
 * (#32 Anime Rework — Style A 清冷仙侠空灵).
 *
 * When a visitor unlocks 「一柱十二梁」, `use3DBeams: true` mounts the real 3D Fresnel
 * interlocking `twelve_beams_baked.glb` sculpture (`summit-beams-phantom.js`) over a
 * whisper-soft real photograph of Prince Slope Wuyun Pavilion (`/real_v7/photos/taizipo_b.webp`)
 * — NEVER a flat 2D wireframe diagram!
 */

const MEMORY_ASSETS = {
  beams: {
    kind: 'beams',
    url: '/real_v7/photos/taizipo_b.webp',
    use3DBeams: true,
    shortPhrase: '亲解五云十二梁',
    label: '一柱十二梁 · 榫卯营造'
  },
  sleeve: {
    kind: 'sleeve',
    url: '/real_v7/official/wudang_kungfu_fuchen.webp',
    shortPhrase: '曾观孤崖太极势',
    label: '孤崖太极 · 拂尘清风'
  },
  cloud: {
    kind: 'cloud',
    url: '/real_v7/official/zixiao_taichi_dawn.webp',
    shortPhrase: '曾拨紫霄云幕',
    label: '紫霄拨云 · 晨练太极'
  },
  wall: {
    kind: 'wall',
    url: '/real_v7/photos/taizipo_a.webp',
    shortPhrase: '曾立九曲丹墙',
    label: '太子坡 · 九曲黄河墙'
  },
  roof: {
    kind: 'roof',
    url: '/real_v7/photos/zixiao_panorama.webp',
    shortPhrase: '曾仰紫霄重檐',
    label: '紫霄宫 · 孔雀蓝琉璃'
  },
  nanyan: {
    kind: 'nanyan',
    url: '/real_v7/photos/nanyan_palace.webp',
    shortPhrase: '曾探南岩绝壁',
    label: '南岩宫 · 独阳绝壁'
  },
  steps: {
    kind: 'steps',
    url: '/opening_candidates/ancient_maps/map_01_songxu_ming_wudang.webp',
    uvCrop: [0.52, 0.04, 0.46, 0.92], // Pure Ming landscape painting half (excludes white colophon gutter)
    shortPhrase: '循古图拾级入山',
    label: '明·宋旭《武当山图》'
  },
  cloudsea: {
    kind: 'cloudsea',
    url: '/real_v7/official/dayue_taihe_cloudsea.webp',
    shortPhrase: '独观天柱破晓',
    label: '大岳太和 · 云海天柱'
  }
};

/**
 * Derive a dual-wing personalized recall profile + concise 1-line Song epigraph
 * from the visitor's real journey snapshot and selectMemory() output.
 */
export function buildSummitRecallProfile(stats, flags, memory) {
  const primaryKind = memory?.kind || 'steps';
  const primary = MEMORY_ASSETS[primaryKind] || MEMORY_ASSETS.steps;
  const dwell = stats?.dwellByWindow || {};
  const wonders = stats?.unlockedWonders || [];
  const stops = stats?.stops || [];

  let wallSec = 0, roofSec = 0, nanyanSec = 0;
  for (const stop of stops) {
    const w = dwell[stop.id] || 0;
    if (stop.motifId === 'taizipo_redwall') wallSec += w;
    else if (stop.motifId === 'zixiao_music') roofSec += w;
    else if (stop.motifId === 'nanyan_cliff') nanyanSec += w;
  }

  // Pick a distinct complementary memory for the right curved water-silk wing
  const candidates = [];
  if (primaryKind !== 'beams' && flags?.beamsOpened) candidates.push({ kind: 'beams', score: 20 + (dwell.twelve_beams || 0) });
  if (primaryKind !== 'sleeve' && flags?.masterSeen) candidates.push({ kind: 'sleeve', score: 18 + (dwell.taiji_master || 0) });
  if (primaryKind !== 'cloud' && wonders.includes('taiji_cloud')) candidates.push({ kind: 'cloud', score: 16 + (dwell.taiji_cloud || 0) });
  if (primaryKind !== 'nanyan' && (wonders.includes('feishu_nanyan') || nanyanSec > 0.6)) {
    candidates.push({ kind: 'nanyan', score: 12 + nanyanSec + (wonders.includes('feishu_nanyan') ? 8 : 0) });
  }
  if (primaryKind !== 'roof' && roofSec > 0.6) candidates.push({ kind: 'roof', score: 8 + roofSec });
  if (primaryKind !== 'wall' && wallSec > 0.6) candidates.push({ kind: 'wall', score: 8 + wallSec });
  candidates.sort((a, b) => b.score - a.score);

  const secondaryKind = candidates.length > 0
    ? candidates[0].kind
    : (primaryKind === 'steps' ? 'cloudsea' : (primaryKind === 'roof' ? 'cloudsea' : 'steps'));
  const secondary = MEMORY_ASSETS[secondaryKind] || MEMORY_ASSETS.cloudsea;

  // Compose a restrained 10-16 character museum epigraph reflecting actual journey
  let epigraph;
  if (memory?.squirrel) {
    epigraph = primaryKind === 'steps'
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
    squirrel: Boolean(memory?.squirrel)
  };
}

/**
 * Submerged 512x512 celestial astrolabe & layered Song mountain ridge base texture
 * painted into the 44m Sky-Mirror water uniform `uInk`.
 */
export function paintInk(canvas, kind = 'steps', _squirrel = false) {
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
  for (const [frac, alpha, dash] of [
    [0.16, 0.42, []],
    [0.29, 0.30, [4, 7]],
    [0.41, 0.36, []],
    [0.47, 0.22, [2, 6]]
  ]) {
    g.save();
    g.beginPath();
    g.setLineDash(dash);
    g.strokeStyle = frac === 0.29 ? `rgba(235, 210, 152, ${alpha})` : `rgba(212, 240, 252, ${alpha})`;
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
      const ridge = Math.sin(a * 5 + li * 1.9) * 14 + Math.cos(a * 9 - li * 2.4) * 8 + Math.sin(a * 13 + li) * 4;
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
