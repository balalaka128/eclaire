# Eclaire — наша версия: что строим (общее для всех направлений)

## Продукт в одной фразе
Человек с болезнью без хорошего решения за пару минут находит клинические исследования, которые сейчас набирают участников во Франции, понимает их простыми словами и уходит с готовым следующим шагом (письмо в центр, лист для врача, вопросы к врачу). Интерфейс целиком на французском, обращение «vous», тепло и вежливо. Сайт для показа на хакатоне Adopt AI for Health (Париж, 14–15.11.2026): должен работать идеально на телефоне 390×844 и хорошо на ноутбуке. Живой языковой модели нет: разговор идёт по правилам в коде, тексты исследований — готовые пересказы из файлов.

## Техника
- Статический сайт: Vite + TypeScript (можно Preact или чистый TS, без тяжёлых фреймворков). Сборка `npm run build` → `dist/`, выкладка на Vercel как статика. Никаких запросов к внешним API во время работы сайта.
- Данные готовит скрипт сборки `scripts/build-data.mjs` из папки `../data` (путь от папки направления) в один JSON (или несколько) внутри `public/` или импортом. Скрипт должен подхватывать новые файлы, если их добавят в `data/pereskazy` позже.
- Ничего не храним: ни сервера, ни аналитики, ни cookies, ни localStorage для ответов человека. Состояние — только в памяти вкладки.
- Шрифты — свои файлы в сборке (например @fontsource), без Google Fonts CDN.
- Доступность: кнопки подписаны, порядок фокуса логичный, VoiceOver читает разговор; `prefers-reduced-motion`.

## Данные (всё в `/home/claude/work/eclaire/nasha-versiya/data`)
1. `pereskazy/NCT*.json` — 29 пересказов исследований по диабету и близким темам, на французском, сделаны ИИ и проверены кодом по реестру. Поля: `title.display_text`, `summary.display_text`, `sections[]` (заголовки по схеме Нади: «Explique-moi ce projet», «Pour qui est-ce fait ?», «À quoi ressemblera ma participation ?», «Pourquoi participer ?», «Que demander à votre médecin ?», «Où ?»), в каждой секции `simple[]` (уровень «просто») и `detailed[]` (уровень «подробнее»); у каждой фразы `display_text`, `status` (validated / иное) и `original[]` — цитаты из реестра на английском (`quote`, `source_path`). Ещё `label` («Résumé généré par IA — voir l'original»), `safety_notice`, `registry_url`, `facts[]`. Показывать только фразы со `status: validated`; невалидированные не показывать (или показывать с пометкой «non vérifiée — voir l'original»).
2. `registry/NCT*.json` — полные записи ClinicalTrials.gov (API v2, снимок 14.11.2026) для этих 29 и для 10 исследований Нади. Отсюда: тип исследования (`designModule.studyType` OBSERVATIONAL / INTERVENTIONAL), фаза, плацебо (ищи «placebo» в `armsInterventionsModule`), возраст (`eligibilityModule.minimumAge/maximumAge`), пол, болезни (`conditionsModule.conditions`), центры (`contactsLocationsModule.locations[]` с `country`, `city`, `facility`, `status`, `geoPoint`), контакты (`centralContacts`, контакты центров), дата обновления (`statusModule.lastUpdatePostDateStruct.date`), критерии отбора (`eligibilityModule.eligibilityCriteria`).
3. `nadia/studies.js` — 10 пересказов, написанных и вычитанных человеком (Надя, автор Eclaire), разные болезни (рак мочевого пузыря, диабет 2 типа с датчиком, лёгкие при ВИЧ, полипы, астма/дыхание, рак и т. д.); `nadia/nct-map.json` — их номера в реестре (ключ = id в studies.js). Эти тексты показываем как есть, с пометкой «Texte relu par un humain». Статус набора берём из реестра, а не из её файла (у неё бывают устаревшие).

## Главное правило набора
«Набирает во Франции» = хотя бы один французский центр со статусом RECRUITING. Сейчас таких 25 из 29; NCT05651724, NCT06579404, NCT07564414, NCT07784725 во Франции ещё не набирают — их показываем только свёрнутым блоком ниже «Pas encore ouvertes en France» с пометкой статуса. Завершённые — не показываем в подборе (у Нади можно в разделе «autres maladies» с меткой «Terminée»).

## Путь пациента (весь, всё работает нажатиями)
Сверху тонкая дорожка прогресса из 4 шагов: «Parler» → «Mes études» → «Comprendre» → «Préparer». Мягкая, без цифр-очков.

**1. Первый экран.** Одна фраза, что это (например «Trouvez les études cliniques ouvertes près de chez vous, expliquées simplement.»), 3–4 кнопки-вопроса как готовые реплики в мессенджере (например «J'ai un diabète de type 2 : existe-t-il des études ?», «Je cherche pour un proche», «C'est quoi, une étude clinique ?», «Je ne connais pas encore mon diagnostic»), кнопка микрофона (если браузер умеет `SpeechRecognition`, fr-FR; иначе её нет). Строка: «Ne donnez ni votre nom ni vos coordonnées. Nous ne gardons pas vos réponses.» Ниже — 2–3 настоящие карточки-превью как пример.

**2. Разговор по правилам** (вопросы по одному, у каждого ответы-кнопки и «Je ne sais pas»):
- Pour qui ? — Pour moi / Pour un proche. «Pour un proche» переключает все тексты дальше на «votre proche» (вопросы, письмо, лист для врача).
- Quel diagnostic vous a-t-on donné ? — Diabète de type 2 / Diabète de type 1 / Une autre maladie (список тем Нади) / Je ne sais pas. При «Je ne sais pas» не угадываем: «Sans diagnostic, je ne peux pas chercher pour vous. Votre médecin peut vous aider : voici 3 questions à lui poser.» — и три вопроса + путь назад.
- Âge — диапазоны: 18–39 / 40–54 / 55–64 / 65–74 / 75 et plus / Je préfère ne pas dire. Возраст вне рамок исследования — жёсткое исключение. Детские исследования (максимальный возраст до 18) взрослому не показываются никогда, даже при «не скажу». Если min = max (ошибка в реестре, например NCT06630182 «18–18») — не исключать, пометить «âge à vérifier avec l'équipe».
- Ville — 8–10 крупных городов кнопками (Paris, Lyon, Marseille, Toulouse, Lille, Bordeaux, Nantes, Strasbourg, Montpellier, Brest) + «Autre / je préfère ne pas dire». Расстояние считаем по `geoPoint` центров.
- (по желанию направления) Ce qui compte pour vous — Près de chez moi / Sans nouveau traitement (seulement observer) / Peu importe.
После каждого ответа — тающий счётчик: сколько исследований осталось (например 29 → 25 → 22 → 9), с короткой подписью, почему сузилось («Ouvertes en France», «Pour votre âge», «À moins de 100 km»).
- Свободный текст (поле внизу, как в мессенджере, плюс микрофон): код ищет слова тревоги (douleur forte/insupportable, suicide, mourir, en finir, je ne respire plus, malaise, etc.) и ДО любого ответа показывает блок: «Si c'est urgent, appelez le 15 ou le 112. Si vous pensez au suicide, appelez le 3114 (gratuit, 24 h/24).» (номера — ссылки tel:). Вопрос о лечении (arrêter, changer, dose, médicament, traitement) — ответ: «Je ne peux pas vous conseiller sur votre traitement. C'est une question pour votre médecin : je l'ajoute à votre liste.» и вопрос реально попадает в список к врачу. Остальное — мягкий ответ, что Eclaire отвечает про исследования, и кнопки продолжить.

**3. Подбор.** Список карточек-превью: только набирающие во Франции, сортировка по расстоянию до ближайшего набирающего центра. У каждой: заголовок простыми словами, первая строка «Elle observe, sans nouveau traitement» или «Elle teste un traitement» (+ «placebo possible»), ближайший город и км, цветная метка. Ниже свёрнуто «Pas encore ouvertes en France (4)». Если в радиусе ~150 км ничего нет — не тупик: «Rien près de chez vous pour l'instant. Voici les études les plus proches et 3 questions pour votre médecin.»
Строка-оговорка один раз: «Seule l'équipe de l'étude peut dire si vous pouvez participer. Nous avons vérifié : âge, ville, recrutement en France.»

**4. Карточка исследования** (по схеме Нади, два уровня):
- Первая строка крупно: «Cette étude ne teste pas de nouveau traitement : elle observe.» или «Cette étude teste un traitement.»; если есть плацебо: «Vous pourriez recevoir un placebo, un produit sans effet.»
- Четыре вопроса «как в автосервисе» — крупные цветные плитки: «Qu'est-ce qu'on teste ?», «Qu'attend-on de moi ?» (визиты, длительность), «Combien ça coûte ?» (честно: «En France, les examens liés à l'étude sont pris en charge par le promoteur. Le remboursement des trajets : à demander à l'équipe.»), «Où aller ?» (центры во Франции, статус, расстояние). Каждая плитка раскрывается: сначала «simple», кнопка «En savoir plus» — «detailed».
- Остальные разделы Нади ниже, тоже два уровня.
- Термин по нажатию: 12–20 терминов (placebo, étude observationnelle, phase 2, phase 3, randomisé, double aveugle, critères d'inclusion, consentement éclairé, investigateur, promoteur, HbA1c, IMC, chirurgie bariatrique, insuline…) подчёркнуты пунктиром, нажатие — короткое пояснение в 1–2 фразы + «Ce que ça change pour vous».
- Доверие видно глазами: значок «12 phrases sur 12 vérifiées dans le registre»; нажатие на любую фразу показывает оригинальную цитату из реестра (английский) и откуда она. Метка «Résumé généré par IA — vérifié phrase par phrase» или «Texte relu par un humain» (для Нади). Источник (ссылка на ClinicalTrials.gov) и дата обновления реестра.
- Кнопка «Écouter» (speechSynthesis, fr-FR) читает простой уровень вслух — если браузер умеет.

**5. Следующий шаг** (на карточке и отдельным экраном «Préparer»):
- Готовое письмо в центр одним нажатием: короткий вежливый текст на французском от первого лица (или «pour mon proche»), с номером исследования; кнопки «Copier» и «Ouvrir dans mon e-mail» (mailto: на контакт из реестра, если есть). Без лишних медицинских подробностей.
- Лист «Pour mon médecin» для печати (отдельный print-стиль, A4): выбранные исследования (номер, название, критерии отбора в оригинале + коротко по-французски, контакт исследователя), список вопросов к врачу. Без личных данных.
- Список вопросов к врачу: из раздела «Que demander à votre médecin ?» + вопросы, которые человек добавил в разговоре; можно отметить и убрать.
- Мягкая геймификация: чек-лист «Préparer ma visite» (J'ai lu la fiche / J'ai mes questions / J'ai imprimé la fiche pour mon médecin / J'ai écrit au centre); при заполнении — спокойный момент завершения (свет разгорается), без конфетти.

## Тексты
- Все тексты интерфейса — короткие, простые, «vous». Фразы выше — готовые, бери дословно. Остальные пиши в том же тоне: одна мысль — одна строка, без канцелярита, без восклицательных знаков, без обещаний пользы.
- «Ce n'est pas un avis médical» — один раз, в подвале или рядом с подбором.
- Никаких «vous êtes éligible», «ça va vous guérir», процентов совпадения.

## Сдать (каждое направление в своей папке)
1. Работающий сайт в своей папке, `npm run build` проходит.
2. Видео прокрутки и прохода пути на 390×844 (Playwright, WebKit — iPhone): открыть, пройти разговор нажатиями (Pour moi → Diabète de type 2 → 55–64 → Lyon), список, открыть карточку, раскрыть плитки, нажать фразу (цитата), перейти к «Préparer», прокрутить до конца вниз и обратно наверх. Сохранить `video/parcours.mp4` (≤ 90 с).
3. Лист кадров 10–12 ключевых кадров одной картинкой `video/kadry.jpg`.
4. Отчёт `OTCHET.md`: что сделано, что не вошло, спорное, как запустить.
