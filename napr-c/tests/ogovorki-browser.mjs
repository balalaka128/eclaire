import assert from 'node:assert/strict';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { webkit } from 'playwright';
import approvedCopy from '../src/copy.json' with { type: 'json' };

// npm run build && node scripts/run-integration.mjs tests/ogovorki-browser.mjs
const copy = approvedCopy.copy;
const scenario = process.env.OGOVORKI_SCENARIO || 'all';
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:4361';
const out = fileURLToPath(new URL('../proverka/ogovorki/', import.meta.url));
await mkdir(out, { recursive: true });
const { studies } = JSON.parse(await readFile(new URL('../public/studies.json', import.meta.url), 'utf8'));
const literals = ["Cette étude ne garantit pas que le traitement fonctionnera pour vous. La décision doit toujours être prise avec votre médecin.", "Trouver une étude qui semble correspondre à votre situation ne signifie pas que vous pourrez automatiquement y participer. La décision d'inclusion appartient à l'équipe investigatrice, après vérification de votre situation médicale et des critères prévus par le protocole. Les informations présentées sur Éclaire ont pour objectif de vous aider à comprendre les essais cliniques, identifier les questions à poser et préparer votre discussion avec un professionnel de santé. Elles ne remplacent ni une consultation médicale, ni la note d'information officielle de l'étude, ni l'évaluation réalisée par l'équipe investigatrice."];
assert.equal(copy.studyTreatmentNote, literals[0]);
assert.equal(copy.reminderBody, literals[1].replace('Éclaire', 'Eclaire'));
assert.equal(copy.reminderTitle, 'À retenir');
let executablePath = webkit.executablePath();
try { await access(executablePath); }
catch { executablePath = '/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh'; }
const browser = await webkit.launch({ executablePath, headless: true, env: {
  ...process.env,
  __EGL_VENDOR_LIBRARY_FILENAMES: fileURLToPath(new URL('../scripts/egl-mesa.json', import.meta.url)),
  EGL_PLATFORM: 'surfaceless', LIBGL_ALWAYS_SOFTWARE: '1',
} });
const report = { engine: 'WebKit', viewport: { width: 390, height: 844 }, screens: [], counts: [], errors: [] };
const context = await browser.newContext({ viewport: report.viewport, isMobile: true, hasTouch: true });
const page = await context.newPage();
page.setDefaultTimeout(20000);
page.on('pageerror', error => report.errors.push(error.message));

async function checkScreen(name, treatment = false) {
  // Measure scrolling after the site's existing screen/reveal transitions finish.
  await page.waitForTimeout(1600);
  const note = page.locator('main .medical-note').filter({ has: page.locator('#reminder-title') });
  assert.equal(await note.count(), 1, name + ': one reminder');
  assert.equal(await note.locator('p').textContent(), copy.reminderBody);
  assert.equal(await page.locator('.treatment-note').count(), treatment ? 1 : 0);
  if (treatment) assert.equal(await page.locator('.treatment-note p').textContent(), copy.studyTreatmentNote);
  assert.equal(await page.locator('.study-card .medical-note').count(), 0);
  const before = await page.locator('main').innerHTML();
  const scroll = await page.evaluate(async () => {
    const bottom = document.documentElement.scrollHeight - innerHeight;
    const gaps = [];
    const run = target => new Promise(resolve => {
      const from = scrollY, start = performance.now(); let previous = start;
      const step = now => {
        gaps.push(now - previous); previous = now;
        const progress = Math.min(1, (now - start) / 1200);
        scrollTo(0, from + (target - from) * progress);
        if (progress < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
    await run(bottom);
    const reachedBottom = Math.abs(scrollY - bottom) < 3;
    await run(0);
    return { reachedBottom, returnedToTop: scrollY === 0, horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
      frames: gaps.length, maxFrameGapMs: Math.round(Math.max(...gaps)), height: bottom + innerHeight };
  });
  assert.ok(scroll.reachedBottom && scroll.returnedToTop, name + ': roundtrip scroll');
  assert.equal(scroll.horizontalOverflow, false, name + ': no horizontal overflow');
  assert.ok(scroll.maxFrameGapMs < 250, name + ': no scroll stalls: ' + scroll.maxFrameGapMs + 'ms');
  assert.equal(await page.locator('main').innerHTML(), before, name + ': scroll preserves content');
  const fontSize = await note.locator('p').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  assert.ok(fontSize >= 17);
  await note.screenshot({ path: out + name + '-note.png' });
  await note.evaluate(el => el.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: out + name + '.png' });
  if (treatment) {
    await page.locator('.treatment-note').evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.screenshot({ path: out + name + '-treatment.png' });
  }
  report.screens.push({ name, treatment, fontSize, ...scroll });
  console.log('Passed:', name);
  await writeFile(out + (scenario === 'extra' ? 'checks-extra.json' : 'checks.json'), JSON.stringify(report, null, 2) + '\n');
}
async function openStudy(id, name) {
  console.log('Opening:', id);
  await page.locator(`.card-open[data-value="${id}"]`).click();
  await page.locator('main.study').waitFor();
  await page.locator('#tile-test > summary').click();
  await page.locator('#tile-participation > summary').click();
  const study = studies.find(s => s.id === id);
  await checkScreen(name, study.type !== 'OBSERVATIONAL');
  return study;
}
async function home() {
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.locator('#search-query').waitFor();
  await page.evaluate(() => document.fonts.ready);
}
async function answer(value) {
  await page.waitForTimeout(650); // Existing intentional double-tap guard.
  await page.locator(`[data-action="answer"][data-value="${value}"]`).click();
  await page.waitForTimeout(650);
}
try {
  if (scenario !== 'extra') {
  await home();
  await page.locator('#search-query').fill("Diabète de type 2, j'habite à Lyon");
  await page.locator('#global-search [type="submit"]').click();
  await page.locator('main.results .study-card').first().waitFor();
  await checkScreen('01-search-results');
  const ids = await page.locator('.results .study-card').evaluateAll(cards => cards.map(c => c.dataset.study));
  const treatment = studies.find(s => ids.includes(s.id) && s.type === 'INTERVENTIONAL');
  const observation = studies.find(s => ids.includes(s.id) && s.type === 'OBSERVATIONAL');
  assert.ok(treatment && observation);
  report.studies = { treatment: treatment.id, observation: observation.id };
  await openStudy(treatment.id, '02-treatment-study');
  await page.locator('[data-action="prepare-study"]').click();
  await page.locator('main.prepare').waitFor();
  await checkScreen('03-prepare');
  for (const stamp of await page.locator('[data-action="stamp"]').all()) {
    if (await stamp.getAttribute('aria-pressed') === 'false') await stamp.click();
  }
  assert.ok(await page.locator('.completion.complete').isVisible());
  assert.equal(await page.locator('#completion p').count(), 0, 'No duplicate completion note');
  await page.locator('[data-action="results"]').first().click();
  await openStudy(observation.id, '04-observation-study');
  await page.locator('[data-action="prepare-study"]').click();
  await checkScreen('05-observation-prepare');

  await home();
  await page.locator('[data-action="start"][data-value="type2"]').click();
  report.counts.push(Number(await page.locator('.lantern-counter').getAttribute('data-value')));
  for (const value of ['me', 'type2', '55–64', 'Lyon']) {
    await answer(value);
    report.counts.push(Number(await page.locator('.lantern-counter').getAttribute('data-value')));
  }
  assert.deepEqual(report.counts, [886, 32, 23, 23, 6]);
  await page.locator('[data-action="reveal"]').click();
  await page.locator('main.results .study-card').first().waitFor();
  await page.waitForFunction(() => !document.querySelector('.reveal-scene'));
  assert.equal(await page.locator('.results .study-card').count(), 6);
  await checkScreen('06-button-results');
  await page.locator('.shared-pocket').click();
  await page.locator('main.prepare').waitFor();
  await checkScreen('07-questions-only');

  }
  if (scenario !== 'main') {
  // Human-reviewed cards already contained benefit caveats: render only one copy.
  console.log('Opening library');
  await home();
  await page.locator('[data-action="library"]').first().click();
  for (const id of ['NCT04879329', 'NCT05766735']) {
    await openStudy(id, '08-human-' + id);
    const body = await page.locator('main.study').textContent();
    assert.equal(body.split(copy.studyTreatmentNote).length - 1, 1);
    assert.ok(!body.includes('Cette étude ne garantit pas que le programme fonctionnera pour vous.'));
    await page.locator('.brand').click();
    await page.locator('[data-action="library"]').first().click();
  }
  await home();
  await page.locator('[data-action="start"][data-value="close"]').click();
  for (const value of ['type2', '55–64', 'Lyon']) await answer(value);
  await page.locator('[data-action="reveal"]').click();
  await page.locator('main.results .study-card').first().waitFor();
  await page.waitForFunction(() => !document.querySelector('.reveal-scene'));
  await checkScreen('09-close-results');
  await openStudy('NCT05516576', '10-close-treatment');
  await page.locator('[data-action="prepare-study"]').click();
  await checkScreen('11-close-prepare');
  await home();
  await page.locator('#search-query').fill('xyzzy qwerty');
  await page.locator('#global-search [type="submit"]').click();
  await page.locator('main.results .empty-note').waitFor();
  await checkScreen('12-empty-search');
  }
  assert.deepEqual(report.errors, []);
  report.status = 'passed';
  await writeFile(out + (scenario === 'extra' ? 'checks-extra.json' : 'checks.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
} finally {
  await context.close();
  await browser.close();
}
