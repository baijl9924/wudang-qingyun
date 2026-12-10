#!/usr/bin/env node
/**
 * Wudang V7 《青云问道 · 武当》 Comprehensive Live QA, Red-Line & 7-Stage Visual Harness
 * Uses Node 22 built-in fetch + WebSocket + CDP against headless Chromium (SwiftShader WebGL).
 *
 * Verifies:
 *  1. Zero console errors, zero uncaught exceptions, zero HTTP >= 400, zero failed requests
 *  2. Zero /assets/ (AI-generated image) requests, zero <video> tags, zero .mp4 requests, zero visible form elements
 *  3. Decoupled JSONs (/data/wudang-scenes/lighting/routes.json), Sprite Atlas (/real_v7/wudang_atlas.*), local GSAP (/vendor/gsap/*)
 *  4. Prologue LRU Red-Line: scrub across 0..99 frames and assert getPrologueStats().cacheSize <= 16
 *  5. Walking Speed Red-Line: #journey height >= 1000vh, single mouseWheel (deltaY: 120) moves progress < 0.025 with smooth damping
 *  6. 7 full-window 1440x900 PNGs + clean Golden Dawn 360 & Magazine Routes scratch shots + 9:16 (1080x1920) & 3:4 (1200x1600) PNG exports
 *  7. Preserved archive routes (/v4.html & /classic.html) HTTP 200 OK
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME_BIN = '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const DEFAULT_URL = 'http://45.207.221.151:8088/';
const DEFAULT_OUT_DIR = '/root/.gemini/antigravity/brain/04de657e-4144-4902-b652-982ee2eee3f2';
const VIEWPORT = { width: 1440, height: 900 };

function parseArgs(argv) {
  const args = { url: DEFAULT_URL, outDir: DEFAULT_OUT_DIR, port: 9237 };
  for (const a of argv.slice(2)) {
    if (a.startsWith('--url=')) args.url = a.slice(6);
    else if (a.startsWith('--out-dir=')) args.outDir = a.slice(10);
    else if (a.startsWith('--port=')) args.port = Number(a.slice(7)) || 9237;
  }
  return args;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pngDimensions(buf) {
  if (!buf || buf.length < 24) return { width: 0, height: 0 };
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('CDP connect timeout')), 10000);
      this.ws.addEventListener('open', () => { clearTimeout(t); resolve(); });
      this.ws.addEventListener('error', (err) => { clearTimeout(t); reject(new Error(`CDP error: ${err?.message || 'unknown'}`)); });
    });
    this.ws.addEventListener('message', (evt) => {
      let msg;
      try { msg = JSON.parse(typeof evt.data === 'string' ? evt.data : evt.data.toString()); } catch { return; }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      } else if (msg.method) {
        const cbs = this.listeners.get(msg.method);
        if (cbs) for (const cb of cbs) cb(msg.params);
      }
    });
  }

  on(method, cb) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(cb);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP timeout: ${method}`));
        }
      }, 35000);
      this.pending.set(id, {
        resolve: (res) => { clearTimeout(timer); resolve(res); },
        reject: (err) => { clearTimeout(timer); reject(err); },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalJS(expression, awaitPromise = true) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
    if (res.exceptionDetails) {
      const text = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'Eval exception';
      throw new Error(`Runtime.evaluate failed: ${text}`);
    }
    return res.result?.value;
  }

  async capturePng(outPath) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
    return outPath;
  }

  async clickElement(selector) {
    const rect = await this.evalJS(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, disabled: !!el.disabled };
    })()`);
    if (!rect || rect.w === 0 || rect.h === 0) throw new Error(`Element not visible: ${selector}`);
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rect.x, y: rect.y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
    return rect;
  }

  async wheelOnce(deltaY = 120, x = 720, y = 450) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY });
  }

  close() { try { this.ws?.close(); } catch {} }
}

async function launchChrome(port, userDataDir) {
  const proc = spawn(CHROME_BIN, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    `--remote-debugging-port=${port}`,
    `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let stderrBuf = '';
  proc.stderr.on('data', (c) => { stderrBuf = (stderrBuf + c.toString()).slice(-6000); });

  const deadline = Date.now() + 18000;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) throw new Error(`Chromium exited (${proc.exitCode}): ${stderrBuf}`);
    try {
      const resp = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (resp.ok) {
        const targets = await resp.json();
        const page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return { proc, wsUrl: page.webSocketDebuggerUrl };
      }
    } catch {}
    await sleep(200);
  }
  proc.kill('SIGKILL');
  throw new Error(`Timed out waiting for CDP on ${port}`);
}

async function killChrome(proc, userDataDir) {
  if (proc && proc.exitCode === null) {
    try { proc.kill('SIGTERM'); } catch {}
    const end = Date.now() + 2500;
    while (proc.exitCode === null && Date.now() < end) await sleep(100);
    if (proc.exitCode === null) try { proc.kill('SIGKILL'); } catch {}
  }
  if (userDataDir) try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
}

async function waitForCondition(fn, timeoutMs = 30000, pollMs = 200) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const v = await fn();
    if (v) return v;
    await sleep(pollMs);
  }
  return null;
}

async function waitFrames(cdp, count = 4) {
  await cdp.evalJS(`new Promise((resolve) => {
    let n = ${count};
    function step() { if (--n <= 0) resolve(true); else requestAnimationFrame(step); }
    requestAnimationFrame(step);
  })`);
}

async function main() {
  const args = parseArgs(process.argv);
  const scratchDir = path.join(args.outDir, 'scratch');
  fs.mkdirSync(scratchDir, { recursive: true });
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wudang-v7-chrome-'));
  let proc = null;
  let cdp = null;

  const consoleErrors = [];
  const consoleWarnings = [];
  const pageExceptions = [];
  const httpErrors = [];
  const failedRequests = [];
  const loadedUrls = new Map();
  const reqUrlById = new Map();

  try {
    const launched = await launchChrome(args.port, userDataDir);
    proc = launched.proc;
    cdp = new CDPClient(launched.wsUrl);
    await cdp.connect();

    cdp.on('Runtime.consoleAPICalled', (p) => {
      const text = (p.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ');
      if (p.type === 'error') consoleErrors.push({ text });
      else if (p.type === 'warning') consoleWarnings.push(text);
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      const d = p.exceptionDetails;
      pageExceptions.push({ text: d.exception?.description || d.text || 'Uncaught', url: d.url, line: d.lineNumber });
    });
    cdp.on('Log.entryAdded', (p) => {
      if (p.entry?.level === 'error') consoleErrors.push({ text: `[Log] ${p.entry.text}`, url: p.entry.url });
    });
    cdp.on('Network.requestWillBeSent', (p) => reqUrlById.set(p.requestId, p.request.url));
    cdp.on('Network.responseReceived', (p) => {
      loadedUrls.set(p.response.url, p.response.status);
      if (p.response.status >= 400) httpErrors.push({ url: p.response.url, status: p.response.status, type: p.type });
    });
    cdp.on('Network.loadingFailed', (p) => {
      if (!p.canceled) failedRequests.push({ url: reqUrlById.get(p.requestId) || '(unknown)', errorText: p.errorText });
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const loadFired = new Promise((r) => cdp.on('Page.loadEventFired', r));
    await cdp.send('Page.navigate', { url: args.url });
    await Promise.race([loadFired, sleep(25000)]);

    const checks = {};
    const screenshots = {};

    // 1. Wait for V7 boot + WebGL + assets loaded
    const ready = await waitForCondition(
      () => cdp.evalJS(`(() => {
        const st = window.__WUDANG_V7__?.getState?.();
        return !!(st && st.webglReady && st.atlasCount >= 16);
      })()`),
      35000,
      220
    );
    checks.ready = !!ready;
    if (!ready) throw new Error('Timed out waiting for window.__WUDANG_V7__ webglReady');

    // Wait a moment for hero real photos + animated cloud canvas to paint cleanly
    await waitForCondition(
      () => cdp.evalJS(`Boolean(window.__WUDANG_V7__.getState().assetsLoaded)`),
      15000,
      250
    );
    await sleep(900);
    await waitFrames(cdp, 6);

    // Stage 1: Hero Landing (序 · 启门 · 玄岳门)
    console.error('[v7] 1/9 Capturing Hero Landing (v7_01_hero_xuanyue.png)...');
    checks.heroAudit = await cdp.evalJS(`(() => {
      const cta = document.getElementById('enterSoundBtn');
      const guide = document.getElementById('heroGuideLink');
      const back = document.getElementById('heroLayerBack');
      const title = document.getElementById('heroLayerTitle');
      const arch = document.getElementById('heroLayerArch');
      const pines = document.getElementById('heroLayerPines');
      const canvas = document.getElementById('heroCloudCanvas');
      const vis = (el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.05;
      };
      return {
        stage: window.__WUDANG_V7__.getState().stage,
        has4Layers: vis(back) && vis(title) && vis(arch) && vis(pines),
        hasCloudCanvas: vis(canvas) && canvas.width > 0 && canvas.height > 0,
        hasEnterSoundCta: vis(cta),
        ctaText: cta?.textContent?.trim() || '',
        hasHeroGuideLink: vis(guide),
        guideText: guide?.textContent?.trim() || '',
      };
    })()`);
    screenshots.v7_01_hero_xuanyue = await cdp.capturePng(path.join(args.outDir, 'v7_01_hero_xuanyue.png'));

    // DOM Hygiene Audit: 0 <video>, 0 visible form elements, #journey >= 1000vh
    checks.domAudit = await cdp.evalJS(`(() => {
      const videoCount = document.querySelectorAll('video').length;
      const visibleInputs = Array.from(document.querySelectorAll('input, textarea, select')).filter((el) => {
        const s = getComputedStyle(el); const r = el.getBoundingClientRect();
        return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0.01 && r.width > 0 && r.height > 0;
      }).length;
      const journey = document.getElementById('journey');
      const ruler = document.getElementById('altRuler');
      const landing = document.getElementById('v7Landing');
      const journeyHeightPx = journey ? Math.round(journey.getBoundingClientRect().height) : 0;
      const vhRatio = journeyHeightPx / Math.max(1, window.innerHeight);
      return {
        videoCount,
        visibleInputs,
        hasJourney: !!journey,
        journeyHeightPx,
        journeyVh: Number((vhRatio * 100).toFixed(1)),
        journeyHeightOk: vhRatio >= 10.0,
        hasAltRuler: !!ruler,
        hasV7Landing: !!landing,
        zeroVideoAndZeroForms: videoCount === 0 && visibleInputs === 0,
      };
    })()`);

    // Stage 2: Mid-Prologue "穿云入山" 100-frame canvas + LRU <= 16 across 0..99!
    console.error('[v7] 2/9 Scrubbing 100-frame Prologue across 0..99 & checking LRU <= 16...');
    let maxLruSeen = 0;
    const lruTrace = [];
    const scrubPoints = [0.0, 0.11, 0.22, 0.33, 0.44, 0.56, 0.67, 0.78, 0.89, 0.99];
    for (const sp of scrubPoints) {
      await cdp.evalJS(`window.__WUDANG_V7__.scrubPrologue(${sp})`);
      await sleep(160);
      await waitFrames(cdp, 2);
      const stats = await cdp.evalJS(`window.__WUDANG_V7__.getPrologueStats()`);
      const sz = stats?.cacheSize ?? -1;
      if (sz > maxLruSeen) maxLruSeen = sz;
      lruTrace.push({ p: sp, frame: stats?.currentFrame, cacheSize: sz, evicted: stats?.evictedCount });
    }
    // Position at mid-prologue (p = 0.56 -> chapter 2 "穿云 · 拾级 · 青石古道", word-by-word de-blur calligraphy + ~523M)
    await cdp.evalJS(`window.__WUDANG_V7__.scrubPrologue(0.56)`);
    await sleep(650);
    await waitFrames(cdp, 5);
    const proMidStats = await cdp.evalJS(`(() => {
      const stats = window.__WUDANG_V7__.getPrologueStats();
      const overlay = document.getElementById('v7Prologue');
      const altText = document.getElementById('proAlt')?.textContent?.trim() || '';
      const labelText = document.getElementById('proLabel')?.textContent?.trim() || '';
      const litTokens = document.querySelectorAll('#proText .lit, #proText .is-lit, #proText span').length;
      const canvas = document.getElementById('prologueCanvas');
      return {
        ...stats,
        overlayActive: !!overlay?.classList.contains('on'),
        altText,
        labelText,
        tokenCount: litTokens,
        canvasW: canvas?.width || 0,
        canvasH: canvas?.height || 0,
      };
    })()`);
    if ((proMidStats?.cacheSize ?? 0) > maxLruSeen) maxLruSeen = proMidStats.cacheSize;
    checks.prologueLru = {
      maxLruSeen,
      finalCacheSize: proMidStats?.cacheSize ?? -1,
      evictedCount: proMidStats?.evictedCount ?? 0,
      altText: proMidStats?.altText,
      labelText: proMidStats?.labelText,
      tokenCount: proMidStats?.tokenCount,
      overlayActive: proMidStats?.overlayActive,
      withinBudget: maxLruSeen >= 0 && maxLruSeen <= 16 && (proMidStats?.cacheSize ?? 99) <= 16,
      trace: lruTrace,
    };
    console.error(`[v7]     Prologue LRU maxSeen=${maxLruSeen}, evicted=${proMidStats?.evictedCount}, alt="${proMidStats?.altText}"`);
    screenshots.v7_02_prologue_clouds = await cdp.capturePng(path.join(args.outDir, 'v7_02_prologue_clouds.png'));

    // Enter walking mode cleanly via skipPrologue()
    console.error('[v7] 3/9 Testing Walking Speed Red-Line (single deltaY=120 mouseWheel + smooth damping)...');
    await cdp.evalJS(`window.__WUDANG_V7__.skipPrologue()`);
    await sleep(500);
    await waitFrames(cdp, 5);

    // Position cleanly at p = 0.12 (Act I) and wait for complete stillness
    await cdp.evalJS(`window.__WUDANG_V7__.setProgress(0.12)`);
    await waitFrames(cdp, 3);

    const beforeWheel = await cdp.evalJS(`(() => {
      const s = window.__WUDANG_V7__.getState();
      return { progress: s.progress, targetProgress: s.targetProgress, scrollY: window.scrollY, activeDamp: s.activeDamp };
    })()`);

    // Dispatch ONE real mouseWheel step (deltaY: 120)
    await cdp.wheelOnce(120, 720, 450);
    // Wait until native scroll fires & at least 1 rAF ticks (early damped sample)
    await waitForCondition(
      () => cdp.evalJS(`(() => {
        const s = window.__WUDANG_V7__.getState();
        return s.targetProgress > ${beforeWheel.targetProgress} + 0.0005 && s.progress > ${beforeWheel.progress};
      })()`),
      15000,
      120
    );
    const afterWheelEarly = await cdp.evalJS(`(() => {
      const s = window.__WUDANG_V7__.getState();
      return { progress: s.progress, targetProgress: s.targetProgress, scrollY: window.scrollY, activeDamp: s.activeDamp };
    })()`);

    // Wait for true rAF damping convergence (under SwiftShader 1-2fps, dt is clamped to 0.05s)
    const wheelSamples = [afterWheelEarly.progress];
    await waitForCondition(
      async () => {
        const s = await cdp.evalJS(`(() => {
          const st = window.__WUDANG_V7__.getState();
          return { progress: st.progress, targetProgress: st.targetProgress };
        })()`);
        wheelSamples.push(s.progress);
        return Math.abs(s.progress - s.targetProgress) < 0.002;
      },
      45000,
      300
    );
    const afterWheelSettled = await cdp.evalJS(`(() => {
      const s = window.__WUDANG_V7__.getState();
      return { progress: s.progress, targetProgress: s.targetProgress, scrollY: window.scrollY, activeDamp: s.activeDamp };
    })()`);

    const targetDelta = Number((afterWheelSettled.targetProgress - beforeWheel.targetProgress).toFixed(5));
    const settledDelta = Number((afterWheelSettled.progress - beforeWheel.progress).toFixed(5));
    const earlyDelta = Number((afterWheelEarly.progress - beforeWheel.progress).toFixed(5));
    const monotonic = wheelSamples.every((v, idx) => idx === 0 || v >= wheelSamples[idx - 1] - 0.0001);
    const converged = Math.abs(afterWheelSettled.progress - afterWheelSettled.targetProgress) < 0.0025;
    const smoothDamped = earlyDelta > 0 && earlyDelta < settledDelta && monotonic && converged;
    checks.walkingSpeed = {
      journeyVh: checks.domAudit.journeyVh,
      beforeWheel,
      afterWheelEarly,
      afterWheelSettled,
      targetDelta,
      earlyDelta,
      settledDelta,
      sampleCount: wheelSamples.length,
      monotonic,
      converged,
      slowEnough: targetDelta > 0.0005 && targetDelta < 0.025 && settledDelta > 0.0005 && settledDelta < 0.025,
      smoothConverged: smoothDamped,
      passed: checks.domAudit.journeyHeightOk && targetDelta > 0.0005 && targetDelta < 0.025 && settledDelta < 0.025 && smoothDamped,
    };
    console.error(`[v7]     Wheel(120) delta: early=${earlyDelta}, settled=${settledDelta} (target=${targetDelta}), samples=${wheelSamples.length}, damp=${afterWheelSettled.activeDamp}`);

    // Stage 3: Act I (720m 太子坡) ascending bluestone cloud-road + 九曲红墙 + Altitude Ruler HUD (ALT 720M)
    console.error('[v7] 4/9 Capturing Act I Taizipo Red Wall (v7_03_act1_redwall_beams.png)...');
    await cdp.evalJS(`window.__WUDANG_V7__.setProgress(0.145)`);
    await waitFrames(cdp, 4);
    screenshots.v7_03b_act1_approach_scratch = await cdp.capturePng(path.join(scratchDir, 'v7_03b_act1_approach.png'));

    await cdp.evalJS(`window.__WUDANG_V7__.setProgress(0.185)`);
    await waitFrames(cdp, 4);
    const act1State = await cdp.evalJS(`(() => {
      const s = window.__WUDANG_V7__.getState();
      const altHud = document.getElementById('rulerAltText')?.textContent?.trim() || '';
      const placeHud = document.getElementById('rulerPlaceText')?.textContent?.trim() || '';
      const bannerTitle = document.getElementById('actTitle')?.textContent?.trim() || '';
      return { ...s, altHud, placeHud, bannerTitle };
    })()`);
    checks.act1Taizipo = {
      progress: act1State.progress,
      altitudeM: act1State.altitudeM,
      actId: act1State.actId,
      cameraY: act1State.cameraPos?.y ?? act1State.cameraPos?.[1] ?? null,
      altHud: act1State.altHud,
      placeHud: act1State.placeHud,
      bannerTitle: act1State.bannerTitle,
      altitudeOk: act1State.altitudeM >= 700 && act1State.altitudeM <= 740,
    };
    screenshots.v7_03_act1_redwall_beams = await cdp.capturePng(path.join(args.outDir, 'v7_03_act1_redwall_beams.png'));

    // Stage 4: Close-up inspection of 3D 「一柱十二梁」 mortise-tenon artifact (expanded joinery + editorial drawer)
    console.error('[v7] 5/9 Focusing 3D 「一柱十二梁」 artifact, waiting for full 2.4s fly-in (inspectMix>=0.985) & expanding joinery...');
    await cdp.evalJS(`window.__WUDANG_V7__.setProgress(0.155)`);
    await waitFrames(cdp, 2);
    await cdp.evalJS(`window.__WUDANG_V7__.focusNode('twelve_beams')`);
    // Wait until the 2.4s cubic ease-in-out focus fly-in actually finishes in rAF time!
    const flyInDone = await waitForCondition(
      () => cdp.evalJS(`(() => {
        const s = window.__WUDANG_V7__.getState();
        return (typeof s.inspectMix === 'number' ? s.inspectMix : 0) >= 0.985;
      })()`),
      75000,
      350
    );
    await cdp.evalJS(`window.__WUDANG_V7__.toggleExplode(true)`);
    // Let radial mortise-tenon explode damping settle (~18 rAF ticks)
    await waitFrames(cdp, 18);
    const artifactCheck = await cdp.evalJS(`(() => {
      const drawer = document.getElementById('inspectDrawer');
      const controls = document.getElementById('artifactControls');
      const title = document.getElementById('drawerTitle')?.textContent?.trim() || '';
      const btnText = document.getElementById('explodeToggleBtn')?.textContent?.trim() || '';
      const st = window.__WUDANG_V7__.getState();
      return {
        isInspecting: st.isInspecting,
        focusedNodeId: st.focusedNodeId,
        inspectMix: st.inspectMix ?? null,
        flyInCompleted: Boolean(${Boolean(flyInDone)}),
        artifactExploded: st.artifactExploded,
        drawerOpen: !!drawer?.classList.contains('open'),
        controlsVisible: !!(controls && !controls.hidden && getComputedStyle(controls).display !== 'none'),
        drawerTitle: title,
        explodeBtnText: btnText,
      };
    })()`);
    checks.twelveBeams3D = {
      ...artifactCheck,
      passed: artifactCheck.isInspecting && artifactCheck.focusedNodeId === 'twelve_beams' && artifactCheck.flyInCompleted && artifactCheck.artifactExploded && artifactCheck.drawerOpen && artifactCheck.controlsVisible,
    };
    console.error(`[v7]     Twelve-Beams flyIn=${artifactCheck.flyInCompleted} (inspectMix=${artifactCheck.inspectMix}), exploded=${artifactCheck.artifactExploded}`);
    screenshots.v7_04_artifact_twelve_beams = await cdp.capturePng(path.join(args.outDir, 'v7_04_artifact_twelve_beams.png'));

    // Release focus cleanly
    await cdp.evalJS(`window.__WUDANG_V7__.releaseFocus()`);
    await waitFrames(cdp, 2);

    // Check Act II (800m 紫霄宫) along the climb, then Stage 5: Act III (1050m 南岩宫) cliffside + 3D clouds + Nanyan Dragon Incense
    console.error('[v7] 6/9 Checking Act II (800m) & capturing Act III Nanyan Cliff Clouds + Dragon Incense (v7_05_act3_nanyan_cliff.png)...');
    await cdp.evalJS(`window.__WUDANG_V7__.setProgress(0.39)`);
    await waitFrames(cdp, 3);
    const act2State = await cdp.evalJS(`window.__WUDANG_V7__.getState()`);

    await cdp.evalJS(`window.__WUDANG_V7__.setProgress(0.525)`);
    await waitFrames(cdp, 4);
    const act3State = await cdp.evalJS(`(() => {
      const s = window.__WUDANG_V7__.getState();
      const altHud = document.getElementById('rulerAltText')?.textContent?.trim() || '';
      const bannerTitle = document.getElementById('actTitle')?.textContent?.trim() || '';
      return { ...s, altHud, bannerTitle };
    })()`);
    screenshots.v7_05_act3_nanyan_cliff = await cdp.capturePng(path.join(args.outDir, 'v7_05_act3_nanyan_cliff.png'));

    await cdp.evalJS(`window.__WUDANG_V7__.setProgress(0.615)`);
    await waitFrames(cdp, 4);
    const act3UpperState = await cdp.evalJS(`window.__WUDANG_V7__.getState()`);
    screenshots.v7_05b_nanyan_santianmen_scratch = await cdp.capturePng(path.join(scratchDir, 'v7_05b_nanyan_santianmen.png'));

    const act1CamY = act1State.cameraPos?.y ?? act1State.cameraPos?.[1] ?? 0;
    const act2CamY = act2State.cameraPos?.y ?? act2State.cameraPos?.[1] ?? 0;
    const act3CamY = act3State.cameraPos?.y ?? act3State.cameraPos?.[1] ?? 0;
    checks.act2AndAct3 = {
      act2ActId: act2State.actId,
      act2AltM: act2State.altitudeM,
      act2CameraY: act2CamY,
      act3ActId: act3State.actId,
      act3AltM: act3State.altitudeM,
      act3CameraY: act3CamY,
      act3UpperAltM: act3UpperState.altitudeM,
      act3AltHud: act3State.altHud,
      act3BannerTitle: act3State.bannerTitle,
      monotonicClimb:
        act2State.altitudeM > act1State.altitudeM &&
        act3State.altitudeM > act2State.altitudeM &&
        act3UpperState.altitudeM > act3State.altitudeM &&
        act3CamY > act1CamY + 5.0,
    };

    // Stage 6: Act IV (1612m 天柱峰金顶) 360° Golden Dawn Cloud Sea + sealed 「武当云海时辰帖」
    console.error('[v7] 7/9 Capturing Act IV Golden Summit 360° Dawn + Sealed Shichen Card (v7_06_act4_jinding_shichen.png)...');
    await cdp.evalJS(`window.__WUDANG_V7__.setProgress(0.84)`);
    await sleep(1000);
    await waitFrames(cdp, 6);
    const act4State = await cdp.evalJS(`(() => {
      const s = window.__WUDANG_V7__.getState();
      const altHud = document.getElementById('rulerAltText')?.textContent?.trim() || '';
      const triggerVis = (() => {
        const el = document.getElementById('shichenTrigger');
        if (!el) return false;
        const cs = getComputedStyle(el);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.1;
      })();
      return { ...s, altHud, triggerVis };
    })()`);
    // Save clean unobstructed 360° Golden Dawn Cloud Sea to scratch for visual inspection too
    screenshots.v7_06a_jinding_dawn_360_scratch = await cdp.capturePng(path.join(scratchDir, 'v7_06a_jinding_dawn_360.png'));

    // Open Shichen Card & perform seal + swapSealChar + export 9:16 & 3:4
    await cdp.evalJS(`window.__WUDANG_V7__.openShichenCard('jinding_dawn')`);
    await sleep(450);
    await waitFrames(cdp, 4);
    await cdp.evalJS(`window.__WUDANG_V7__.triggerSeal(0.48, 0.52)`);
    await waitForCondition(
      () => cdp.evalJS(`Boolean(window.__WUDANG_V7__.getState().shichenSealed)`),
      10000,
      150
    );
    await sleep(700);
    await waitFrames(cdp, 5);
    screenshots.v7_06_act4_jinding_shichen = await cdp.capturePng(path.join(args.outDir, 'v7_06_act4_jinding_shichen.png'));

    const cardExports = await cdp.evalJS(`(() => {
      const wp = window.__WUDANG_V7__.exportWallpaper916();
      const pc = window.__WUDANG_V7__.exportPostcard34();
      const swapped = window.__WUDANG_V7__.swapSealChar('道');
      const st = window.__WUDANG_V7__.getState();
      const daoistCode = document.getElementById('ritualDaoistCode')?.textContent?.trim() || '';
      return {
        shichenOpen: st.shichenOpen,
        shichenSealed: st.shichenSealed,
        daoistCode,
        swapRes: swapped ? (swapped.sealChar || 'ok') : null,
        wpDataUrl: wp?.dataUrl || null,
        pcDataUrl: pc?.dataUrl || null,
        wpW: wp?.width || 0,
        wpH: wp?.height || 0,
        pcW: pc?.width || 0,
        pcH: pc?.height || 0,
      };
    })()`);

    let wpDims = { width: 0, height: 0 }, wpBytes = 0;
    let pcDims = { width: 0, height: 0 }, pcBytes = 0;
    const wpPath = path.join(scratchDir, 'v7_export_916.png');
    const pcPath = path.join(scratchDir, 'v7_export_34.png');
    if (cardExports.wpDataUrl?.startsWith('data:image/png;base64,')) {
      const b = Buffer.from(cardExports.wpDataUrl.slice('data:image/png;base64,'.length), 'base64');
      fs.writeFileSync(wpPath, b);
      wpBytes = b.length; wpDims = pngDimensions(b);
    }
    if (cardExports.pcDataUrl?.startsWith('data:image/png;base64,')) {
      const b = Buffer.from(cardExports.pcDataUrl.slice('data:image/png;base64,'.length), 'base64');
      fs.writeFileSync(pcPath, b);
      pcBytes = b.length; pcDims = pngDimensions(b);
    }
    checks.act4AndShichen = {
      altitudeM: act4State.altitudeM,
      actId: act4State.actId,
      altHud: act4State.altHud,
      dawnMix: act4State.dawnMix,
      summitTriggerVisible: act4State.triggerVis,
      reachedSummit: act4State.altitudeM >= 1580,
      sealed: cardExports.shichenSealed,
      daoistCode: cardExports.daoistCode,
      wallpaper: { path: wpPath, ...wpDims, bytes: wpBytes, valid: wpDims.width === 1080 && wpDims.height === 1920 && wpBytes > 40000 },
      postcard: { path: pcPath, ...pcDims, bytes: pcBytes, valid: pcDims.width === 1200 && pcDims.height === 1600 && pcBytes > 40000 },
    };
    console.error(`[v7]     Shichen sealed! 9:16=${wpDims.width}x${wpDims.height} (${wpBytes}B), 3:4=${pcDims.width}x${pcDims.height} (${pcBytes}B)`);

    // Close Shichen modal cleanly
    await cdp.clickElement('#shichenCloseBtn');
    await sleep(400);

    // Stage 7: Act V 2D Oriental Magazine Guide (#v7Landing)
    console.error('[v7] 8/9 Scrolling to Act V 2D Oriental Magazine Guide (v7_07_act5_magazine_guide.png)...');
    await cdp.evalJS(`window.__WUDANG_V7__.scrollToGuide()`);
    await sleep(1400);
    await waitFrames(cdp, 5);
    const guideCheck = await cdp.evalJS(`(() => {
      const g = document.getElementById('v7Landing');
      if (!g) return { exists: false };
      const r = g.getBoundingClientRect();
      const atlasCount = window.__WUDANG_V7__.getAtlasCount();
      const atlasCards = g.querySelectorAll('#atlasGrid > *').length;
      const atlasTabs = g.querySelectorAll('#atlasTabs button').length;
      const routesCount = g.querySelectorAll('#routesGrid > *').length;
      const routesText = document.getElementById('routesGrid')?.textContent || '';
      const practicalCards = g.querySelectorAll('#practicalInfoGrid > *').length;
      const seasonsCards = g.querySelectorAll('#seasonsGrid > *').length;
      const officialLinks = g.querySelectorAll('#officialLinks a, #officialBar a').length;
      const bodyBg = getComputedStyle(g.querySelector('.v7-landing-body') || g).backgroundColor;
      return {
        exists: true,
        inViewport: r.top < window.innerHeight && r.bottom > 0,
        atlasCount,
        atlasCards,
        atlasTabs,
        routesCount,
        hasQiongtaiAndNanyan: routesText.includes('琼台') && routesText.includes('南岩'),
        practicalCards,
        seasonsCards,
        officialLinks,
        bodyBg,
      };
    })()`);
    checks.act5Guide = {
      ...guideCheck,
      passed: guideCheck.exists && guideCheck.inViewport && guideCheck.atlasCount >= 16 && guideCheck.atlasCards >= 16 && guideCheck.routesCount >= 2 && guideCheck.hasQiongtaiAndNanyan && guideCheck.practicalCards >= 2,
    };
    screenshots.v7_07_act5_magazine_guide = await cdp.capturePng(path.join(args.outDir, 'v7_07_act5_magazine_guide.png'));

    // Also capture routes & practical tips section inside #v7Landing into scratch so we visually verify them too!
    await cdp.evalJS(`document.getElementById('routesSection')?.scrollIntoView({ behavior: 'instant', block: 'start' })`);
    await sleep(450);
    await waitFrames(cdp, 4);
    screenshots.v7_07b_magazine_routes_scratch = await cdp.capturePng(path.join(scratchDir, 'v7_07b_magazine_routes.png'));

    // 9. Strict Network, Zero-AI, Zero-MP4 & Preserved Archive Route Audit
    console.error('[v7] 9/9 Auditing network assets (0 /assets/ AI, 0 .mp4, JSONs, Atlas, GSAP, /v4.html, /classic.html)...');
    const aiRequests = [];
    const mp4Requests = [];
    const loadedPaths = new Set();
    for (const [u, status] of loadedUrls.entries()) {
      try {
        const p = new URL(u).pathname;
        if (p.startsWith('/assets/')) aiRequests.push({ path: p, status });
        if (p.toLowerCase().endsWith('.mp4')) mp4Requests.push({ path: p, status });
        if (status >= 200 && status < 400) loadedPaths.add(p);
      } catch {}
    }
    const requiredPaths = [
      '/data/wudang-scenes.json',
      '/data/wudang-lighting.json',
      '/data/wudang-routes.json',
      '/real_v7/wudang_atlas.webp',
      '/real_v7/wudang_atlas.json',
      '/vendor/gsap/index.js',
      '/vendor/gsap/ScrollTrigger.js',
    ];
    const missingRequired = requiredPaths.filter((p) => !loadedPaths.has(p));

    // Verify preserved archive pages (/v4.html & /classic.html)
    const origin = new URL(args.url).origin;
    const [v4Resp, classicResp] = await Promise.all([
      fetch(`${origin}/v4.html`, { method: 'HEAD' }).catch(() => ({ status: 0 })),
      fetch(`${origin}/classic.html`, { method: 'HEAD' }).catch(() => ({ status: 0 })),
    ]);

    checks.networkAndRedLines = {
      aiRequests,
      mp4Requests,
      missingRequired,
      totalLoadedUrls: loadedUrls.size,
      v4Status: v4Resp.status,
      classicStatus: classicResp.status,
      passed:
        aiRequests.length === 0 &&
        mp4Requests.length === 0 &&
        missingRequired.length === 0 &&
        v4Resp.status === 200 &&
        classicResp.status === 200,
    };

    const allPassed =
      consoleErrors.length === 0 &&
      pageExceptions.length === 0 &&
      httpErrors.length === 0 &&
      failedRequests.length === 0 &&
      checks.ready &&
      checks.heroAudit.has4Layers &&
      checks.heroAudit.hasCloudCanvas &&
      checks.heroAudit.hasEnterSoundCta &&
      checks.heroAudit.hasHeroGuideLink &&
      checks.domAudit.zeroVideoAndZeroForms &&
      checks.domAudit.journeyHeightOk &&
      checks.prologueLru.withinBudget &&
      checks.walkingSpeed.passed &&
      checks.act1Taizipo.altitudeOk &&
      checks.twelveBeams3D.passed &&
      checks.act2AndAct3.monotonicClimb &&
      checks.act4AndShichen.reachedSummit &&
      checks.act4AndShichen.sealed &&
      checks.act4AndShichen.wallpaper.valid &&
      checks.act4AndShichen.postcard.valid &&
      checks.act5Guide.passed &&
      checks.networkAndRedLines.passed;

    const summary = {
      mode: 'v7-final',
      url: args.url,
      allPassed,
      counts: {
        consoleErrors: consoleErrors.length,
        consoleWarnings: consoleWarnings.length,
        pageExceptions: pageExceptions.length,
        httpErrors: httpErrors.length,
        failedRequests: failedRequests.length,
        loadedResources: loadedUrls.size,
      },
      checks,
      screenshots,
      consoleErrors,
      consoleWarnings,
      pageExceptions,
      httpErrors,
      failedRequests,
    };
    console.log(JSON.stringify(summary, null, 2));
    if (!allPassed) process.exitCode = 1;
  } finally {
    if (cdp) cdp.close();
    await killChrome(proc, userDataDir);
  }
}

main().catch((err) => {
  console.error('[verify_v7] FATAL:', err?.stack || err);
  process.exit(1);
});
