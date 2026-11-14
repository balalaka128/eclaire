import './browser-test-env.mjs';
import { webkit } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { sectionLevels } from '../src/content.mjs';

const { studies } = JSON.parse(await readFile(new URL('../public/studies.json', import.meta.url), 'utf8'));
const ids = ['NCT05651919', 'NCT06600555', 'NCT07064473'];
const clean = text => text.replace(/[\u00a0\u202f]/g, ' ');
const browser = await webkit.launch({
  headless: true,
  executablePath: '/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',
  env: { ...process.env, __EGL_VENDOR_LIBRARY_FILENAMES: new URL('./egl-mesa.json', import.meta.url).pathname, EGL_PLATFORM: 'surfaceless', LIBGL_ALWAYS_SOFTWARE: '1' },
});
await mkdir('video', { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.print = () => {};
    window.__spoken = [];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, 'speechSynthesis', { value: { speak: value => window.__spoken.push(value.text), cancel() {} } });
  });
  await page.goto('http://127.0.0.1:4361', { waitUntil: 'networkidle' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('[data-action="start"][data-value="type2"]').click();
  for (const value of ['me', 'type2', '55–64', 'Lyon']) {
    await page.locator(`[data-action="answer"][data-value="${value}"]`).click();
    await page.waitForTimeout(550);
  }
  await page.locator('[data-action="reveal"]').click();
  for (const id of ids) {
    const study = studies.find(study => study.id === id);
    const levels = sectionLevels(study.sections.find(section => /Explique/.test(section.heading)));
    await page.locator(`.card-open[data-value="${id}"]`).click();
    await page.locator('#tile-test>summary').click();
    const paragraphs = page.locator('#tile-test .tile-content>p');
    assert.ok(await paragraphs.count() >= 1 && await paragraphs.count() <= 2, `${id}: simple level is 1–2 paragraphs`);
    for (const paragraph of await paragraphs.all()) {
      assert.ok(await paragraph.locator(':scope>.verified-phrase').count() >= 2, `${id}: multiple phrases in a paragraph`);
      assert.ok(!/ {2}| [.,]|\.\./.test(await paragraph.textContent()));
    }
    const phrases = page.locator('#tile-test .tile-content>p>.verified-phrase');
    assert.equal(await phrases.count(), levels.simple.length);
    assert.equal(clean(await paragraphs.first().textContent()), levels.simple.map(p => p.text.trim()).join(' '));
    await page.locator('#tile-test').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `video/abzacy-${id}-lecture.png`, scale: 'css' });
    for (let i = 0; i < 2; i++) {
      const phrase = phrases.nth(i);
      assert.equal(await phrase.getAttribute('role'), 'button');
      assert.equal(await phrase.getAttribute('tabindex'), '0');
      assert.equal(await phrase.getAttribute('aria-label'), 'Voir la citation du registre');
      // Tap the phrase itself, avoiding independently actionable glossary terms.
      await phrase.scrollIntoViewIfNeeded();
      const point = await phrase.evaluate(el => {
        const range = document.createRange();
        const text = [...el.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
        range.selectNodeContents(text);
        const rect = range.getClientRects()[0];
        return { x: rect.x + Math.min(3, rect.width / 2), y: rect.y + rect.height / 2 };
      });
      await page.touchscreen.tap(point.x, point.y);
      assert.equal(clean(await page.locator('.citation-fr').textContent()), levels.simple[i].text);
      assert.deepEqual(await page.locator('dialog blockquote').allTextContents(), levels.simple[i].original.map(q => q.quote));
      assert.equal(await phrase.getAttribute('aria-expanded'), 'true');
      assert.notEqual(await phrase.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
      if (i === 1) await page.screenshot({ path: `video/abzacy-${id}.png`, scale: 'css' });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('.verified-phrase[aria-expanded="true"]'));
      assert.equal(await phrase.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
    }
    // A real Tab reaches the phrase, then both activation keys open its citation.
    await phrases.first().evaluate(el => { el.tabIndex = -1; el.focus(); el.tabIndex = 0; });
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    assert.equal(await phrases.first().evaluate(el => el === document.activeElement), true);
    assert.equal(await phrases.first().evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
    for (const key of ['Enter', 'Space']) {
      await page.keyboard.press(key);
      assert.equal(clean(await page.locator('.citation-fr').textContent()), levels.simple[0].text);
      await page.keyboard.press('Escape');
      assert.equal(await phrases.first().evaluate(el => el === document.activeElement), true);
    }
    await page.locator('#tile-test .more>summary').click();
    const detailed = page.locator('#tile-test .more>p');
    assert.equal(await detailed.count(), levels.detailed.length > 5 ? 2 : 1);
    assert.equal(await detailed.locator('.verified-phrase').count(), levels.detailed.length);
    for (const p of await detailed.all()) assert.ok(await p.locator('.verified-phrase').count() > 1);
    for (const p of await page.locator('.phrase-paragraph').all()) assert.ok(!/ {2}| [.,]|\.\./.test(await p.textContent()));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    const questions = page.locator('.section-accordion').filter({ has: page.locator('summary', { hasText: 'Que demander' }) });
    assert.ok(await questions.locator('ul.phrase-list>li').count() > 0, 'Questions remain semantic lists');
    await page.locator('[data-action="listen"]').click();
    const spoken = await page.evaluate(() => window.__spoken.at(-1));
    assert.ok(!/ {2}| [.,]|\.\./.test(spoken), 'Speech has clean sentence joins');
    for (const p of levels.simple) assert.ok(clean(spoken).includes(p.text));
    await page.locator('[data-action="prepare-study"]').click();
    await page.locator('[data-action="print"]').click();
    const printed = page.locator('#print-sheet>section').filter({ has: page.locator('.print-summary') }).filter({ has: page.getByRole('heading', { name: study.title.text, exact: true, includeHidden: true }) });
    const simple = study.sections.find(section => /Pour qui|Qui peut/.test(section.heading)).simple;
    const printParagraphs = await printed.evaluate(el => {
      const result = []; let node = el.querySelector('h3').nextElementSibling;
      while (node && node.tagName !== 'H3') { if (node.matches('p')) result.push(node.textContent); node = node.nextElementSibling; }
      return result.slice(0, -1); // The final paragraph describes the study type, outside the summary.
    });
    assert.equal(printParagraphs.length, 1, 'Print has one paragraph for all section phrases');
    assert.equal(clean(printParagraphs[0]), simple.map(p => p.text.trim()).join(' '));
    assert.ok(await page.locator('#print-sheet ul>li').count() > 0, 'Doctor questions stay a list');
    await page.locator('main [data-action="results"]').click();
    console.log(`${id}: paragraphs, two citations, keyboard, print and speech passed`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
