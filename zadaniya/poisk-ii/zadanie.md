# Задача: окно поиска на главной — подача «умный поиск с ИИ»

Проект: napr-c (папка napr-c в этом репозитории), ветка poisk-kartochka, верх e2698db — это то, что сейчас на проде https://eclaire-carnet-de-route.vercel.app. Сайт показывают жюри хакатона сегодня, поэтому аккуратно и без изменения логики.

## Цель
У поля поиска на главной заголовок, подпись и маленькая метка «IA» должны показывать, что это умный поиск с ИИ по реестрам разных стран. Логику поиска (search-index, фильтры, результаты) НЕ трогать.

## Тексты (готовые, вставить дословно, свои формулировки не придумывать)
В napr-c/src/copy.json, блок "search":
- "searchTitle": "Cherchez une étude clinique"
- "searchNote": "Décrivez votre situation avec vos mots. L'IA cherche dans des registres publics internationaux."
  (плейсхолдер {n} больше не нужен; в src/poisk.ts убрать .replace('{n}', …) или оставить безвредным, параметр count можно оставить в сигнатуре)
- новый ключ "searchBadge": "Recherche IA"
Если check:copy (scripts/copy-catalog.mjs) ведёт каталог текстов — обнови каталог штатным способом этого скрипта, чтобы проверка проходила.

## Вид (src/poisk.ts → searchHome и стили сайта)
- Рядом с заголовком или у поля (где аккуратнее на 390 px) — маленькая метка-пилюля с текстом searchBadge и тонкой искрой/звёздочкой (инлайн SVG, aria-hidden), в палитре и шрифтах сайта, тёплый акцент. Не кричащий неон, не градиентная радуга, без мигающей анимации. Метка не должна выталкивать заголовок на лишнюю строку на телефоне.
- Поле поиска «умнее»: мягкое тёплое свечение рамки при :focus-visible / :focus-within (box-shadow), плавный переход ~150–200 мс, уважать prefers-reduced-motion. Без изменения размеров поля и кнопки.
- Остальную страницу, зал (/salle, /animateur, /vote) и карточки не трогать.

## Проверки (все обязательны, результат в отчёт)
1. В napr-c: npm run build, npm test, npm run check:rules, npm run check:copy — всё зелёное. Если какой-то тест сверял старый текст searchNote/searchTitle — обнови ожидание под новый текст, другие тесты не ослабляй.
2. Снимки главной в WebKit (Playwright) 390×844 и 1440×900, плюс снимок 390×844 с полем в фокусе — в proverka/poisk-ii/ (путь от корня репозитория, как у прошлых папок proverka/*).
3. Коммит локально в poisk-kartochka с понятным сообщением. На GitHub НЕ пушить.
4. Выкладка на прод: из napr-c `ECLAIRE_DEPLOY_RECEIPT=<путь> bash deploy.sh` так, чтобы квитанция легла в proverka/poisk-ii/deployment.json (уточни по deploy.sh, от какой папки считается путь), затем `node scripts/alias-recherche.mjs <dpl_id из квитанции>`.
5. На проде: снимок главной 390×844 WebKit с https://eclaire-carnet-de-route.vercel.app в proverka/poisk-ii/prod-390.png; прогнать `TEST_ORIGIN=https://eclaire-carnet-de-route.vercel.app node tests/skleyka-browser.mjs` — зал /salle, /animateur, /vote не сломан. После теста сбросить сессию зала eclaire штатным POST reset (найди в api/ и прошлых отчётах, как это делалось; не ломать данные).
6. Отчёт napr-c/OTCHET-poisk-ii.md: что поменял (файлы), результаты всех проверок, адрес выкладки и dpl_id, пути снимков, что сделал со сбросом.

## Не трогать
Копии veer-a, veer-b, veer-c и всё вне этого репозитория. Логику поиска. Файлы с ключами не открывать и не выводить.
