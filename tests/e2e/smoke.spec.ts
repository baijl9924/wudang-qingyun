import { expect, test, type Page } from '@playwright/test';

interface RuntimeTelemetry {
  consoleErrors: string[];
  pageErrors: string[];
  failedResponses: string[];
  cspViolations: string[];
}

function attachTelemetry(page: Page): RuntimeTelemetry {
  const telemetry: RuntimeTelemetry = {
    consoleErrors: [],
    pageErrors: [],
    failedResponses: [],
    cspViolations: [],
  };
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      telemetry.consoleErrors.push(txt);
      if (/Content Security Policy/i.test(txt)) {
        telemetry.cspViolations.push(txt);
      }
    }
  });
  page.on('pageerror', (err) => {
    telemetry.pageErrors.push(err.message || String(err));
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      telemetry.failedResponses.push(`${res.status()} ${res.url()}`);
    }
  });
  return telemetry;
}

test.describe('《青云问道 · 武当》Zero-Regression E2E Smoke (Strict CSP + Real Chromium)', () => {
  test('cold-start unlocks rapidly, passes strict CSP, traverses all 5 acts, opens Shichen modal & Epilogue', async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);
    const navStart = Date.now();

    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    const cspHeader = response?.headers()['content-security-policy'] ?? '';
    expect(cspHeader).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(cspHeader).toContain("style-src 'self'");
    expect(cspHeader).toContain("media-src 'self'");
    expect(cspHeader).not.toContain('unsafe-inline');
    expect(response?.headers()['access-control-allow-origin']).toBeUndefined();

    // 1. Cold-start preloader unlocks rapidly without 3.4s artificial floor or 39s shader stall
    const enterBtn = page.locator('#enterBtn');
    const enterMutedBtn = page.locator('#enterMutedBtn');
    await expect(page.locator('#heroVeil')).toHaveClass(/\bready\b/, { timeout: 25_000 });
    await expect(enterBtn).toBeEnabled();
    await expect(enterMutedBtn).toBeEnabled();
    const unlockElapsedMs = Date.now() - navStart;
    expect(unlockElapsedMs).toBeLessThan(25_000);

    // Diagnostics hooks exist on window
    const hasDiagnostics = await page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      return Boolean(w.__WUDANG_PERF__ && w.__WUDANG_AUDIO__);
    });
    expect(hasDiagnostics).toBe(true);

    // 2. Enter muted -> Borderless Poxiao cinema prologue launches under strict CSP -> skip cleanly into Act 1 Terrace 1
    await enterMutedBtn.click();
    const interludeRoot = page.locator('#wudangInterlude');
    await expect(interludeRoot).toBeVisible({ timeout: 8_000 });
    await expect(interludeRoot).toHaveAttribute('aria-label', /序幕/);
    await expect(interludeRoot.locator('.wdi-location')).toHaveCount(0);
    await expect(interludeRoot.locator('.wdi-btn-sound')).toHaveCount(0);
    await expect(interludeRoot.locator('.wdi-bar-item')).toHaveCount(4);
    await page.waitForTimeout(450);
    await page.locator('.wdi-btn-skip').click();

    await expect(page.locator('body')).not.toHaveClass(/\blocked\b/, { timeout: 45_000 });
    await expect(page.locator('#audioBtn')).toBeVisible();
    await expect(page.locator('#routeBtn')).toHaveCount(0);
    await expect(page.locator('#altReadoutNum')).toContainText('180M');

    // 3. Click Terrace 1 Mirror Pool canvas without errors
    await page.mouse.click(720, 620);
    await page.waitForTimeout(300);

    // 4. Traverse all 5 acts via Altitude Ruler stops (Taizipo -> Zixiao -> Nanyan -> Golden Summit)
    let prevAltM = 180;
    for (const [stopP, expectedAltM, expectedPlace] of [
      ['0.16', 600, '太子坡'],
      ['0.44', 780, '紫霄宫'],
      ['0.66', 1050, '南岩绝壁'],
      ['0.855', 1612, '天柱金顶'],
    ] as const) {
      const stopBtn = page.locator(`.alt-stop[data-p="${stopP}"]`);
      await stopBtn.click();
      await expect(stopBtn).toHaveClass(/\bactive\b/);
      await expect(page.locator('#altReadoutPlace')).toContainText(expectedPlace);
      // Route camera damping approaches targetP asymptotically under SwiftShader (~1-10 fps),
      // so verify the numeric readout climbs monotonically and converges within 15m of the stop.
      let reachedAltM = 0;
      await expect
        .poll(
          async () => {
            const text = (await page.locator('#altReadoutNum').textContent())?.trim() ?? '';
            const match = /^ALT\s+(\d+)M$/.exec(text);
            reachedAltM = match ? Number(match[1]) : NaN;
            return (
              Number.isFinite(reachedAltM) &&
              reachedAltM > prevAltM &&
              Math.abs(reachedAltM - expectedAltM) <= 15
            );
          },
          {
            timeout: 25_000,
            message: `expected #altReadoutNum to converge near ${expectedAltM}M at stop ${stopP}`,
          },
        )
        .toBe(true);
      prevAltM = reachedAltM;
    }

    // At Golden Summit arrival (0.855 VIEW), Taiji seal stays hidden until phantoms dissolve (>= 0.96)
    await expect(page.locator('#shichenTrigger')).not.toHaveClass(/\bvisible\b/);

    // 5. Open Epilogue via Altitude Ruler's final stop & trigger Shichen Modal (111°E 100-ke dual-sided postcard)
    await page.locator('.alt-stop[data-p="1.00"]').click();
    await expect(page.locator('#epilogueSection')).not.toHaveAttribute('inert', '', {
      timeout: 10_000,
    });
    await expect(page.locator('#wcatCount')).toContainText('/ 34', { timeout: 10_000 });
    await expect(page.locator('#epiAccordionList .epi-acc-item')).toHaveCount(5, {
      timeout: 10_000,
    });
    await expect(page.locator('#replayIntroBtn')).toBeVisible();

    // Wait for smooth scrollToEpilogue animation to settle before interacting with poem actions
    await page.waitForTimeout(900);
    await page.locator('#epiOpenShichenBtn').scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);

    // Open Shichen postcard modal and verify non-empty 1440x960 front/back canvas + flip
    await page.locator('#epiOpenShichenBtn').click();
    await expect(page.locator('#shichenModal')).toHaveClass(/\bopen\b/, { timeout: 8_000 });
    await expect(page.locator('#shichenDaoistCode')).toContainText('百刻');
    const canvasPixelsOk = await page.evaluate(() => {
      const front = document.getElementById('shichenFrontCanvas') as HTMLCanvasElement | null;
      const back = document.getElementById('shichenBackCanvas') as HTMLCanvasElement | null;
      if (!front || !back) return false;
      const fCtx = front.getContext('2d');
      const bCtx = back.getContext('2d');
      if (!fCtx || !bCtx) return false;
      const fd = fCtx.getImageData(700, 460, 4, 4).data;
      const bd = bCtx.getImageData(700, 460, 4, 4).data;
      return fd.some((v) => v > 0) && bd.some((v) => v > 0);
    });
    expect(canvasPixelsOk).toBe(true);

    await page.locator('#shichenFlipBtn').click();
    await page.waitForTimeout(250);
    await page.locator('#shichenCloseBtn').click();
    await expect(page.locator('#shichenModal')).not.toHaveClass(/\bopen\b/);

    // Scroll to 5-figurine 3D Cultural Vitrine & verify lazy mount + tab switch
    await page.locator('#epiShopSection').scrollIntoViewIfNeeded();
    const vitrineTabs = page.locator('#epiShopSection .fig-shelf-tab');
    await expect(vitrineTabs).toHaveCount(5, { timeout: 10_000 });
    await vitrineTabs.nth(2).click();
    await expect(vitrineTabs.nth(2)).toHaveAttribute('aria-selected', 'true');

    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
  });

  test('supports prefers-reduced-motion with instant unlock and zero errors', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    const telemetry = attachTelemetry(page);

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#heroVeil')).toHaveClass(/\bready\b/, { timeout: 25_000 });
    await page.locator('#enterMutedBtn').click();
    await expect(page.locator('#wudangInterlude')).toBeVisible({ timeout: 10_000 });
    await page.locator('.wdi-btn-skip').click();
    await expect(page.locator('body')).not.toHaveClass(/\blocked\b/, { timeout: 45_000 });

    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
    await context.close();
  });

  test('adapts cleanly on mobile portrait viewport (390x844) with zero errors', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    const telemetry = attachTelemetry(page);

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#heroVeil')).toHaveClass(/\bready\b/, { timeout: 25_000 });
    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowX).toBeLessThanOrEqual(2);

    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    expect(telemetry.consoleErrors).toEqual([]);
    expect(telemetry.failedResponses).toEqual([]);
    await context.close();
  });

  test('serves branded strict-CSP 404.html on unknown routes with zero CSP violations', async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const telemetry = attachTelemetry(page);

    const res = await page.goto('/nonexistent-wudang-route', { waitUntil: 'networkidle' });
    expect(res?.status()).toBe(404);
    const cspHeader = res?.headers()['content-security-policy'] ?? '';
    expect(cspHeader).toContain("style-src 'self'");
    expect(cspHeader).not.toContain('unsafe-inline');
    expect(res?.headers()['cache-control'] ?? '').toContain('no-store');
    await expect(page.locator('h1')).toContainText('山雾遮石阶');
    await expect(page.locator('a[href="/"]')).toBeVisible();

    const styles404 = await page.evaluate(() => ({
      htmlBg: getComputedStyle(document.documentElement).backgroundColor,
      bodyBgImage: getComputedStyle(document.body).backgroundImage,
    }));
    expect(styles404.htmlBg).toBe('rgb(9, 12, 16)');
    expect(styles404.bodyBgImage).toContain('radial-gradient');

    expect(telemetry.cspViolations).toEqual([]);
    expect(telemetry.pageErrors).toEqual([]);
    const unexpectedFailedResponses = telemetry.failedResponses.filter(
      (entry) => !entry.endsWith('/nonexistent-wudang-route'),
    );
    expect(unexpectedFailedResponses).toEqual([]);
    const unexpectedConsoleErrors = telemetry.consoleErrors.filter(
      (msg) => !msg.includes('status of 404'),
    );
    expect(unexpectedConsoleErrors).toEqual([]);
    await context.close();
  });
});
