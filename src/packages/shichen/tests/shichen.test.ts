import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLOUD_WONDER_META,
  CURATED_SEAL_CHARS,
  LACQUER_PALETTES,
  POSTCARD_STAMPS,
  V7_MOTIFS,
  computeCardDragRelease,
  computeDaoistTimestamp,
  createCard3DState,
  createShichenExportController,
  drawGoldLeadSeal,
  ensureArtworkImage,
  faceIndexFromAngle,
  isBackFaceIndex,
  renderPostcardBack,
  renderPostcardFront,
  renderShichenExport,
  resolveShichenDestiny,
  snapshotShichenConfig,
  stepCard3DPhysics,
  type Canvas2DContextLike,
  type CanvasGradientLike,
  type CanvasSurfaceLike,
  type ShichenBehaviorStop,
} from '../index';

interface FillTextRecord {
  readonly text: string;
  readonly textBaseline: CanvasTextBaseline;
  readonly maxWidth: number | undefined;
}

interface MockContextStats {
  arcToCalls: number;
  fillTextCalls: string[];
  fillTextRecords: FillTextRecord[];
  bezierCurveToCalls: number;
  lineToCalls: number;
  drawImageCalls: number;
  clipCalls: number;
}

function createMock2DContext(withRoundRect = false): {
  ctx: Canvas2DContextLike;
  stats: MockContextStats;
} {
  const stats: MockContextStats = {
    arcToCalls: 0,
    fillTextCalls: [],
    fillTextRecords: [],
    bezierCurveToCalls: 0,
    lineToCalls: 0,
    drawImageCalls: 0,
    clipCalls: 0,
  };
  const grad: CanvasGradientLike = {
    addColorStop() {},
  };
  const stateStack: Array<{ textAlign: CanvasTextAlign; textBaseline: CanvasTextBaseline }> = [];

  const ctx: Canvas2DContextLike = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '16px serif',
    textAlign: 'center',
    textBaseline: 'middle',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    filter: 'none',
    save() {
      stateStack.push({ textAlign: ctx.textAlign, textBaseline: ctx.textBaseline });
    },
    restore() {
      const prev = stateStack.pop();
      if (prev) {
        ctx.textAlign = prev.textAlign;
        ctx.textBaseline = prev.textBaseline;
      }
    },
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {
      stats.lineToCalls += 1;
    },
    arc() {},
    arcTo() {
      stats.arcToCalls += 1;
    },
    quadraticCurveTo() {},
    bezierCurveTo() {
      stats.bezierCurveToCalls += 1;
    },
    rect() {},
    clip() {
      stats.clipCalls += 1;
    },
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    setLineDash() {},
    fillText(text: string, _x: number, _y: number, maxWidth?: number) {
      stats.fillTextCalls.push(text);
      stats.fillTextRecords.push({ text, textBaseline: ctx.textBaseline, maxWidth });
    },
    measureText(text: string) {
      return { width: Array.from(text).length * 24 };
    },
    createLinearGradient() {
      return grad;
    },
    createRadialGradient() {
      return grad;
    },
    createPattern() {
      return null;
    },
    drawImage() {
      stats.drawImageCalls += 1;
    },
    createImageData(sw: number, sh: number) {
      return { width: sw, height: sh, data: new Uint8ClampedArray(sw * sh * 4) };
    },
    putImageData() {},
  };

  if (withRoundRect) {
    ctx.roundRect = () => {};
  }

  return { ctx, stats };
}

function createMockCanvas(
  width = 1440,
  height = 960,
  withRoundRect = false,
): { canvas: CanvasSurfaceLike; stats: MockContextStats } {
  const { ctx, stats } = createMock2DContext(withRoundRect);
  const canvas: CanvasSurfaceLike = {
    width,
    height,
    getContext(id: '2d') {
      return id === '2d' ? ctx : null;
    },
    toDataURL() {
      return 'data:image/png;base64,MOCK';
    },
  };
  return { canvas, stats };
}

const STOP_CATALOG: readonly ShichenBehaviorStop[] = [
  {
    id: 'taiji_master',
    title: '云深见势 · 孤崖云手',
    altitudeM: 600,
    actId: 'act1',
    motifId: 'taizipo_redwall',
  },
  {
    id: 'twelve_beams',
    title: '一柱十二梁 · 全木榫卯构',
    altitudeM: 600,
    actId: 'act1',
    motifId: 'taizipo_redwall',
  },
  {
    id: 'zixiao_plaque',
    title: '紫霄大殿 · 云外清都',
    altitudeM: 780,
    actId: 'act2',
    motifId: 'zixiao_music',
  },
  {
    id: 'feishu_nanyan',
    title: '南岩小飞鼠 · 灵鼯掠云壑',
    altitudeM: 1050,
    actId: 'act3',
    motifId: 'nanyan_cliff',
  },
  {
    id: 'xuanwu_summit',
    title: '玄武龟蛇 · 水火既济',
    altitudeM: 1612,
    actId: 'act4',
    motifId: 'jinding_dawn',
  },
];

describe('shichen package', () => {
  const originalDocument = globalThis.document;

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as { document?: Document }).document;
    } else {
      globalThis.document = originalDocument;
    }
  });

  describe('registries & cultural copy', () => {
    it('preserves all curated seal chars, palettes, motifs, wonders, and stamps', () => {
      expect(CURATED_SEAL_CHARS).toHaveLength(16);
      expect(Object.keys(LACQUER_PALETTES)).toEqual(['crimson', 'peacock', 'emerald', 'obsidian']);
      expect(V7_MOTIFS.map((m) => m.id)).toEqual([
        'taizipo_redwall',
        'zixiao_music',
        'nanyan_cliff',
        'jinding_dawn',
      ]);
      expect(Object.keys(CLOUD_WONDER_META)).toEqual([
        'taiji_cloud',
        'feishu_nanyan',
        'xuanwu_summit',
      ]);
      expect(Object.keys(POSTCARD_STAMPS)).toEqual([
        'jinding_gold',
        'zixiao_tiles',
        'sunrise_wudang',
        'taizipo_wall',
      ]);
    });
  });

  describe('computeDaoistTimestamp (111°E true solar time & Ming 100-ke)', () => {
    it('handles the exact 2026-02-18 雨水 exception and 2026-02-17 立春', () => {
      const lichun = computeDaoistTimestamp(new Date('2026-02-17T12:00:00+08:00'), '谦');
      expect(lichun.ganzhiYear).toBe('丙午');
      expect(lichun.solarTerm).toBe('立春');
      expect(lichun.isoDateStr).toBe('2026.02.17');

      const yushui = computeDaoistTimestamp(new Date('2026-02-18T12:00:00+08:00'), '丰');
      expect(yushui.ganzhiYear).toBe('丙午');
      expect(yushui.solarTerm).toBe('雨水');
      expect(yushui.isoDateStr).toBe('2026.02.18');

      // Before 2026 立春 (Feb 4) belongs to previous 乙巳 year
      const preLichun = computeDaoistTimestamp(new Date('2026-02-03T12:00:00+08:00'), '道');
      expect(preLichun.ganzhiYear).toBe('乙巳');
      expect(preLichun.solarTerm).toBe('大寒');
    });

    it('computes 2026 solstice and equinox solar terms accurately', () => {
      expect(computeDaoistTimestamp(new Date('2026-03-20T12:00:00+08:00')).solarTerm).toBe('春分');
      expect(computeDaoistTimestamp(new Date('2026-06-21T12:00:00+08:00')).solarTerm).toBe('夏至');
      expect(computeDaoistTimestamp(new Date('2026-09-23T12:00:00+08:00')).solarTerm).toBe('秋分');
      expect(computeDaoistTimestamp(new Date('2026-12-22T12:00:00+08:00')).solarTerm).toBe('冬至');
    });

    it('rolls over into 子时 (index 0, 子初) at 23:00 111°E true solar time', () => {
      // On 2026-06-21, -36m longitude + ~-1.8m EoT ≈ -38m relative to CST.
      // 23:25 CST -> ~22:47 111°E true solar time (亥正).
      const before23 = computeDaoistTimestamp(new Date('2026-06-21T23:25:00+08:00'));
      expect(before23.hour).toBe(22);
      expect(before23.shichenHalf).toBe('亥正');

      // 23:45 CST -> ~23:07 111°E true solar time (子初).
      const after23 = computeDaoistTimestamp(new Date('2026-06-21T23:45:00+08:00'));
      expect(after23.hour).toBe(23);
      expect(after23.shichenHalf).toBe('子初');
      expect(after23.shichenKe.startsWith('子初')).toBe(true);

      // 00:50 CST -> ~00:12 111°E true solar time (子正, ke100Num=1).
      const midnight = computeDaoistTimestamp(new Date('2026-06-22T00:50:00+08:00'));
      expect(midnight.hour).toBe(0);
      expect(midnight.shichenHalf).toBe('子正');
      expect(midnight.ke100Num).toBe(1);
    });

    it('maintains 100-ke & 13,500-breath invariants across a full 24h cycle', () => {
      const baseMs = new Date('2026-05-01T00:00:00+08:00').getTime();
      const seenKe = new Set<number>();
      for (let step = 0; step < 480; step++) {
        const dt = new Date(baseMs + step * 180 * 1000);
        const ts = computeDaoistTimestamp(dt, '观');
        expect(ts.ke100Num).toBeGreaterThanOrEqual(1);
        expect(ts.ke100Num).toBeLessThanOrEqual(100);
        expect(ts.breathIndex).toBeGreaterThanOrEqual(1);
        expect(ts.breathIndex).toBeLessThanOrEqual(135);
        expect(ts.totalBreathDay).toBe((ts.ke100Num - 1) * 135 + ts.breathIndex);
        expect(ts.totalBreathDay).toBeGreaterThanOrEqual(1);
        expect(ts.totalBreathDay).toBeLessThanOrEqual(13500);
        seenKe.add(ts.ke100Num);
      }
      expect(seenKe.size).toBe(100);
    });
  });

  describe('resolveShichenDestiny', () => {
    const fixedDate = new Date('2026-04-12T10:30:00+08:00');

    it('maps all 4 editions deterministically by stop and altitude', () => {
      const d1 = resolveShichenDestiny(
        { topArtworkId: 'taiji_master', unlockedWonders: ['taiji_cloud', 'invalid_id'] },
        fixedDate,
        STOP_CATALOG,
      );
      expect(d1.motif.id).toBe('taizipo_redwall');
      expect(d1.paletteId).toBe('crimson');
      expect(d1.unlockedWonders).toEqual(['taiji_cloud']);
      expect(d1.memoryLine).toContain('600 米');

      // Zixiao Palace edition (canonical ID 'zixiao_music')
      const d2 = resolveShichenDestiny({ topStopId: 'zixiao_plaque' }, fixedDate, STOP_CATALOG);
      expect(d2.motif.id).toBe('zixiao_music');
      expect(d2.paletteId).toBe('peacock');
      expect(d2.altitude).toBe(780);

      const d3 = resolveShichenDestiny({ topArtworkId: 'feishu_nanyan' }, fixedDate, STOP_CATALOG);
      expect(d3.motif.id).toBe('nanyan_cliff');
      expect(d3.paletteId).toBe('emerald');
      expect(d3.altitude).toBe(1050);

      const d4 = resolveShichenDestiny({ topArtworkId: 'xuanwu_summit' }, fixedDate, STOP_CATALOG);
      expect(d4.motif.id).toBe('jinding_dawn');
      expect(d4.paletteId).toBe('obsidian');
      expect(d4.altitude).toBe(1612);
    });

    it('falls back cleanly by current altitude when no dwell stop matches', () => {
      expect(resolveShichenDestiny({}, fixedDate, [], 600).motif.id).toBe('taizipo_redwall');
      expect(resolveShichenDestiny({}, fixedDate, [], 780).motif.id).toBe('zixiao_music');
      expect(resolveShichenDestiny({}, fixedDate, [], 1050).motif.id).toBe('nanyan_cliff');
      expect(resolveShichenDestiny({}, fixedDate, [], 1612).motif.id).toBe('jinding_dawn');
    });
  });

  describe('card 3D physics & drag release', () => {
    it('completes entrance animation cleanly and converges spring state', () => {
      const card = createCard3DState();
      card.entranceActive = true;
      card.entranceStartTs = 1000;
      card.rotY = card.entranceFromY;
      card.rotX = card.entranceFromX;

      const mid = stepCard3DPhysics(card, 0.016, 1600, false);
      expect(mid.keepRunning).toBe(true);
      expect(card.entranceActive).toBe(true);

      const end = stepCard3DPhysics(card, 0.016, 2300, false);
      expect(card.entranceActive).toBe(false);
      expect(end.renderY).toBe(0);
      expect(end.renderX).toBe(0);
      expect(end.renderS).toBe(1);

      // Spring convergence from displaced state in reduced-motion mode settles to rest
      card.rotY = 35;
      card.targetRotY = 0;
      card.velY = 40;
      let last = { renderY: 35, renderX: 0, renderS: 1, keepRunning: true };
      for (let i = 0; i < 180; i++) {
        last = stepCard3DPhysics(card, 0.016, 2400 + i * 16, true);
        expect(Number.isFinite(last.renderY)).toBe(true);
      }
      expect(card.rotY).toBe(0);
      expect(card.velY).toBe(0);
      expect(last.keepRunning).toBe(false);
    });

    it('enforces drag-release flip thresholds and angle helpers', () => {
      expect(faceIndexFromAngle(-1)).toBe(0);
      expect(Object.is(faceIndexFromAngle(-1), 0)).toBe(true);
      expect(isBackFaceIndex(0)).toBe(false);
      expect(isBackFaceIndex(1)).toBe(true);
      expect(isBackFaceIndex(-1)).toBe(true);

      // Below flick threshold (25 deg, vel 100) snaps back to front
      const slow = createCard3DState();
      slow.rotY = 25;
      slow.dragVelY = 100;
      slow.lastMoveTs = 1000;
      expect(computeCardDragRelease(slow, 1020)).toBe(0);
      expect(slow.targetRotY).toBe(0);

      // Past 22 deg with releaseVel > 150 flips to back face even when linear projection < 90
      const flick = createCard3DState();
      flick.rotY = 25;
      flick.dragVelY = 200;
      flick.lastMoveTs = 1000;
      expect(computeCardDragRelease(flick, 1020)).toBe(1);
      expect(flick.targetRotY).toBe(180);

      // Stale gesture (> 110ms since last move) ignores release velocity
      const stale = createCard3DState();
      stale.rotY = 25;
      stale.dragVelY = 600;
      stale.lastMoveTs = 1000;
      expect(computeCardDragRelease(stale, 1200)).toBe(0);
      expect(stale.velY).toBe(0);
    });
  });

  describe('Canvas2D rendering & export', () => {
    it('drawGoldLeadSeal falls back to manual 4-corner arcTo when roundRect is undefined', () => {
      const { ctx, stats } = createMock2DContext(false);
      expect(ctx.roundRect).toBeUndefined();

      drawGoldLeadSeal(ctx, 100, 100, 40, 72, '太和', LACQUER_PALETTES.crimson);
      expect(stats.arcToCalls).toBe(4);
      expect(stats.fillTextCalls).toEqual(['太', '和']);
    });

    it('renderPostcardFront, renderPostcardBack, and renderShichenExport render cleanly on mock 2D contexts', () => {
      globalThis.document = {
        createElement: (tag: string) => {
          if (tag === 'canvas') return createMockCanvas(256, 256).canvas;
          return {};
        },
      } as unknown as Document;

      const destiny = snapshotShichenConfig({
        ...resolveShichenDestiny(
          {
            topArtworkId: 'xuanwu_summit',
            unlockedWonders: ['taiji_cloud', 'feishu_nanyan', 'xuanwu_summit'],
          },
          new Date('2026-02-18T12:00:00+08:00'),
          STOP_CATALOG,
        ),
        sealTimestampMs: 1771392000000,
      });

      const front = createMockCanvas(100, 100);
      const frontMeta = renderPostcardFront(front.canvas, destiny);
      expect(front.canvas.width).toBe(1440);
      expect(front.canvas.height).toBe(960);
      expect(frontMeta).not.toBeNull();
      expect(frontMeta?.fingerprintHex).toMatch(/^[0-9A-F]{8}$/);
      expect(front.stats.fillTextCalls.length).toBeGreaterThan(3);

      const back = createMockCanvas(100, 100);
      const backMeta = renderPostcardBack(back.canvas, destiny);
      expect(back.canvas.width).toBe(1440);
      expect(back.canvas.height).toBe(960);
      expect(backMeta).not.toBeNull();
      expect(backMeta?.fingerprintHex).toBe(frontMeta?.fingerprintHex);
      expect(back.stats.fillTextCalls).toContain('一轴青云道 · 步步见武当');

      // Postal rows must use alphabetic baseline (not leaked 'middle') and clamp width via rRight - rLeft
      const fromRec = back.stats.fillTextRecords.find((r) => r.text === 'FROM  ·  湖北十堰武当山');
      expect(fromRec?.textBaseline).toBe('alphabetic');
      expect(fromRec?.maxWidth).toBeGreaterThan(400);
      const timeRec = back.stats.fillTextRecords.find((r) => r.text.includes('百刻第'));
      expect(timeRec?.textBaseline).toBe('alphabetic');
      expect(timeRec?.maxWidth).toBe(fromRec?.maxWidth);

      // Feishu cachet draws curled S-tail (bezierCurveTo) and tiny ear notches (lineTo)
      const backNoFeishu = createMockCanvas(100, 100);
      renderPostcardBack(backNoFeishu.canvas, {
        ...destiny,
        unlockedWonders: ['taiji_cloud', 'xuanwu_summit'],
      });
      expect(back.stats.bezierCurveToCalls).toBeGreaterThan(backNoFeishu.stats.bezierCurveToCalls);
      expect(back.stats.lineToCalls).toBeGreaterThan(backNoFeishu.stats.lineToCalls);

      const postcardExport = renderShichenExport(destiny, 'postcard', { includeDataUrl: true });
      expect(postcardExport.width).toBe(1200);
      expect(postcardExport.height).toBe(1600);
      expect(postcardExport.dataUrl).toBe('data:image/png;base64,MOCK');

      const wallpaperExport = renderShichenExport(destiny, 'wallpaper', { includeDataUrl: false });
      expect(wallpaperExport.width).toBe(1080);
      expect(wallpaperExport.height).toBe(1920);
      expect(wallpaperExport.dataUrl).toBeNull();
    });

    it('caches imperial seal offscreen canvases across repeated renders with the same seed and glyph', () => {
      let createdCanvases = 0;
      globalThis.document = {
        createElement: (tag: string) => {
          if (tag === 'canvas') {
            createdCanvases += 1;
            return createMockCanvas(256, 256).canvas;
          }
          return {};
        },
      } as unknown as Document;

      const destiny = snapshotShichenConfig({
        ...resolveShichenDestiny({}, new Date('2026-02-18T12:00:00+08:00'), STOP_CATALOG),
        sealTimestampMs: 1771392000000,
      });
      const frontA = createMockCanvas(1440, 960);
      const frontB = createMockCanvas(1440, 960);
      renderPostcardFront(frontA.canvas, destiny);
      const afterFirst = createdCanvases;
      renderPostcardFront(frontB.canvas, destiny);
      // Brocade tile + imperial seal are both cached after first render -> zero new offscreen canvases
      expect(createdCanvases).toBe(afterFirst);
    });

    it('does not pin fallback-font seal glyphs in the offscreen cache before WudangSeal loads', () => {
      let createdCanvases = 0;
      let sealFontReady = false;
      globalThis.document = {
        createElement: (tag: string) => {
          if (tag === 'canvas') {
            createdCanvases += 1;
            return createMockCanvas(256, 256).canvas;
          }
          return {};
        },
        // WudangSerif (stamp) already loaded; WudangSeal is a separate file
        // that may still be in flight, so the seal must not cache yet.
        fonts: {
          check: (spec: string) => (spec.includes('WudangSeal') ? sealFontReady : true),
        },
      } as unknown as Document;

      const destiny = snapshotShichenConfig({
        ...resolveShichenDestiny({}, new Date('2026-02-18T12:00:00+08:00'), STOP_CATALOG),
        sealChar: '璇',
        sealTimestampMs: 1771392000000,
      });
      // First paint happens before the webfont arrives (modal/export font-wait
      // redraws afterwards); that fallback-glyph seal must not be cached.
      renderPostcardFront(createMockCanvas(1440, 960).canvas, destiny);
      const afterFallbackPaint = createdCanvases;

      sealFontReady = true;
      renderPostcardFront(createMockCanvas(1440, 960).canvas, destiny);
      // Seal offscreen is repainted once with the real WudangSeal glyph...
      expect(createdCanvases).toBeGreaterThan(afterFallbackPaint);
      const afterFontPaint = createdCanvases;
      // ...and only then served from cache on subsequent renders.
      renderPostcardFront(createMockCanvas(1440, 960).canvas, destiny);
      expect(createdCanvases).toBe(afterFontPaint);
    });

    it('createShichenExportController handles export lifecycle and cancel cleanly', () => {
      const destiny = resolveShichenDestiny({}, new Date('2026-02-18T12:00:00+08:00'));
      const hints: string[] = [];
      let previewCalls = 0;

      globalThis.document = {
        createElement: () => createMockCanvas(1200, 1600).canvas,
        body: { appendChild() {}, removeChild() {} },
      } as unknown as Document;

      const ctrl = createShichenExportController({
        getActiveConfig: () => destiny,
        setHint: (msg) => hints.push(msg),
        openSavePreview: () => {
          previewCalls += 1;
        },
        waitForAssets: () => ({
          needsWait: false,
          waitKind: 'none',
          cancel() {},
          promise: Promise.resolve({
            ok: true,
            stale: false,
            missingMotif: false,
            missingStamp: false,
          }),
        }),
      });

      ctrl.exportShichen('postcard');
      expect(ctrl.isInFlight()).toBe(false);
      expect(ctrl.getLastExportMeta()?.width).toBe(1200);
      expect(ctrl.getLastExportMeta()?.height).toBe(1600);
      expect(previewCalls + hints.length).toBeGreaterThan(0);

      ctrl.cancel({ clearSnapshot: true });
      expect(ctrl.getRetrySnapshot()).toBeNull();
    });
  });

  describe('static package invariants', () => {
    it('contains zero legacy forbidden term and respects entrypoint three.js isolation', () => {
      const shichenRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
      const legacyTerm = '\u65f6\u8fb0\u5e16';
      const tsFiles: string[] = [];

      const collectTs = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) collectTs(full);
          else if (entry.name.endsWith('.ts')) tsFiles.push(full);
        }
      };
      collectTs(shichenRoot);

      expect(tsFiles.length).toBeGreaterThanOrEqual(8);
      for (const file of tsFiles) {
        const src = fs.readFileSync(file, 'utf8');
        expect(src.includes(legacyTerm)).toBe(false);
        const rel = path.relative(shichenRoot, file).replace(/\\/g, '/');
        if (rel === 'index.ts' || rel.startsWith('lib/')) {
          expect(src).not.toMatch(/from\s+['"]three['"]/);
        }
      }
    });
  });

  describe('artwork image cache', () => {
    it('carries earlier onReady listeners across a force-retry of a loading artwork', () => {
      const origImage = globalThis.Image;
      const instances: Array<{
        onload: (() => void) | null;
        onerror: (() => void) | null;
        crossOrigin: string;
        src: string;
        naturalWidth: number;
        width: number;
      }> = [];
      class MockImage {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        crossOrigin = '';
        src = '';
        naturalWidth = 0;
        width = 0;
        constructor() {
          instances.push(this);
        }
      }
      globalThis.Image = MockImage as unknown as typeof Image;
      try {
        const url = '/real_v7/force-retry-listener-test.webp';
        const previewReady = vi.fn();
        const exportReady = vi.fn();
        // Preview registers its redraw callback while the artwork is loading.
        expect(ensureArtworkImage(url, previewReady)).toBeNull();
        expect(instances).toHaveLength(1);
        // Export retry force-replaces the in-flight load.
        expect(ensureArtworkImage(url, exportReady, { forceRetry: true })).toBeNull();
        expect(instances).toHaveLength(2);
        // Replacement image loads: both waiters must be notified.
        const replacement = instances[1]!;
        replacement.naturalWidth = 800;
        replacement.onload?.();
        expect(exportReady).toHaveBeenCalledTimes(1);
        expect(previewReady).toHaveBeenCalledTimes(1);
        expect(previewReady.mock.calls[0]?.[0]).toBe(replacement);
      } finally {
        globalThis.Image = origImage;
      }
    });
  });
});
