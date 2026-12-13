#!/usr/bin/env node
/**
 * TDD & Structural Verification Suite for 《青云问道 · 武当》 Modularization.
 * Usage: node scripts/test_modular_structure.mjs --phase=css|data-mat|water-env|arch-win|full|cf
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const phaseArg = process.argv.find((a) => a.startsWith('--phase=')) || '--phase=full';
const phase = phaseArg.split('=')[1];

function readLines(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n');
}

function checkSyntax(rel) {
  execFileSync(process.execPath, ['--check', path.join(ROOT, rel)], { stdio: 'pipe' });
}

function walkJsFiles(relDir) {
  const out = [];
  const walk = (dir) => {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) return;
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      const childRel = path.posix.join(dir, ent.name);
      if (ent.isDirectory()) walk(childRel);
      else if (ent.name.endsWith('.js')) out.push(childRel);
    }
  };
  walk(relDir);
  return out.sort();
}

function parseRelativeImports(rel) {
  const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const out = [];
  const rx = /(?:from\s+|import\s*\(\s*)['"](\.[^'"]+)['"]/g;
  let m;
  while ((m = rx.exec(txt)) !== null) {
    out.push(m[1].split('?')[0]);
  }
  return out;
}

function assertAcyclic(startRels) {
  const visiting = new Set();
  const visited = new Set();
  function dfs(rel) {
    if (visiting.has(rel)) throw new Error(`Circular ESM import detected at ${rel}`);
    if (visited.has(rel)) return;
    visiting.add(rel);
    const dir = path.dirname(rel);
    for (const spec of parseRelativeImports(rel)) {
      const target = path.posix.normalize(path.posix.join(dir, spec));
      assert.ok(fs.existsSync(path.join(ROOT, target)), `Missing imported module: ${target} (from ${rel})`);
      if (rel.startsWith('web/js/opening/')) {
        assert.notEqual(target, 'web/js/v7-opening.js', `Forbidden reverse import to v7-opening.js from ${rel}`);
      }
      dfs(target);
    }
    visiting.delete(rel);
    visited.add(rel);
  }
  for (const r of startRels) dfs(r);
}

async function testCssPhase() {
  const htmlRel = 'web/v7-opening.html';
  const htmlLines = readLines(htmlRel);
  const htmlTxt = htmlLines.join('\n');
  assert.ok(htmlLines.length <= 500, `Expected v7-opening.html <= 500 lines, got ${htmlLines.length}`);
  assert.ok(!htmlTxt.includes('<style>'), 'v7-opening.html must not contain giant inline <style> block');

  const expectedCss = [
    '/css/base-hud.css',
    '/css/inspect-stage.css',
    '/css/epilogue-shichen.css',
    '/css/figurine-shop.css',
    '/css/prologue.css',
    '/css/summit-recall.css'
  ];
  let lastIdx = -1;
  for (const href of expectedCss) {
    const idx = htmlTxt.indexOf(`href="${href}`);
    assert.ok(idx > lastIdx, `Expected <link> for ${href} in exact cascade order`);
    lastIdx = idx;
    const diskRel = path.join('public', href.slice(1));
    assert.ok(fs.existsSync(path.join(ROOT, diskRel)), `Missing ${diskRel}`);
    assert.ok(!fs.lstatSync(path.join(ROOT, diskRel)).isSymbolicLink(), `${diskRel} should be a regular file`);
    assert.ok(fs.statSync(path.join(ROOT, diskRel)).size > 2000, `${diskRel} unexpectedly small`);
  }

  const cssDirPath = path.join(ROOT, 'public', 'css');
  const lst = fs.lstatSync(cssDirPath);
  assert.ok(lst.isDirectory() && !lst.isSymbolicLink(), 'public/css must be a real directory');

  // Verify dev_server.mjs serves /css/*.css with HTTP 200 and text/css
  checkSyntax('scripts/dev_server.mjs');
  const port = 41790 + Math.floor(Math.random() * 500);
  const srv = spawn(process.execPath, [path.join(ROOT, 'scripts/dev_server.mjs'), String(port)], {
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    await new Promise((resolve, reject) => {
      srv.stdout.on('data', (d) => { if (d.toString().includes('serving at')) resolve(); });
      srv.on('exit', (c) => reject(new Error(`dev_server exited ${c}`)));
      setTimeout(() => reject(new Error('dev_server start timeout')), 5000);
    });
    for (const href of expectedCss) {
      const res = await fetch(`http://127.0.0.1:${port}${href}`);
      assert.equal(res.status, 200, `dev_server ${href} status != 200`);
      assert.ok((res.headers.get('content-type') || '').includes('text/css'), `dev_server ${href} wrong content-type`);
    }
    const badRes = await fetch(`http://127.0.0.1:${port}/%E0%A4%A`);
    assert.equal(badRes.status, 400, 'dev_server malformed percent-encoding must return 400');
    const afterBadRes = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(afterBadRes.status, 200, 'dev_server must stay healthy after malformed URI');
  } finally {
    srv.kill('SIGKILL');
  }
  console.log('[PASS] css phase');
}

async function testDataMatPhase() {
  const dataRel = 'web/js/opening/scene-data.js';
  const matRel = 'web/js/opening/materials.js';
  assert.ok(fs.existsSync(path.join(ROOT, dataRel)), `Missing ${dataRel}`);
  assert.ok(fs.existsSync(path.join(ROOT, matRel)), `Missing ${matRel}`);
  checkSyntax(dataRel);
  checkSyntax(matRel);
  checkSyntax('web/js/v7-opening.js');

  const dataMod = await import(pathToFileURL(path.join(ROOT, dataRel)).href);
  assert.equal(dataMod.WINDOWS.length, 7, 'WINDOWS must have 7 corridor entries (Act 1 & Act 3)');
  assert.equal(dataMod.ZIXIAO_HOTSPOTS.length, 3, 'ZIXIAO_HOTSPOTS must have 3 Act 2 on-hall architectural hotspots');
  assert.equal(dataMod.STAGES[0].maxP, 0.085, 'STAGES[0].maxP must remain 0.085');
  assert.equal(dataMod.redWallInnerX(0), dataMod.redWallCenterX(0) - 0.33, 'redWallInnerX offset mismatch');
  assert.equal(dataMod.TAIJI_MASTER_INFO.id, 'taiji_master', 'TAIJI_MASTER_INFO.id must be distinct from taiji_cloud');
  assert.equal(dataMod.TAIJI_MASTER_INFO.motifId, 'taizipo_redwall', 'TAIJI_MASTER_INFO must map to Act 1 taizipo_redwall');
  assert.notEqual(dataMod.TAIJI_MASTER_INFO.id, dataMod.TAIJI_CLOUD_INFO.id, 'TAIJI_MASTER_INFO and TAIJI_CLOUD_INFO IDs must not collide');

  const mockThree = {
    MathUtils: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), lerp: (a, b, t) => a + (b - a) * t },
    Vector3: class { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } }
  };
  assert.equal(dataMod.sampleRoute(0, mockThree).alt, 180, 'sampleRoute(0) alt must be 180');
  assert.equal(dataMod.sampleRoute(0.88, mockThree).alt, 1612, 'sampleRoute(0.88) alt must be 1612');

  const matTxt = fs.readFileSync(path.join(ROOT, matRel), 'utf8');
  assert.ok(matTxt.includes('export function createOpeningMaterials'), 'materials.js must export createOpeningMaterials');
  assert.ok(readLines(dataRel).length <= 950, `${dataRel} exceeds 950 lines`);
  assert.ok(readLines(matRel).length <= 950, `${matRel} exceeds 950 lines`);
  assertAcyclic(['web/js/v7-opening.js']);
  console.log('[PASS] data-mat phase');
}

async function testWaterEnvPhase() {
  for (const [rel, exp] of [
    ['web/js/opening/ancient-water-mirror.js', 'export function createAncientWaterMirrorController'],
    ['web/js/opening/mirror-water.js', 'export function createMirrorWaterSystem'],
    ['web/js/opening/environment.js', 'export function buildMountainEnvironment']
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing ${rel}`);
    checkSyntax(rel);
    assert.ok(fs.readFileSync(path.join(ROOT, rel), 'utf8').includes(exp), `${rel} missing ${exp}`);
    assert.ok(readLines(rel).length <= 950, `${rel} exceeds 950 lines (${readLines(rel).length})`);
  }
  checkSyntax('web/js/v7-opening.js');
  assertAcyclic(['web/js/v7-opening.js']);
  console.log('[PASS] water-env phase');
}

async function testArchWinPhase() {
  for (const [rel, exp] of [
    ['web/js/opening/terrace-architecture.js', 'export function buildTerrace12Architecture'],
    ['web/js/opening/zixiao-craft.js', 'export function buildMingBronzeCenser'],
    ['web/js/opening/zixiao-vestibule.js', 'export function buildZixiaoPalaceVestibule'],
    ['web/js/opening/zixiao-diorama.js', 'export function buildZixiaoRoyalPlaza'],
    ['web/js/opening/windows-and-beams.js', 'export function buildWindowsAndBeams']
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing ${rel}`);
    checkSyntax(rel);
    assert.ok(fs.readFileSync(path.join(ROOT, rel), 'utf8').includes(exp), `${rel} missing ${exp}`);
    assert.ok(readLines(rel).length <= 950, `${rel} exceeds 950 lines (${readLines(rel).length})`);
  }
  checkSyntax('web/js/v7-opening.js');
  assertAcyclic(['web/js/v7-opening.js']);
  console.log('[PASS] arch-win phase');
}

async function testFullPhase() {
  await testCssPhase();
  await testDataMatPhase();
  await testWaterEnvPhase();
  await testArchWinPhase();

  for (const [rel, exp] of [
    ['web/js/opening/cloud-ip-apparitions.js', 'export function buildCloudIpApparitions'],
    ['web/js/opening/gltf-loader.js', 'export function createWudangGltfLoader'],
    ['web/js/opening/adaptive-quality.js', 'export function createAdaptiveQualityController'],
    ['web/js/opening/bagua-cursor.js', 'export function createBaguaCursorController'],
    ['web/js/opening/staged-preloader.js', 'export function createStagedPreloader'],
    ['web/js/opening/hud-and-inspect.js', 'export function createOpeningHudAndInspect'],
    ['web/js/opening/scroll-and-portal.js', 'export function createScrollAndPortalController']
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing ${rel}`);
    checkSyntax(rel);
    assert.ok(fs.readFileSync(path.join(ROOT, rel), 'utf8').includes(exp), `${rel} missing ${exp}`);
    assert.ok(readLines(rel).length <= 950, `${rel} exceeds 950 lines (${readLines(rel).length})`);
  }

  const openingLines = readLines('web/js/v7-opening.js').length;
  assert.ok(openingLines <= 950, `v7-opening.js must be <= 950 lines, got ${openingLines}`);

  const allJsFiles = walkJsFiles('web/js');
  // Global anti-monolith gate + syntax + GLSL ES UB smoothstep + consistent ?v= query strings across ALL web/js/**/*.js
  const importQsByTarget = new Map();
  let maxJsLines = 0;
  let maxJsFile = '';
  for (const rel of allJsFiles) {
    checkSyntax(rel);
    const abs = path.join(ROOT, rel);
    const txt = fs.readFileSync(abs, 'utf8');
    const lineCount = txt.split('\n').length;
    if (lineCount > maxJsLines) { maxJsLines = lineCount; maxJsFile = rel; }
    assert.ok(lineCount <= 950, `Anti-monolith gate failed: ${rel} has ${lineCount} lines (max 950)`);
    assert.ok(!txt.includes('时辰帖'), `Legacy term "时辰帖" found in ${rel}`);
    txt.split('\n').forEach((ln, idx) => {
      if (ln.includes('MathUtils.smoothstep') || ln.includes('function smoothstep')) return;
      const rx = /smoothstep\(\s*([^,]+),\s*([^,]+),/g;
      let m;
      while ((m = rx.exec(ln)) !== null) {
        const a = m[1].trim(), b = m[2].trim();
        const na = Number(a), nb = Number(b);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) {
          assert.ok(na < nb, `Inverted GLSL smoothstep at ${rel}:${idx + 1}: ${ln.trim()}`);
        }
        const ma = a.match(/^([a-zA-Z_]\w*)\s*([+-])\s*([\d.]+)$/);
        const mb = b.match(/^([a-zA-Z_]\w*)\s*([+-])\s*([\d.]+)$/);
        if (ma && mb && ma[1] === mb[1]) {
          const va = (ma[2] === '-' ? -1 : 1) * Number(ma[3]);
          const vb = (mb[2] === '-' ? -1 : 1) * Number(mb[3]);
          assert.ok(va < vb, `Inverted GLSL smoothstep at ${rel}:${idx + 1}: ${ln.trim()}`);
        }
      }
    });
    const impRx = /(?:from\s+|import\s*\(\s*)['"](\.[^'"]+)['"]/g;
    let im;
    while ((im = impRx.exec(txt)) !== null) {
      const [relSpec, qs = ''] = im[1].split('?');
      const target = path.relative(ROOT, path.resolve(path.dirname(abs), relSpec));
      if (!importQsByTarget.has(target)) importQsByTarget.set(target, new Set());
      importQsByTarget.get(target).add(qs);
    }
  }
  for (const [target, qsSet] of importQsByTarget.entries()) {
    assert.equal(qsSet.size, 1, `Mismatched ?v= query strings for ${target}: ${[...qsSet].join(', ')}`);
  }
  const htmlFull = fs.readFileSync(path.join(ROOT, 'web/v7-opening.html'), 'utf8');
  assert.ok(!htmlFull.includes('时辰帖'), 'Legacy term "时辰帖" found in web/v7-opening.html');
  assert.ok(htmlFull.includes('id="shichenQiStage"') && htmlFull.includes('id="shichenSealBloom"') && htmlFull.includes('id="wudangInkBleed"'), 'web/v7-opening.html must declare the 1.2s gather-qi stage and cinnabar ink-bleed seal bloom');
  const epiCss = fs.readFileSync(path.join(ROOT, 'public/css/epilogue-shichen.css'), 'utf8');
  assert.ok(epiCss.includes('.sh-qi-stage') && epiCss.includes('.sh-seal-chop') && epiCss.includes('.shichen-modal.from-seal'), 'epilogue-shichen.css must define gather-qi stage and cinnabar seal bloom styles');
  assert.ok(epiCss.includes('body.summit-trigger-visible .stage-caption') && epiCss.includes('body.shichen-open'), 'epilogue-shichen.css must guard Act 4 mobile caption collision & modal scroll lock');
  const insCss = fs.readFileSync(path.join(ROOT, 'public/css/inspect-stage.css'), 'utf8');
  assert.ok(insCss.includes('.is-ui-quiet') && insCss.includes('.is-ui-action') && insCss.includes('.is-idle') && insCss.includes('.is-touch-hidden'), 'inspect-stage.css must define dynamic Taiji-Bagua cursor quiet/action/idle/touch states');
  assert.ok(insCss.includes('.inspect-stage.open .inspect-right') && insCss.includes('.hover-pill.flip-left'), 'inspect-stage.css must make .inspect-right scrollable and support .hover-pill.flip-left');
  const baseHudCss = fs.readFileSync(path.join(ROOT, 'public/css/base-hud.css'), 'utf8');
  assert.ok(baseHudCss.includes('color-scheme: dark') && baseHudCss.includes('transform: scaleY(0)'), 'base-hud.css must declare color-scheme: dark and GPU-composited .alt-fill scaleY');
  assert.ok(baseHudCss.includes('transform: scaleX(0)') && baseHudCss.includes('transform-origin: left center'), 'base-hud.css .odo-fill must use GPU-composited scaleX transform');
  const sealRitualTxt = fs.readFileSync(path.join(ROOT, 'web/js/epilogue/seal-ritual.js'), 'utf8');
  assert.ok(!sealRitualTxt.includes('铜罄') && sealRitualTxt.includes('铜磬渐鸣'), 'seal-ritual.js must use authentic 铜磬 (not typo 铜罄)');
  const mistBlock = baseHudCss.slice(baseHudCss.indexOf('.entry-mist-veil {'), baseHudCss.indexOf('.portal-flash-veil {'));
  assert.ok(!mistBlock.includes('backdrop-filter'), 'base-hud.css .entry-mist-veil must not animate full-viewport backdrop-filter blur');
  assertAcyclic(allJsFiles);
  await testOpeningFactoriesRuntime();
  console.log(`[PASS] full phase (${allJsFiles.length} JS modules, max=${maxJsLines}L at ${maxJsFile}, v7-opening.js=${openingLines}L, v7-opening.html=${readLines('web/v7-opening.html').length}L)`);
}

let runtimeHooksRegistered = false;
async function testOpeningFactoriesRuntime() {
  const threeUrl = pathToFileURL(path.join(ROOT, 'public/vendor/three/three.module.min.js')).href;
  const jsmDir = path.join(ROOT, 'public/vendor/three/jsm');
  if (!runtimeHooksRegistered) {
    runtimeHooksRegistered = true;
    registerHooks({
      resolve(specifier, context, nextResolve) {
        if (specifier === 'three') return { url: threeUrl, shortCircuit: true };
        if (specifier === 'three/addons/loaders/GLTFLoader.js') {
          return { url: 'data:text/javascript;base64,' + Buffer.from(`
            import * as THREE from ${JSON.stringify(threeUrl)};
            export class GLTFLoader {
              setMeshoptDecoder(dec) { this.meshoptDecoder = dec; return this; }
              load(_url, onLoad) {
                const grp = new THREE.Group();
                for (const name of [
                  'Aged_Hardwood_Wedge', 'Aged_Nanmu_Timber', 'Vermilion_Dougong',
                  'Stone_Base', 'Beam_Tier1_0', 'Crown_Cap'
                ]) {
                  const m = new THREE.Mesh(
                    new THREE.BoxGeometry(0.4, 0.2, 0.4),
                    new THREE.MeshStandardMaterial({ name })
                  );
                  m.name = name;
                  grp.add(m);
                }
                if (typeof onLoad === 'function') onLoad({ scene: grp });
              }
            }
          `).toString('base64'), shortCircuit: true };
        }
        if (specifier.startsWith('three/addons/')) {
          const sub = specifier.slice('three/addons/'.length);
          return { url: pathToFileURL(path.join(jsmDir, sub)).href, shortCircuit: true };
        }
        // Strip ?v= query strings on local relative imports for Node ESM file loading
        if (specifier.startsWith('.') && specifier.includes('?')) {
          return nextResolve(specifier.split('?')[0], context);
        }
        return nextResolve(specifier, context);
      }
    });
  }

  // Minimal DOM + 2D Canvas shim for headless Node runtime smoke instantiation
  const makeClassList = () => {
    const s = new Set();
    return {
      add: (...a) => a.forEach((x) => s.add(x)),
      remove: (...a) => a.forEach((x) => s.delete(x)),
      toggle: (x, f) => (f === undefined ? (s.has(x) ? (s.delete(x), false) : (s.add(x), true)) : (f ? s.add(x) : s.delete(x), !!f)),
      contains: (x) => s.has(x)
    };
  };
  const makeCtx2D = (w = 512, h = 512) => {
    const grad = { addColorStop() {} };
    return {
      fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter',
      font: '', textAlign: 'center', textBaseline: 'middle', globalAlpha: 1,
      shadowColor: '', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
      clearRect() {}, translate() {}, save() {}, restore() {}, rotate() {}, scale() {},
      fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
      arc() {}, ellipse() {}, quadraticCurveTo() {}, bezierCurveTo() {}, fill() {}, stroke() {},
      setLineDash() {}, fillText() {}, strokeText() {}, drawImage() {},
      measureText: (txt) => ({ width: String(txt).length * 16 }),
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      createImageData: (iw, ih) => ({ width: iw, height: ih, data: new Uint8ClampedArray(iw * ih * 4) }),
      getImageData: (_x, _y, iw, ih) => ({ width: iw || w, height: ih || h, data: new Uint8ClampedArray((iw || w) * (ih || h) * 4) }),
      putImageData() {}
    };
  };
  const makeEl = (tag = 'div') => ({
    tagName: tag.toUpperCase(),
    width: 512, height: 512, offsetHeight: 9000, offsetTop: 9000, offsetWidth: 1440,
    style: { setProperty() {} },
    dataset: { p: '0.5' },
    classList: makeClassList(),
    textContent: '', innerHTML: '',
    addEventListener() {}, removeEventListener() {}, appendChild() {},
    setAttribute() {}, getAttribute: () => null, closest: () => null,
    getContext: () => makeCtx2D(512, 512)
  });

  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevRaf = globalThis.requestAnimationFrame;
  const scheduledTimeouts = [];
  const prevSetTimeout = globalThis.setTimeout;
  const prevClearTimeout = globalThis.clearTimeout;
  const docListeners = new Map();
  const winListeners = new Map();
  const addL = (map, evt, fn) => { if (!map.has(evt)) map.set(evt, new Set()); map.get(evt).add(fn); };
  const remL = (map, evt, fn) => { map.get(evt)?.delete(fn); };
  globalThis.document = {
    body: makeEl('body'),
    hidden: false,
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: () => makeEl('div'),
    querySelectorAll: () => [makeEl('button')],
    addEventListener: (evt, fn) => addL(docListeners, evt, fn),
    removeEventListener: (evt, fn) => remL(docListeners, evt, fn)
  };
  globalThis.window = {
    innerWidth: 1440, innerHeight: 900, scrollY: 0, pageYOffset: 0,
    matchMedia: () => ({ matches: false }),
    addEventListener: (evt, fn) => addL(winListeners, evt, fn),
    removeEventListener: (evt, fn) => remL(winListeners, evt, fn),
    scrollTo() {}
  };
  globalThis.requestAnimationFrame = () => 0;
  globalThis.setTimeout = (fn, ms) => {
    const rec = { fn, ms, cleared: false };
    scheduledTimeouts.push(rec);
    return scheduledTimeouts.length;
  };
  globalThis.clearTimeout = (id) => {
    const rec = scheduledTimeouts[Number(id) - 1];
    if (rec) rec.cleared = true;
  };

  try {
    const THREE = await import('three');
    const { createOpeningMaterials } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/materials.js')).href);
    const { createMirrorWaterSystem } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/mirror-water.js')).href);
    const { buildTerrace12Architecture } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/terrace-architecture.js')).href);
    const { buildZixiaoRoyalPlaza } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/zixiao-diorama.js')).href);
    const { buildMountainEnvironment } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/environment.js')).href);
    const { buildWindowsAndBeams } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/windows-and-beams.js')).href);
    const { buildCloudIpApparitions } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/cloud-ip-apparitions.js')).href);
    const { createOpeningHudAndInspect } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/hud-and-inspect.js')).href);
    const { createScrollAndPortalController } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/scroll-and-portal.js')).href);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44.5, 16 / 9, 0.15, 420);
    const fogAct1 = new THREE.Color(0xc2d5e4);
    const loadTex = () => new THREE.Texture();
    const loadMgr = new THREE.LoadingManager();
    const raycaster = new THREE.Raycaster();
    const state = {
      entered: true, targetP: 0.15, currentP: 0.15, prevP: 0.15, inspecting: null,
      beamsExploded: true, beamsExplodeVal: 0, portalZooming: false, portalProgress: 0,
      interludeActive: false, glPaused: false, epiloguePaused: false, inEpilogue: false,
      preferredSound: true, revealed3DForRun: true, audioOn: false, hoveredObj: null,
      bgVisible: false, lastKnownAlt: 600, wheelExitGuard: 0, simTime: 1.5,
      dwellByWindow: Object.create(null), dwellByStage: Object.create(null),
      unlockedWonders: [],
      mouseNdc: new THREE.Vector2(0, 0), mouseSmooth: new THREE.Vector2(0, 0),
      cursorWorld: new THREE.Vector3(0, 0, -10),
      camCurPos: new THREE.Vector3(0, 1.42, 5.4), camCurLook: new THREE.Vector3(0, 1.72, -26)
    };

    const materials = createOpeningMaterials({ scene, loadTex, fogAct1, maxAniso: 4, isMobile: false });
    assert.ok(materials.taijiArrayTex, 'materials must return taijiArrayTex');
    assert.ok(materials.cloudSeaRealTex, 'materials must return cloudSeaRealTex');
    assert.equal(materials.artifactSpot.isSpotLight, true, 'artifactSpot must use single-frustum SpotLight (not 6-face PointLight)');

    let envSystem = null;
    const mirrorWater = createMirrorWaterSystem({
      scene, loadTex, isMobile: false, fogAct1, curDpr: 1, taijiArrayTex: materials.taijiArrayTex, state,
      getFloatingLeaves: () => (envSystem ? envSystem.floatingLeaves : []),
      playWaterDropChime: () => {}
    });
    const archSystem = buildTerrace12Architecture({ scene, fogAct1, materials });
    assert.ok(archSystem.archPortalMat?.uniforms?.uTaijiPhase, 'archPortalMat must expose uTaijiPhase uniform');
    assert.equal(typeof mirrorWater.dispose, 'function', 'mirrorWater must expose dispose()');
    assert.equal(typeof mirrorWater.setVogelTaps, 'function', 'mirrorWater must expose setVogelTaps()');
    assert.equal(typeof mirrorWater.setReflectionResolution, 'function', 'mirrorWater must expose setReflectionResolution()');
    // Regression: strict single-Reflector handoff at every bridge/archway transition (prevents dual 1024^2 MSAA Reflector drops at ALT 738M!)
    for (const testZ of [-10, -55, -59.6, -64.0, -66.2, -76.0, -96.0, -99.0, -140.0, -166.0, -172.0, -206.0]) {
      mirrorWater.setActiveTerrace(mirrorWater.getActiveTerraceIdx(testZ), testZ);
      const activeCount = mirrorWater.mirrorTerraces.filter((m) => m.refl.visible).length;
      assert.equal(activeCount, 1, `Exactly 1 Reflector must be active at camZ=${testZ}, got ${activeCount}`);
    }
    mirrorWater.setActiveTerrace(1, 5.4);
    mirrorWater.setVogelTaps(5);
    mirrorWater.setVogelTaps(8);
    mirrorWater.setReflectionResolution(768);
    mirrorWater.setReflectionResolution(1024);
    // Regression (Round 3 P0-1): Per-frame setActiveTerrace() calls between pointerdown and pointerup must NEVER wipe in-flight clicks/taps/pinches!
    const p0Canvas = makeEl('canvas');
    mirrorWater.ancientMirror.bindPointerGuards(p0Canvas);
    const emitW0 = (evt, ev) => { for (const fn of [...(winListeners.get(evt) || [])]) fn(ev); };
    emitW0('pointerdown', { pointerId: 50, button: 0, isPrimary: true, clientX: 200, clientY: 200, pointerType: 'mouse', target: p0Canvas });
    for (let f = 0; f < 5; f++) mirrorWater.setActiveTerrace(1, 5.4);
    assert.equal(mirrorWater.ancientMirror.consumeValidTap({ pointerId: 50, button: 0, clientX: 201, clientY: 201, pointerType: 'mouse', target: p0Canvas }, p0Canvas).valid, true, 'Multi-frame held mouse click on Terrace 1 must remain valid');
    mirrorWater.setActiveTerrace(2, -76.0);
    emitW0('pointerdown', { pointerId: 51, isPrimary: true, clientX: 220, clientY: 220, pointerType: 'touch', target: p0Canvas });
    for (let f = 0; f < 5; f++) mirrorWater.setActiveTerrace(2, -76.0);
    assert.equal(mirrorWater.ancientMirror.consumeValidTap({ pointerId: 51, clientX: 220, clientY: 221, pointerType: 'touch', target: p0Canvas }, p0Canvas).valid, true, 'Multi-frame held touch tap on Terrace 2 must remain valid');
    mirrorWater.setActiveTerrace(1, -12.0);
    emitW0('pointerdown', { pointerId: 52, isPrimary: true, clientX: 100, clientY: 100, pointerType: 'touch', target: p0Canvas });
    mirrorWater.setActiveTerrace(1, -12.0);
    emitW0('pointerdown', { pointerId: 53, isPrimary: false, clientX: 160, clientY: 160, pointerType: 'touch', target: p0Canvas });
    mirrorWater.setActiveTerrace(1, -12.0);
    assert.equal(mirrorWater.ancientMirror.consumeValidTap({ pointerId: 52, clientX: 100, clientY: 100, pointerType: 'touch', target: p0Canvas }, p0Canvas).valid, false, 'Multi-frame pinch finger 1 must remain cancelled');
    assert.equal(mirrorWater.ancientMirror.consumeValidTap({ pointerId: 53, clientX: 160, clientY: 160, pointerType: 'touch', target: p0Canvas }, p0Canvas).valid, false, 'Multi-frame pinch finger 2 must remain cancelled');
    mirrorWater.setActiveTerrace(1, 5.4);
    // Regression (Issue #33): Ancient Water Mirror strictly scoped to Terrace 1 only + non-stacking / degradation invariants
    assert.ok(mirrorWater.mirrorTerrace1.refl.material.uniforms.uAncientMap, 'Terrace 1 mirror must declare uAncientMap');
    assert.equal(mirrorWater.mirrorTerrace1.refl.material.uniforms.uAncientReady.value, 0, 'Terrace 1 ancient map must stay 0 before on-demand load');
    assert.equal(mirrorWater.mirrorTerrace1.refl.material.uniforms.uMotion.value, 1, 'Standard motion mode must keep uMotion=1');
    const rmMirrorWater = createMirrorWaterSystem({
      scene: new THREE.Scene(), loadTex, isMobile: false, prefersReduced: true, fogAct1, curDpr: 1, taijiArrayTex: materials.taijiArrayTex, state,
      getFloatingLeaves: () => [], playWaterDropChime: () => {}
    });
    assert.equal(rmMirrorWater.mirrorTerrace1.refl.material.uniforms.uMotion.value, 0, 'prefersReduced must freeze ambient drift via uMotion=0 while keeping uTime live for click reveals');
    rmMirrorWater.dispose();
    assert.equal(mirrorWater.mirrorTerrace2.refl.material.uniforms.uAncientMap, undefined, 'Terrace 2 must NOT bind uAncientMap');
    assert.equal(mirrorWater.mirrorTerrace3.refl.material.uniforms.uAncientMap, undefined, 'Terrace 3 must NOT bind uAncientMap');
    assert.equal(mirrorWater.mirrorTerrace4.refl.material.uniforms.uAncientMap, undefined, 'Terrace 4 must NOT bind uAncientMap');
    assert.ok(mirrorWater.ancientMirror, 'mirrorWater must expose ancientMirror controller');
    const { createAncientWaterMirrorController, resolveAncientMirrorModeForTier, isPointInTerrace1Water } = await import(
      pathToFileURL(path.join(ROOT, 'web/js/opening/ancient-water-mirror.js')).href
    );
    assert.equal(resolveAncientMirrorModeForTier('high', false), 'full');
    assert.equal(resolveAncientMirrorModeForTier('balanced', false), 'tap-only');
    assert.equal(resolveAncientMirrorModeForTier('saver', false), 'off');
    assert.equal(resolveAncientMirrorModeForTier('balanced', true), 'tap-only');
    assert.equal(isPointInTerrace1Water(0, -10), true);
    assert.equal(isPointInTerrace1Water(0, -60), false);
    const mockU = {
      uAncientMap: { value: null },
      uAncientReady: { value: 0 },
      uAncientReduced: { value: 0 },
      uAncientCrop: { value: new THREE.Vector4(0.553, 0.08, 0.374, 0.72) },
      uRevealWaves: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) },
      uLastRevealTime: { value: -99 }
    };
    let demoRippleCount = 0;
    const amState = { entered: true, interludeActive: false, portalZooming: false, inspecting: null, inEpilogue: false, glPaused: false, simTime: 2.0 };
    const amCtrl = createAncientWaterMirrorController({
      mirrorTerrace1: { refl: { material: { uniforms: mockU } } },
      isMobile: false,
      prefersReduced: false,
      state: amState,
      triggerRipple: () => { demoRippleCount += 1; },
      getActiveTerraceIdx: () => 1,
      getCameraZ: () => 5.4,
      textureLoaderFactory: () => ({ load: (_u, ok) => ok(new THREE.Texture()) })
    });
    amCtrl.ensureLoaded();
    assert.equal(mockU.uAncientReady.value, 1, 'Loaded ancient map must activate uAncientReady on Terrace 1');
    assert.equal(amCtrl.emitReveal(0, -10, 2.0, 'walk'), false, 'Walking ripples must NEVER trigger ancient reveal');
    assert.equal(amCtrl.emitReveal(0, -10, 2.0, 'click'), true, 'Valid click inside Terrace 1 must emit reveal');
    assert.equal(mockU.uRevealWaves.value[0].w, 0.92, 'Click maxMix must default to 0.92');
    // Same-spot rapid click coalesces into slot 0 instead of evicting distant reveals
    assert.equal(amCtrl.emitReveal(0.1, -10.1, 2.15, 'click'), true);
    assert.equal(mockU.uRevealWaves.value[1].w, 0, 'Same-spot rapid click (<0.85m, <0.38s) must coalesce into existing slot');
    // Hover restraint: hovering water triggers physical ripples ONLY, never unsolicited real-Wudang reveal
    assert.equal(amCtrl.canHoverReveal({ tIdx: 1, pt: { x: 0, z: -10 }, dist: 10, firstHit: null, modalOpen: false, onCanvas: true, pointerType: 'mouse' }), false, 'Hover on water must NOT trigger real-Wudang reveal');
    assert.equal(amCtrl.triggerHoverReveal(1.0, -12.0, 2.2), false, 'Desktop hover must never emit real-Wudang reveal');
    assert.equal(amCtrl.emitReveal(1.0, -12.0, 2.5, 'hover'), false, 'Hover source must always be blocked');
    amCtrl.setMode('tap-only');
    assert.equal(amCtrl.emitReveal(0, -12, 2.7, 'hover'), false, 'Low-end tap-only mode must disable hover reveal');
    assert.equal(amCtrl.emitReveal(0, -12, 2.7, 'click'), true, 'Low-end tap-only mode must preserve active tap reveal');
    amCtrl.setMode('off');
    assert.equal(mockU.uAncientReady.value, 0, 'Saver off mode must fall back cleanly to original reflection');
    assert.equal(amCtrl.emitReveal(0, -12, 2.8, 'click'), false, 'Saver off mode must block all reveals');
    // Window-captured pointer guards: chorded mouse button, abandoned off-viewport drag, multi-touch, swipe-and-return
    const fakeCanvas = makeEl('canvas');
    const fakeHud = makeEl('div');
    amCtrl.bindPointerGuards(fakeCanvas);
    const emitW = (evt, ev) => { for (const fn of [...(winListeners.get(evt) || [])]) fn(ev); };
    amCtrl.setMode('full');
    amCtrl.ensureLoaded();
    for (let ci = 0; ci < 6; ci++) {
      assert.equal(amCtrl.emitReveal(ci * 1.2 - 3.0, -10 - ci * 2, 6.0 + ci * 0.05, 'click'), true);
    }
    assert.equal(amCtrl.emitReveal(0, -12, 6.4, 'hover'), false, 'Hover must NOT clobber 6 live click reveals');
    // Chorded mouse release (left down -> middle up with buttons=0) must NOT leak pointerId
    emitW('pointerdown', { pointerId: 20, button: 0, clientX: 100, clientY: 100, pointerType: 'mouse', target: fakeCanvas });
    assert.equal(amCtrl.consumeValidTap({ pointerId: 20, button: 1, buttons: 0, clientX: 100, clientY: 100, pointerType: 'mouse', target: fakeCanvas }, fakeCanvas).valid, false);
    emitW('pointerdown', { pointerId: 21, button: 0, clientX: 100, clientY: 100, pointerType: 'mouse', target: fakeCanvas });
    assert.equal(amCtrl.consumeValidTap({ pointerId: 21, button: 0, clientX: 101, clientY: 101, pointerType: 'mouse', target: fakeCanvas }, fakeCanvas).valid, true, 'Tap after chorded mouse release must work');
    // Abandoned off-viewport mouse press cleaned up on next pointermove with buttons=0
    emitW('pointerdown', { pointerId: 22, button: 0, clientX: 100, clientY: 100, pointerType: 'mouse', target: fakeCanvas });
    emitW('pointermove', { pointerId: 22, buttons: 0, clientX: 200, clientY: 200, pointerType: 'mouse', target: fakeCanvas });
    emitW('pointerdown', { pointerId: 23, button: 0, clientX: 110, clientY: 110, pointerType: 'touch', target: fakeCanvas });
    assert.equal(amCtrl.consumeValidTap({ pointerId: 23, clientX: 110, clientY: 110, pointerType: 'touch', target: fakeCanvas }, fakeCanvas).valid, true, 'Abandoned off-viewport mouse drag must not brick next touch tap');
    // Right-click before tap must NOT leak activePointers
    emitW('pointerdown', { pointerId: 10, button: 2, clientX: 100, clientY: 100, pointerType: 'mouse', target: fakeCanvas });
    emitW('pointerdown', { pointerId: 11, button: 0, clientX: 100, clientY: 100, pointerType: 'mouse', target: fakeCanvas });
    assert.equal(amCtrl.consumeValidTap({ pointerId: 11, button: 0, clientX: 101, clientY: 101, pointerType: 'mouse', target: fakeCanvas }, fakeCanvas).valid, true, 'Right-click must not leak pointer state or brick next left-click');
    // Off-canvas release over HUD cleaned up by window pointerup
    emitW('pointerdown', { pointerId: 12, clientX: 100, clientY: 100, pointerType: 'touch', target: fakeCanvas });
    emitW('pointerup', { pointerId: 12, clientX: 100, clientY: 100, pointerType: 'touch', target: fakeHud });
    emitW('pointerdown', { pointerId: 13, clientX: 120, clientY: 120, pointerType: 'touch', target: fakeCanvas });
    assert.equal(amCtrl.consumeValidTap({ pointerId: 13, clientX: 121, clientY: 121, pointerType: 'touch', target: fakeCanvas }, fakeCanvas).valid, true, 'Tap after off-canvas release must not be locked out');
    // Swipe-and-return (>6px excursion returning to origin) must NOT count as tap
    emitW('pointerdown', { pointerId: 14, clientX: 100, clientY: 100, pointerType: 'touch', target: fakeCanvas });
    emitW('pointermove', { pointerId: 14, clientX: 100, clientY: 125, pointerType: 'touch', target: fakeCanvas });
    assert.equal(amCtrl.consumeValidTap({ pointerId: 14, clientX: 100, clientY: 101, pointerType: 'touch', target: fakeCanvas }, fakeCanvas).valid, false, 'Swipe-and-return gesture must not trigger water tap');
    // Pinch multi-touch & vertical drag
    emitW('pointerdown', { pointerId: 1, isPrimary: true, clientX: 100, clientY: 100, pointerType: 'touch', target: fakeCanvas });
    emitW('pointerdown', { pointerId: 2, isPrimary: false, clientX: 140, clientY: 140, pointerType: 'touch', target: fakeCanvas });
    assert.equal(amCtrl.consumeValidTap({ pointerId: 1, clientX: 100, clientY: 100, pointerType: 'touch', target: fakeCanvas }, fakeCanvas).valid, false, 'Pinch multi-touch must not count as water tap');
    assert.equal(amCtrl.consumeValidTap({ pointerId: 2, clientX: 140, clientY: 140, pointerType: 'touch', target: fakeCanvas }, fakeCanvas).valid, false);
    // Orphaned touch self-healing: OS swallows pointercancel on finger 60, next primary touch finger 61 still works
    emitW('pointerdown', { pointerId: 60, isPrimary: true, clientX: 50, clientY: 50, pointerType: 'touch', target: fakeCanvas });
    emitW('pointerdown', { pointerId: 61, isPrimary: true, clientX: 150, clientY: 150, pointerType: 'touch', target: fakeCanvas });
    assert.equal(amCtrl.consumeValidTap({ pointerId: 61, clientX: 151, clientY: 151, pointerType: 'touch', target: fakeCanvas }, fakeCanvas).valid, true, 'New primary touch must self-heal orphaned touch pointerId');
    emitW('pointerdown', { pointerId: 3, isPrimary: true, clientX: 100, clientY: 100, pointerType: 'touch', target: fakeCanvas });
    assert.equal(amCtrl.consumeValidTap({ pointerId: 3, clientX: 100, clientY: 120, pointerType: 'touch', target: fakeCanvas }, fakeCanvas).valid, false, 'Vertical touch scroll (>6px) must not count as water tap');
    // Visibility change during Hero (not entered yet) must NOT kill first-entry demo; once armed on Terrace 1 it MUST cancel
    const heroDemoState = { entered: false, interludeActive: false, portalZooming: false, inspecting: null, inEpilogue: false, glPaused: false, simTime: 2.0 };
    const demoU = { uAncientMap: { value: null }, uAncientReady: { value: 0 }, uAncientReduced: { value: 0 }, uAncientCrop: { value: new THREE.Vector4(0.553, 0.08, 0.374, 0.72) }, uRevealWaves: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uLastRevealTime: { value: -99 } };
    const demoCtrl = createAncientWaterMirrorController({
      mirrorTerrace1: { refl: { material: { uniforms: demoU } } },
      isMobile: false, prefersReduced: false, state: heroDemoState,
      triggerRipple: () => { demoRippleCount += 1; },
      getActiveTerraceIdx: () => 1, getCameraZ: () => 5.4,
      textureLoaderFactory: () => ({ load: (_u, ok) => ok(new THREE.Texture()) })
    });
    globalThis.document.hidden = true;
    for (const fn of [...(docListeners.get('visibilitychange') || [])]) fn();
    globalThis.document.hidden = false;
    assert.equal(demoCtrl.isDemoConsumed(), false, 'Tab switch during Hero preloader must NOT burn first-entry demo');
    heroDemoState.entered = true;
    const beforeDemoTimers = scheduledTimeouts.length;
    demoCtrl.scheduleFirstEntryDemo();
    for (let ti = beforeDemoTimers; ti < scheduledTimeouts.length; ti++) if (!scheduledTimeouts[ti].cleared) scheduledTimeouts[ti].fn();
    assert.equal(demoRippleCount, 1, 'First-entry demo must fire exactly once on live Terrace 1');
    assert.equal(demoU.uRevealWaves.value[0].w, 0.82, 'First-entry demo maxMix must equal 0.82');
    assert.equal(demoCtrl.isDemoConsumed(), true, 'First-entry demo must stay consumed after running once');
    demoCtrl.dispose();
    // Regression (Round 3 P2): Offscreen real-Wudang sky-to-cloudsea crop math (2400x895 -> sx=672, sy=18, sw=1680, sh=680 -> 1280x518, uAncientCrop=(0,0,1,1)) + mobile saver in-flight discard retry refund
    const cropCalls = [];
    const prevCreateEl = globalThis.document.createElement;
    globalThis.document.createElement = (tag) => {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        const baseCtx = makeCtx2D(512, 512);
        baseCtx.drawImage = (...args) => { cropCalls.push(args); };
        el.getContext = () => baseCtx;
      }
      return el;
    };
    try {
      const cropU = { uAncientMap: { value: null }, uAncientReady: { value: 0 }, uAncientReduced: { value: 0 }, uAncientCrop: { value: new THREE.Vector4(0.28, 0.22, 0.70, 0.76) }, uRevealWaves: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uLastRevealTime: { value: -99 } };
      const fakeImg = { naturalWidth: 2400, naturalHeight: 895 };
      const rawTex = Object.assign(new THREE.Texture(), { image: fakeImg });
      const cropCtrl = createAncientWaterMirrorController({
        mirrorTerrace1: { refl: { material: { uniforms: cropU } } },
        isMobile: false, prefersReduced: false, state: amState,
        triggerRipple: () => {}, getActiveTerraceIdx: () => 1, getCameraZ: () => 5.4,
        textureLoaderFactory: () => ({ load: (_u, ok) => ok(rawTex) })
      });
      cropCtrl.ensureLoaded();
      assert.equal(cropCalls.length, 1, 'Desktop load with 2400x895 real Wudang photo must invoke offscreen canvas crop');
      assert.deepEqual(cropCalls[0].slice(1), [672, 18, 1680, 680, 0, 0, 1280, 518], 'Offscreen crop rect must isolate clean Tianzhu Peak + Taihe Palace + cloud sea');
      assert.deepEqual(cropU.uAncientCrop.value.toArray(), [0, 0, 1, 1], 'Cropped CanvasTexture must switch uAncientCrop to full-UV (0,0,1,1)');
      cropCtrl.dispose();
    } finally {
      globalThis.document.createElement = prevCreateEl;
    }
    let pendingOk = null;
    let discardedCount = 0;
    const mobU = { uAncientMap: { value: null }, uAncientReady: { value: 0 }, uAncientReduced: { value: 0 }, uAncientCrop: { value: new THREE.Vector4(0.553, 0.08, 0.374, 0.72) }, uRevealWaves: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uLastRevealTime: { value: -99 } };
    const mobCtrl = createAncientWaterMirrorController({
      mirrorTerrace1: { refl: { material: { uniforms: mobU } } },
      isMobile: true, prefersReduced: false, state: amState,
      triggerRipple: () => {}, getActiveTerraceIdx: () => 1, getCameraZ: () => 5.4,
      textureLoaderFactory: () => ({ load: (_u, ok) => { pendingOk = ok; } })
    });
    for (let cycle = 0; cycle < 4; cycle++) {
      mobCtrl.setMode('tap-only');
      mobCtrl.ensureLoaded();
      mobCtrl.setMode('off');
      pendingOk(Object.assign(new THREE.Texture(), { dispose() { discardedCount += 1; } }));
    }
    assert.equal(discardedCount, 4, 'Mobile saver in-flight discard must dispose every discarded texture');
    mobCtrl.setMode('tap-only');
    mobCtrl.ensureLoaded();
    pendingOk(new THREE.Texture());
    assert.equal(mobCtrl.isLoaded(), true, 'Intentional mobile saver discards must refund loadAttempts and still load upon recovery');
    mobCtrl.dispose();
    assert.equal(demoU.uAncientReady.value, 0, 'dispose() must clear uAncientReady to 0');
    assert.equal(demoU.uAncientMap.value, null, 'dispose() must null uAncientMap reference');
    // Reduced-motion mode must suppress demo & hover while allowing gentle click reveal
    const redU = { uAncientMap: { value: null }, uAncientReady: { value: 0 }, uAncientReduced: { value: 0 }, uAncientCrop: { value: new THREE.Vector4(0.553, 0.08, 0.374, 0.72) }, uRevealWaves: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uLastRevealTime: { value: -99 } };
    let redDemoCount = 0;
    const redCtrl = createAncientWaterMirrorController({
      mirrorTerrace1: { refl: { material: { uniforms: redU } } },
      isMobile: false, prefersReduced: true, state: amState,
      triggerRipple: () => { redDemoCount += 1; },
      getActiveTerraceIdx: () => 1, getCameraZ: () => 5.4,
      textureLoaderFactory: () => ({ load: (_u, ok) => ok(new THREE.Texture()) })
    });
    redCtrl.scheduleFirstEntryDemo();
    assert.equal(redDemoCount, 0, 'prefers-reduced-motion must suppress auto demo drop');
    assert.equal(redCtrl.emitReveal(0, -10, 3.0, 'hover'), false, 'prefers-reduced-motion must disable hover reveal');
    assert.equal(redCtrl.emitReveal(0, -10, 3.0, 'click'), true, 'prefers-reduced-motion must keep gentle click reveal');
    assert.equal(redU.uAncientReduced.value, 1, 'prefers-reduced-motion must set uAncientReduced=1');
    redCtrl.dispose();
    assert.equal(amCtrl.shouldPlayClickAudio(3.0), true);
    assert.equal(amCtrl.shouldPlayClickAudio(3.05), false, 'Rapid clicks (<150ms) must throttle audio stacking');
    assert.equal(amCtrl.shouldPlayClickAudio(3.20), true);
    amCtrl.dispose();
    const { createAdaptiveQualityController } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/adaptive-quality.js')).href);
    const aqDesktop = createAdaptiveQualityController({ isMobile: false, maxDpr: 2, mirrorWater });
    assert.equal(aqDesktop.getTier(), 'high', 'Desktop must start at high tier preserving visual baseline');
    assert.equal(aqDesktop.getCurDpr(), 2, 'Desktop high tier must preserve full DPR <= 2');
    assert.equal(mirrorWater.ancientMirror.getMode(), 'full', 'Desktop high tier must enable full ancient water mirror');
    const aqMobile = createAdaptiveQualityController({ isMobile: true, maxDpr: 1.5, mirrorWater });
    assert.equal(aqMobile.getTier(), 'balanced', 'Mobile must start at balanced tier');
    for (let i = 0; i < 95; i++) aqMobile.sampleFrame(0.042);
    assert.equal(aqMobile.getTier(), 'saver', 'Mobile must step down to saver under sustained >33.5ms frames');
    assert.equal(mirrorWater.ancientMirror.getMode(), 'off', 'Saver tier must disable ancient water mirror cleanly');
    for (let i = 0; i < 240; i++) aqMobile.sampleFrame(0.014);
    assert.equal(aqMobile.getTier(), 'balanced', 'Mobile must recover back to balanced with hysteresis');
    assert.equal(mirrorWater.ancientMirror.getMode(), 'tap-only', 'Balanced mobile tier must recover to tap-only');
    envSystem = buildMountainEnvironment({
      scene, fogAct1, cloudPuffTexs: materials.cloudPuffTexs, maxAniso: 4, isMobile: false, curDpr: 1, loadTex
    });
    assert.equal(typeof envSystem.setTaijiInspectFade, 'function', 'envSystem must expose setTaijiInspectFade()');
    envSystem.setTaijiInspectFade(0.5, 0.05);
    envSystem.setTaijiInspectFade(0, 0.05);
    const winBeams = buildWindowsAndBeams({ scene, loadTex, loadMgr, fogAct1, materials });
    assert.equal(winBeams.isBeamsGlbLoaded(), true, 'GLB loader callback must complete cleanly without ReferenceError');

    const zixiaoDiorama = buildZixiaoRoyalPlaza({
      scene, loadTex, fogAct1, materials, interactables: winBeams.interactables
    });
    assert.equal(zixiaoDiorama.hotspotEntries.length, 3, 'Zixiao diorama must expose 3 direct on-hall architectural hotspots');
    zixiaoDiorama.update({ t: 2.0, dt: 0.016, camera, curFog: fogAct1, curFogDensity: 0.004, state });
    // Regression (3A-1): Jumping from Act 4 (camZ=-140) straight back to Act 1 (camZ=-5) must restore Zixiao gateFacade visibility!
    const zixiaoGateObj = zixiaoDiorama.root.getObjectByName('ZixiaoMountainGateFacade');
    assert.ok(zixiaoGateObj, 'Zixiao diorama must contain ZixiaoMountainGateFacade');
    const savedCamZ = camera.position.z;
    camera.position.z = -140.0;
    zixiaoDiorama.update({ t: 2.1, dt: 0.016, camera, curFog: fogAct1, curFogDensity: 0.004, state });
    assert.equal(zixiaoGateObj.visible, false, 'Zixiao gateFacade must hide when camera is deep in Act 4 (camZ=-140)');
    camera.position.z = -5.0;
    zixiaoDiorama.update({ t: 2.2, dt: 0.016, camera, curFog: fogAct1, curFogDensity: 0.004, state });
    assert.equal(zixiaoGateObj.visible, true, 'Zixiao gateFacade must restore visibility when jumping directly from Act 4 back to Act 1');
    camera.position.z = savedCamZ;

    // Regression: Act 2->3 rear courtyard & Stairway 2 must already be visible through Zixiao Hall open doorway at camZ=-84
    const { buildActs3And4 } = await import(pathToFileURL(path.join(ROOT, 'web/js/v7-acts34.js')).href);
    const acts34Smoke = buildActs3And4({
      THREE, scene,
      materials: { ...materials, fogColor: fogAct1 },
      helpers: { makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo, addCurvedArchRoof: materials.addCurvedArchRoof },
      loadTex, skyAssets: { cloudPuffTexs: materials.cloudPuffTexs, cloudSeaRealTex: materials.cloudSeaRealTex },
      interactables: winBeams.interactables
    });
    acts34Smoke.update(1.0, 0.016, new THREE.Vector3(0, 1.5, 5.4), { nanyanMix: 0, mistGateMix: 0, summitMix: 0 });
    assert.equal(acts34Smoke.group.visible, false, 'Acts 3-4 root must remain hidden at Act 0 Hero (camZ=5.4)');
    acts34Smoke.update(1.0, 0.016, new THREE.Vector3(0, 6.8, -84.0), { nanyanMix: 0, mistGateMix: 0, summitMix: 0 });
    assert.equal(acts34Smoke.group.visible, true, 'Acts 3-4 rear courtyard & Stairway 2 must be visible through Zixiao open doorway at camZ=-84');
    assert.equal(acts34Smoke.summitGoldenHall?.summitBounceLight?.visible, true, 'summitBounceLight must stay visible=true (intensity-modulated) to prevent NUM_DIR_LIGHTS shader recompiles');

    const cloudIp = buildCloudIpApparitions({
      scene,
      archPortalMat: archSystem.archPortalMat,
      archPortalMesh: archSystem.archPortalMesh,
      interactables: winBeams.interactables,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
      onUnlockWonder: (id) => { if (!state.unlockedWonders.includes(id)) state.unlockedWonders.push(id); }
    });
    cloudIp.triggerTaijiMasterPulse();
    cloudIp.triggerTaijiCloudPulse();
    cloudIp.triggerFeishuGlide();
    cloudIp.replayXuanwuApparition();
    cloudIp.update({
      t: 2.0, dt: 0.016, gateActive: true, camera, raycaster,
      mouseNdc: state.mouseNdc, currentP: 0.88, summitMix: 0.9, curFog: fogAct1
    });
    assert.equal(cloudIp.feishuFlock.length, 4, 'Nanyan flying squirrel ecological pool must have 4 gliders');
    assert.ok(cloudIp.masterVignette, 'Left cloud-sea ink master vignette must exist');
    assert.equal(cloudIp.getUnlockedWonders().length, 3, 'All 3 cloud-sea IP wonders must unlock cleanly');
    assert.equal(typeof cloudIp.dispose, 'function', 'cloudIp must expose dispose()');

    const { wudangAudio, PENTATONIC_RATES } = await import(pathToFileURL(path.join(ROOT, 'web/js/v7-audio-engine.js')).href);
    assert.equal(wudangAudio.PENTATONIC_RATES, PENTATONIC_RATES, 'wudangAudio must expose PENTATONIC_RATES on instance');
    assert.equal(typeof wudangAudio.dispose, 'function', 'wudangAudio must expose dispose()');
    assert.equal(wudangAudio.getDiagnostics().pentatonicQuantized, true, 'wudangAudio diagnostics must confirm pentatonic quantization');
    assert.equal(typeof wudangAudio.cancelPendingCues, 'function', 'wudangAudio must expose unified cancelPendingCues()');
    assert.equal(typeof wudangAudio._registerActiveOneShot, 'function', 'wudangAudio must expose unified _registerActiveOneShot()');
    let stoppedVoice = 0;
    const mockVoiceNode = { stop() { stoppedVoice += 1; }, disconnect() {} };
    wudangAudio._registerActiveOneShot(mockVoiceNode, [mockVoiceNode]);
    assert.equal(wudangAudio.activeOneShotCount, 1, '_registerActiveOneShot must track active voice');
    wudangAudio.cancelPendingCues({ stopActiveVoices: true });
    assert.equal(stoppedVoice, 1, 'cancelPendingCues({ stopActiveVoices: true }) must stop active voice');
    assert.equal(wudangAudio.activeOneShotCount, 0, 'Stopping active voice must restore activeOneShotCount to 0');

    // Exercise per-frame updates & delayed water-click ripple callback (respecting cleared timers!)
    mirrorWater.spawnWaterClickFX(0, 0, -12, mirrorWater.mirrorTerrace1, 1.5);
    for (const t of scheduledTimeouts) if (!t.cleared) t.fn();
    mirrorWater.updateWaterClickRings(2.0, camera, 1);
    envSystem.update3DLightCurtains({
      t: 2.0, dt: 0.016, gateActive: true, camera, raycaster,
      mouseNdc: state.mouseNdc, mouseSmooth: state.mouseSmooth,
      archPortalMat: archSystem.archPortalMat, archPortalMesh: archSystem.archPortalMesh
    });
    envSystem.updateFloatingLeaves({ t: 2.0, dt: 0.016, activeTIdx: 1, cursorWorld: state.cursorWorld, camera, vel: 0.02 });
    winBeams.updateWindowsAndBeams({ t: 2.0, dt: 0.016, camera, raycaster, curFog: fogAct1, curFogDensity: 0.0046, state });

    const mockAudio = {
      unlockFromGesture() {}, setSoundEnabled() {}, playDaoistQing() {}, playWoodMortise() {},
      playTempleBell() {}, computePanFrom3D: () => 0
    };
    const mockRenderer = { domElement: makeEl('canvas') };
    let scrollCtrl = null;
    const hud = createOpeningHudAndInspect({
      THREE, camera, renderer: mockRenderer, acts34: {}, zixiaoDiorama, cloudIp, artifactGroup: winBeams.artifactGroup,
      windowEntries: winBeams.windowEntries, interactables: winBeams.interactables,
      raycaster, mirrorWater, wudangAudio: mockAudio, state, getScrollCtrl: () => scrollCtrl
    });
    scrollCtrl = createScrollAndPortalController({
      THREE,
      gsap: { to: () => ({ kill() {} }) },
      ScrollTrigger: { create() {}, refresh() {} },
      camera, renderer: mockRenderer, stageEl: makeEl('div'), prefersReduced: true,
      heroVeilEl: makeEl('div'), entryMistVeilEl: makeEl('div'), portalFlashVeilEl: makeEl('div'),
      enterBtn: makeEl('button'), enterMutedBtn: makeEl('button'), replayIntroBtn: makeEl('button'),
      hud, mirrorWater, wudangAudio: mockAudio,
      audioHooks: { updateEpilogueAudio() {}, initAudio() {}, syncAudioUI() {}, toggleAudio() {} },
      renderOne3DFrame() {}, getHeroReady: () => true, completeHeroPreloader() {},
      getAssetsReady: () => true, triggerSilentPreloadAndCompile() {},
      setPass1Preloaded() {}, setPreloaderInterlude() {},
      createWudangInterlude: () => ({ preloadPass1() {}, play() {}, skip() {}, getState: () => ({ loadedFrames: 48, headReady: true }) }),
      initV7Epilogue: () => ({ setSummitTriggerVisible() {}, getState: () => ({ modalOpen: false }), scrollToEpilogue() {} }),
      state, getTimerElapsed: () => 1.5
    });
    hud.updateStageUI(0.15, 600);
    hud.updateFloatingArtworkLabels();
    hud.updateBaguaCursor(0.016);
    hud.trackDwell(0.5, 0.01);
    scrollCtrl.syncEpilogueScrollState();

    // Staged time-sliced preloader & incremental GPU warmup regression test
    const { createStagedPreloader, collectVisibleWarmupTargets, warmUpSceneIncrementally } = await import(
      pathToFileURL(path.join(ROOT, 'web/js/opening/staged-preloader.js')).href
    );
    const pEls = {
      odoNum: makeEl('span'),
      odoFill: makeEl('div'),
      odoTag: makeEl('span'),
      loadNote: makeEl('div'),
      enterBtn: Object.assign(makeEl('button'), { disabled: true }),
      enterMutedBtn: Object.assign(makeEl('button'), { disabled: true }),
      heroVeil: makeEl('section'),
      entryMistVeil: makeEl('div')
    };
    let pCompleted = false;
    const pre = createStagedPreloader({
      odoNumEl: pEls.odoNum,
      odoFillEl: pEls.odoFill,
      odoTagEl: pEls.odoTag,
      loadNoteEl: pEls.loadNote,
      enterBtn: pEls.enterBtn,
      enterMutedBtn: pEls.enterMutedBtn,
      heroVeilEl: pEls.heroVeil,
      entryMistVeilEl: pEls.entryMistVeil,
      prefersReduced: false,
      onComplete: () => { pCompleted = true; }
    });
    assert.equal(pEls.odoFill.style.transform, 'scaleX(0.0000)', 'Preloader fill must start at scaleX(0.0000)');
    pre.setPhase('build', 1.0);
    pre.setPhase('assets', 1.0);
    pre.setPhase('interlude', 1.0);
    // Clamped dt guard: a huge 0.5s hitch must never teleport odometer by > 2% in one tick
    pre.tick(0.5);
    assert.ok(pre.getProgress() < 4.0, `Preloader dt clamp failed: jumped to ${pre.getProgress()}`);
    assert.ok(String(pEls.odoFill.style.transform || '').startsWith('scaleX('), 'Preloader fill must update via transform: scaleX(...)');
    // Visible-only warmup must skip hidden Acts 3-4 subtrees & micro-batch initTexture + compileAsync + 1 render
    const warmScene = new THREE.Scene();
    const visTex = new THREE.Texture({ width: 16, height: 16 });
    const hidTex = new THREE.Texture({ width: 16, height: 16 });
    const visMat = new THREE.MeshBasicMaterial({ map: visTex });
    const visCloneMat = visMat.clone();
    const hidMat = new THREE.MeshStandardMaterial({ map: hidTex });
    const visMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), visMat);
    const visCloneMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), visCloneMat);
    const hidGroup = new THREE.Group();
    hidGroup.visible = false;
    hidGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), hidMat));
    warmScene.add(visMesh, visCloneMesh, hidGroup);
    const targets = collectVisibleWarmupTargets(warmScene);
    assert.equal(targets.textures.length, 1, 'Visible warmup must collect only visible textures');
    assert.equal(targets.compileTargets.length, 1, 'Visible warmup must skip hidden subtrees and deduplicate identical cloned shader programs');
    let initTexCalls = 0, compileAsyncCalls = 0, warmRenderCalls = 0;
    const prevRafWarm = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = undefined;
    try {
      await warmUpSceneIncrementally({
        renderer: {
          initTexture: () => { initTexCalls += 1; },
          compileAsync: async (_o, _c, targetSc) => {
            assert.equal(targetSc, warmScene, 'compileAsync must pass targetScene for accurate lighting/fog program keys');
            compileAsyncCalls += 1;
          }
        },
        scene: warmScene,
        camera,
        renderOne3DFrame: () => { warmRenderCalls += 1; },
        onProgress: (f) => pre.setPhase('warmup', f)
      });
    } finally {
      globalThis.requestAnimationFrame = prevRafWarm;
    }
    assert.equal(initTexCalls, 1, 'Warmup must upload visible textures via initTexture');
    assert.equal(compileAsyncCalls, 1, 'Warmup must compile visible materials via compileAsync');
    assert.equal(warmRenderCalls, 1, 'Warmup must execute 1 hidden renderOne3DFrame before reveal');
    // Full-scene pre-warming (includeHiddenMaterials: true) must precompile hidden Acts 2-4 shaders AND restore visible=false before rendering
    let fullCompileCalls = 0, hiddenWasRestoredBeforeRender = false;
    globalThis.requestAnimationFrame = undefined;
    try {
      await warmUpSceneIncrementally({
        renderer: {
          initTexture: () => {},
          compileAsync: async (obj, _c, targetSc) => {
            assert.equal(targetSc, warmScene, 'Full-scene compileAsync must pass targetScene');
            assert.equal(obj.visible, true, 'Target mesh must be visible during compileAsync');
            fullCompileCalls += 1;
          }
        },
        scene: warmScene,
        camera,
        includeHiddenMaterials: true,
        renderOne3DFrame: () => { hiddenWasRestoredBeforeRender = (hidGroup.visible === false); }
      });
    } finally {
      globalThis.requestAnimationFrame = prevRafWarm;
    }
    assert.equal(fullCompileCalls, 2, 'Full-scene warmup must compile both visible and hidden-act materials');
    assert.equal(hiddenWasRestoredBeforeRender, true, 'Full-scene warmup must restore hidGroup.visible=false before hidden warmup frame');
    pre.markReadyForReveal();
    for (let i = 0; i < 160 && !pre.isCompleted(); i++) pre.tick(0.032);
    assert.equal(pCompleted, true, 'Preloader must smoothly reach 100% and invoke onComplete');
    assert.equal(pEls.enterBtn.disabled, false, 'Preloader completion must unlock enterBtn');
    assert.equal(pEls.entryMistVeil.classList.contains('cleared'), true, 'Preloader completion must clear entryMistVeil');

    // Dynamic Taiji-Bagua cursor state machine & Yin-Yang counter-rotation regression test
    const { createBaguaCursorController } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/bagua-cursor.js')).href);
    const curWinListeners = new Map();
    const curEls = {
      baguaCursor: makeEl('div'),
      bgCore: Object.assign(makeEl('div'), { querySelector: () => curEls.coreSvg }),
      bgRing: Object.assign(makeEl('div'), { querySelector: () => curEls.ringSvg }),
      bgPulse: makeEl('div'),
      coreSvg: makeEl('svg'),
      ringSvg: makeEl('svg')
    };
    const mockCaption = Object.assign(makeEl('div'), {
      getBoundingClientRect: () => ({ left: 20, top: 760, right: 340, bottom: 880, width: 320, height: 120 })
    });
    mockCaption.classList.add('visible');
    const prevGetById = globalThis.document.getElementById;
    const prevWinAdd = globalThis.window.addEventListener;
    const prevMatchMedia = globalThis.window.matchMedia;
    globalThis.document.getElementById = (id) => curEls[id] || makeEl('div');
    globalThis.window.matchMedia = (q) => ({ matches: q.includes('pointer: fine') });
    globalThis.window.addEventListener = (evt, fn) => {
      if (!curWinListeners.has(evt)) curWinListeners.set(evt, []);
      curWinListeners.get(evt).push(fn);
    };
    try {
      const curState = { entered: true, interludeActive: false, portalZooming: false, inEpilogue: false, inspecting: null, hoveredObj: null, bgVisible: false };
      const curCtrl = createBaguaCursorController({
        state: curState,
        getScrollCtrl: () => scrollCtrl,
        stageCaption: mockCaption
      });
      const emitWin = (evt, payload) => (curWinListeners.get(evt) || []).forEach((fn) => fn(payload));
      // 1) Normal 3D roam: Yin-Yang counter-rotation
      emitWin('pointermove', { pointerType: 'mouse', clientX: 700, clientY: 420, target: { closest: () => null } });
      for (let i = 0; i < 6; i++) curCtrl.update(0.05);
      const dNorm = curCtrl.getDiagnostics();
      assert.equal(dNorm.cursorMode, 'normal', 'Open 3D roam must use normal cursor mode');
      assert.ok(dNorm.coreAngle < 0 && dNorm.ringAngle > 0, 'Inner Taiji core and outer Bagua ring must counter-rotate');
      assert.ok(String(curEls.coreSvg.style.transform || '').includes('rotate('), 'Inner Taiji SVG must receive rotation transform');
      // 2) 3D interactable hover -> is-hot bloom
      curState.hoveredObj = { userData: { kind: 'window' } };
      emitWin('pointermove', { pointerType: 'mouse', clientX: 720, clientY: 420, target: { closest: () => null } });
      for (let i = 0; i < 8; i++) curCtrl.update(0.05);
      assert.equal(curEls.baguaCursor.classList.contains('is-hot'), true, '3D interactable hover must set is-hot');
      assert.ok(curCtrl.getDiagnostics().ringScale > 1.1, '3D hover must expand outer Bagua ring via scale');
      // 3) 2D interactive UI button -> is-ui-action (retracts outer ring)
      emitWin('pointermove', { pointerType: 'mouse', clientX: 1200, clientY: 30, target: { closest: () => ({ tagName: 'BUTTON' }) } });
      for (let i = 0; i < 10; i++) curCtrl.update(0.05);
      assert.equal(curEls.baguaCursor.classList.contains('is-ui-action'), true, '2D button hover must set is-ui-action');
      assert.equal(curEls.baguaCursor.classList.contains('is-hot'), false, '2D button hover must not keep 3D is-hot bloom');
      assert.ok(curCtrl.getDiagnostics().ringScale < 0.85, '2D button hover must retract outer Bagua ring');
      // 4) Static HUD caption bounding-box overlap -> is-ui-quiet
      curState.hoveredObj = null;
      emitWin('pointermove', { pointerType: 'mouse', clientX: 120, clientY: 820, target: { closest: () => null } });
      for (let i = 0; i < 10; i++) curCtrl.update(0.05);
      assert.equal(curEls.baguaCursor.classList.contains('is-ui-quiet'), true, 'Hovering static HUD caption must trigger is-ui-quiet');
      assert.ok(curCtrl.getDiagnostics().ringScale < 0.75, 'Quiet HUD mode must retract outer Bagua ring');
      // 5) Touch input immediately hides cursor
      emitWin('pointerdown', { pointerType: 'touch', clientX: 200, clientY: 300 });
      assert.equal(curEls.baguaCursor.classList.contains('is-touch-hidden'), true, 'Touch pointer must immediately hide custom cursor');
      assert.equal(curState.bgVisible, false, 'Touch pointer must clear bgVisible');
    } finally {
      globalThis.document.getElementById = prevGetById;
      globalThis.window.addEventListener = prevWinAdd;
      globalThis.window.matchMedia = prevMatchMedia;
    }

    // Headless Web Audio engine mix & foley regression test (catches TDZ / AudioParam bugs across Acts 1-5!)
    const mkParam = (v = 0) => ({
      value: v,
      setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
      setTargetAtTime() {}, cancelScheduledValues() {}
    });
    let createdSourceCount = 0;
    const mkNode = () => ({
      gain: mkParam(1), frequency: mkParam(1000), Q: mkParam(1), pan: mkParam(0),
      playbackRate: mkParam(1), connect() {}, disconnect() {}, start() {}, stop() {}
    });
    wudangAudio.ctx = {
      state: 'running', currentTime: 10.0, sampleRate: 44100, destination: mkNode(),
      createGain: mkNode, createBiquadFilter: mkNode, createStereoPanner: mkNode,
      createOscillator: mkNode, createBufferSource: () => { createdSourceCount += 1; return mkNode(); },
      createBuffer: (_c, l) => ({ duration: l / 44100, sampleRate: 44100, getChannelData: () => new Float32Array(l) }),
      suspend: () => Promise.resolve(), resume: () => Promise.resolve(), close: () => Promise.resolve()
    };
    wudangAudio.soundOn = true;
    wudangAudio.musicBus = mkNode(); wudangAudio.ambienceBus = mkNode(); wudangAudio.sfxBus = mkNode();
    wudangAudio.reverbReturnGain = mkNode(); wudangAudio.sfxReverbSend = mkNode(); wudangAudio.musicReverbSend = mkNode(); wudangAudio.musicDuckBus = mkNode();
    wudangAudio.inspectDuckGain = mkNode(); wudangAudio.inspectLpf = mkNode();
    wudangAudio.buffers = { act1: { duration: 195 }, act23: { duration: 240 }, act4: { duration: 118 }, stream: { duration: 18 }, wind: { duration: 33 } };
    wudangAudio.ensureLoop('act1', 0.5); wudangAudio.ensureLoop('act23', 0.2); wudangAudio.ensureLoop('act4', 0.1);
    for (const stepP of [0.05, 0.35, 0.52, 0.68, 0.80, 0.92]) {
      wudangAudio.updateScene3DMix({
        currentP: stepP, altitudeM: 180 + stepP * 1432, morningMix: stepP > 0.3 ? 1 : 0,
        nanyanEnter: stepP > 0.55 ? 1 : 0, nanyanMix: stepP > 0.6 ? 1 : 0,
        mistGateMix: stepP > 0.72 && stepP < 0.84 ? 1 : 0, summitMix: stepP > 0.82 ? 1 : 0,
        hallInteriorMix: stepP > 0.50 && stepP < 0.55 ? 1 : 0, elapsedSec: 12.0 + stepP * 10
      });
    }
    // Regression: holding Golden Summit (currentP=0.92) must NEVER thrash/recreate act23 loop!
    const srcBeforeSummit = createdSourceCount;
    for (let k = 0; k < 20; k++) {
      wudangAudio.updateScene3DMix({
        currentP: 0.92, altitudeM: 1612, morningMix: 1, nanyanEnter: 1, nanyanMix: 0,
        mistGateMix: 0, summitMix: 1, hallInteriorMix: 0, elapsedSec: 30.0 + k * 0.05
      });
    }
    assert.equal(createdSourceCount, srcBeforeSummit, 'Holding Golden Summit (p=0.92) must not recreate act23 AudioBufferSourceNodes');
    wudangAudio.updateEpilogueMix(1.0);
    assert.deepEqual(Object.keys(wudangAudio.loops), ['act4'], 'Epilogue from Act 4 should leave only act4 active');
    // Regression: Epilogue entered from mid-mountain (preferSummit=false) must NEVER thrash/recreate wind loop!
    wudangAudio.currentProgress = 0.45;
    wudangAudio.updateEpilogueMix(1.0);
    const srcBeforeThrash = createdSourceCount;
    for (let k = 0; k < 10; k++) wudangAudio.updateEpilogueMix(1.0);
    assert.equal(createdSourceCount, srcBeforeThrash, 'Repeated Epilogue updates must not recreate wind AudioBufferSourceNodes');
    assert.deepEqual(Object.keys(wudangAudio.loops), ['act23'], 'Epilogue from Act 2 should leave only act23 active');
    wudangAudio.playFeishuChirp({ pan: -0.2, intensity: 0.7 });
    wudangAudio.playCraneCall({ pan: 0.1, intensity: 0.6 });
    wudangAudio.playIncenseCrackle({ pan: 0, intensity: 0.6 });
    wudangAudio.playCelestialSubBreath({ intensity: 0.7 });
    // Dedicated Act 3 Eastern Thought stem + climax cues + sustained inspect ducking verification
    wudangAudio.buffers.act3 = { duration: 256 };
    wudangAudio.sceneMode = 'scene3d';
    wudangAudio.updateScene3DMix({
      currentP: 0.64, altitudeM: 1050, morningMix: 1, nanyanEnter: 1, nanyanMix: 1,
      mistGateMix: 0, summitMix: 0, hallInteriorMix: 0, elapsedSec: 40.0
    });
    assert.ok(wudangAudio.loops.act3, 'Dedicated Act 3 Eastern Thought loop must activate when act3 buffer is loaded in Act 3');
    assert.equal(wudangAudio.targetMusicKey, 'act3', 'Act 3 targetMusicKey must resolve to act3');
    wudangAudio.updateScene3DMix({
      currentP: 0.92, altitudeM: 1612, morningMix: 1, nanyanEnter: 1, nanyanMix: 0,
      mistGateMix: 0, summitMix: 1, hallInteriorMix: 0, elapsedSec: 40.5
    });
    assert.ok(!wudangAudio.loops.act3 && wudangAudio.loops.act4, 'Reaching Golden Summit must cleanly release act3 and hold act4');
    const srcBeforeSummitAct3 = createdSourceCount;
    for (let k = 0; k < 10; k++) {
      wudangAudio.updateScene3DMix({
        currentP: 0.92, altitudeM: 1612, morningMix: 1, nanyanEnter: 1, nanyanMix: 0,
        mistGateMix: 0, summitMix: 1, hallInteriorMix: 0, elapsedSec: 40.5 + k * 0.05
      });
    }
    assert.equal(createdSourceCount, srcBeforeSummitAct3, 'Holding Golden Summit with act3 loaded must not recreate act3/act23 AudioBufferSourceNodes');
    // Regression (1A-1): Three Heaven Gates ascent (currentP=0.78) must NEVER thrash/recreate act23 loop!
    wudangAudio.updateScene3DMix({
      currentP: 0.78, altitudeM: 1380, morningMix: 1, nanyanEnter: 1, nanyanMix: 0.35,
      mistGateMix: 0.9, summitMix: 0.3, hallInteriorMix: 0, elapsedSec: 41.2
    });
    const srcBeforeHeavenGates = createdSourceCount;
    for (let k = 0; k < 15; k++) {
      wudangAudio.updateScene3DMix({
        currentP: 0.78, altitudeM: 1380, morningMix: 1, nanyanEnter: 1, nanyanMix: 0.35,
        mistGateMix: 0.9, summitMix: 0.3, hallInteriorMix: 0, elapsedSec: 41.3 + k * 0.05
      });
    }
    assert.equal(createdSourceCount, srcBeforeHeavenGates, 'Climbing Three Heaven Gates (p=0.78) must not thrash/recreate act23 AudioBufferSourceNodes');
    // Regression (1A-6): Returning from Epilogue to Terrace 1 must cleanly revive stopped stream loop!
    wudangAudio.updateEpilogueMix(1.0);
    assert.ok(!wudangAudio.loops.stream, 'Epilogue must stop stream loop');
    wudangAudio.updateScene3DMix({
      currentP: 0.14, altitudeM: 580, morningMix: 0, nanyanEnter: 0, nanyanMix: 0,
      mistGateMix: 0, summitMix: 0, hallInteriorMix: 0, elapsedSec: 43.0
    });
    assert.ok(wudangAudio.loops.stream, 'Returning to Act 1 from Epilogue must revive mountain stream loop');
    // Regression (1A-5): iOS Safari interrupted AudioContext must trigger resume()
    let interruptedResumed = false;
    wudangAudio.ctx.state = 'interrupted';
    wudangAudio.ctx.resume = () => { interruptedResumed = true; wudangAudio.ctx.state = 'running'; return Promise.resolve(); };
    assert.equal(await wudangAudio.resumeIfNeeded(), true, 'resumeIfNeeded must recover iOS interrupted AudioContext');
    assert.equal(interruptedResumed, true, 'iOS interrupted AudioContext must invoke ctx.resume()');
    wudangAudio.playZixiaoRevealChord();
    wudangAudio.playSummitCloudBreakClimax();
    wudangAudio.setInspectDucking(true);
    assert.equal(wudangAudio.getDiagnostics().inspectDuckActive, true, 'setInspectDucking(true) must activate inspect ducking');
    assert.equal(wudangAudio.getDiagnostics().hasInspectDuckBus, true, 'Diagnostics must report hasInspectDuckBus=true');
    assert.equal(wudangAudio.getDiagnostics().hasDedicatedAct3Stem, true, 'Diagnostics must report hasDedicatedAct3Stem=true');
    wudangAudio.setInspectDucking(false);
    assert.equal(wudangAudio.getDiagnostics().inspectDuckActive, false, 'setInspectDucking(false) must release inspect ducking');

    // Act 4 1.2s gather-qi bronze qing swell & cinnabar release lifecycle verification
    wudangAudio.startSealCharge();
    assert.equal(wudangAudio.getDiagnostics().sealChargeActive, true, 'startSealCharge() must activate sealChargeActive');
    wudangAudio.updateSealCharge(0.58);
    wudangAudio.updateSealCharge(1.0);
    wudangAudio.releaseSealCharge({ completed: true });
    assert.equal(wudangAudio.getDiagnostics().sealChargeActive, false, 'releaseSealCharge({ completed: true }) must cleanly release sealChargeActive');
    wudangAudio.startSealCharge();
    wudangAudio.updateSealCharge(0.32);
    wudangAudio.releaseSealCharge({ completed: false });
    assert.equal(wudangAudio.getDiagnostics().sealChargeActive, false, 'Early releaseSealCharge({ completed: false }) must cleanly release sealChargeActive');

    // Regression: patchFeishuDetailMaterial must compile cleanly for MeshBasicMaterial even when ShaderLib.basic has #if-wrapped <beginnormal_vertex>!
    const { patchFeishuDetailMaterial, createFeishuSharedAnimUniforms } = await import(pathToFileURL(path.join(ROOT, 'web/js/opening/ip-shaders.js')).href);
    const basicMat = patchFeishuDetailMaterial(new THREE.MeshBasicMaterial(), createFeishuSharedAnimUniforms(0), 3.5);
    const mockBasicShader = {
      uniforms: {},
      vertexShader: '#include <common>\nvoid main() {\n#if defined(USE_ENVMAP)\n#include <beginnormal_vertex>\n#endif\n#include <begin_vertex>\n}'
    };
    basicMat.onBeforeCompile(mockBasicShader);
    const afterEndif = mockBasicShader.vertexShader.split('#endif')[1] || '';
    assert.ok(afterEndif.includes('vec3 _fPosSync = position;'), 'MeshBasicMaterial patch must declare _fPosSync unconditionally inside <begin_vertex>');
    assert.ok(afterEndif.includes('transformed = _fPosSync;'), 'MeshBasicMaterial patch must assign transformed = _fPosSync');

    mirrorWater.dispose();
    cloudIp.dispose();
    wudangAudio.reverbConvolver = { buffer: { duration: 3.2 } };
    wudangAudio.dryBus = mkNode(); wudangAudio.reverbSendHPF = mkNode(); wudangAudio.ambienceReverbSend = mkNode();
    wudangAudio.dispose();
    assert.equal(wudangAudio.reverbConvolver, null, 'dispose() must release reverbConvolver');
    assert.equal(wudangAudio.dryBus, null, 'dispose() must release dryBus');
    assert.equal(wudangAudio.getDiagnostics().hasReverbIR, false, 'getDiagnostics() after dispose() must report hasReverbIR=false');

    // Regression (2B-2): trapDialogFocus must include position:fixed buttons where offsetParent === null!
    const { trapDialogFocus } = await import(pathToFileURL(path.join(ROOT, 'web/js/epilogue/epilogue-data.js')).href);
    let focusedId = null;
    const mkFocusBtn = (id, fixed = false) => ({
      id, offsetParent: fixed ? null : {},
      closest: () => null,
      getClientRects: () => [{ width: 80, height: 32 }],
      focus: () => { focusedId = id; }
    });
    const fixedCloseBtn = mkFocusBtn('shichenCloseBtn', true);
    const flipBtn = mkFocusBtn('shichenFlipBtn', false);
    const mockDlg = { querySelectorAll: () => [fixedCloseBtn, flipBtn] };
    globalThis.document.activeElement = flipBtn;
    let trappedPrevented = false;
    assert.equal(trapDialogFocus(mockDlg, { shiftKey: false, preventDefault: () => { trappedPrevented = true; } }), true);
    assert.equal(trappedPrevented, true, 'trapDialogFocus must call preventDefault()');
    assert.equal(focusedId, 'shichenCloseBtn', 'trapDialogFocus must cycle onto position:fixed close button (offsetParent===null)');

    // Regression (3B P1-1): drawGoldLeadSeal must fall back cleanly when ctx.roundRect is unavailable (Safari < 15.4 / legacy WebView)
    const { drawGoldLeadSeal } = await import(pathToFileURL(path.join(ROOT, 'web/js/shichen/canvas-primitives.js')).href);
    let arcToCalls = 0;
    const legacyCtx = {
      save() {}, restore() {}, translate() {}, beginPath() {}, moveTo() {}, closePath() {}, stroke() {}, fillText() {},
      arcTo() { arcToCalls += 1; },
      createLinearGradient: () => ({ addColorStop() {} })
    };
    drawGoldLeadSeal(legacyCtx, 100, 100, 40, 72, '太和', { goldHi: '#fff', goldMid: '#d4af6a', goldLo: '#8b682c' });
    assert.equal(arcToCalls, 4, 'drawGoldLeadSeal must draw 4 rounded corners via arcTo when ctx.roundRect is missing');

    // Regression (3A-4): Zixiao cliff island shader mist hook must anchor before #include <tonemapping_fragment> (linear space)
    const zixiaoBlenderSrc = fs.readFileSync(path.join(ROOT, 'web/js/opening/zixiao-blender-assets.js'), 'utf8');
    assert.ok(zixiaoBlenderSrc.includes("'#include <tonemapping_fragment>'"), 'zixiao-blender-assets must inject linear mist before #include <tonemapping_fragment>');
    assert.ok(!zixiaoBlenderSrc.includes("'#include <fog_fragment>'"), 'zixiao-blender-assets must not inject linear mist after sRGB at #include <fog_fragment>');

    // Regression (3B P2-5): dev_server must reject backslash traversal and map /v7-opening
    const devSrvSrc = fs.readFileSync(path.join(ROOT, 'scripts/dev_server.mjs'), 'utf8');
    assert.ok(devSrvSrc.includes("urlPath.includes('\\\\')"), 'dev_server must reject backslash traversal');
    assert.ok(devSrvSrc.includes("clean === '/v7-opening'"), 'dev_server must serve /v7-opening cleanly');

    // Issue #34: Scroll-driven 5-stage summit dawn choreography & terrace chime discipline
    const {
      DAWN_MARKS, computeSummitDawnState, computeRouteAudioState,
      resolveTerraceChimeTransition, computeSummitCameraFov, stepSummitEnvSwap
    } = await import(
      pathToFileURL(path.join(ROOT, 'web/js/opening/summit-dawn.js')).href
    );
    assert.equal(DAWN_MARKS.DAWN_COMPLETE_P, 0.968, 'Dawn solidification must finish cleanly at 96.8% right after memory-stardust cloud break');
    const d76 = computeSummitDawnState(0.76);
    const d80 = computeSummitDawnState(0.80);
    const d82 = computeSummitDawnState(0.820);
    const d835 = computeSummitDawnState(0.835);
    const d84 = computeSummitDawnState(0.84);
    const d855 = computeSummitDawnState(0.855);
    const d90 = computeSummitDawnState(0.90);
    const d945 = computeSummitDawnState(0.945);
    const d97 = computeSummitDawnState(0.97);
    const d99 = computeSummitDawnState(0.99);
    assert.ok(d76.coldMistMix > 0.85 && d76.cloudRimMix === 0 && d76.ridgeGlintMix === 0, '76% must be cold mist before cloud-rim warming');
    assert.ok(d76.coldMistDensity >= 0.02, 'Cold mist density must conceal distant peaks while keeping nearest 2-3 treads clear');
    assert.ok(d76.envSwapDip > 0.95 && d84.envSwapDip < 0.05, 'HDRI envSwapDip must cushion the 76% swap inside thick mist');
    assert.ok(d80.cloudRimMix > 0.12 && d80.ridgeGlintMix === 0 && d80.hallBodyMix === 0 && d80.xuanwuSilhouetteMix === 0, '80% must warm twilight cloud rim before copper ridge, body, or Xuanwu');
    assert.ok(d82.ridgeGlintMix > 0 && d82.xuanwuSilhouetteMix === 0 && d82.xuanwuMix === 0, 'Golden Hall copper ridge prototype glint must strictly lead Xuanwu silhouette emergence');
    assert.ok(d835.xuanwuSilhouetteMix > 0.25 && d835.xuanwuSilhouetteMix < 0.55 && d84.ridgeGlintMix > d84.xuanwuMix, 'Xuanwu distant misty silhouette must emerge around 83.5% while ridge still leads');
    assert.ok(d84.curtainUpperOpen > d84.curtainLowerOpen && d84.ridgeGlintMix > d84.hallBodyMix, '84% must open upper veil & light ridge prototype before lower hall body');
    assert.ok(d855.starChargeMix > 0.95 && d855.xuanwuSilhouetteMix > 0.95 && d855.hallBodyMix === 0 && d855.xuanwuMix === 0, '85.5% twilight recall entry must light Northern 7 Stars & misty prototypes while keeping hall/Xuanwu unsolidified');
    assert.ok(d90.dawnProgress < 0.25 && d90.hallBodyMix === 0 && d90.xuanwuMix === 0, '90% mid-recall must remain cool twilight so 44m Star-Abyss, veils & 3D beams shine with high contrast');
    assert.ok(d945.hallBodyMix > 0.45 && d945.xuanwuMix > 0.40 && d945.curtainLowerOpen > 0.60, '94.5% stardust convergence must break lower curtains wide, pour sunrise onto hall body & solidify Xuanwu');
    assert.equal(d97.settledAt92, true, '97% must reach settled solidified summit state');
    assert.equal(d97.hallBodyMix, 1, 'hallBodyMix must finish by 96.8%');
    assert.equal(d97.xuanwuMix, 1, 'xuanwuMix must finish cleanly by 96.8%');
    assert.equal(d99.quietSummitMix, 1, 'quietSummitMix must finish cleanly by 98.6%');
    assert.equal(computeSummitDawnState(0.74).envSlot, 'dawn', 'HDRI envSlot must hold dawn below 74.5%');
    assert.equal(computeSummitDawnState(0.76).envSlot, 'hold', 'HDRI envSlot must keep hysteresis inside 74.5%–77.5% cold mist');
    assert.equal(computeSummitDawnState(0.78).envSlot, 'sunrise', 'HDRI envSlot must swap sunrise inside cold mist veil >= 77.5%');
    assert.equal(computeSummitDawnState(0.76, { reducedMotion: true }).portalMistCap, 0, 'reducedMotion must disable screen mist veil');
    assert.equal(computeSummitDawnState(0.76, { lowTier: true }).portalMistCap, 0, 'lowTier must disable screen mist veil');
    // Route audio isolation: computeRouteAudioState must reflect routeP only (never inspect viewP)
    const audioAtAct1 = computeRouteAudioState(0.22);
    assert.equal(audioAtAct1.summitMix, 0, 'Act 1 route audio must have zero summitMix');
    const audioAtSummit = computeRouteAudioState(0.975);
    assert.ok(audioAtSummit.summitMix > 0.90 && audioAtSummit.windScale < 0.85, 'Summit finale route audio must reflect quiet solidified mix');
    // Chime discipline (#34 + #22): muted arrival at solidified summit -> unmute must NOT replay Zixiao or summit chimes
    const muteArrive = resolveTerraceChimeTransition(0, { routeP: 0.95, prevRouteP: 0.94, morningMix: 1, ridgeGlintMix: 1, audioOn: false });
    assert.equal(muteArrive.nextTier, 2, 'Muted solidified summit arrival must silently sync tier to 2');
    assert.equal(muteArrive.cue, null, 'Muted summit arrival must never fire cues');
    const unmuteAtSummit = resolveTerraceChimeTransition(muteArrive.nextTier, { routeP: 0.95, prevRouteP: 0.95, morningMix: 1, ridgeGlintMix: 1, audioOn: true });
    assert.equal(unmuteAtSummit.cue, null, 'Unmuting at summit must not replay skipped Zixiao or summit chimes');
    // Programmatic jump from 0% -> 85.5% (alt-ruler) silently skips Zixiao but leaves summit dawn-break bell armed!
    const progJumpMid = resolveTerraceChimeTransition(0, { routeP: 0.45, prevRouteP: 0.44, morningMix: 0.9, ridgeGlintMix: 0, audioOn: true, programmaticJump: true });
    assert.equal(progJumpMid.cue, null, 'Programmatic jump across Zixiao must suppress Zixiao chord');
    assert.equal(progJumpMid.nextTier, 1, 'Programmatic jump across Zixiao must still sync tier to 1');
    const progJumpEnd = resolveTerraceChimeTransition(progJumpMid.nextTier, { routeP: 0.95, prevRouteP: 0.94, morningMix: 1, ridgeGlintMix: 1, audioOn: true, programmaticJump: true });
    assert.equal(progJumpEnd.cue, null, 'Programmatic jump past dawn break must suppress mid-route summit cue');
    assert.equal(progJumpEnd.nextTier, 2, 'Programmatic jump past dawn break must sync tier to 2');
    // Back-and-forth scrubbing across 82%–96% must ring summit dawn-break bell AT MOST ONCE
    let tier = 1;
    let summitRings = 0;
    for (const [prevP, curP] of [[0.85, 0.90], [0.90, 0.94], [0.94, 0.80], [0.80, 0.95], [0.95, 0.82], [0.82, 0.96]]) {
      const r = resolveTerraceChimeTransition(tier, {
        routeP: curP, prevRouteP: prevP, morningMix: 1,
        ridgeGlintMix: computeSummitDawnState(curP).ridgeGlintMix, audioOn: true
      });
      tier = r.nextTier;
      if (r.cue === 'summit') summitRings += 1;
    }
    assert.equal(summitRings, 1, 'Back-and-forth scrubbing across 80%–96% must trigger summit dawn-break bell at most once');
    // Linear-space mist hook, GLSL NaN-free sky seam, portrait FOV, HDRI swap fade & #32 boundary guards
    assert.ok(d76.windScale > d80.windScale && d80.windScale >= d945.windScale && d945.windScale > d99.windScale, 'windScale must ease monotonically from cold mist to quiet summit');
    const revChime = resolveTerraceChimeTransition(1, { routeP: 0.935, prevRouteP: 0.955, morningMix: 1, ridgeGlintMix: 0.85, audioOn: true });
    assert.equal(revChime.cue, null, 'Backward movement across thresholds must never fire ascent cues');
    const fovLand92 = computeSummitCameraFov(0.92, { aspect: 16 / 9 });
    const fovPort92 = computeSummitCameraFov(0.92, { aspect: 9 / 20 });
    const fovPortAct1 = computeSummitCameraFov(0.20, { aspect: 9 / 20 });
    assert.ok(fovLand92 >= 53.0 && fovLand92 <= 54.0, `16:9 summit FOV must widen cleanly to fit stars + reflection, got ${fovLand92}`);
    assert.ok(fovPort92 >= 72.0 && fovPort92 <= 76.0, `9:20 portrait summit FOV must compensate for narrow aspect, got ${fovPort92}`);
    assert.ok(fovPortAct1 < 46.0, `9:20 portrait Act 1 FOV must stay unchanged, got ${fovPortAct1}`);
    assert.equal(computeSummitCameraFov(0.20, { aspect: 9 / 20, inspecting: true }), 38.0, '9:20 portrait Act 1-3 inspect FOV must remain exact 38.0 deg');
    assert.ok(computeSummitCameraFov(0.92, { aspect: 9 / 20, inspecting: true }) > 44.0, '9:20 portrait Golden Hall inspect FOV must widen cleanly');
    assert.equal(computeSummitDawnState(0.76, { reducedMotion: true }).envSwapDip, 0, 'reducedMotion must not plunge environment intensity via envSwapDip');
    const rmEnv = { activeKey: 'dawn', swapMul: 1.0 };
    const rmStep = stepSummitEnvSwap(rmEnv, { envSlot: 'sunrise', hasSunrise: true, hasDawn: true, dt: 0.016, reducedMotion: true });
    assert.equal(rmStep.swapTo, null, 'reducedMotion must avoid abrupt dawn -> sunrise HDRI swap flash');
    const envS = { activeKey: 'dawn', swapMul: 1.0 };
    const step1 = stepSummitEnvSwap(envS, { envSlot: 'sunrise', hasSunrise: true, hasDawn: true, dt: 0.016 });
    assert.equal(step1.swapTo, null, 'HDRI swap must damp down before switching environment to prevent 1-frame specular pop');
    assert.ok(step1.swapMul < 0.85, 'HDRI swapMul must drop smoothly on pending switch');
    let switched = false;
    for (let k = 0; k < 20; k++) {
      const st = stepSummitEnvSwap(envS, { envSlot: 'sunrise', hasSunrise: true, hasDawn: true, dt: 0.025 });
      if (st.swapTo === 'sunrise') switched = true;
    }
    assert.equal(switched, true, 'HDRI swap must complete smoothly once damped');
    const goldenHallSrc = fs.readFileSync(path.join(ROOT, 'web/js/opening/summit-golden-hall.js'), 'utf8');
    assert.ok(goldenHallSrc.includes("'#include <tonemapping_fragment>'"), 'summit-golden-hall must inject linear dawn/mist hook before #include <tonemapping_fragment>');
    const matSrc = fs.readFileSync(path.join(ROOT, 'web/js/opening/materials.js'), 'utf8');
    assert.ok(!matSrc.includes('pow((vDir.y'), 'skyDomeMat must not call pow(negative, 2.0) (GLSL ES UB NaN)');
    const summitWalkSrc = fs.readFileSync(path.join(ROOT, 'web/js/opening/summit-walk.js'), 'utf8');
    assert.ok(summitWalkSrc.includes('VIEW = 0.855') && summitWalkSrc.includes('CONVERGE = 0.922'), 'summit-walk must enter at VIEW=0.855 twilight prototype and converge at 0.922');
    assert.ok(cloudIp.starPoints, 'cloudIp must expose starPoints for #32 summit recall');
    assert.equal(typeof cloudIp.getXuanwuVisibility, 'function', 'cloudIp must expose getXuanwuVisibility() for smooth HUD gating');
    // Continuous zero-floor Xuanwu emergence test: misty twilight silhouette at 84%–90% -> solid sculptural monument at 96%!
    let xwBreaths = 0;
    const xwTestIp = buildCloudIpApparitions({
      scene: new THREE.Scene(),
      archPortalMat: archSystem.archPortalMat,
      archPortalMesh: archSystem.archPortalMesh,
      interactables: [],
      fogAct1,
      maxAniso: 4,
      isMobile: false,
      onPlayFoley: (kind) => { if (kind === 'xuanwu_breath') xwBreaths += 1; }
    });
    const xwCam = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 600);
    const stepXw = (p, z, steps, opts = {}) => {
      xwCam.position.set(0, 18.2, z);
      const dw = computeSummitDawnState(p);
      for (let k = 0; k < steps; k++) {
        xwTestIp.update({
          t: 10 + k * 0.05, dt: 0.05, gateActive: true, camera: xwCam, raycaster,
          mouseNdc: state.mouseNdc, currentP: p, routeP: p, summitMix: dw.dawnProgress,
          dawn: dw, curFog: fogAct1, ...opts
        });
      }
    };
    stepXw(0.820, -187.8, 20);
    assert.equal(xwTestIp.getXuanwuVisibility(), 0, 'Xuanwu must stay completely hidden at 82.0% while Golden Hall ridge leads');
    assert.equal(xwTestIp.xuanwuMesh.visible, false, 'Xuanwu mesh must remain hidden at 82.0%');
    stepXw(0.855, -195.5, 50); // Twilight prototype hold: unmistakable misty Xuanwu silhouette + glowing 7 Stars, zero autoplay to solid!
    const sil85 = xwTestIp.getXuanwuSilhouetteStrength();
    const vis85 = xwTestIp.getXuanwuVisibility();
    assert.ok(sil85 > 0.40 && sil85 < 0.70, `85.5% twilight prototype must show unmistakable ethereal Xuanwu silhouette without snapping solid, got sil=${sil85}`);
    assert.ok(vis85 > 0.02 && vis85 < 0.25, `85.5% condensed visibility must stay subtle during silhouette recall phase, got vis=${vis85}`);
    assert.equal(xwTestIp.xuanwuHit.visible, false, 'Xuanwu hit volume must stay disabled while only an ethereal twilight silhouette');
    assert.equal(xwBreaths, 0, 'Xuanwu breath audio must not fire on ethereal silhouette phase');
    assert.equal(xwTestIp.XUANWU_POS.z, -246.5, 'Xuanwu 3D world position must remain strictly unchanged');
    stepXw(0.955, -210.5, 80); // Memory stardust cloud break & golden solidification!
    const vis95 = xwTestIp.getXuanwuVisibility();
    assert.ok(vis95 > 0.65 && vis95 <= 0.96, `95.5% dawn solidification must condense smoothly into vivid sculptural Xuanwu, got ${vis95}`);
    assert.equal(xwTestIp.xuanwuHit.visible, true, 'Xuanwu hit volume must activate once visibly solidified');
    assert.equal(xwBreaths, 1, 'Xuanwu breath audio must fire exactly once upon visible solidification');
    stepXw(0.800, -183.0, 60);
    assert.ok(xwTestIp.getXuanwuVisibility() < 0.01, 'Reverse scroll back to 80% must dissolve Xuanwu cleanly to 0');
    xwTestIp.dispose();
    const hudSrc = fs.readFileSync(path.join(ROOT, 'web/js/opening/hud-and-inspect.js'), 'utf8');
    assert.ok(hudSrc.includes('getXuanwuVisibility'), 'hud-and-inspect must smoothly gate Xuanwu label & hit-test by getXuanwuVisibility()');
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.setTimeout = prevSetTimeout;
    globalThis.clearTimeout = prevClearTimeout;
  }
  console.log('[PASS] runtime factory smoke (all 8 opening modules + GLB + water-click callback)');
}

async function testCfPhase() {
  const distDir = path.join(ROOT, 'dist');
  assert.ok(fs.existsSync(distDir), 'Missing dist/ directory — run node scripts/build_cf_pages.mjs');
  const mustExistRegular = [
    'index.html',
    'v7-opening.html',
    '_headers',
    'css/base-hud.css',
    'css/inspect-stage.css',
    'css/epilogue-shichen.css',
    'css/figurine-shop.css',
    'css/prologue.css',
    'css/summit-recall.css',
    'js/v7-opening.js',
    'js/v7-acts34.js',
    'js/v7-audio-engine.js',
    'js/v7-figurine-shop.js',
    'js/opening/scene-data.js',
    'js/opening/materials.js',
    'js/opening/ancient-water-mirror.js',
    'js/opening/mirror-water.js',
    'opening_candidates/ancient_maps/map_01_songxu_ming_wudang.webp',
    'js/opening/terrace-architecture.js',
    'js/opening/zixiao-craft.js',
    'js/opening/zixiao-gate-facade.js',
    'js/opening/zixiao-blender-assets.js',
    'js/opening/zixiao-vestibule.js',
    'js/opening/zixiao-diorama.js',
    'js/opening/environment.js',
    'real_v7/zixiao_diorama/zixiao_hall_cutout.webp',
    'real_v7/zixiao_diorama/zixiao_hall_depth.webp',
    'real_v7/zixiao_diorama/zixiao_zhanqi_peak.webp',
    'js/opening/windows-and-beams.js',
    'js/opening/cloud-ip-apparitions.js',
    'js/opening/feishu-ecosystem.js',
    'js/opening/ip-shaders.js',
    'js/opening/bagua-cursor.js',
    'js/opening/gltf-loader.js',
    'js/opening/summit-dawn.js',
    'js/opening/summit-walk.js',
    'js/opening/summit-ink.js',
    'js/opening/summit-starfall.js',
    'js/opening/summit-veils.js',
    'js/opening/summit-beams-phantom.js',
    'js/opening/summit-master-phantom.js',
    'js/opening/summit-taiji-phantom.js',
    'js/opening/summit-feishu-spirit.js',
    'js/opening/summit-recall.js',
    'js/opening/adaptive-quality.js',
    'js/opening/staged-preloader.js',
    'js/opening/hud-and-inspect.js',
    'js/opening/scroll-and-portal.js',
    'js/opening/summit-golden-hall.js',
    'data/wudang-routes.json',
    'data/wudang-figurines.json',
    'fonts/OFL.txt',
    'fonts/ARPHICPL.txt',
    'fonts/NOTICE.txt',
    'fonts/wudang-serif-regular.woff2',
    'fonts/wudang-kai.woff2',
    'soundtrack/oss_act1_ripples.mp3',
    'soundtrack/oss_act3_eastern_thought.mp3',
    'twelve_beams_baked.glb',
    'models/zixiao_cliff_island.glb',
    'models/zixiao_main_hall.glb',
    'models/tianzhu_golden_hall.glb',
    'models/nanyan_cliff_pine.glb',
    'models/wudang_feishu.glb',
    'models/wudang_taiji_master.glb',
    'models/wudang_xuanwu.glb',
    'models/vitrine_xuanwu.glb',
    'models/vitrine_taiji_master.glb',
    'models/vitrine_twelve_beams.glb',
    'vendor/three/three.module.min.js',
    'vendor/three/three.core.min.js',
    'vendor/three/jsm/libs/meshopt_decoder.module.js'
  ];
  for (const rel of mustExistRegular) {
    const p = path.join(distDir, rel);
    assert.ok(fs.existsSync(p), `Missing dist/${rel}`);
    assert.ok(!fs.lstatSync(p).isSymbolicLink(), `dist/${rel} must be a real file, not a symlink`);
  }
  // Ensure zero symlinks anywhere inside dist/
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      assert.ok(!ent.isSymbolicLink(), `Found symlink inside dist/: ${p}`);
      if (ent.isDirectory()) walk(p);
    }
  }
  walk(distDir);

  // Verify dist/ materialized real web/ contents byte-for-byte (not text symlink stubs)
  const webHtml = fs.readFileSync(path.join(ROOT, 'web/v7-opening.html'));
  const distIndex = fs.readFileSync(path.join(distDir, 'index.html'));
  assert.ok(distIndex.toString('utf8').trimStart().startsWith('<!DOCTYPE html>'), 'dist/index.html must contain real HTML');
  assert.ok(distIndex.equals(webHtml), 'dist/index.html must match web/v7-opening.html byte-for-byte');
  assert.ok(fs.readFileSync(path.join(distDir, 'v7-opening.html')).equals(webHtml), 'dist/v7-opening.html must match web/v7-opening.html');
  for (const rel of ['css/base-hud.css', 'css/inspect-stage.css', 'css/epilogue-shichen.css', 'css/figurine-shop.css', 'css/prologue.css', 'css/summit-recall.css']) {
    assert.ok(
      fs.readFileSync(path.join(distDir, rel)).equals(fs.readFileSync(path.join(ROOT, 'public', rel))),
      `dist/${rel} must match public/${rel} byte-for-byte`
    );
  }
  // Full byte-for-byte parity across ALL web/js/**/*.js, web/data/*.json, and public/real_v7/**/*.json
  function collectFiles(baseDir, relPrefix = '') {
    const out = [];
    for (const ent of fs.readdirSync(baseDir, { withFileTypes: true })) {
      const rel = relPrefix ? `${relPrefix}/${ent.name}` : ent.name;
      const full = path.join(baseDir, ent.name);
      if (ent.isDirectory()) out.push(...collectFiles(full, rel));
      else out.push(rel);
    }
    return out;
  }
  for (const rel of collectFiles(path.join(ROOT, 'web/js'), 'js').filter((f) => f.endsWith('.js'))) {
    assert.ok(
      fs.readFileSync(path.join(distDir, rel)).equals(fs.readFileSync(path.join(ROOT, 'web', rel))),
      `dist/${rel} must match web/${rel} byte-for-byte`
    );
  }
  for (const rel of collectFiles(path.join(ROOT, 'web/data'), 'data').filter((f) => f.endsWith('.json'))) {
    assert.ok(
      fs.readFileSync(path.join(distDir, rel)).equals(fs.readFileSync(path.join(ROOT, 'web', rel))),
      `dist/${rel} must match web/${rel} byte-for-byte`
    );
  }
  for (const rel of collectFiles(path.join(ROOT, 'public/real_v7'), 'real_v7').filter((f) => f.endsWith('.json'))) {
    assert.ok(
      fs.readFileSync(path.join(distDir, rel)).equals(fs.readFileSync(path.join(ROOT, 'public', rel))),
      `dist/${rel} must match public/${rel} byte-for-byte`
    );
  }

  // Cross-check Prologue shot credits against canonical wudang_atlas.json
  const atlasData = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/real_v7/wudang_atlas.json'), 'utf8'));
  const atlasByImg = new Map((atlasData.items || []).map((it) => [it.img, it]));
  const prologueManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/real_v7/prologue_mix/manifest.json'), 'utf8'));
  for (const shot of prologueManifest.shots || []) {
    assert.ok(fs.existsSync(path.join(distDir, shot.src.replace(/^\/+/, ''))), `Missing dist asset for prologue shot ${shot.id}: ${shot.src}`);
    const match = atlasByImg.get(shot.src);
    if (match && match.artist) {
      assert.ok(
        String(shot.credit || '').includes(match.artist),
        `Prologue shot ${shot.id} (${shot.src}) credit "${shot.credit}" must match atlas artist "${match.artist}"`
      );
    }
    if (match && match.license) {
      assert.ok(
        String(shot.credit || '').includes(match.license),
        `Prologue shot ${shot.id} (${shot.src}) credit "${shot.credit}" must match atlas license "${match.license}"`
      );
    }
  }

  for (const it of atlasData.items || []) {
    assert.ok(fs.existsSync(path.join(distDir, it.img.replace(/^\/+/, ''))), `Missing dist atlas image: ${it.img}`);
  }
  // Validate wrangler.jsonc parses as valid JSONC and targets ./dist
  const wranglerPath = path.join(ROOT, 'wrangler.jsonc');
  assert.ok(fs.existsSync(wranglerPath), 'Missing wrangler.jsonc');
  const wranglerRaw = fs.readFileSync(wranglerPath, 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const wranglerCfg = JSON.parse(wranglerRaw);
  assert.equal(wranglerCfg.name, 'wudang-qingyun', 'wrangler.jsonc name must be wudang-qingyun');
  assert.equal(wranglerCfg.assets?.directory, './dist', 'wrangler.jsonc assets.directory must be ./dist');
  const distHeaders = fs.readFileSync(path.join(distDir, '_headers'), 'utf8');
  assert.ok(distHeaders.includes('X-Frame-Options: SAMEORIGIN'), 'dist/_headers must set X-Frame-Options');
  assert.ok(distHeaders.includes("Content-Security-Policy: frame-ancestors 'self'"), 'dist/_headers must set CSP frame-ancestors');
  assert.ok(distHeaders.includes('/models/*'), 'dist/_headers must cache /models/* GLB assets');
  assert.ok(!fs.existsSync(path.join(distDir, 'vendor/three/three.core.js')), 'dist/ must not ship unminified three.core.js');
  assert.ok(!fs.existsSync(path.join(distDir, 'pbr/coast_sand_rocks_02_diff.jpg')), 'dist/ must not ship dead coast_sand_rocks_02 PBR');
  console.log('[PASS] cf phase (dist/ verified symlink-free + byte-parity + minified vendor + valid wrangler.jsonc)');
}

(async () => {
  if (phase === 'css') await testCssPhase();
  else if (phase === 'data-mat') await testDataMatPhase();
  else if (phase === 'water-env') await testWaterEnvPhase();
  else if (phase === 'arch-win') await testArchWinPhase();
  else if (phase === 'full') await testFullPhase();
  else if (phase === 'cf') { await testFullPhase(); await testCfPhase(); }
  else throw new Error(`Unknown phase: ${phase}`);
})().catch((err) => {
  console.error('[FAIL]', err.message);
  process.exit(1);
});
