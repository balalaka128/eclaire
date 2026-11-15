import assert from 'node:assert/strict';
import { access, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';

const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:4361';
const out = process.env.SEARCH_SCREENSHOTS || fileURLToPath(new URL('../proverka/kruzhok/kadry/', import.meta.url));
await mkdir(out, { recursive: true });

for (const engine of [chromium, webkit]) {
  let executablePath = engine.executablePath();
  try { await access(executablePath); }
  catch {
    executablePath = engine === webkit
      ? '/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh'
      : '/home/claude/.cache/ms-playwright/chromium-1247/chrome-linux-arm64/chrome';
  }
  const browser = await engine.launch({ headless: true, executablePath, env: {
    ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: fileURLToPath(new URL('../scripts/egl-mesa.json', import.meta.url)),
    EGL_PLATFORM: 'surfaceless', LIBGL_ALWAYS_SOFTWARE: '1',
  } });
  try {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      const context = await browser.newContext({ viewport });
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(origin);
      const input = page.locator('#search-query');
      const button = page.locator('#global-search button[type="submit"]');
      await input.fill('diabète');
      await page.evaluate(() => document.fonts.ready);
      // WebKit can defer the home entrance until the next style update.
      await page.waitForFunction(() => {
        const cover = document.querySelector('.nadia-cover');
        const transform = getComputedStyle(cover).transform;
        return cover.classList.contains('home-arrived') && (transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)');
      });
      await page.waitForTimeout(650); // Let the existing home entrance settle.
      const boxes = () => page.locator('#global-search, #search-query, #global-search button').evaluateAll(nodes =>
        nodes.map(node => { const { x, y, width, height } = node.getBoundingClientRect(); return { x, y, width, height }; }));
      const before = await boxes();
      const oldButton = await button.elementHandle();
      const historyLength = await page.evaluate(() => history.length);
      const start = Date.now();
      if (viewport.width === 390) await button.dblclick();
      else await input.press('Enter');
      assert.equal(await button.isDisabled(), true, 'disabled immediately');
      assert.equal(await button.getAttribute('aria-busy'), 'true');
      assert.equal(await page.locator('.nadia-search-spinner').isVisible(), true);
      assert.equal(await page.locator('#announcer').textContent(), 'Recherche en cours…');
      assert.equal(await page.locator('#announcer').getAttribute('aria-live'), 'polite');
      // Repeated Enter and even a direct submit must not start a second search.
      await input.press('Enter');
      await page.locator('#global-search').evaluate(form => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      await page.waitForTimeout(Math.max(0, 500 - (Date.now() - start)));
      assert.equal(await page.locator('main.results').count(), 0);
      assert.deepEqual(await boxes(), before, 'search controls do not move or resize');
      assert.equal(await button.isDisabled(), true);
      await page.screenshot({ path: join(out, `${engine.name()}-${viewport.width}-poisk.png`) });
      await page.locator('main.results [data-study]').first().waitFor();
      const elapsed = Date.now() - start;
      assert.ok(elapsed >= 1500 && elapsed < 5000, `search took ${elapsed}ms`);
      assert.equal(await oldButton.evaluate(node => node.disabled), false, 'button restored before leaving home');
      assert.equal(await oldButton.getAttribute('aria-busy'), 'false');
      assert.equal(await page.evaluate(() => history.length), historyLength + 1, 'one search navigation');
      assert.match(await page.locator('main h1').textContent(), /diabète/);
      await page.waitForTimeout(600);
      await page.screenshot({ path: join(out, `${engine.name()}-${viewport.width}-itog.png`) });
      await page.goBack();
      await button.waitFor();
      assert.equal(await button.isEnabled(), true);

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await input.press('Enter');
      assert.equal(await page.locator('.nadia-search-spinner').evaluate(node => getComputedStyle(node).animationName), 'nadia-search-pulse');
      const frames = await page.locator('.nadia-search-spinner').evaluate(node => node.getAnimations()[0].effect.getKeyframes());
      assert.ok(frames.every(frame => !('transform' in frame)), 'reduced motion never rotates');
      await page.locator('main.results').waitFor();
      await page.goBack();
      await button.waitFor();
      // Leaving during the delay must not redirect when the pending search completes.
      await input.press('Enter');
      await page.locator('.nadia-help a').first().click();
      await page.locator('main.library').waitFor();
      await page.waitForTimeout(1800);
      assert.equal(await page.locator('main.library').count(), 1);
      assert.deepEqual(errors, []);
      await context.close();
      console.log(`${engine.name()} ${viewport.width}: search delay, duplicate submits, stable layout, reduced motion and navigation OK`);
    }
  } finally { await browser.close(); }
}
console.log(`Search screenshots: ${out}`);
