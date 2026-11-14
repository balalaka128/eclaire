# /salle без персонажа Мишеля

Изменения:
- `src/zal/main.ts`: удалены `.michel-lane`, экземпляр Michel, вызовы состояний/переходов/очистки, `finalTimer` и вычисления исключительно для эмоций персонажа. Голосование, polling, Enter, restart и ротация результатов сохранены.
- `src/zal/salle.css`: удалены стили персонажа и выделенная ему строка сетки. Intro центрирован; вопросы и финал используют две колонки, телефон — одну. Тексты, цвета, шрифты, размеры QR и цифр сохранены.
- Удалены неиспользуемые `src/zal/michel.ts`, `portraits.ts`, `motion-layout.mjs` и устаревший тест ходьбы `tests/ekran-motion.test.mjs`.
- `tests/bystryj-browser.mjs`, `ekran-browser.mjs`, `ekran-artifacts.mjs`, `veer-browser.mjs`, `scripts/check-michel.mjs`: проверки персонажа заменены проверками отсутствия его изображений, геометрии QR и счётчиков. Добавлены `tests/hall-geometry.mjs` и `tests/bez-michel-browser.mjs`.

Проверки:
- `npm run build` — PASS.
- `npm test` — PASS, 39/39.
- `npm run check:rules`, `npm run check:copy`, `git diff --check` — PASS.
- `npm run preview -- --port 5472 --strictPort` — запущен на localhost:5472. При первом запуске порт кратковременно был занят; повторный запуск успешен.
- `TEST_ORIGIN=http://127.0.0.1:5472 TEST_OUTPUT=proverka/bez-michel/bystryj node tests/bystryj-browser.mjs` — PASS.
- `TEST_ORIGIN=http://127.0.0.1:5472 node tests/animateur-browser.mjs` — PASS, оба размера пульта, голосование, ничья, сброс и восстановление связи.
- `TEST_ORIGIN=http://127.0.0.1:5472 node tests/bez-michel-browser.mjs` — PASS: intro, Enter, restart, стабильность геометрии при polling, вопросы и финал на desktop/mobile; ошибок консоли нет.
- Остальные изменённые браузерные сценарии проверены через `node --check`; полный видеопрогон не выполнялся.

Артефакты: `proverka/bez-michel/intro-1920x1080.png`, `intro-1440x900.png`, `intro-390x844.png`, `question-1920x1080.png`, `checks.json`. Четыре снимка просмотрены визуально. Обязательный тест пульта также обновил свои снимки в `proverka/pult/`; прежние изменения в `proverka/zal-polnyj/` существовали до задачи и сохранены.

Допущение: упоминания Мишеля в утверждённых текстах остаются; удалён только визуальный персонаж. Исходники пульта, телефона, главной, API и сервера не менялись. Коммитов, отправки в git и выкладки не было.
