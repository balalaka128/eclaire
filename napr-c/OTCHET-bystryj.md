# Быстрый перенос управления залом — 2026-11-14

Первый круг: реализация и production-выкладка выполнены; полный WebKit-сценарий прошёл. Итог короткого второго круга — ниже. Коммит по последнему поручению выполняет оркестратор.

## Изменения

- `src/zal/main.ts`: удалены кнопки переходов и сброса, обработчики Enter/цифр; варианты ответа теперь статические элементы. Зал помечен `inert`, поэтому клики не уводят его в карточки или диалоги. Существующий вход `/salle?restart=1` сохранён.
- `src/zal/salle.css`: QR увеличен до 200×200, расположен целиком внутри экрана; геометрия адаптирована для 1440×900 и 1280×720.
- `animateur/index.html`, `src/animateur/`: телефон ведущей, большая «Suivant», текущий этап, мелкий сброс внизу с системным подтверждением. Переход через прежний `advanceQuestion` и тот же API. Повторный клик блокируется на время запроса.
- `src/votes.ts`, `api/votes.js`: разрешён адрес `/animateur` для прежних управляющих вызовов; проверки origin/referrer сохранены, `/vote` управлять не может.
- `vite.config.ts`, `vercel.json`: маршрут и сборка `/animateur`.
- `src/copy.json`: добавлена только строка `game.hostNext = Suivant`. Остальные подписи взяты из существующих ключей; `TEKSTY.md` обновлён штатным генератором.
- Поиск, карточки, Michel и исходники `/vote` не изменялись. Соседние veer-папки не затрагивались.

## Проверки

- `npm run build`: успешно.
- `npm test`: 30/30, включая новый тест API ведущей; до реализации новый тест воспроизвёл запрет 403, после исправления проходит.
- `npm run check:rules`, `npm run check:copy`: успешно, 654 строки.
- `git diff --check`: успешно.
- `node tests/bystryj-browser.mjs`: WebKit, /salle на 1440×900 и 1280×720, два отдельных телефона /vote и /animateur на 390×844. Три раунда с двумя голосами, переход всех экранов до шести исследований, Enter на /salle не переключает этап, сброс проверен с отменой и подтверждением. Ошибок JavaScript нет. QR целиком в viewport и не пересекает вопрос/вступление/счётчик.
- Снимки каждого этапа и телефона ведущей, геометрия и журналы команд: `proverka/bystryj/`.

## Выкладка

`ECLAIRE_DEPLOY_RECEIPT=proverka/bystryj/deployment.json bash deploy.sh` завершён успешно. Production: `dpl_HbXQLXLZ7amZjjfFQHkECUSPkKkA`.

`node scripts/alias-recherche.mjs dpl_HbXQLXLZ7amZjjfFQHkECUSPkKkA`: HTTP 200.

Основная сессия `eclaire` сброшена штатным POST reset: intro, total=0, answers={}. Квитанция в `proverka/bystryj/reset-before-production.json`.

Адрес ведущей: https://eclaire-carnet-de-route.vercel.app/animateur?session=eclaire

## Допущения и блокер

«Suivant» берёт лидирующий ответ из свежей сводки голосов; при равенстве остаётся первый лидер, без голосов — первый вариант, как в прежнем зале. Новые формулировки продукта не сочинялись.

Коммит не создан. `git add` завершился ошибкой: Git не может создать `/home/claude/work/eclaire/nasha-versiya/.git/worktrees/nasha-poisk/index.lock` — Read-only file system. Метаданные worktree находятся вне разрешённой области записи. Настройки песочницы и Git не менялись, push не выполнялся. Требуется выполнить локальный commit из сессии с записью в эти метаданные; изменения и доказательства сохранены в рабочем дереве ветки `poisk-kartochka`.

## Финальная проверка production

`TEST_ORIGIN=https://eclaire-carnet-de-route.vercel.app node tests/bystryj-browser.mjs`: PASS. Проверены оба размера зала, два телефона, ведущая, три голосования, шесть исследований на финале и подтверждение сброса. Результат и геометрия: `proverka/bystryj/production.json`; снимки: `production-*.png`.

HTML `/salle` и `/animateur` на обоих aliases побайтно совпадает с dist. Независимые GET основной сессии `eclaire` после прогона подтвердили intro, total=0, answers={}, counts={}. Доказательство: `proverka/bystryj/production-verification.json`. Тестовый сценарий использовал отдельную сессию и не оставил основную сессию на финале.

## Короткий второй круг: варианты без вида кнопок

Изменены только `src/zal/main.ts`, `src/zal/salle.css` и проверка `tests/bystryj-browser.mjs` (плюс этот отчёт и артефакты). Варианты на всех этапах /salle теперь отображаются обычным текстом с числом голосов рядом. Заливка, рамки, скругления и кнопочные отступы убраны. До первого голоса нет выделенного варианта; лидер отличается только цветом текста. /vote, /animateur, карточки, поиск и серверная логика не менялись.

Проверки второго круга: build, npm test (30/30), check:rules, check:copy и git diff --check прошли. Полный локальный WebKit-сценарий прошёл; добавлены проверки прозрачного фона, отсутствия рамок и обновления счётчика 0 → 2 на каждом этапе. Снимки голосов: `local-salle-*-votes.png`. Коммит не выполнялся по прямому указанию.

Второй круг выложен штатным `deploy.sh`: актуальный production ID `dpl_78ABWYzvXkNruCDKVjBPEBuES5Yp` (квитанция `proverka/bystryj/deployment.json`). Alias recherche назначен, HTTP 200. Основная сессия `eclaire` сброшена штатным POST reset; intro, total=0, answers={}. Совпадение HTML новой сборки на обоих aliases и состояние сессии подтверждены в `production-verification.json`.

`TEST_ORIGIN=https://eclaire-carnet-de-route.vercel.app node tests/bystryj-browser.mjs`: PASS. Тот же полный сценарий с двумя голосующими телефонами и ведущей, оба разрешения проектора, все этапы до финала и подтверждение сброса. Проверки оформления и счётчиков прошли на production, ошибок JavaScript нет. Все `production-*` снимки обновлены, добавлены `production-salle-diagnosis-votes.png`, `production-salle-age-votes.png`, `production-salle-city-votes.png`. Актуальный статус второго круга: готово, блокеров нет, коммит оставлен оркестратору.
