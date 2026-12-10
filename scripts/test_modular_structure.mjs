#!/usr/bin/env node
/**
 * TDD & Structural Verification Suite for 《青云问道 · 武当》 Modularization.
 * Usage: node scripts/test_modular_structure.mjs --phase=css|data-mat|water-env|arch-win|full|cf
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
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

function parseRelativeImports(rel) {
  const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const out = [];
  const rx = /from\s+['"](\.[^'"]+)['"]/g;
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
    '/css/epilogue-shichen.css'
  ];
  let lastIdx = -1;
  for (const href of expectedCss) {
    const idx = htmlTxt.indexOf(`href="${href}`);
    assert.ok(idx > lastIdx, `Expected <link> for ${href} in exact cascade order`);
    lastIdx = idx;
    const diskRel = path.join('web', href.slice(1));
    assert.ok(fs.existsSync(path.join(ROOT, diskRel)), `Missing ${diskRel}`);
    assert.ok(fs.statSync(path.join(ROOT, diskRel)).size > 2000, `${diskRel} unexpectedly small`);
  }

  const symlinkPath = path.join(ROOT, 'public', 'css');
  const lst = fs.lstatSync(symlinkPath);
  assert.ok(lst.isSymbolicLink(), 'public/css must be a symlink');
  assert.equal(fs.readlinkSync(symlinkPath), '../web/css', 'public/css symlink target must be ../web/css');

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
  assert.equal(dataMod.WINDOWS.length, 10, 'WINDOWS must have 10 Terrace 1-2 palace entries');
  assert.equal(dataMod.STAGES[0].maxP, 0.085, 'STAGES[0].maxP must remain 0.085');
  assert.equal(dataMod.redWallInnerX(0), dataMod.redWallCenterX(0) - 0.33, 'redWallInnerX offset mismatch');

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

  for (const f of fs.readdirSync(path.join(ROOT, 'web/js'))) {
    if (f.endsWith('.js')) checkSyntax(path.posix.join('web/js', f));
  }
  for (const f of fs.readdirSync(path.join(ROOT, 'web/js/opening'))) {
    if (f.endsWith('.js')) checkSyntax(path.posix.join('web/js/opening', f));
  }
  assertAcyclic(['web/js/v7-opening.js']);
  console.log(`[PASS] full phase (v7-opening.js=${openingLines} lines, v7-opening.html=${readLines('web/v7-opening.html').length} lines)`);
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
    'js/v7-opening.js',
    'js/v7-audio-engine.js',
    'js/opening/scene-data.js',
    'js/opening/materials.js',
    'js/opening/mirror-water.js',
    'js/opening/terrace-architecture.js',
    'js/opening/environment.js',
    'js/opening/windows-and-beams.js',
    'js/opening/hud-and-inspect.js',
    'js/opening/scroll-and-portal.js',
    'data/wudang-routes.json',
    'fonts/OFL.txt',
    'fonts/wudang-serif-regular.woff2',
    'fonts/wudang-kai.woff2',
    'soundtrack/oss_act1_ripples.mp3',
    'twelve_beams_baked.glb'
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
  assert.ok(fs.existsSync(path.join(ROOT, 'wrangler.jsonc')), 'Missing wrangler.jsonc');
  console.log('[PASS] cf phase (dist/ verified symlink-free)');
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
