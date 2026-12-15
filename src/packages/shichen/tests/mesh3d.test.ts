import { afterEach, describe, expect, it } from 'vitest';
import type { Canvas2DContextLike, CanvasGradientLike, CanvasSurfaceLike } from '../index';
import { buildPostcardConfig, create3DPostcardExhibit } from '../mesh3d';

interface RecordedCanvas {
  readonly surface: CanvasSurfaceLike;
  readonly fillRects: Array<[number, number, number, number]>;
  readonly strokeRects: Array<[number, number, number, number]>;
}

function createMockCanvasSurface(): RecordedCanvas {
  const fillRects: Array<[number, number, number, number]> = [];
  const strokeRects: Array<[number, number, number, number]> = [];
  const grad: CanvasGradientLike = { addColorStop() {} };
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
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    arcTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    rect() {},
    clip() {},
    fill() {},
    stroke() {},
    fillRect(x: number, y: number, w: number, h: number) {
      fillRects.push([x, y, w, h]);
    },
    strokeRect(x: number, y: number, w: number, h: number) {
      strokeRects.push([x, y, w, h]);
    },
    setLineDash() {},
    fillText() {},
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
    drawImage() {},
    createImageData(sw: number, sh: number) {
      return { width: sw, height: sh, data: new Uint8ClampedArray(sw * sh * 4) };
    },
    putImageData() {},
  };

  return {
    surface: {
      width: 1440,
      height: 960,
      getContext(id: '2d') {
        return id === '2d' ? ctx : null;
      },
    },
    fillRects,
    strokeRects,
  };
}

describe('shichen mesh3d entry point', () => {
  const originalDocument = globalThis.document;

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as { document?: Document }).document;
    } else {
      globalThis.document = originalDocument;
    }
  });

  it('builds a deterministic postcard config for a motif', () => {
    const cfg = buildPostcardConfig('zixiao_music', ['taiji_cloud'], 1771392000000, '清');
    expect(cfg.motif?.id).toBe('zixiao_music');
    expect(cfg.paletteId).toBe('peacock');
    expect(cfg.sealChar).toBe('清');
    expect(cfg.unlockedWonders).toEqual(['taiji_cloud']);
    expect(cfg.daoist?.ke100Num).toBeGreaterThanOrEqual(1);
  });

  it('creates a 3D postcard exhibit group safely with or without DOM canvas and aligns frontFoilRough with renderPostcardFront', () => {
    const headless = create3DPostcardExhibit('jinding_dawn');
    expect(headless.userData.isPostcardExhibit).toBe(true);
    expect(headless.children.length).toBe(5);

    const canvases: RecordedCanvas[] = [];
    globalThis.document = {
      createElement: () => {
        const rec = createMockCanvasSurface();
        canvases.push(rec);
        return rec.surface;
      },
    } as unknown as Document;

    let redrawn = 0;
    const exhibit = create3DPostcardExhibit(
      'jinding_dawn',
      () => ['xuanwu_summit'],
      () => {
        redrawn += 1;
      },
      () => ({ motifId: 'jinding_dawn', sealChar: '玄' }),
    );
    expect(exhibit.userData.isPostcardExhibit).toBe(true);
    expect(exhibit.children.length).toBe(5);
    expect(redrawn).toBe(1);

    const roughCanvas = canvases.find((c) => c.surface.width === 720 && c.surface.height === 480);
    const frontCanvas = canvases.find(
      (c) => c.surface.width === 1440 && c.surface.height === 960 && c.strokeRects.length >= 4,
    );
    expect(roughCanvas).toBeDefined();
    expect(frontCanvas).toBeDefined();

    // Only the full-canvas brocade matte base uses fillRect; palace window uses chamfered path and corners use fret hairlines.
    expect(roughCanvas!.fillRects).toEqual([[0, 0, 720, 480]]);

    // Vertical plaque foil roughness border must match renderPostcardFront's plaque rect in normalized UV space.
    const roughPlaque = roughCanvas!.strokeRects.find((r) => r[0] > 720 * 0.7);
    const frontPlaque = frontCanvas!.strokeRects.find(
      (r) => r[0] > 1440 * 0.7 && r[2] > 1440 * 0.055 && r[3] > 960 * 0.3,
    );
    expect(roughPlaque).toBeDefined();
    expect(frontPlaque).toBeDefined();
    expect(roughPlaque![0] / 720).toBeCloseTo(frontPlaque![0] / 1440, 2);
    expect(roughPlaque![1] / 480).toBeCloseTo(frontPlaque![1] / 960, 2);
    expect(roughPlaque![2] / 720).toBeCloseTo(frontPlaque![2] / 1440, 2);
    expect(roughPlaque![3] / 480).toBeCloseTo(frontPlaque![3] / 960, 2);

    exhibit.userData.updateMotif('taizipo_redwall');
    expect(redrawn).toBe(2);
    exhibit.userData.markDisposed();
    exhibit.userData.repaint();
    expect(redrawn).toBe(2);
  });
});
