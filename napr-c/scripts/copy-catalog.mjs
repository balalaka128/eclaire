import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const copy = JSON.parse(readFileSync(new URL('src/copy.json', root), 'utf8'));
const source = readFileSync(new URL('src/main.ts', root), 'utf8');
const tree = ts.createSourceFile('main.ts', source, ts.ScriptTarget.Latest, true);
const usage = new Map();
const namespaces = { c: 'copy', ui: 'controls', g: 'game', viewCopy: 'interface' };
const screens = {
  home: 'Главная', composer: 'Главная, диалог', counter: 'Диалог', talk: 'Диалог',
  lanternPanel: 'Игра: вопросы', lanternTalk: 'Игра: вопросы', updateLantern: 'Игра: счётчик',
  pocketButton: 'Кармашек вопросов', addPocket: 'Кармашек вопросов', unknown: 'Неизвестный диагноз',
  unknownQuestions: 'Неизвестный диагноз, подготовка', studyCard: 'Карточки исследований',
  reminderNote: 'Результаты поиска и пути; Полная карточка исследования; Подготовка',
  resultScreen: 'Результаты', studyScreen: 'Полная карточка исследования',
  sectionContents: 'Полная карточка исследования', locationContents: 'Полная карточка: центры',
  contextQuestions: 'Подготовка', doctorQuestions: 'Подготовка', questionsBlock: 'Подготовка: вопросы',
  emailText: 'Подготовка: письмо', prepareScreen: 'Подготовка', library: 'Другие болезни',
  route: 'Маршрут', shell: 'Оболочка сайта', dialog: 'Диалоги', urgent: 'Срочная помощь',
  handleText: 'Ответ на сообщение', printSheet: 'Печать', showCitation: 'Цитата источника',
  statusLabel: 'Статусы исследований', typeText: 'Тип исследования', date: 'Дата исследования',
  placeText: 'Место исследования', phrase: 'Цитаты', ageLabel: 'Возраст: диалог и результаты',
  cityLabel: 'Город: диалог и результаты', sheetContext: 'Контекст из ответов: подготовка и печать',
};

function visit(node, owner = '') {
  if (ts.isFunctionDeclaration(node) && node.name) owner = node.name.text;
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer &&
      (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) owner = node.name.text;
  if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
    const namespace = namespaces[node.expression.text];
    if (namespace) {
      const key = `${namespace}.${node.name.text}`;
      if (!usage.has(key)) usage.set(key, new Set());
      if (screens[owner]) usage.get(key).add(screens[owner]);
    }
  }
  ts.forEachChild(node, child => visit(child, owner));
}
visit(tree);

function flatten(value, path = []) {
  if (typeof value === 'string') return [[path, value]];
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => flatten(child, [...path, key]));
}

function screenFor(path) {
  const [namespace, key] = path;
  if (namespace==='game' && key==='sheetContext') return 'Подготовка и печать: образец формата; строка собирается из ответов';
  const found = usage.get(`${namespace}.${key}`);
  if (found?.size) return [...found].sort().join('; ');
  if (namespace === 'meta') return 'Метаданные HTML';
  if (namespace === 'glossary' || namespace === 'glossaryAliases') return 'Лексикон';
  if (namespace === 'topicLabels') return 'Выбор другой болезни';
  if (namespace === 'email') return 'Подготовка: письмо';
  if (namespace === 'sourceLabels') return 'Цитата источника';
  if (namespace === 'close') return 'Сайт: режим для близкого';
  if (namespace === 'game') {
    if (/^(vote|connecting|connectionError|sendError|selection|privacy)/.test(key)) return 'Голосование';
    if (/^(salle|room|hero|host|join|qr)/.test(key)) return 'Зал';
    if (/^(doctor|pocket|askDoctor|questionsLabel|saved|print|download|sheet|allQuestions|term_to_pocket)/.test(key)) return 'Кармашек вопросов';
    if (/^(final|finish|empty|studiesLabel|results|study|registry|verified|source|more|original|ageCheck|diagnosisCheck|exclusion|eligibility)/.test(key)) return 'Игра: результаты и карточки';
    if (key === '_note') return 'Редакторская пометка';
    return 'Игра: вопросы и сцена';
  }
  if (/^(print|stamps|prepare|savedStudy|savedStudies|openEmail|copy|backStudies|inNotebook)/.test(key)) return 'Подготовка и печать';
  if (/^(dictation|beginDictation|stopListening|listen)/.test(key)) return 'Диктовка и чтение';
  if (/^(glossary|intro|humanReviewedTitle|trustSnapshot)/.test(key)) return 'Диалоги и лексикон';
  if (/^(question|unknown|distance)/.test(key)) return 'Диалог и вопросы врачу';
  return 'Сайт';
}

function sourceFor([namespace]) {
  if (namespace === 'game') return 'copy игры';
  if (['meta', 'interface', 'glossaryAliases', 'topicLabels'].includes(namespace)) return 'была в коде';
  return 'copy сайта';
}

const cell = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('|', '&#124;').replace(/\r?\n/g, '<br>');
const rows = flatten(copy).map(([path, value]) => `| ${cell(path.join('.'))} | ${cell(value)} | ${cell(screenFor(path))} | ${sourceFor(path)} |`);
const content = ['| ключ | строка | экран | источник |', '| --- | --- | --- | --- |', ...rows, ''].join('\n');
const output = new URL('TEKSTY.md', root);
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8') !== content) throw new Error('TEKSTY.md is out of date. Run node scripts/copy-catalog.mjs.');
  console.log(`Catalog is current: ${rows.length} string entries.`);
} else {
  writeFileSync(output, content);
  console.log(`Wrote ${rows.length} string entries to ${fileURLToPath(output)}.`);
}
