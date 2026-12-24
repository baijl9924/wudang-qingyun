// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  escapeHtml,
  mountEpilogueAtelier,
  sanitizeExternalUrl,
  sanitizeGlbUrl,
  sanitizeHex,
  sanitizeImagePath,
  sanitizeUrl,
  trapDialogFocus,
  type EpilogueFetchFn,
  type EpilogueMountOptions,
} from '../index';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EPILOGUE_ROOT = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(HERE, '../../../..');

function readPublicJson(relPath: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'public', relPath), 'utf8')) as unknown;
}

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectTsFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.ts')) results.push(full);
  }
  return results;
}

function createEpilogueDomFixture(): void {
  document.body.innerHTML = `
    <section class="epilogue-section" id="epilogueSection" inert>
      <div class="epi-topstrip-nav">
        <button id="epiAudioBtn" type="button" aria-pressed="false">声景 · 静</button>
        <button id="epiTopRoutesBtn" type="button">行前手札</button>
        <button id="epiTopShopBtn" type="button">造物展馆</button>
        <button id="epiTopShichenBtn" type="button">云海时辰笺</button>
        <button id="epiTopReturnBtn" type="button">重返云端</button>
      </div>
      <header class="epi-poem">
        <button id="epiOpenShichenBtn" type="button">落印求取武当云海时辰笺</button>
        <button id="epiGotoShopBtn" type="button">赏武当造物</button>
        <button id="epiReturn3DBtn" type="button">重返天柱云端</button>
      </header>
      <section class="wcat-section" id="epiAtlasSection">
        <span id="wcatAltNum">180</span>
        <span id="wcatAltUnit">M</span>
        <h3 id="wcatTitle"></h3>
        <div id="wcatMeta"></div>
        <div id="wcatCount"></div>
        <nav id="wcatChapters"></nav>
        <div id="wcatStage">
          <div id="wcatRow"></div>
          <button id="wcatPrevBtn" type="button">←</button>
          <button id="wcatNextBtn" type="button">→</button>
        </div>
        <div id="wcatRuler" role="slider" aria-valuemin="1" aria-valuemax="34" aria-valuenow="1" tabindex="0">
          <div id="wcatComb"></div>
          <div><i id="wcatRulerPos"></i></div>
          <div id="wcatRulerGuide"><b>180M</b></div>
          <div id="wcatRulerLabels"></div>
        </div>
      </section>
      <section class="fig-shop-section" id="epiShopSection"></section>
      <section class="epi-index-section" id="epiRoutesSection">
        <div id="epiAccordionList"></div>
      </section>
      <footer class="epi-fin">
        <nav id="epiFinOfficial"></nav>
        <p id="epiProvBrief"></p>
        <div id="epiProvDrawer"></div>
        <button id="epiFinShopBtn" type="button">赏造物展馆</button>
        <button id="epiFinShichenBtn" type="button">落印取时辰笺</button>
        <button id="epiFinGateBtn" type="button">重返玄岳山门</button>
      </footer>
    </section>

    <div class="shichen-trigger" id="shichenTrigger" aria-hidden="true" inert>
      <button class="sh-hold-btn" id="shichenHoldBtn" type="button"></button>
      <svg><circle id="shichenHoldArc" cx="50" cy="50" r="44" /></svg>
      <div id="shichenHoldStatus">长按太极聚气 · 势满松手落印取笺</div>
      <button id="shichenQuickBtn" type="button">轻点直览时辰笺</button>
    </div>

    <div class="sh-qi-stage" id="shichenQiStage" aria-hidden="true">
      <svg class="sh-qi-defs"><defs><filter id="wudangInkBleed"></filter></defs></svg>
      <div id="shichenSealBloom"><div id="shichenSealChop"></div></div>
    </div>

    <section class="shichen-modal" id="shichenModal" role="dialog" aria-modal="true" aria-hidden="true" inert>
      <div id="shichenBackdrop"></div>
      <button id="shichenCloseBtn" type="button">ESC · 关闭</button>
      <div id="shichenDaoistCode"></div>
      <p id="shichenMemoryLine"></p>
      <div id="shichenCardStage">
        <div id="shichenCardGlow"></div>
        <div id="shichenCardTilt">
          <div id="shichenCardFlipper">
            <div class="sh-edge-glint"></div>
            <canvas id="shichenFrontCanvas" width="1440" height="960"></canvas>
            <div class="sh-card-sheen-front"></div>
            <canvas id="shichenBackCanvas" width="1440" height="960"></canvas>
            <div class="sh-card-sheen-back"></div>
          </div>
        </div>
      </div>
      <button id="shichenFlipBtn" type="button"><span id="shichenFlipLabel"></span></button>
      <button id="shichenSealBtn" type="button"><span id="shichenSealLabel">丰</span><span>换一字印</span></button>
      <button id="shichenExportCardBtn" type="button">保存双面典藏明信片</button>
      <button id="shichenExportWallBtn" type="button">存为 9:16 锁屏壁纸</button>
      <div id="shichenExportHint"></div>
    </section>

    <div class="epi-lightbox" id="epiLightbox" role="dialog" aria-modal="true" aria-hidden="true" inert>
      <img id="epiLbImg" alt="" />
      <span id="epiLbCount"></span>
      <h4 id="epiLbTitle"></h4>
      <p id="epiLbMeta"></p>
      <small id="epiLbCredit"></small>
      <button id="epiLbPrev" type="button">← 上一幅</button>
      <button id="epiLbNext" type="button">下一幅 →</button>
      <button id="epiLbClose" type="button">ESC · 关闭</button>
    </div>
  `;
}

function createRealDataFetchSpy(): {
  fetchFn: EpilogueFetchFn;
  requestedUrls: string[];
} {
  const atlasJson = readPublicJson('real_v7/wudang_atlas.json');
  const routesJson = readPublicJson('data/wudang-routes.json');
  const figurinesJson = readPublicJson('data/wudang-figurines.json');
  const requestedUrls: string[] = [];

  const fetchFn: EpilogueFetchFn = async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    requestedUrls.push(url);
    if (url === '/real_v7/wudang_atlas.json') {
      return { ok: true, status: 200, json: async () => atlasJson } as Response;
    }
    if (url === '/data/wudang-routes.json') {
      return { ok: true, status: 200, json: async () => routesJson } as Response;
    }
    if (url === '/data/wudang-figurines.json') {
      return { ok: true, status: 200, json: async () => figurinesJson } as Response;
    }
    return { ok: false, status: 404, json: async () => ({}) } as Response;
  };

  return { fetchFn, requestedUrls };
}

function createStubAudio() {
  return {
    isSoundOn: vi.fn(() => true),
    setInspectDucking: vi.fn(),
    startSealCharge: vi.fn(() => true),
    updateSealCharge: vi.fn(),
    releaseSealCharge: vi.fn(),
    playSealStamp: vi.fn(),
    playPaperFlip: vi.fn(),
    playWoodMortise: vi.fn(),
    playDaoistQing: vi.fn(),
  } as unknown as NonNullable<EpilogueMountOptions['audio']>;
}

function stubCanvas2D(): void {
  const grad = { addColorStop: vi.fn() };
  const ctx2d = {
    fillStyle: '#000',
    strokeStyle: '#000',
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
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    setLineDash: vi.fn(),
    fillText: vi.fn(),
    measureText: (t: string) => ({ width: Array.from(t).length * 20 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createPattern: () => null,
    drawImage: vi.fn(),
    createImageData: (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    putImageData: vi.fn(),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => ctx2d as unknown as RenderingContext,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAA');
}

function installReadyImageStub(): () => void {
  const origImage = globalThis.Image;
  class ReadyImage {
    naturalWidth = 1440;
    naturalHeight = 960;
    width = 1440;
    height = 960;
    complete = true;
    crossOrigin: string | null = null;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_v: string) {
      queueMicrotask(() => this.onload?.());
    }
  }
  globalThis.Image = ReadyImage as unknown as typeof Image;
  return () => {
    globalThis.Image = origImage;
  };
}

describe('@wudang/epilogue security, focus trap, CSP & cultural fidelity', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    document.body.innerHTML = '';
    document.body.className = '';
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('escapes XSS payloads and sanitizes image, external, GLB, and hex values', () => {
    expect(escapeHtml('<script>alert("xss\'&")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&#39;&amp;&quot;)&lt;/script&gt;',
    );
    expect(escapeHtml(null)).toBe('');

    expect(sanitizeExternalUrl('javascript:alert(1)')).toBe('#');
    expect(sanitizeExternalUrl('  JaVaScRiPt:alert(1)  ')).toBe('#');
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBe('#');
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBe('#');
    expect(sanitizeExternalUrl('https://www.wudangshan.gov.cn/')).toBe(
      'https://www.wudangshan.gov.cn/',
    );
    expect(sanitizeUrl('http://example.com/path?a=1', 'external')).toBe(
      'http://example.com/path?a=1',
    );

    expect(sanitizeImagePath('javascript:alert(1)')).toBe('');
    expect(sanitizeImagePath('/real_v7/../secret.webp')).toBe('');
    expect(sanitizeImagePath('//evil.example/a.webp')).toBe('');
    expect(sanitizeImagePath('/real_v7/photos/taizipo_a.webp')).toBe(
      '/real_v7/photos/taizipo_a.webp',
    );

    expect(sanitizeGlbUrl('/models/vitrine_xuanwu.glb')).toBe('/models/vitrine_xuanwu.glb');
    expect(sanitizeGlbUrl('/models/vitrine_xuanwu.glb?v=3')).toBe('/models/vitrine_xuanwu.glb');
    expect(sanitizeGlbUrl('/models/vitrine_xuanwu.glb?evil=1')).toBeNull();
    expect(sanitizeGlbUrl('https://evil.com/model.glb')).toBeNull();
    expect(sanitizeGlbUrl('/models/../hack.glb')).toBeNull();

    expect(sanitizeHex('#d4af6a')).toBe('#d4af6a');
    expect(sanitizeHex('red;background:url(javascript:alert(1))', '#444444')).toBe('#444444');
  });

  it('wraps Tab and Shift+Tab focus cleanly across visible dialog buttons', () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.innerHTML = `
      <button id="btnFirst" type="button">First</button>
      <button id="btnDisabled" type="button" disabled>Disabled</button>
      <div inert><button id="btnInert" type="button">Inert</button></div>
      <a id="linkMid" href="#top">Middle</a>
      <button id="btnHidden" type="button" hidden>Hidden</button>
      <button id="btnLast" type="button">Last</button>
    `;
    document.body.appendChild(dialog);

    const hiddenStyleBtn = document.createElement('button');
    hiddenStyleBtn.id = 'btnStyleNone';
    hiddenStyleBtn.style.display = 'none';
    dialog.appendChild(hiddenStyleBtn);

    const first = dialog.querySelector<HTMLButtonElement>('#btnFirst')!;
    const mid = dialog.querySelector<HTMLAnchorElement>('#linkMid')!;
    const last = dialog.querySelector<HTMLButtonElement>('#btnLast')!;

    // Unknown active element: Tab focuses first, Shift+Tab focuses last
    const eInit = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    expect(trapDialogFocus(dialog, eInit)).toBe(true);
    expect(eInit.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);

    // Tab moves forward skipping disabled, inert, hidden, display:none
    const eFwd1 = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    trapDialogFocus(dialog, eFwd1);
    expect(document.activeElement).toBe(mid);

    const eFwd2 = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    trapDialogFocus(dialog, eFwd2);
    expect(document.activeElement).toBe(last);

    // Wrapping forward from last -> first
    const eWrapFwd = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    trapDialogFocus(dialog, eWrapFwd);
    expect(document.activeElement).toBe(first);

    // Wrapping backward with Shift+Tab from first -> last
    const eWrapBack = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      cancelable: true,
    });
    trapDialogFocus(dialog, eWrapBack);
    expect(document.activeElement).toBe(last);

    // Empty dialog returns false
    const emptyDialog = document.createElement('div');
    const eEmpty = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    expect(trapDialogFocus(emptyDialog, eEmpty)).toBe(false);
    expect(eEmpty.defaultPrevented).toBe(false);
  });

  it('enforces zero inline style= HTML attributes, zero ?v= URLs, and exact cultural copy', () => {
    const tsFiles = collectTsFiles(EPILOGUE_ROOT).filter(
      (f) => !f.replace(/\\/g, '/').includes('/tests/'),
    );
    expect(tsFiles.length).toBeGreaterThanOrEqual(8);

    for (const file of tsFiles) {
      const src = fs.readFileSync(file, 'utf8');
      expect(src).not.toMatch(/\sstyle\s*=/i);
      expect(src).not.toContain('?v=');
      expect(src).not.toContain('\u94dc\u7f44'); // 铜罄
      expect(src).not.toContain('\u65f6\u8fb0\u5e16'); // 时辰帖
    }

    const sealRitualSrc = fs.readFileSync(path.join(EPILOGUE_ROOT, 'lib/seal-ritual.ts'), 'utf8');
    expect(sealRitualSrc).toContain('铜磬渐鸣');
    expect(sealRitualSrc).toContain('凝息聚气');
    expect(sealRitualSrc).toContain('朱砂欲成');
    expect(sealRitualSrc).toContain('势满印成');
    expect(sealRitualSrc).toContain('HOLD_DURATION_MS = 1200');
    expect(sealRitualSrc).toContain('AUTO_COMMIT_AFTER_FULL_MS = 1150');
  });

  it('keeps the software-GL 0.75 pixel-ratio cap in both vitrine init and resize paths', () => {
    // jsdom has no WebGL, so pin the cap policy statically: every
    // setPixelRatio call site in vitrine-studio must honor isSoftwareGL,
    // otherwise ResizeObserver's initial callback drops the 0.75 cap.
    const studioSrc = fs.readFileSync(path.join(EPILOGUE_ROOT, 'lib/vitrine-studio.ts'), 'utf8');
    const normalized = studioSrc.replace(/\s+/g, ' ');
    expect(normalized).toContain('const dprCap = isSoftwareGL ? 0.75');
    // Init path caps software GL inline in the setPixelRatio call.
    expect(studioSrc).toContain('isSoftwareGL ? Math.min(dpr, 0.75)');
  });

  it('mounts atelier, runs 1.2s gather-qi seal ritual, renders 34-view gallery, 5-volume routes & 5-figurine vitrine', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn, requestedUrls } = createRealDataFetchSpy();
    const audio = createStubAudio();
    const onPlayBell = vi.fn();
    const onReturnTo3D = vi.fn();
    const onSealChargeChange = vi.fn();

    try {
      const atelier = mountEpilogueAtelier({
        audio,
        fetchFn,
        onPlayBell,
        onReturnTo3D,
        onSealChargeChange,
        getBehaviorStats: () => ({
          topArtworkId: 'zixiao_plaque',
          unlockedWonders: ['taiji_cloud'],
          currentAlt: 780,
        }),
      });

      // Trigger visibility & quick-open Shichen modal
      atelier.setSummitTriggerVisible(true);
      expect(atelier.getState().triggerVisible).toBe(true);
      expect(document.body.classList.contains('summit-trigger-visible')).toBe(true);

      vi.useFakeTimers();
      const holdBtn = document.getElementById('shichenHoldBtn')!;
      const holdStatus = document.getElementById('shichenHoldStatus')!;
      expect(holdBtn).not.toBeNull();

      // Quick button opens modal via seal bloom
      document.getElementById('shichenQuickBtn')!.click();
      expect(atelier.getState().holdPhase).toBe('stamping');
      vi.advanceTimersByTime(220);
      expect(atelier.getState().modalOpen).toBe(true);
      expect(atelier.getState().motifId).toBe('zixiao_music');
      expect(atelier.getState().triggerVisible).toBe(false);
      expect(onPlayBell).toHaveBeenCalledTimes(1);

      // Flip card via keyboard ArrowRight & close via Escape
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
      expect(atelier.getState().isCardBack).toBe(true);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
      expect(atelier.getState().modalOpen).toBe(false);
      vi.useRealTimers();

      // Load deferred atlas, routes, and vitrine catalog with ZERO ?v= query strings
      atelier.ensureEpiloguePreloaded();
      await vi.waitFor(() => {
        expect(atelier.getState().dataLoaded).toBe(true);
        expect(atelier.getState().shopState?.loaded).toBe(true);
      });

      expect(requestedUrls).toEqual([
        '/real_v7/wudang_atlas.json',
        '/data/wudang-routes.json',
        '/data/wudang-figurines.json',
      ]);
      expect(requestedUrls.some((u) => u.includes('?v='))).toBe(false);

      const state = atelier.getState();
      expect(state.dataLoaded).toBe(true);
      expect(state.atlasTotal).toBe(34);
      expect(state.routesCount).toBe(2);
      expect(state.shopState?.loaded).toBe(true);
      expect(state.shopState?.activeId).toBe('xuanwu_bronze');

      // Virtualized 3D gallery renders only bounded cards around center (not all 34 DOM nodes)
      const renderedCards = document.querySelectorAll('#wcatRow .wcat-card');
      expect(renderedCards.length).toBeGreaterThan(0);
      expect(renderedCards.length).toBeLessThanOrEqual(7);
      expect(document.querySelectorAll('#epiAtlasSection [style*="style="]').length).toBe(0);
      expect(document.querySelectorAll('#wcatChapters .wcat-ch-btn').length).toBe(5);
      expect(document.querySelectorAll('#wcatComb i').length).toBe(34);

      // 5-volume travel routes accordion rendered cleanly (including official clickable links)
      expect(document.querySelectorAll('#epiAccordionList .epi-acc-item').length).toBe(5);
      const accordionOfficialHrefs = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('#epiAccordionList .epi-col-links a'),
      ).map((a) => a.getAttribute('href'));
      expect(accordionOfficialHrefs).toEqual([
        'https://www.wudangshan.gov.cn/',
        'https://wdszwd.com/',
        'https://www.wudangwenlv.com/',
      ]);
      const footerOfficialHrefs = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('#epiFinOfficial a'),
      ).map((a) => a.getAttribute('href'));
      expect(footerOfficialHrefs).toEqual(accordionOfficialHrefs);

      // 5-figurine vitrine tabs & finish swatches have zero inline style= HTML attributes
      const tabs = document.querySelectorAll<HTMLButtonElement>('#figShelfRail .fig-shelf-tab');
      expect(tabs.length).toBe(5);
      tabs[2]?.click(); // twelve_beams_wood
      expect(atelier.getState().shopState?.activeId).toBe('twelve_beams_wood');
      const explodeBtn = document.querySelector<HTMLButtonElement>('button[data-ctx="explode"]');
      expect(explodeBtn).not.toBeNull();
      // The twelve-beams GLB has not mounted in this environment (still loading /
      // load failed in a real browser): toggling explode must be a no-op rather
      // than latching exploded=true with no movables, which would keep stepLoop
      // rendering forever (explodeVal can never reach its target) and desync
      // the button once the model mounts and resets the state.
      explodeBtn?.click();
      expect(atelier.getState().shopState?.exploded).toBe(false);
      expect(explodeBtn?.getAttribute('aria-pressed')).toBe('false');
      expect(audio?.playWoodMortise).not.toHaveBeenCalled();

      // Switch to 5th exhibit (shichen_postcard_set) & verify postcard CTA opens Shichen modal
      tabs[4]?.click();
      expect(atelier.getState().shopState?.activeId).toBe('shichen_postcard_set');
      const shichenCta = document.querySelector<HTMLButtonElement>('button[data-ctx="shichen"]');
      expect(shichenCta).not.toBeNull();
      shichenCta?.click();
      expect(atelier.getState().modalOpen).toBe(true);
      expect(atelier.getState().motifId).toBe('jinding_dawn');

      // Verify holdStatus default copy preserved
      expect(holdStatus.textContent).toContain('聚气');

      // Lightbox open, next/prev cycling, and Escape close
      const centerCard = document.querySelector<HTMLElement>('#wcatRow .wcat-card.is-center');
      expect(centerCard).not.toBeNull();
      centerCard?.click();
      const lightbox = document.getElementById('epiLightbox')!;
      expect(lightbox.classList.contains('open')).toBe(true);
      const firstLbTitle = document.getElementById('epiLbTitle')!.textContent;
      document.getElementById('epiLbNext')!.click();
      expect(document.getElementById('epiLbTitle')!.textContent).not.toBe(firstLbTitle);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
      expect(lightbox.classList.contains('open')).toBe(false);

      // Chapter filter click & ruler keyboard End/Home navigation
      const chapters = document.querySelectorAll<HTMLButtonElement>('#wcatChapters .wcat-ch-btn');
      chapters[4]?.click();
      await vi.waitFor(() => {
        expect(document.getElementById('wcatRuler')!.getAttribute('aria-valuenow')).not.toBe('1');
      });
      document
        .getElementById('wcatRuler')!
        .dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }),
        );
      await vi.waitFor(() => {
        expect(document.getElementById('wcatRuler')!.getAttribute('aria-valuenow')).toBe('1');
      });

      // Figurine finish switching & WAI-ARIA tablist ArrowLeft/Home/End navigation
      const shelfRail = document.getElementById('figShelfRail')!;
      shelfRail.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }),
      );
      expect(atelier.getState().shopState?.activeId).toBe('xuanwu_bronze');
      const finishBtns = document.querySelectorAll<HTMLButtonElement>(
        '#figFinishGrid button[data-finish]',
      );
      expect(finishBtns.length).toBe(3);
      finishBtns[1]?.click();
      expect(finishBtns[1]?.getAttribute('aria-pressed')).toBe('true');
      expect(audio?.playDaoistQing).toHaveBeenCalled();

      // Return to 3D triggers callback
      document.getElementById('epiReturn3DBtn')!.click();
      expect(onReturnTo3D).toHaveBeenCalledTimes(1);

      atelier.dispose();
    } finally {
      restoreImage();
    }
  });

  it('progresses through 1.2s gather-qi phases (铜磬渐鸣 -> 势满印成) and auto-commits at 1150ms', () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();
    const audio = createStubAudio();

    // Ensure reduced motion is false so gather-qi hold loop runs
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    // jsdom PointerEvent shim
    vi.useFakeTimers();
    let nowMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const rafQueue = new Map<number, FrameRequestCallback>();
    let rafSeq = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = ++rafSeq;
      rafQueue.set(id, cb);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue.delete(id);
    });

    const stepRaf = (targetMs: number) => {
      nowMs = targetMs;
      const entries = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of entries) cb(targetMs);
    };

    const atelier = mountEpilogueAtelier({ audio, fetchFn });
    atelier.setSummitTriggerVisible(true);

    const holdBtn = document.getElementById('shichenHoldBtn')!;
    const holdStatus = document.getElementById('shichenHoldStatus')!;

    // Early release cancels cleanly
    const downEarly = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperty(downEarly, 'pointerId', { value: 1 });
    holdBtn.dispatchEvent(downEarly);
    expect(atelier.getState().holdPhase).toBe('charging');
    expect(holdStatus.textContent).toContain('凝息聚气');

    stepRaf(1300); // u = 0.25
    expect(holdStatus.textContent).toContain('凝息聚气');

    const upEarly = new MouseEvent('pointerup', { bubbles: true, cancelable: true });
    Object.defineProperty(upEarly, 'pointerId', { value: 1 });
    holdBtn.dispatchEvent(upEarly);
    expect(atelier.getState().holdPhase).toBe('idle');
    expect(holdStatus.textContent).toContain('气未蓄满');

    // Full 1.2s gather-qi charge -> 铜磬渐鸣 -> 朱砂欲成 -> 势满印成 -> 1150ms auto-commit
    nowMs = 3000;
    const downFull = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperty(downFull, 'pointerId', { value: 2 });
    holdBtn.dispatchEvent(downFull);

    stepRaf(3660); // u = 0.55 -> 铜磬渐鸣
    expect(holdStatus.textContent).toContain('铜磬渐鸣');

    stepRaf(4020); // u = 0.85 -> 朱砂欲成
    expect(holdStatus.textContent).toContain('朱砂欲成');

    stepRaf(4200); // u = 1.0 -> 势满印成
    expect(atelier.getState().holdPhase).toBe('ready');
    expect(holdStatus.textContent).toContain('势满印成');

    // Auto-commits after AUTO_COMMIT_AFTER_FULL_MS (1150ms) + seal bloom (215ms)
    vi.advanceTimersByTime(1150);
    expect(atelier.getState().holdPhase).toBe('stamping');
    vi.advanceTimersByTime(220);
    expect(atelier.getState().modalOpen).toBe(true);

    atelier.dispose();
    restoreImage();
  });

  it('traps Tab focus inside #shichenModal and opens WeChat .sh-save-sheet fallback on export', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();
    const audio = createStubAudio();

    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 MicroMessenger/8.0.40');
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { status: 'loaded', load: vi.fn(() => Promise.resolve([])) },
    });

    try {
      const atelier = mountEpilogueAtelier({ audio, fetchFn });
      atelier.openShichenModal({ motifId: 'taizipo_redwall' });
      expect(atelier.getState().modalOpen).toBe(true);

      // Tab key inside #shichenModal stays trapped inside modal buttons
      const closeBtn = document.getElementById('shichenCloseBtn')!;
      closeBtn.focus();
      const tabEv = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
      window.dispatchEvent(tabEv);
      expect(tabEv.defaultPrevented).toBe(true);
      expect(document.getElementById('shichenModal')!.contains(document.activeElement)).toBe(true);

      // Allow preloaded artwork microtask to settle, then export under MicroMessenger WebView
      await Promise.resolve();
      atelier.exportShichen('wallpaper');
      await vi.waitFor(() => {
        expect(atelier.getState().lastExport).not.toBeNull();
      });
      const sheet = document.querySelector<HTMLElement>('.sh-save-sheet');
      expect(sheet).not.toBeNull();
      expect(sheet?.classList.contains('open')).toBe(true);
      expect(sheet?.querySelector<HTMLImageElement>('.sh-save-img')?.getAttribute('src')).toBe(
        'data:image/png;base64,AAA',
      );

      // Escape closes save sheet first without closing modal
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
      expect(sheet?.classList.contains('open')).toBe(false);
      expect(atelier.getState().modalOpen).toBe(true);

      atelier.dispose();
    } finally {
      restoreImage();
    }
  });

  it('recovers independently from partial routes 503 failure without re-fetching atlas or resetting gallery position', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const atlasJson = readPublicJson('real_v7/wudang_atlas.json');
    const routesJson = readPublicJson('data/wudang-routes.json');
    const figurinesJson = readPublicJson('data/wudang-figurines.json');
    const requestedUrls: string[] = [];
    let routesHealthy = false;

    const fetchFn: EpilogueFetchFn = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      requestedUrls.push(url);
      if (url === '/real_v7/wudang_atlas.json') {
        return { ok: true, status: 200, json: async () => atlasJson } as Response;
      }
      if (url === '/data/wudang-routes.json') {
        if (!routesHealthy) {
          return { ok: false, status: 503, json: async () => ({}) } as Response;
        }
        return { ok: true, status: 200, json: async () => routesJson } as Response;
      }
      if (url === '/data/wudang-figurines.json') {
        return { ok: true, status: 200, json: async () => figurinesJson } as Response;
      }
      return { ok: false, status: 404, json: async () => ({}) } as Response;
    };

    try {
      const atelier = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });

      // First attempt: atlas succeeds (200), routes fails (503) -> gallery renders, dataLoaded stays false
      atelier.ensureEpiloguePreloaded();
      await vi.waitFor(() => {
        expect(atelier.getState().atlasTotal).toBe(34);
      });
      await Promise.resolve();

      expect(atelier.getState().dataLoaded).toBe(false);
      expect(atelier.getState().routesCount).toBe(0);
      expect(document.querySelectorAll('#wcatComb i').length).toBe(34);
      expect(document.querySelectorAll('#epiAccordionList .epi-acc-item').length).toBe(0);

      // Navigate gallery away from index 1 and wait for the glide to land on chapter 4 so retry proves catCur is not reset
      const chapters = document.querySelectorAll<HTMLButtonElement>('#wcatChapters .wcat-ch-btn');
      chapters[3]?.click();
      await vi.waitFor(() => {
        expect(chapters[3]?.getAttribute('aria-current')).toBe('true');
      });
      const selectedBeforeRetry = document
        .getElementById('wcatRuler')!
        .getAttribute('aria-valuenow');
      expect(selectedBeforeRetry).not.toBe('1');

      // Second attempt after transient outage clears: only routes is re-fetched
      routesHealthy = true;
      atelier.ensureEpiloguePreloaded();
      await vi.waitFor(() => {
        expect(atelier.getState().dataLoaded).toBe(true);
      });

      expect(atelier.getState().routesCount).toBe(2);
      expect(document.querySelectorAll('#epiAccordionList .epi-acc-item').length).toBe(5);
      expect(document.getElementById('wcatRuler')!.getAttribute('aria-valuenow')).toBe(
        selectedBeforeRetry,
      );
      expect(requestedUrls.filter((u) => u === '/real_v7/wudang_atlas.json')).toHaveLength(1);
      expect(requestedUrls.filter((u) => u === '/data/wudang-routes.json')).toHaveLength(2);

      // Third attempt once dataLoaded === true issues zero additional atlas/routes fetches
      const countAfterLoaded = requestedUrls.length;
      atelier.ensureEpiloguePreloaded();
      await Promise.resolve();
      expect(requestedUrls.length).toBe(countAfterLoaded);

      atelier.dispose();
    } finally {
      restoreImage();
    }
  });

  it('mounts #epiShopSection before scrolling in gotoShop() and invokes onModalOpened before focus capture', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();

    try {
      const triggerBtn = document.createElement('button');
      triggerBtn.id = 'externalTriggerBtn';
      const inspectCloseBtn = document.createElement('button');
      inspectCloseBtn.id = 'simulatedInspectCloseBtn';
      document.body.append(triggerBtn, inspectCloseBtn);

      const onModalOpened = vi.fn(() => {
        // Simulates closeDrawer() restoring focus to the underlying trigger before modal captures return focus
        triggerBtn.focus();
      });

      const atelier = mountEpilogueAtelier({
        audio: createStubAudio(),
        fetchFn,
        onModalOpened,
      });

      const shopEl = document.getElementById('epiShopSection')!;
      expect(shopEl.children.length).toBe(0);

      let childCountAtScroll = -1;
      shopEl.scrollIntoView = vi.fn(() => {
        childCountAtScroll = shopEl.children.length;
      });

      await atelier.gotoShop();
      expect(atelier.getState().shopState?.loaded).toBe(true);
      expect(document.querySelectorAll('#figShelfRail .fig-shelf-tab').length).toBe(5);
      expect(shopEl.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(childCountAtScroll).toBeGreaterThan(0);

      // onModalOpened fires when #shichenModal opens, and closing restores focus to triggerBtn (not inspectCloseBtn)
      inspectCloseBtn.focus();
      expect(document.activeElement).toBe(inspectCloseBtn);
      atelier.openShichenModal();
      expect(onModalOpened).toHaveBeenCalledTimes(1);
      expect(atelier.getState().modalOpen).toBe(true);

      atelier.closeShichenModal();
      expect(atelier.getState().modalOpen).toBe(false);
      expect(document.activeElement).toBe(triggerBtn);

      atelier.dispose();
    } finally {
      restoreImage();
    }
  });

  it('does not resurrect the vitrine when releaseVitrine races the lazy shop import', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn, requestedUrls } = createRealDataFetchSpy();

    try {
      const atelier = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      const shopEl = document.getElementById('epiShopSection')!;
      shopEl.scrollIntoView = vi.fn();

      // Start the lazy figurine-shop import, then return to the 3D journey
      // (releaseVitrine) before the chunk resolves.
      const pending = atelier.gotoShop();
      atelier.releaseVitrine();
      await pending;
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(atelier.getState().shopState).toBeNull();
      expect(shopEl.children.length).toBe(0);
      expect(shopEl.scrollIntoView).not.toHaveBeenCalled();
      expect(requestedUrls).not.toContain('/data/wudang-figurines.json');

      // A later genuine visit still mounts the shop normally.
      await atelier.gotoShop();
      expect(atelier.getState().shopState?.loaded).toBe(true);
      expect(shopEl.scrollIntoView).toHaveBeenCalledTimes(1);

      atelier.dispose();
    } finally {
      restoreImage();
    }
  });

  it('ignores a second pointer during gallery stage drag (pointerId ownership)', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();

    const mkPointer = (
      type: string,
      pointerId: number,
      clientX: number,
      isPrimary: boolean,
    ): MouseEvent => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX });
      Object.defineProperty(ev, 'pointerId', { value: pointerId });
      Object.defineProperty(ev, 'isPrimary', { value: isPrimary });
      return ev;
    };

    try {
      const atelier = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      atelier.ensureEpiloguePreloaded();
      await vi.waitFor(() => {
        expect(atelier.getState().dataLoaded).toBe(true);
        expect(atelier.getState().atlasTotal).toBe(34);
      });

      const stage = document.getElementById('wcatStage')!;
      // Finger A drags left: gallery scrubs forward.
      stage.dispatchEvent(mkPointer('pointerdown', 1, 600, true));
      window.dispatchEvent(mkPointer('pointermove', 1, 300, true));
      await vi.waitFor(() => {
        expect(atelier.getState().activeAtlasIdx).toBeGreaterThan(0);
      });
      const idxAfterA = atelier.getState().activeAtlasIdx;

      // Finger B touches, sweeps right, and lifts: must not hijack or end A's drag.
      stage.dispatchEvent(mkPointer('pointerdown', 2, 100, false));
      window.dispatchEvent(mkPointer('pointermove', 2, 900, false));
      window.dispatchEvent(mkPointer('pointerup', 2, 900, false));
      await new Promise((resolve) => setTimeout(resolve, 120));
      expect(atelier.getState().activeAtlasIdx).toBe(idxAfterA);

      // A is still down and keeps scrubbing.
      window.dispatchEvent(mkPointer('pointermove', 1, 100, true));
      await vi.waitFor(() => {
        expect(atelier.getState().activeAtlasIdx).toBeGreaterThan(idxAfterA);
      });
      window.dispatchEvent(mkPointer('pointerup', 1, 100, true));

      atelier.dispose();
    } finally {
      restoreImage();
    }
  });

  it('ends gallery stage drag as cancelled when mouse pointermove arrives with buttons === 0', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();

    const mkMousePointer = (
      type: string,
      pointerId: number,
      clientX: number,
      buttons: number,
    ): MouseEvent => {
      const ev = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        buttons,
        clientX,
      });
      Object.defineProperty(ev, 'pointerId', { value: pointerId });
      Object.defineProperty(ev, 'isPrimary', { value: true });
      Object.defineProperty(ev, 'pointerType', { value: 'mouse' });
      return ev;
    };

    try {
      const atelier = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      atelier.ensureEpiloguePreloaded();
      await vi.waitFor(() => {
        expect(atelier.getState().dataLoaded).toBe(true);
        expect(atelier.getState().atlasTotal).toBe(34);
      });

      const stage = document.getElementById('wcatStage')!;
      // Drag forward with left button held.
      stage.dispatchEvent(mkMousePointer('pointerdown', 1, 600, 1));
      window.dispatchEvent(mkMousePointer('pointermove', 1, 300, 1));
      await vi.waitFor(() => {
        expect(atelier.getState().activeAtlasIdx).toBeGreaterThan(0);
      });
      expect(stage.classList.contains('is-drag')).toBe(true);

      // Button was released outside the window (no pointerup); moving back in reports buttons === 0.
      window.dispatchEvent(mkMousePointer('pointermove', 1, 50, 0));
      expect(stage.classList.contains('is-drag')).toBe(false);
      await new Promise((resolve) => setTimeout(resolve, 120));
      const snappedIdx = atelier.getState().activeAtlasIdx;

      // Further unpressed moves must not ghost-scrub.
      window.dispatchEvent(mkMousePointer('pointermove', 1, 900, 0));
      await new Promise((resolve) => setTimeout(resolve, 120));
      expect(atelier.getState().activeAtlasIdx).toBe(snappedIdx);

      // Next genuine pointerdown is not swallowed and drags normally.
      stage.dispatchEvent(mkMousePointer('pointerdown', 2, 600, 1));
      window.dispatchEvent(mkMousePointer('pointermove', 2, 200, 1));
      expect(stage.classList.contains('is-drag')).toBe(true);
      window.dispatchEvent(mkMousePointer('pointerup', 2, 200, 0));
      expect(stage.classList.contains('is-drag')).toBe(false);

      atelier.dispose();
    } finally {
      restoreImage();
    }
  });

  it('supports gallery boundary disabled states, lightbox count & close-sync, wheel snap, gotoRoutes auto-open, and Shichen seal cycling', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();
    const audio = createStubAudio();

    try {
      const atelier = mountEpilogueAtelier({ audio, fetchFn });
      atelier.ensureEpiloguePreloaded();
      await vi.waitFor(() => {
        expect(atelier.getState().dataLoaded).toBe(true);
        expect(atelier.getState().atlasTotal).toBe(34);
      });

      // Boundary disabled states on prev/next arrows + unified 南岩 chapter label + right-edge 1612M ruler anchor
      const prevBtn = document.getElementById('wcatPrevBtn') as HTMLButtonElement;
      const nextBtn = document.getElementById('wcatNextBtn') as HTMLButtonElement;
      expect(prevBtn.disabled).toBe(true);
      expect(nextBtn.disabled).toBe(false);

      const chapterLabels = Array.from(
        document.querySelectorAll<HTMLButtonElement>('#wcatChapters .wcat-ch-btn'),
      ).map((b) => b.textContent);
      expect(chapterLabels).toContain('南岩');
      expect(chapterLabels).not.toContain('绝壁');

      const rulerLabels = Array.from(
        document.querySelectorAll<HTMLElement>('#wcatRulerLabels .wcat-ruler-lbl'),
      );
      expect(rulerLabels.some((el) => el.textContent?.includes('1612M'))).toBe(true);
      expect(rulerLabels[rulerLabels.length - 1]?.classList.contains('is-edge-right')).toBe(true);

      // Route stop order badges (01..) and clean footer links
      const firstRouteOrders = Array.from(
        document.querySelectorAll<HTMLElement>('#epiAccordionList .epi-stop-order'),
      ).map((el) => el.textContent);
      expect(firstRouteOrders[0]).toBe('01');
      expect(firstRouteOrders[1]).toBe('02');
      const footerLinks = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('#epiFinOfficial a'),
      );
      expect(footerLinks.length).toBeGreaterThan(0);
      for (const a of footerLinks) {
        expect(a.textContent).toBe(a.textContent?.trim());
      }

      // Lightbox displays counter and syncs background gallery index on close
      const centerCard = document.querySelector<HTMLElement>('#wcatRow .wcat-card.is-center');
      expect(centerCard).not.toBeNull();
      centerCard?.click();
      expect(document.getElementById('epiLbCount')?.textContent).toBe('NO. 01 / 34');
      document.getElementById('epiLbNext')!.click();
      document.getElementById('epiLbNext')!.click();
      expect(document.getElementById('epiLbCount')?.textContent).toBe('NO. 03 / 34');
      document.getElementById('epiLbClose')!.click();
      await vi.waitFor(() => {
        expect(atelier.getState().activeAtlasIdx).toBe(2);
        expect(prevBtn.disabled).toBe(false);
      });

      // Jump to final slide disables next arrow
      document
        .getElementById('wcatRuler')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
      await vi.waitFor(() => {
        expect(atelier.getState().activeAtlasIdx).toBe(33);
        expect(nextBtn.disabled).toBe(true);
        expect(prevBtn.disabled).toBe(false);
      });

      // Horizontal wheel scrolling scrubs and snaps cleanly after 130ms
      const stage = document.getElementById('wcatStage')!;
      stage.dispatchEvent(
        new WheelEvent('wheel', { deltaX: -280, deltaY: 0, bubbles: true, cancelable: true }),
      );
      await vi.waitFor(() => {
        expect(atelier.getState().activeAtlasIdx).toBeLessThan(33);
      });

      // Accordions stay collapsed initially; gotoRoutes() opens Vol. 01 when none are open
      const accItems = Array.from(
        document.querySelectorAll<HTMLDetailsElement>('#epiAccordionList .epi-acc-item'),
      );
      expect(accItems.every((d) => !d.open)).toBe(true);
      const routesEl = document.getElementById('epiRoutesSection')!;
      routesEl.scrollIntoView = vi.fn();
      await atelier.gotoRoutes();
      expect(accItems[0]?.open).toBe(true);
      expect(routesEl.scrollIntoView).toHaveBeenCalledTimes(1);

      // If another volume is already open, gotoRoutes() preserves it instead of forcing Vol. 01
      accItems[0]!.open = false;
      accItems[2]!.open = true;
      await atelier.gotoRoutes();
      expect(accItems[0]?.open).toBe(false);
      expect(accItems[2]?.open).toBe(true);

      // Shichen modal #shichenSealBtn cycles seal character and syncs mini chop label + aria-label
      atelier.openShichenModal({ motifId: 'jinding_dawn' });
      const initialSeal = atelier.getState().sealChar;
      const sealBtn = document.getElementById('shichenSealBtn') as HTMLButtonElement;
      const sealLabel = document.getElementById('shichenSealLabel')!;
      expect(sealLabel.textContent).toBe(initialSeal);
      sealBtn.click();
      const nextSeal = atelier.getState().sealChar;
      expect(nextSeal).not.toBe(initialSeal);
      expect(sealLabel.textContent).toBe(nextSeal);
      expect(sealBtn.getAttribute('aria-label')).toContain(nextSeal ?? '');
      expect(audio.playSealStamp).toHaveBeenCalled();

      atelier.dispose();
    } finally {
      restoreImage();
    }
  });

  it('plays a single gentle entrance nudge when gallery enters viewport and cancels immediately on user click', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();
    const origIO = globalThis.IntersectionObserver;

    const observed: Array<{ target: Element; cb: IntersectionObserverCallback }> = [];
    class MockIO {
      private cb: IntersectionObserverCallback;
      constructor(cb: IntersectionObserverCallback) {
        this.cb = cb;
      }
      observe(target: Element): void {
        observed.push({ target, cb: this.cb });
      }
      disconnect(): void {}
      unobserve(): void {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
      root = null;
      rootMargin = '';
      thresholds = [];
    }
    globalThis.IntersectionObserver = MockIO as unknown as typeof IntersectionObserver;

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    try {
      const atelier = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      atelier.ensureEpiloguePreloaded();
      await vi.waitFor(() => {
        expect(atelier.getState().atlasTotal).toBe(34);
      });

      const stage = document.getElementById('wcatStage')!;
      const stageObs = observed.find((entry) => entry.target === stage);
      expect(stageObs).toBeDefined();

      // Trigger first viewport entry -> plays subtle 0 -> 0.36 -> 0 nudge
      const firstCard = document.querySelector<HTMLElement>('#wcatRow .wcat-card[data-idx="0"]')!;
      const initialTransform = firstCard.style.transform;
      stageObs!.cb(
        [
          {
            isIntersecting: true,
            intersectionRatio: 0.6,
            target: stage,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );

      await vi.waitFor(() => {
        expect(firstCard.style.transform).not.toBe(initialTransform);
      });
      // Still keeps slide 0 active without flickering HUD
      expect(atelier.getState().activeAtlasIdx).toBe(0);

      // User clicks next mid-nudge -> immediately cancels nudge return and advances cleanly to slide 1
      document.getElementById('wcatNextBtn')!.click();
      await vi.waitFor(() => {
        expect(atelier.getState().activeAtlasIdx).toBe(1);
      });
      // Wait beyond the 560ms nudge return window to prove it never pulls back to 0
      await new Promise((resolve) => setTimeout(resolve, 650));
      expect(atelier.getState().activeAtlasIdx).toBe(1);

      atelier.dispose();
    } finally {
      globalThis.IntersectionObserver = origIO;
      restoreImage();
    }
  });

  it('snaps gallery to an integer card after fractional horizontal wheel scrolling and converges frame-rate independently at 10fps', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    vi.useFakeTimers();
    let nowMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const rafQueue = new Map<number, FrameRequestCallback>();
    let rafSeq = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = ++rafSeq;
      rafQueue.set(id, cb);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue.delete(id);
    });

    const stepRaf = (deltaMs: number) => {
      nowMs += deltaMs;
      const entries = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of entries) cb(nowMs);
    };

    try {
      const atelier = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      atelier.ensureEpiloguePreloaded();
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
      await Promise.resolve();
      stepRaf(16);
      expect(atelier.getState().atlasTotal).toBe(34);

      // Horizontal wheel puts catTarget at fractional ~0.495 (between cards 0 and 1);
      // once wheel settles, gallery must snap to an integer card with `.is-center` so clicking opens lightbox.
      const stage = document.getElementById('wcatStage')!;
      stage.dispatchEvent(
        new WheelEvent('wheel', { deltaX: 110, deltaY: 0, bubbles: true, cancelable: true }),
      );
      for (let i = 0; i < 40; i++) stepRaf(16);
      await vi.advanceTimersByTimeAsync(220);
      for (let i = 0; i < 40; i++) stepRaf(16);

      const centerCards = document.querySelectorAll<HTMLElement>('.wcat-card.is-center');
      expect(centerCards.length).toBe(1);
      centerCards[0]!.click();
      expect(document.getElementById('epiLightbox')!.classList.contains('open')).toBe(true);
      document.getElementById('epiLbClose')!.click();

      // At 10fps (100ms/frame), jumping 5 cards forward must converge within 12 frames (1.2s)
      const startIdx = atelier.getState().activeAtlasIdx;
      for (let k = 0; k < 5; k++) {
        document.getElementById('wcatNextBtn')!.click();
      }
      for (let i = 0; i < 12; i++) stepRaf(100);
      expect(atelier.getState().activeAtlasIdx).toBe(startIdx + 5);

      atelier.dispose();
    } finally {
      vi.useRealTimers();
      restoreImage();
    }
  });

  it('defers one-shot gallery entrance glide while Shichen modal or epilogue-fading or hidden tab occludes stage, plays once without slow cruise, and respects reduced motion', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();
    const origIO = globalThis.IntersectionObserver;
    const origHiddenDesc = Object.getOwnPropertyDescriptor(document, 'hidden');

    let reducedMotion = false;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: reducedMotion && query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    const observed: Array<{
      target: Element;
      cb: IntersectionObserverCallback;
      options: IntersectionObserverInit | undefined;
    }> = [];
    class MockIO {
      private cb: IntersectionObserverCallback;
      private options: IntersectionObserverInit | undefined;
      constructor(cb: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        this.cb = cb;
        this.options = options;
      }
      observe(target: Element): void {
        observed.push({ target, cb: this.cb, options: this.options });
      }
      disconnect(): void {}
      unobserve(): void {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
      root = null;
      rootMargin = '';
      thresholds = [];
    }
    globalThis.IntersectionObserver = MockIO as unknown as typeof IntersectionObserver;

    vi.useFakeTimers();
    let nowMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const rafQueue = new Map<number, FrameRequestCallback>();
    let rafSeq = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = ++rafSeq;
      rafQueue.set(id, cb);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue.delete(id);
    });
    const stepRaf = (deltaMs: number): void => {
      nowMs += deltaMs;
      const entries = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of entries) cb(nowMs);
    };
    const setDocHidden = (hidden: boolean): void => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    };

    try {
      // Case 1: Shichen modal + epilogue-fading + hidden tab defer the one-shot glide without losing it
      document.body.classList.add('epilogue-fading');
      setDocHidden(true);

      const atelier = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      atelier.ensureEpiloguePreloaded();
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
      await Promise.resolve();
      stepRaf(16);
      expect(atelier.getState().atlasTotal).toBe(34);

      const stage = document.getElementById('wcatStage')!;
      const stageObs = observed.find((entry) => entry.target === stage);
      expect(stageObs).toBeDefined();
      const thresholdVal = Array.isArray(stageObs!.options?.threshold)
        ? Math.max(...stageObs!.options.threshold)
        : (stageObs!.options?.threshold ?? 0);
      expect(thresholdVal).toBeGreaterThanOrEqual(0.65);

      const firstCard = document.querySelector<HTMLElement>('#wcatRow .wcat-card[data-idx="0"]')!;
      const initialTransform = firstCard.style.transform;

      // Open Shichen modal over epilogue, then report stage intersecting
      atelier.openShichenModal();
      stageObs!.cb(
        [
          {
            isIntersecting: true,
            intersectionRatio: 0.85,
            target: stage,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );

      // Must NOT move while occluded by modal, epilogue-fading, and hidden tab
      await vi.advanceTimersByTimeAsync(800);
      for (let i = 0; i < 20; i++) stepRaf(32);
      expect(firstCard.style.transform).toBe(initialTransform);

      // Unhide tab and end epilogue-fading, but keep Shichen modal open -> still blocked
      setDocHidden(false);
      document.dispatchEvent(new Event('visibilitychange'));
      document.body.classList.remove('epilogue-fading');
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(800);
      for (let i = 0; i < 20; i++) stepRaf(32);
      expect(firstCard.style.transform).toBe(initialTransform);

      // Close Shichen modal -> deferred entrance glide now fires once!
      atelier.closeShichenModal();
      await vi.advanceTimersByTimeAsync(400);
      let sawMoved = false;
      for (let i = 0; i < 24; i++) {
        stepRaf(40);
        if (firstCard.style.transform !== initialTransform) sawMoved = true;
      }
      expect(sawMoved).toBe(true);
      expect(atelier.getState().activeAtlasIdx).toBe(0);

      // Finish the one-shot glide completely (returns to card 0 and stops)
      await vi.advanceTimersByTimeAsync(1500);
      for (let i = 0; i < 45; i++) stepRaf(40);
      expect(firstCard.style.transform).toBe(initialTransform);
      expect(atelier.getState().activeAtlasIdx).toBe(0);

      // Confirm ZERO slow continuous cruise over the next 10 seconds
      const settledRafCount = rafQueue.size;
      expect(settledRafCount).toBe(0);
      await vi.advanceTimersByTimeAsync(10000);
      expect(rafQueue.size).toBe(0);
      expect(firstCard.style.transform).toBe(initialTransform);

      atelier.dispose();

      // Case 2: prefers-reduced-motion never runs entrance glide
      observed.length = 0;
      reducedMotion = true;
      createEpilogueDomFixture();
      const atelierReduced = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      atelierReduced.ensureEpiloguePreloaded();
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
      await Promise.resolve();
      stepRaf(16);
      const reducedStage = document.getElementById('wcatStage')!;
      expect(observed.find((entry) => entry.target === reducedStage)).toBeUndefined();
      atelierReduced.dispose();
    } finally {
      if (origHiddenDesc) Object.defineProperty(document, 'hidden', origHiddenDesc);
      else Reflect.deleteProperty(document, 'hidden');
      globalThis.IntersectionObserver = origIO;
      vi.useRealTimers();
      restoreImage();
    }
  });

  it('immediately freezes entrance glide on pointerdown/click anywhere in #epiAtlasSection with zero forward drift or resume', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();
    const origIO = globalThis.IntersectionObserver;

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    const observed: Array<{ target: Element; cb: IntersectionObserverCallback }> = [];
    class MockIO {
      private cb: IntersectionObserverCallback;
      constructor(cb: IntersectionObserverCallback) {
        this.cb = cb;
      }
      observe(target: Element): void {
        observed.push({ target, cb: this.cb });
      }
      disconnect(): void {}
      unobserve(): void {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
      root = null;
      rootMargin = '';
      thresholds = [];
    }
    globalThis.IntersectionObserver = MockIO as unknown as typeof IntersectionObserver;

    vi.useFakeTimers();
    let nowMs = 2000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const rafQueue = new Map<number, FrameRequestCallback>();
    let rafSeq = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      const id = ++rafSeq;
      rafQueue.set(id, cb);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      rafQueue.delete(id);
    });
    const stepRaf = (deltaMs: number): void => {
      nowMs += deltaMs;
      const entries = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of entries) cb(nowMs);
    };
    const mkPointer = (type: string, pointerId: number, clientX: number): Event => {
      const ev = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, button: 0 });
      Object.defineProperty(ev, 'pointerId', { value: pointerId });
      Object.defineProperty(ev, 'isPrimary', { value: true });
      return ev;
    };

    try {
      // Subtest A: pointerdown on #wcatStage mid-glide immediately freezes forward drift
      const atelierA = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      atelierA.ensureEpiloguePreloaded();
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
      await Promise.resolve();
      stepRaf(16);

      const stageA = document.getElementById('wcatStage')!;
      const obsA = observed.find((entry) => entry.target === stageA)!;
      const card0A = document.querySelector<HTMLElement>('#wcatRow .wcat-card[data-idx="0"]')!;
      const restTxA = card0A.style.transform;

      obsA.cb(
        [
          {
            isIntersecting: true,
            intersectionRatio: 0.9,
            target: stageA,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );
      await vi.advanceTimersByTimeAsync(350);
      for (let i = 0; i < 6; i++) stepRaf(32);
      const midGlideTx = card0A.style.transform;
      expect(midGlideTx).not.toBe(restTxA);

      // Press down on stage without releasing yet -> must freeze immediately (zero further forward drift!)
      stageA.dispatchEvent(mkPointer('pointerdown', 1, 500));
      for (let i = 0; i < 8; i++) stepRaf(32);
      expect(card0A.style.transform).toBe(midGlideTx);

      // Release click without drag -> cleanly settles to slide 0 and stops forever
      window.dispatchEvent(mkPointer('pointerup', 1, 500));
      for (let i = 0; i < 40; i++) stepRaf(32);
      expect(card0A.style.transform).toBe(restTxA);
      await vi.advanceTimersByTimeAsync(5000);
      expect(rafQueue.size).toBe(0);
      atelierA.dispose();

      // Subtest B: clicking HUD / title inside #epiAtlasSection cancels in-flight glide immediately
      observed.length = 0;
      createEpilogueDomFixture();
      const atelierB = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      atelierB.ensureEpiloguePreloaded();
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
      await Promise.resolve();
      stepRaf(16);

      const stageB = document.getElementById('wcatStage')!;
      const titleB = document.getElementById('wcatTitle')!;
      const obsB = observed.find((entry) => entry.target === stageB)!;
      const card0B = document.querySelector<HTMLElement>('#wcatRow .wcat-card[data-idx="0"]')!;
      const restTxB = card0B.style.transform;

      obsB.cb(
        [
          {
            isIntersecting: true,
            intersectionRatio: 0.9,
            target: stageB,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );
      await vi.advanceTimersByTimeAsync(350);
      for (let i = 0; i < 6; i++) stepRaf(32);
      expect(card0B.style.transform).not.toBe(restTxB);

      // Click on gallery HUD title -> immediately cancels autoplay and settles smoothly back to slide 0
      titleB.dispatchEvent(mkPointer('pointerdown', 2, 200));
      for (let i = 0; i < 40; i++) stepRaf(32);
      expect(card0B.style.transform).toBe(restTxB);
      await vi.advanceTimersByTimeAsync(5000);
      expect(rafQueue.size).toBe(0);
      atelierB.dispose();

      // Subtest C: a 3-second main-thread stall (e.g. 3D Vitrine WebGL init) must NOT skip the entrance glide
      observed.length = 0;
      createEpilogueDomFixture();
      const atelierC = mountEpilogueAtelier({ audio: createStubAudio(), fetchFn });
      atelierC.ensureEpiloguePreloaded();
      await vi.advanceTimersByTimeAsync(0);
      await Promise.resolve();
      await Promise.resolve();
      stepRaf(16);

      const stageC = document.getElementById('wcatStage')!;
      const obsC = observed.find((entry) => entry.target === stageC)!;
      const card0C = document.querySelector<HTMLElement>('#wcatRow .wcat-card[data-idx="0"]')!;
      const restTxC = card0C.style.transform;

      obsC.cb(
        [
          {
            isIntersecting: true,
            intersectionRatio: 0.9,
            target: stageC,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );
      await vi.advanceTimersByTimeAsync(350);
      stepRaf(16); // frame 0 establishes start
      stepRaf(3200); // simulate 3.2s WebGL/PMREM stall right after glide begins
      let sawPostStallMove = false;
      for (let i = 0; i < 20; i++) {
        stepRaf(40);
        if (card0C.style.transform !== restTxC) sawPostStallMove = true;
      }
      expect(sawPostStallMove).toBe(true);
      // Finish glide cleanly to rest and stop RAF
      for (let i = 0; i < 40; i++) stepRaf(40);
      expect(card0C.style.transform).toBe(restTxC);
      expect(rafQueue.size).toBe(0);
      atelierC.dispose();
    } finally {
      globalThis.IntersectionObserver = origIO;
      vi.useRealTimers();
      restoreImage();
    }
  });

  it('notifies onModalClosed with fromSealBloom flag and suppresses it during scrollToEpilogue', () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();
    const audio = createStubAudio();
    const onModalClosed = vi.fn();

    try {
      vi.useFakeTimers();
      const atelier = mountEpilogueAtelier({
        audio,
        fetchFn,
        onModalClosed,
      });

      const closeBtn = document.getElementById('shichenCloseBtn')!;

      // 1. Opened from summit quick button (fromSealBloom: true, not in Epilogue) -> shows "ESC · 收笺入终章" & notifies fromSealBloom: true
      atelier.setSummitTriggerVisible(true);
      document.getElementById('shichenQuickBtn')!.click();
      vi.advanceTimersByTime(220);
      expect(atelier.getState().modalOpen).toBe(true);
      expect(closeBtn.textContent).toBe('ESC · 收笺入终章');
      expect(closeBtn.classList.contains('to-epilogue')).toBe(true);
      expect(closeBtn.getAttribute('aria-label')).toContain('收笺入终章');
      closeBtn.click();
      expect(atelier.getState().modalOpen).toBe(false);
      expect(onModalClosed).toHaveBeenCalledTimes(1);
      expect(onModalClosed).toHaveBeenLastCalledWith({ fromSealBloom: true });

      // 2. Opened from inside Epilogue (#epiOpenShichenBtn) -> shows "ESC · 关闭" & notifies fromSealBloom: false
      document.body.classList.add('in-epilogue');
      document.getElementById('epiOpenShichenBtn')!.click();
      expect(atelier.getState().modalOpen).toBe(true);
      expect(closeBtn.textContent).toBe('ESC · 关闭');
      expect(closeBtn.classList.contains('to-epilogue')).toBe(false);
      expect(closeBtn.getAttribute('aria-label')).toBe('关闭时辰笺');
      document.getElementById('shichenBackdrop')!.click();
      expect(atelier.getState().modalOpen).toBe(false);
      expect(onModalClosed).toHaveBeenCalledTimes(2);
      expect(onModalClosed).toHaveBeenLastCalledWith({ fromSealBloom: false });

      // 3. Even if fromSealBloom is true while already in Epilogue, close button stays "ESC · 关闭"
      atelier.openShichenModal({ fromSealBloom: true });
      expect(closeBtn.textContent).toBe('ESC · 关闭');
      expect(closeBtn.classList.contains('to-epilogue')).toBe(false);
      atelier.scrollToEpilogue();
      expect(atelier.getState().modalOpen).toBe(false);
      expect(onModalClosed).toHaveBeenCalledTimes(2);

      // 4. Dedicated #shichenCloseLabel span (real index.html markup) toggles cleanly without losing .kbd-hint
      document.body.classList.remove('in-epilogue');
      closeBtn.innerHTML =
        '<span class="kbd-hint" aria-hidden="true">ESC · </span><span id="shichenCloseLabel">关闭</span>';
      const atelierWithLabel = mountEpilogueAtelier({ audio, fetchFn });
      atelierWithLabel.openShichenModal({ fromSealBloom: true });
      expect(document.getElementById('shichenCloseLabel')!.textContent).toBe('收笺入终章');
      expect(closeBtn.querySelector('.kbd-hint')?.textContent).toBe('ESC · ');
      document.body.classList.add('in-epilogue');
      atelierWithLabel.openShichenModal({ fromSealBloom: false });
      expect(document.getElementById('shichenCloseLabel')!.textContent).toBe('关闭');
      atelierWithLabel.dispose();

      atelier.dispose();
    } finally {
      vi.useRealTimers();
      restoreImage();
    }
  });

  it('paints both faces on open, defers hidden back-canvas updates until flip, and resizes atlas cards in-place', async () => {
    createEpilogueDomFixture();
    stubCanvas2D();
    const restoreImage = installReadyImageStub();
    const { fetchFn } = createRealDataFetchSpy();
    const audio = createStubAudio();

    try {
      vi.useFakeTimers();
      const frontCanvas = document.getElementById('shichenFrontCanvas') as HTMLCanvasElement;
      const backCanvas = document.getElementById('shichenBackCanvas') as HTMLCanvasElement;
      const getCtxSpy = HTMLCanvasElement.prototype.getContext as unknown as ReturnType<
        typeof vi.spyOn
      >;
      getCtxSpy.mockClear();

      const atelier = mountEpilogueAtelier({ audio, fetchFn });
      atelier.openShichenModal();

      // Both faces are rendered on initial open so dual-sided canvas previews are immediately ready.
      const frontCallsInitial = getCtxSpy.mock.instances.filter((c) => c === frontCanvas).length;
      const backCallsInitial = getCtxSpy.mock.instances.filter((c) => c === backCanvas).length;
      expect(frontCallsInitial).toBeGreaterThanOrEqual(1);
      expect(backCallsInitial).toBeGreaterThanOrEqual(1);

      // Subsequent updates (e.g. cycling seal char while viewing front) defer back-canvas repaint
      document.getElementById('shichenSealBtn')!.click();
      const frontCallsAfterSeal = getCtxSpy.mock.instances.filter((c) => c === frontCanvas).length;
      const backCallsAfterSeal = getCtxSpy.mock.instances.filter((c) => c === backCanvas).length;
      expect(frontCallsAfterSeal).toBeGreaterThan(frontCallsInitial);
      expect(backCallsAfterSeal).toBe(backCallsInitial);

      // Flipping to the back face lazily flushes the deferred back-canvas repaint
      document.getElementById('shichenFlipBtn')!.click();
      const backCallsAfterFlip = getCtxSpy.mock.instances.filter((c) => c === backCanvas).length;
      expect(backCallsAfterFlip).toBeGreaterThan(backCallsAfterSeal);
      atelier.closeShichenModal();

      // Load atlas gallery and verify window resize preserves existing .wcat-card nodes in-place
      atelier.ensureEpiloguePreloaded();
      await vi.advanceTimersByTimeAsync(20);
      const initialCard = document.querySelector<HTMLElement>('.wcat-card[data-idx="0"]');
      expect(initialCard).not.toBeNull();

      window.dispatchEvent(new Event('resize'));
      await vi.advanceTimersByTimeAsync(220);
      const afterResizeCard = document.querySelector<HTMLElement>('.wcat-card[data-idx="0"]');
      expect(afterResizeCard).toBe(initialCard);

      atelier.dispose();
    } finally {
      vi.useRealTimers();
      restoreImage();
    }
  });
});
