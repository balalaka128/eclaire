# Поиск с меткой ИИ на главной

Статус: частично. Изменения опубликованы и проверены; локальный коммит заблокирован правами песочницы, обязательный старый браузерный сценарий падает на перенесённой кнопке ведущей.

## Изменения

- `src/copy.json`: дословно вставлены заданные searchTitle, searchNote, searchBadge.
- `src/poisk.ts`: метка Recherche IA с декоративной inline SVG-звездой перед полем; удалена подстановка количества в подпись.
- `src/poisk.css`: небольшая тёплая пилюля, тёплая рамка и box-shadow при focus-within/focus-visible, переход 180 мс, отключение перехода при prefers-reduced-motion. Размеры поля и кнопки не менялись. Существующий контрастный контур фокуса сохранён.
- `TEKSTY.md`: обновлён штатной командой `node scripts/copy-catalog.mjs`.

Логика поиска, фильтры, карточки, код зала и остальных страниц не менялись. Метка занимает отдельную строку и не отнимает ширину у заголовка. Снимки 390 и 1440 px просмотрены.

## Проверки

- `npm run build`: успешно.
- `npm test`: 30/30, без пропусков и ошибок.
- `npm run check:rules`: успешно.
- `npm run check:copy`: успешно, 655 строк.
- `git diff --check`: успешно.
- Локальный WebKit: 390×844, 1440×900, мобильный фокус. Нет горизонтального переполнения, тексты совпадают; box-shadow появляется, reduced motion отключает переход.
- WebKit на проде: новая метка и заголовок подтверждены, снимок 390×844 сохранён.
- Обязательная команда `TEST_ORIGIN=https://eclaire-carnet-de-route.vercel.app node tests/skleyka-browser.mjs`: **ошибка**, таймаут строки 32 на `.host-next:enabled` в /salle. До этого прошли проверки поиска, раскрытия источника, карточки исследования, подготовки и перехода в зал на 390 px. В исходном HEAD e2698db кнопка уже находится в /animateur, а в /salle её нет. Тест не изменялся и не ослаблялся; полный его прогон не подтверждён.
- Дополнительная независимая проверка актуальных экранов /salle, /animateur, /vote на 390×844: успешно. Зал показывает вступление и QR, кнопок ведущей в зале нет; в /animateur доступна кнопка ведущей; /vote показывает содержимое. Ошибок JavaScript и горизонтального переполнения нет. Это проверка загрузки экранов, не полный цикл голосования.
- Сгенерированный общим тестом старый tracked-снимок восстановлен из HEAD, чтобы не менять чужую папку доказательств.

## Выкладка

Команда из napr-c:
`ECLAIRE_DEPLOY_RECEIPT=../proverka/poisk-ii/deployment.json bash deploy.sh`

Путь квитанции считается от текущей рабочей папки, поэтому использован ../proverka.

Deployment: `dpl_669NESrdssSVfts9M5Cp1cRR4zQH`.
Квитанция вернула https://eclaire-nasha-versiya.vercel.app.
Проверенный адрес: https://eclaire-carnet-de-route.vercel.app.
После выкладки выполнен `node scripts/alias-recherche.mjs dpl_669NESrdssSVfts9M5Cp1cRR4zQH`: HTTP 200, alias eclaire-recherche.vercel.app.

## Доказательства

Пути от корня репозитория, папка `proverka/poisk-ii/`:

- `home-390.png`, `home-1440.png`, `focus-390.png`.
- `prod-390.png`.
- `prod-salle-390.png`, `prod-animateur-390.png`, `prod-vote-390.png`.
- `build.log`, `test.log`, `rules.log`, `copy.log`, `deploy.log`, `alias.log`, `skleyka.log`.
- `deployment.json`, `local-checks.json`, `prod-checks.json`, `room-checks.json`, `reset-final.json`.
- Воспроизводимые проверки снимков: `screens.mjs`, `room.mjs`.

## Сброс зала

После всех браузерных прогонов выполнен штатный POST `/api/votes?session=eclaire&action=reset`, тело {}, заголовки Origin, Referer /animateur и X-Eclaire-Host: salle. Ответ HTTP 200. Независимый GET подтвердил `room.stage=intro`, `total=0`, `answers={}`, `counts={}`. Другие сессии не сбрасывались.

## Коммит

Ветка poisk-kartochka, исходный HEAD e2698db. Попытка git add и commit остановилась до записи:

`Unable to create '/home/claude/work/eclaire/nasha-versiya/.git/worktrees/nasha-poisk/index.lock': Read-only file system`.

Git-каталог worktree находится вне разрешённой области записи. Ограничение не обходилось; коммит не создан, push не выполнялся. Для завершения нужен локальный коммит из сессии с доступом к этому Git-каталогу. Изменения и доказательства сохранены в рабочем дереве.

## Правка 1

Статус: готово. Этот раздел описывает итоговую версию и заменяет прежние результаты по фокусу и браузерному сценарию. Коммит по указанию не выполнялся.

### Изменения

- В `src/copy.json` добавлен дословный `searchDisclaimer`, перед двоеточием U+202F. Штатный каталог `TEKSTY.md` обновлён.
- В `src/poisk.ts` сноска расположена сразу под searchNote; поле связано с обоими текстами через `aria-describedby="search-note search-disclaimer"`. В метку добавлен `sup aria-hidden="true"` со звёздочкой; значение searchBadge не менялось.
- В `src/poisk.css` сноска оформлена шрифтом 12 px, цветом #59451f. Измеренный контраст на фоне карточки — **5,68:1**, WCAG AA для мелкого текста выполнен. Сноска — один абзац с естественным переносом на две строки на 390 px; принудительная одна визуальная строка потребовала бы нечитаемого уменьшения шрифта или переполнения.
- Только у поля поиска focus-visible получил охристый outline #805c20, 2 px, offset 3 px. Тёплый box-shadow и переход 180 мс сохранены, reduced motion отключает переход. Общие стили фокуса не менялись.
- `tests/skleyka-browser.mjs` теперь проверяет вступление и отсутствие кнопок ведущей в /salle, открывает /animateur отдельной вкладкой, запускает вопрос, проверяет вопрос и счётчик в зале, голосует за type2 через /vote и ждёт отображения одного голоса в зале. Все предыдущие проверки поиска, источника, карточки, подготовки, прокрутки, QR и перехода в той же вкладке сохранены. Добавлен необязательный TEST_OUTPUT_DIR для сохранения доказательств в папке задачи.
- `proverka/poisk-ii/screens.mjs` дополнен проверками сноски, aria-describedby, контраста и цвета контура.

### Проверки и снимки

- `npm run build`: успешно.
- `npm test`: **30/30**, без пропусков.
- `npm run check:rules`: успешно.
- `npm run check:copy`: успешно, **656 строк**.
- `node --check tests/skleyka-browser.mjs`, `git diff --check`: успешно.
- Локальный WebKit: **390×844 и 1440×900**, без горизонтального переполнения. Фокус охристый, reduced motion проверен. Обновлены `proverka/poisk-ii/home-390.png`, `focus-390.png`, `home-1440.png`.
- Прод: `proverka/poisk-ii/prod-390.png` обновлён и просмотрен; сноска, метка и контраст подтверждены.
- Полный `TEST_ORIGIN=https://eclaire-carnet-de-route.vercel.app node tests/skleyka-browser.mjs` выполнен с дополнительным `TEST_OUTPUT_DIR=../proverka/poisk-ii/skleyka`: **успешно на обоих размерах**, по 25 результатов поиска, все проверки true, errors=[].
- Результат: `proverka/poisk-ii/skleyka/checks.json`, лог `proverka/poisk-ii/skleyka.log`, снимки всех этапов в `proverka/poisk-ii/skleyka/`. Остальные логи и JSON проверок в `proverka/poisk-ii/` обновлены.

### Выкладка и сброс

Повторно выполнены из napr-c:

1. `ECLAIRE_DEPLOY_RECEIPT=../proverka/poisk-ii/deployment.json bash deploy.sh`.
2. `node scripts/alias-recherche.mjs dpl_92FZ9W17oPy1KJRSzQqvvnF3yiAT`, HTTP 200.

Новый deployment: **dpl_92FZ9W17oPy1KJRSzQqvvnF3yiAT**.
Проверенный адрес: https://eclaire-carnet-de-route.vercel.app.
Адрес из квитанции: https://eclaire-nasha-versiya-balalaka128s-projects.vercel.app.
Alias: https://eclaire-recherche.vercel.app.

После полного браузерного прогона выполнен штатный POST reset только сессии eclaire. HTTP 200; независимый GET подтвердил **stage=intro, total=0, answers={}, counts={}**. Доказательство: `proverka/poisk-ii/reset-final.json`.

Логика поиска и код зала не изменены. Изменения оставлены в рабочем дереве; коммита и push нет.
