# Eclaire: поиск своими словами, карточка, «D'où ça vient ?» — отчёт (14.11, фон)

Превью (не прод): https://eclaire-nasha-versiya-huehvy4o4-balalaka128s-projects.vercel.app
Открывается без входа. Прод `eclaire-carnet-de-route.vercel.app` не тронут.

Копия: `~/work/eclaire/nasha-poisk`, ветка `poisk-kartochka` от `f563426`, коммиты `c47723a`, `74b1ed8`. Основная копия `nasha-versiya` не тронута.

## Что сделано
1. **Поиск в самом начале главной** — внутри жёлтой обложки, виден на первом экране телефона: заголовок, поле, кнопка, 3 примера-кнопки, строка о приватности. Старое поле «Une question sur une étude ?» с главной убрано (на других экранах осталось). Результат — тот же экран списка карточек, что у пути кнопками; пустой результат ведёт в путь кнопками.
2. **Карточка в выдаче:** метка Traitement/Observation (+ плацебо) → название → пересказ в одну строку (один раз) → Maladie → «Ce qu'on teste» / «Ce qu'on observe» → Recrutement → клиника · город · км.
3. **«D'où ça vient ?»** у пересказа и у «Ce qu'on teste»: раскрывает в карточке дословные английские цитаты реестра с пометкой и названием раздела, «Masquer» сворачивает.
4. **Эндометриоз в данных:** 37 финальных пересказов (`podrostok/final-k1`) + полный реестр (`podrostok/registre`) → `data/endometriose/`. В игру и зал не добавлен.

## Способ поиска
Прямо в браузере, без сети, ключей и моделей. Индекс собирается при сборке: нормализация французского (регистр, акценты, окончания), словарь бытовых слов → медицинских (sucre → diabète, règles douloureuses → endométriose, comprimé → médicament и т. п.), ранжирование BM25 (название ×4, пересказ и «что проверяют» ×3, болезнь и вмешательства ×2, разделы ×1). Из запроса распознаются болезнь (показывается только она) и город (ближайшие сверху). Сначала идут исследования с набором во Франции, при запросе про лекарство — лечебные с лекарством выше наблюдательных.
В поиске 62 исследования: 25 диабета 2 типа (из 37 диабетических 11 не про 2 тип по нашему же правилу диагноза и 1 без французского названия — исключены) + 37 эндометриоза.

Проверка запросов (топ сверху, всё по смыслу):
- «Diabète de type 2, j'habite à Lyon» и «j'ai du diabète, je vis à Lyon» → Лион 2 км, Вилёрбан 3 км, Брон 7 км…
- «Endométriose, près de Bordeaux» → 37, все эндометриоз, Бордо сверху.
- «Un nouveau médicament pour le diabète» → дапансутрил, колхицин+аспирин, DRIFTER, викадростат, энисепатид.

## Тексты FR (редактор Opus, 3 варианта, отобраны) — с переводом
- Cherchez avec vos mots — Ищите своими словами
- Ex. : diabète de type 2, à Lyon — Например: диабет 2 типа, в Лионе
- Vos mots restent sur cet appareil. On cherche parmi {n} études sur le diabète de type 2 et l'endométriose. — Ваши слова остаются на этом устройстве. Ищем среди {n} исследований по диабету 2 типа и эндометриозу.
- Chercher / Lancer la recherche — Искать / Запустить поиск
- Примеры: Diabète de type 2, j'habite à Lyon — Диабет 2 типа, живу в Лионе; Endométriose, près de Bordeaux — Эндометриоз, рядом с Бордо; Un nouveau médicament pour le diabète — Новое лекарство от диабета
- Résultats pour « {q} » — Результаты по «{q}»; {n} étude(s) trouvée(s) — найдено {n} исследований
- Aucune étude ne correspond à ces mots. Essayez d'autres mots, ou laissez-vous guider pas à pas. — Ни одно исследование не подходит под эти слова. Попробуйте другие слова или пройдите путь по шагам. Кнопка: Répondre à quelques questions — Ответить на несколько вопросов
- Maladie — Болезнь; Ce qu'on teste — Что проверяют; Ce qu'on observe — Что наблюдают; Recrutement — Набор
- Recrute en ce moment / Ne recrute pas encore / Ne recrute plus — Набор идёт / Набор ещё не начат / Набор закрыт
- D'où ça vient ? — Откуда это?; Masquer — Скрыть; Phrase exacte du registre officiel, en anglais — Точная фраза из официального реестра, на английском
- Diabète de type 2 / Endométriose — Диабет 2 типа / Эндометриоз

Задание редактору и его ответ: `teksty-poisk/zadanie.md`, `otvet.md`; итог: `teksty-poisk/teksty.json`.

## Проверено
- `npm run build`, 25 тестов, `check:rules` — зелёные (перезапустила сама).
- WebKit 390×844 (локальная сборка, тот же код, что в превью): поиск на первом экране, 4 запроса, поля карточки, раскрытие и сворачивание цитаты, прокрутка главной и выдачи до конца и вверх без зависаний и горизонтальной прокрутки, путь кнопками «J'ai un diabète de type 2» даёт те же 6 исследований, игра без изменений (886 → 32 → 23 → 23 → 6). Снимки и видео — `proverka/`.
- Живое превью проверено в Chromium 390×844: поиск, выдача, «D'où ça vient ?». WebKit на сервере не открывает https (нет TLS в сборке), поэтому живое превью в WebKit не прогнано.

## Что не вышло / слабые места
- «Ce qu'on teste» есть у 51 из 62 в поиске; у остальных строки нет (честнее, чем показывать определение болезни). Несколько строк всё ещё слабые: например, определение мазка вместо того, что проверяют. Это выбор из уже написанных фраз пересказа, нового текста для этого поля нет.
- Диабетические пересказы на сайте старые (`pereskazy-prostoy`), а эндометриоз — из финальных `final-k1`. Обновить диабет на `final-k1` — отдельный шаг.
- Поиск словарный: понимает типичные слова пациента, но не любые формулировки.

## Слияние с основной копией (после зала)
Новые файлы (без конфликтов): `napr-c/src/poisk.ts`, `napr-c/src/poisk.css`, `napr-c/src/search-index.mjs`, `napr-c/tests/poisk.test.mjs`, `napr-c/tests/poisk-browser.mjs`, `napr-c/OTCHET-poisk.md`, `data/endometriose/`, `teksty-poisk/`, `proverka/`.
Изменённые: `napr-c/src/main.ts` (небольшие вставки в home/studyCard/resultScreen и обработчики) и `napr-c/src/copy.json` (новый раздел `search`) — **в основной копии они же изменены и не закоммичены**, слияние вручную; `napr-c/scripts/build-data.mjs`, `napr-c/scripts/check-rules.mjs`, `napr-c/src/types.ts`, `napr-c/tests/data-rules.test.mjs`, `napr-c/public/studies.json` (пересобрать после слияния), `napr-c/package.json` (Vite `--configLoader runner` — нужен только из-за симлинка node_modules, при слиянии можно не брать).
Порядок: закоммитить зал в `nasha-versiya`, затем `git merge poisk-kartochka`, решить `main.ts`/`copy.json`, `npm run build`, тесты.
