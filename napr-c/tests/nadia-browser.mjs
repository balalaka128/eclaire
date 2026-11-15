import { homedir } from 'node:os';
import assert from 'node:assert/strict';
import { access, mkdir, readFile, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { webkit } from 'playwright';

const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:4361';
const source = process.env.NADIA_SOURCE || fileURLToPath(new URL('../../donnees-organisateurs', import.meta.url));
const sourceInfo = await stat(source).catch(error => {
  if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
  throw error;
});
if (!sourceInfo?.isDirectory()) throw Error(`Organizer data directory not found: ${source}. Set NADIA_SOURCE to use another directory.`);
const out = process.env.NADIA_SCREENSHOTS || fileURLToPath(new URL('../.tmp/nadia-screenshots', import.meta.url));
const read = async path => JSON.parse(await readFile(path, 'utf8'));
const { studies } = await read(new URL('../public/studies.json', import.meta.url));
const files = (await readdir(join(source, 'studies_vulgarized_from_raw_data'))).filter(f => /^NCT\d+\.json$/.test(f)).sort();
assert.equal(files.length, 20);
assert.equal(studies.length, 20);
assert.deepEqual(studies.map(s => s.nct_id), files.map(f => f.slice(0, -5)));
let executablePath = webkit.executablePath();
try { await access(executablePath); }
catch { executablePath = join(homedir(), '.cache/ms-playwright/webkit-2370/pw_run.sh'); }
const browser = await webkit.launch({ headless: true, executablePath, env: {
  ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: fileURLToPath(new URL('../scripts/egl-mesa.json', import.meta.url)),
  EGL_PLATFORM: 'surfaceless', LIBGL_ALWAYS_SOFTWARE: '1',
} });
const errors = [], external = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.route('**/*', route => {
  if (new URL(route.request().url()).origin !== origin) { external.push(route.request().url()); return route.abort(); }
  return route.continue();
});
const page = await context.newPage();
page.on('pageerror', error => errors.push(String(error)));
const bytes = (actual, expected, label) => {
  assert.equal(typeof actual, 'string', label);
  assert.deepEqual(Buffer.from(actual, 'utf8'), Buffer.from(expected, 'utf8'), label);
};
async function assertLayout() {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no horizontal overflow');
  const small = await page.locator('button:visible, a:visible, input:visible').evaluateAll(elements => elements
    .filter(el => !el.classList.contains('skip-link'))
    .filter(el => { const r = el.getBoundingClientRect(); return r.width < 44 || r.height < 44; })
    .map(el => el.outerHTML));
  assert.deepEqual(small, [], 'all visible controls are at least 44px');
}
async function screenshot(name) {
  await page.evaluate(() => document.fonts.ready);
  assert.deepEqual(await page.evaluate(() => [...document.fonts].map(font => font.status)), ['loaded', 'loaded'], 'both brand fonts load');
  await page.waitForTimeout(600);
  await assertLayout();
  await page.screenshot({ path: join(out, name), fullPage: true });
}
async function search(q) {
  await page.goto(origin);
  await page.locator('#search-query').fill(q);
  await page.getByRole('button', { name: 'Lancer la recherche', exact: true }).click();
  await page.locator('main.results').waitFor();
}
async function assertFilledRows(label) {
  // Resizing can place a card underneath the pointer and trigger its hover lift.
  await page.mouse.move(0, 0);
  await page.locator('.nadia-card').evaluateAll(async cards => {
    await Promise.all(cards.flatMap(card => card.getAnimations().map(animation => animation.finished.catch(() => {}))));
  });
  const gaps = await page.locator('.nadia-grid').evaluate(grid => {
    const bounds = grid.getBoundingClientRect();
    const rows = [];
    for (const card of grid.children) {
      const rect = card.getBoundingClientRect();
      let row = rows.find(row => Math.abs(row.top - rect.top) < 2);
      if (!row) rows.push(row = { top: rect.top, left: rect.left, right: rect.right, bottoms: [] });
      row.left = Math.min(row.left, rect.left);
      row.right = Math.max(row.right, rect.right);
      row.bottoms.push(rect.bottom);
    }
    return rows.filter(row => Math.abs(row.left - bounds.left) > 2
      || Math.abs(row.right - bounds.right) > 2
      || Math.max(...row.bottoms) - Math.min(...row.bottoms) > 2);
  });
  assert.deepEqual(gaps, [], `${label}: every row fills the content column with equal card heights`);
}
try {
  await import('./nadia-search-browser.mjs');
  await mkdir(out, { recursive: true });
  // A fixed column count used to leave half the results column empty.
  for (const [query, count] of [['migraine', 1], ['épilepsie', 2], ['diabète', 3], ['cancer', 7]]) {
    await search(query);
    assert.equal(await page.locator('[data-study]').count(), count);
    for (const width of [390, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await assertFilledRows(`${query} at ${width}px`);
      await assertLayout();
    }
  }
  await page.goto(origin);
  await page.locator('h1').waitFor();
  for (const width of [390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    assert.equal(await page.locator('#global-search').evaluate(form => {
      const rect = form.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth;
    }), true, `search remains on the first screen at ${width}px`);
    assert.equal(await page.locator('.nadia-help').evaluate(help => {
      const cover = help.closest('.nadia-cover').getBoundingClientRect();
      return [...help.querySelectorAll('a')].every(link => {
        const rect = link.getBoundingClientRect();
        return rect.left >= cover.left && rect.right <= cover.right;
      });
    }), true, `home help links are not clipped at ${width}px`);
  }
  bytes(await page.locator('h1').textContent(), 'Chercher une étude clinique', 'home title');
  assert.equal(await page.locator('.route [aria-current="step"]').textContent(), 'Répondre');
  assert.equal(await page.locator('[data-study]').count(), 2);
  for (const id of ['NCT00377858', 'NCT03559257']) {
    const original = await read(join(source, 'studies_vulgarized_from_raw_data', `${id}.json`));
    bytes(await page.locator(`[data-study="${id}"] h3`).textContent(), original.title_patient, `${id} card title`);
    bytes(await page.locator(`[data-study="${id}"] .nadia-summary`).textContent(), original.summary, `${id} card summary`);
  }
  await screenshot('accueil-1440x900.png');
  await page.setViewportSize({ width: 390, height: 844 });
  bytes(await page.locator('.nadia-help a').first().textContent(), 'Pas encore de diagnostic précis\u00a0?', 'interface question punctuation');
  bytes(await page.locator('#search-query').getAttribute('placeholder'), 'Ex.\u00a0: migraine, diabète, épilepsie…', 'interface colon punctuation');
  await screenshot('accueil-390x844.png');
  await page.getByRole('link', { name: 'Pas encore de diagnostic précis ?', exact: true }).click();
  await page.locator('main.library').waitFor();
  bytes(await page.locator('.nadia-list-intro').textContent(), 'Parcourez les études par maladie.', 'diagnosis help');
  assert.equal(await page.locator('[data-study]').count(), 20);
  await assertFilledRows('diagnosis list');
  await page.goBack();
  await page.getByRole('link', { name: 'Vous cherchez pour un proche ?', exact: true }).click();
  await page.locator('main.library').waitFor();
  bytes(await page.locator('.nadia-list-intro').textContent(), 'Les fiches se lisent de la même façon pour un proche.', 'relative help');
  await assertFilledRows('relative list');
  for (const q of ['diabète', 'diabete', 'Diabète', 'migraine', 'épilepsie', 'cancer', 'cœur', 'coeur']) {
    await search(q);
    assert.ok(await page.locator('[data-study]').count() > 0, q);
    bytes(await page.locator('h1').textContent(), `Résultats pour «\u00a0${q}\u00a0»`, 'result heading');
    assert.equal(await page.locator('.route [aria-current="step"]').textContent(), 'Résultats');
    assert.ok(!decodeURIComponent(page.url()).includes(q), 'health query stays out of the URL');
    if (q === 'migraine') assert.equal(await page.locator('[data-study]').first().getAttribute('data-study'), 'NCT03559257');
    if (q === 'diabète') {
      assert.deepEqual((await page.locator('[data-study]').evaluateAll(nodes => nodes.slice(0, 2).map(node => node.dataset.study))).sort(), ['NCT00377858', 'NCT04308291']);
      const quoteLines = await page.locator('h1').evaluate(el => {
        const text = el.firstChild;
        const value = text.textContent;
        const top = index => {
          const range = document.createRange();
          range.setStart(text, index); range.setEnd(text, index + 1);
          return range.getBoundingClientRect().top;
        };
        return [top(value.indexOf('«')), top(value.indexOf('«') + 2), top(value.lastIndexOf('»') - 2), top(value.lastIndexOf('»'))];
      });
      assert.equal(quoteLines[0], quoteLines[1], 'opening quote stays with the first word at 390px');
      assert.equal(quoteLines[2], quoteLines[3], 'closing quote stays with the last word at 390px');
      await screenshot('resultats-diabete-390x844.png');
      await page.setViewportSize({ width: 1440, height: 900 });
      await screenshot('resultats-diabete-1440x900.png');
      await page.locator('[data-study="NCT00377858"]').click();
      await page.locator('main.study').waitFor();
      await page.goBack();
      await page.locator('main.results').waitFor();
      bytes(await page.locator('h1').textContent(), `Résultats pour «\u00a0${q}\u00a0»`, 'browser Back');
      await page.goForward();
      await page.locator('main.study').waitFor();
      await page.getByRole('link', { name: '← Retour aux résultats', exact: true }).click();
      await page.locator('main.results').waitFor();
      bytes(await page.locator('h1').textContent(), `Résultats pour «\u00a0${q}\u00a0»`, 'return link');
      await page.setViewportSize({ width: 390, height: 844 });
    }
  }
  await search('xyzzy qwerty');
  bytes(await page.locator('.nadia-empty p').textContent(), 'Aucune étude ne correspond à ces mots. Essayez\u00a0: migraine, diabète, épilepsie, cancer.', 'empty search');
  await page.getByRole('button', { name: 'Voir les 20 études', exact: true }).click();
  assert.equal(await page.locator('[data-study]').count(), 20);
  await assertFilledRows('all studies');
  await assertLayout();

  const fields = ['title_patient', 'summary', 'explain', 'who', 'participation', 'where_text', 'why'];
  for (const file of files) {
    const original = await read(join(source, 'studies_vulgarized_from_raw_data', file));
    const stored = studies.find(s => s.nct_id === original.nct_id);
    await page.goto(`${origin}/#etude/${original.nct_id}`);
    await page.locator('main.study').waitFor();
    assert.equal(await page.locator('.route [aria-current="step"]').textContent(), 'Comprendre');
    for (const field of fields) {
      bytes(stored[field], original[field], `${file} stored ${field}`);
      bytes(await page.locator(`[data-nadia="${field}"]`).textContent(), original[field], `${file} DOM ${field}`);
    }
    bytes(await page.locator('[data-nadia="nct_id"]').textContent(), `Étude ${original.nct_id}`, `${file} ID`);
    for (const field of ['participation_steps', 'ask_doctor']) {
      const actual = await page.locator(`[data-nadia="${field}"] li`).allTextContents();
      assert.equal(actual.length, original[field].length);
      assert.equal(stored[field].length, original[field].length);
      original[field].forEach((text, i) => {
        bytes(actual[i], text, `${file} DOM ${field}.${i}`);
        bytes(stored[field][i], text, `${file} stored ${field}.${i}`);
      });
    }
    bytes(stored.results.short, original.results.short, `${file} stored short`);
    bytes(stored.results.detailed, original.results.detailed, `${file} stored detailed`);
    bytes(await page.locator('[data-nadia="results.short"]').textContent(), original.results.short, `${file} DOM short`);
    const detailed = await page.locator('[data-nadia="results.detailed"] p').allTextContents();
    const chunks = original.results.detailed.split('\n');
    assert.equal(detailed.length, chunks.length);
    chunks.forEach((text, i) => bytes(detailed[i], text, `${file} DOM detailed paragraph ${i}`));
    const expectedStatus = stored.overallStatus === 'TERMINATED'
      ? 'Étude arrêtée plus tôt que prévu · résultats disponibles' : 'Étude terminée · résultats disponibles';
    bytes(await page.locator('.nadia-study-header .nadia-status').textContent(), expectedStatus, `${file} status`);
    assert.deepEqual(await page.locator('.nadia-study h2').allTextContents(), [
      'Présentation générale', 'Résultats', 'Résultats complets', 'Pourquoi cette recherche a-t-elle été menée\u00a0?',
      'Pourquoi participer à ce type d’études\u00a0?', 'Pour qui était-ce fait\u00a0?', 'Comment ces résultats ont-ils été obtenus\u00a0?',
      'À quoi ressemblait la participation\u00a0?', 'Où\u00a0?', 'Que demander à mon médecin\u00a0?',
    ]);
    assert.equal(await page.getByRole('button', { name: /participer|contacter le centre/i }).count(), 0);
    assert.ok(!(await page.locator('main').textContent()).includes(stored.studyType));
    await assertLayout();
    if (original.nct_id === 'NCT03559257') {
      await page.getByRole('button', { name: 'Lire les résultats complets', exact: true }).click();
      assert.equal(await page.locator('[data-nadia="results.detailed"]').isVisible(), true);
      await screenshot('etude-NCT03559257-390x844.png');
      await page.setViewportSize({ width: 1440, height: 900 });
      await screenshot('etude-NCT03559257-1440x900.png');
      await page.getByRole('button', { name: 'Masquer', exact: true }).click();
      assert.equal(await page.locator('[data-nadia="results.detailed"]').isVisible(), false);
      await page.setViewportSize({ width: 390, height: 844 });
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(origin);
  await page.locator('.nadia-cover').waitFor();
  assert.equal(await page.locator('.nadia-cover').evaluate(el => getComputedStyle(el).animationName), 'none');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('.skip-link').evaluate(el => el === document.activeElement && getComputedStyle(el).opacity === '1'), true, 'keyboard skip link is visible');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('main').evaluate(el => el === document.activeElement), true, 'skip link focuses content');
  assert.equal(await page.locator('.skip-link').evaluate(el => getComputedStyle(el).opacity), '0', 'skip link is hidden after use');
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
  // The old questionnaire and links sent by the vote page keep the original data.
  const legacyRequests = [];
  page.on('request', request => { if (request.url().endsWith('.json')) legacyRequests.push(request.url()); });
  await page.goto(`${origin}/?legacy=1`);
  await page.locator('[data-action="start"][data-value="type2"]').click();
  // main.ts intentionally ignores answers for 500ms after start (double-click guard).
  // With reduced motion, Playwright can click the visible answer inside that window.
  // This waits for the known interaction guard, not for rendering or network activity.
  await page.waitForTimeout(550);
  await page.locator('.lantern-answers [data-action="answer"][data-value="me"]').click();
  await page.locator('.lantern-answers [data-value="type2"]').waitFor();
  assert.ok(legacyRequests.some(url => url.endsWith('/studies-legacy.json')));
  await page.goto(`${origin}/?study=NCT05651919&age=55%E2%80%9364&city=Lyon`);
  await page.locator('main.study h1').waitFor();
  assert.ok((await page.locator('main.study').textContent()).includes('NCT05651919'));
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log('WebKit: 20/20 Nadia records byte-identical in JSON and DOM; search, history, mobile/desktop, reduced motion and offline requests checked.');
  console.log(`Screenshots: ${out}`);
} finally { await browser.close(); }
