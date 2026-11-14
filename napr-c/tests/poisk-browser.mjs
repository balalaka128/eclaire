import assert from 'node:assert/strict';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { webkit } from 'playwright';
import copy from '../src/copy.json' with { type: 'json' };
import { searchStudies, searchPlace, searchableStudy } from '../src/search-index.mjs';

// Run after npm run build:
// node scripts/run-integration.mjs tests/poisk-browser.mjs
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:4361';
const out = fileURLToPath(new URL('../../proverka/', import.meta.url));
await mkdir(out, { recursive: true });
const { studies } = JSON.parse(await readFile(new URL('../public/studies.json', import.meta.url), 'utf8'));
let executablePath = webkit.executablePath();
try { await access(executablePath); }
catch { executablePath = '/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh'; }
const browser = await webkit.launch({ headless: true, executablePath, env: {
  ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: fileURLToPath(new URL('../scripts/egl-mesa.json', import.meta.url)),
  EGL_PLATFORM: 'surfaceless', LIBGL_ALWAYS_SOFTWARE: '1',
} });
const errors = [];
const report = { viewport: { width: 390, height: 844 }, engine: 'WebKit', queries: [], scroll: {}, checks: [] };
const contexts = [];
async function mobile(record = false) {
  const context = await browser.newContext({ viewport: report.viewport, isMobile: true, hasTouch: true,
    ...(record ? { recordVideo: { dir: `${out}video-raw`, size: report.viewport } } : {}),
  });
  contexts.push(context);
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(15000);
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.locator('#global-search').waitFor();
  await page.evaluate(() => document.fonts.ready);
  return { page, context };
}
async function layout(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(overflow, false, 'No horizontal overflow');
}
async function scrollBothWays(page) {
  return page.evaluate(async () => {
    const frames = [];
    let previous = performance.now();
    const run = target => new Promise(resolve => {
      const from = scrollY, started = performance.now(), duration = Math.max(1200, Math.abs(target-from)/1.8);
      function step(now) {
        frames.push(now-previous); previous=now;
        const progress = Math.min(1, (now-started)/duration);
        scrollTo(0, from+(target-from)*progress);
        if (progress < 1) requestAnimationFrame(step); else resolve();
      }
      requestAnimationFrame(step);
    });
    const bottom = document.documentElement.scrollHeight-innerHeight;
    await run(bottom);
    const reachedBottom = Math.abs(scrollY-bottom) < 3;
    await run(0);
    return { reachedBottom, returnedToTop: scrollY === 0, frames: frames.length, maxFrameGapMs: Math.round(Math.max(...frames)), height: bottom+innerHeight };
  });
}
async function saveVideo(page, context, name) {
  const video = page.video();
  await context.close();
  await video.saveAs(`${out}${name}.webm`);
  await video.delete();
}

try {
  const home = await mobile(true);
  await layout(home.page);
  assert.equal(await home.page.locator('#composer').count(), 0);
  const firstScreen = await home.page.locator('.search-cover').evaluate(el => {
    const box = el.getBoundingClientRect(); return { top: box.top, bottom: box.bottom, viewport: innerHeight };
  });
  assert.ok(firstScreen.top >= 0 && firstScreen.bottom <= firstScreen.viewport, JSON.stringify(firstScreen));
  assert.equal(await home.page.locator('.search-examples button').count(), 3);
  assert.ok((await home.page.locator('#search-note').innerText()).includes(String(studies.filter(searchableStudy).length)));
  report.firstScreen = firstScreen;
  await home.page.screenshot({ path: `${out}glavnaya.png` });
  report.scroll.home = await scrollBothWays(home.page);
  assert.ok(report.scroll.home.reachedBottom && report.scroll.home.returnedToTop);
  await saveVideo(home.page, home.context, 'glavnaya-scroll');

  const main = await mobile(true);
  const { page } = main;
  const queries = [...copy.search.searchExamples, "j'ai du diabète, je vis à Lyon"];
  const network = [];
  page.on('request', request => network.push(request.url()));
  for (const [index, query] of queries.entries()) {
    if (index) {
      await page.locator('.brand').click();
      await page.locator('#search-query').waitFor();
    }
    const start = network.length;
    if (index < 3) await page.locator('.search-examples button').nth(index).click();
    else {
      await page.locator('#search-query').fill(query);
      await page.locator('#global-search [type="submit"]').click();
    }
    await page.locator('.results .study-list').waitFor();
    const expected = searchStudies(studies, query);
    assert.deepEqual(await page.locator('.results .study-card').evaluateAll(cards => cards.map(c => c.dataset.study)), expected.studies.map(s => s.id));
    assert.equal(network.length, start, 'Submitting a search makes no network request');
    await layout(page);
    const card = page.locator('.study-card').first();
    assert.equal(await page.locator('.results [data-study="NCT06630182"]').count(), 0);
    for (const study of expected.studies) {
      const resultCard = page.locator(`.results [data-study="${study.id}"]`);
      assert.ok(await resultCard.evaluate(el => el.firstElementChild.matches('.study-meta') && el.children[1].matches('h3')));
      const placebo = resultCard.locator('.study-meta .study-type');
      assert.equal(await placebo.count(), study.placebo ? 1 : 0);
      if (study.placebo) assert.equal(await placebo.textContent(), copy.copy.mention_placebo.replace(/^\s*·\s*/, ''));
    }

    assert.equal(await card.locator('.card-summary > p').count(), expected.studies[0].summary ? 1 : 0);
    assert.equal(await card.locator('.card-fields dt').count(), expected.studies[0].tested ? 3 : 2);
    assert.ok((await card.locator('.study-bottom').innerText()).includes(searchPlace(expected.studies[0], expected.city).facility));
    await page.screenshot({ path: `${out}zapros-${index+1}.png` });
    report.queries.push({ query, count: expected.studies.length, top5: expected.studies.slice(0,5).map(s => ({ id: s.id, title: s.title.text, city: searchPlace(s,expected.city)?.city, km: Number.isFinite(searchPlace(s,expected.city)?.km) ? Math.round(searchPlace(s,expected.city).km) : null })) });
    if (!index) {
      await card.screenshot({ path: `${out}kartochka.png` });
      report.scroll.results = await scrollBothWays(page);
      assert.ok(report.scroll.results.reachedBottom && report.scroll.results.returnedToTop);
      // Both AI phrases disclose all exact quotes and stay inside the current card.
      for (const kind of ['summary', 'tested']) {
        const source = card.locator(`.card-${kind} .card-source`);
        const phrase = expected.studies[0][kind];
        if (!phrase?.original.length) { assert.equal(await source.count(), 0); continue; }
        await source.focus();
        await page.keyboard.press('Enter');
        assert.equal(await source.getAttribute('aria-expanded'), 'true');
        const evidence = card.locator(`.card-${kind} .card-evidence`);
        assert.ok(await evidence.isVisible());
        assert.deepEqual(await evidence.locator('blockquote[lang="en"]').allTextContents(), phrase.original.map(q => q.quote));
        assert.equal(await evidence.locator('.source-label').count(), phrase.original.length);
        assert.equal(await page.locator('main.results').count(), 1);
        await layout(page);
        if (kind === 'summary') await page.screenshot({ path: `${out}citata.png`, fullPage: false });
        await page.keyboard.press('Space');
        assert.equal(await source.getAttribute('aria-expanded'), 'false');
        assert.equal(await evidence.isVisible(), false);
      }
      // Hit area and explicit keyboard button lead to the same existing study screen.
      await card.locator('.card-hit-area').click({ position: { x: 20, y: 20 } });
      await page.locator('main.study').waitFor();
      await page.locator('[data-action="results"]').first().click();
      await page.locator('main.results .study-card').first().waitFor();
      await page.locator('.study-card .card-open').first().focus();
      await page.keyboard.press('Enter');
      await page.locator('main.study').waitFor();
      await page.locator('.route [data-value="1"]').click();
      await page.locator('main.results').waitFor();
      await page.locator('.route [data-value="0"]').click();
      await page.locator('#search-query').waitFor();
      assert.equal(await page.locator('#search-query').inputValue(), query);
    }
  }
  await saveVideo(page, main.context, 'vydacha-scroll');

  const flow = await mobile();
  await flow.page.locator('#search-query').fill('xyzzy qwerty');
  await flow.page.locator('#global-search [type="submit"]').click();
  await flow.page.locator('main.results .empty-note').waitFor();
  assert.equal(await flow.page.locator('.results .study-card').count(), 0);
  await flow.page.locator('.empty-note [data-action="start"]').click();
  await flow.page.locator('main.talk').waitFor();
  await flow.page.locator('.brand').click();
  await flow.page.locator('[data-action="start"][data-value="type2"]').click();
  for (const value of ['me', 'type2', '55–64', 'Lyon']) {
    const choice = flow.page.locator(`[data-action="answer"][data-value="${value}"]`);
    await choice.waitFor();
    await flow.page.waitForTimeout(550); // Existing deliberate double-tap guard.
    await choice.click();
  }
  await flow.page.locator('[data-action="reveal"]').click();
  await flow.page.locator('main.results .study-card').first().waitFor();
  await flow.page.waitForFunction(() => !document.querySelector('.reveal-scene'));
  const buttonIds = await flow.page.locator('.results .study-card').evaluateAll(cards => cards.map(c => c.dataset.study));
  assert.deepEqual([...buttonIds].sort(), ['NCT05516576','NCT05651919','NCT06567990','NCT06600555','NCT07064473','NCT07351058']);
  assert.equal(await flow.page.locator('.results .search-results-header').count(), 0);
  await flow.page.screenshot({ path: `${out}put-knopkami.png` });
  await layout(flow.page);
  report.checks.push('first screen search', '3 examples + free text', 'no search network requests', 'exact citations, Enter/Space toggle', 'full card click, keyboard open, back and route', 'empty fallback', 'unchanged button journey: 6 studies', 'no horizontal overflow', 'scroll both ways', 'incomplete cards excluded', 'type and placebo above title');
  assert.deepEqual(errors, []);
  report.errors = errors;
  report.status = 'passed';
  await writeFile(`${out}poisk-browser.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  for (const context of contexts) await context.close();
  await browser.close();
}
