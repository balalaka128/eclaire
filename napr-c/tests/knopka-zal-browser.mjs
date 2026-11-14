import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { webkit, chromium } from 'playwright';

const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:4361';
const out = new URL('../../proverka/knopka-zal/', import.meta.url);
await mkdir(out, { recursive: true });
const engine = process.env.TEST_ENGINE === 'chromium' ? chromium : webkit;
const browser = await engine.launch({
  executablePath: engine === chromium ? '/home/claude/.cache/ms-playwright/chromium-1247/chrome-linux-arm64/chrome' : '/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',
  headless: true,
  env: { ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: new URL('../scripts/egl-mesa.json', import.meta.url).pathname, EGL_PLATFORM: 'surfaceless', LIBGL_ALWAYS_SOFTWARE: '1' },
});
const checks = [];
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.locator('#search-query').fill("Diabète de type 2, j'habite à Lyon");
    await page.locator('#global-search [type="submit"]').click();
    await page.locator('.card-open').first().click();
    await page.locator('[data-action="prepare-study"]').click();
    await page.locator('main.prepare').waitFor();
    for (const stamp of await page.locator('[data-action="stamp"]').all()) {
      if (await stamp.getAttribute('aria-pressed') === 'false') await stamp.click();
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1700);
    const button = page.locator('[data-action="open-salle"]');
    assert.equal(await button.innerText(), 'À vous de jouer');
    assert.equal(await page.locator('#salle-start-hint').innerText(), 'Scannez le code et aidez Michel à trouver son étude.');
    assert.equal(await button.getAttribute('aria-describedby'), 'salle-start-hint');
    const placement = await page.locator('.salle-invitation').evaluate(el => ({
      previousContainsQuestions: !!el.previousElementSibling?.querySelector('.questions-list'),
      nextIsLetter: el.nextElementSibling?.classList.contains('letter-block'),
      gap: el.getBoundingClientRect().top - el.previousElementSibling.getBoundingClientRect().bottom,
      buttonWidth: el.querySelector('button').getBoundingClientRect().width,
      availableWidth: el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft) - parseFloat(getComputedStyle(el).paddingRight),
      pageOverflow: document.documentElement.scrollWidth > innerWidth,
    }));
    assert.ok(placement.previousContainsQuestions);
    assert.ok(placement.nextIsLetter);
    assert.ok(placement.gap <= 40);
    assert.equal(placement.pageOverflow, false);
    if (width === 390) assert.ok(Math.abs(placement.buttonWidth - placement.availableWidth) < 2);
    await page.screenshot({ path: new URL('prepare-' + width + '-full.png', out).pathname, fullPage: true });
    await page.locator('.salle-invitation').evaluate(el => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 260));
    await page.screenshot({ path: new URL('prepare-' + width + '.png', out).pathname });
    const box = await button.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= 844);
    const target = 'https://eclaire-carnet-de-route.vercel.app/salle?restart=1';
    // Observe the actual navigation without contacting the production room.
    await page.route(target, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' }));
    await Promise.all([page.waitForURL(target), button.click()]);
    assert.equal(page.url(), target);
    assert.deepEqual(errors, []);
    checks.push({ width, height: 844, placement, navigation: page.url(), errors });
    await page.close();
  }
  await writeFile(new URL('checks.json', out), JSON.stringify(checks, null, 2) + '\n');
  console.log(JSON.stringify(checks, null, 2));
} finally {
  await browser.close();
}
