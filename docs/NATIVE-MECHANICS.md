# ✧ Native mechanics — mandatory integration register

Утверждённый владельцем проекта список от 2026-12-06: **14 из 14 источников обязательны** для полноценной беты Starlight Constellations. Это функциональные требования, не список внешних расширений для установки. Все механики поставляются внутри приложения; включаемые жанровые/визуальные функции могут быть выключены пользователем. Текущий статус всех строк — planned; реализация в ST не означает готовность в Constellations.

Описание основано на README исходных репозиториев, для ST-counter и ST-extension-order — также на manifest.json и index.js. Это предварительный инвентарь, не полный аудит всех веток или лицензий. Перед каждым портом фиксировать точную версию/commit, проверять исходники, настройки, миграцию, права на повторное использование и тесты. Отдельные реализации под SillyTavern остаются самостоятельными; не встраивать их DOM hooks, fetch interceptors или ST API как runtime-зависимости.

## Acceptance register

| Status | Source repository | Native subsystem | Target series |
| --- | --- | --- | --- |
| Planned | [St-Scene-Finder](https://github.com/nothingsuspiciousright/St-Scene-Finder) | Library / Scene Finder | 0.1.x → 0.4.x |
| Planned | [ST-facets](https://github.com/nothingsuspiciousright/ST-facets) | Identity / Persona | 0.2.x → 0.4.x |
| Planned | [Recap-Chronicle](https://github.com/nothingsuspiciousright/Recap-Chronicle) | Memory / Chronicle, Genesis, Anima | 0.3.x |
| Planned | [ST-Gemini-cache](https://github.com/nothingsuspiciousright/ST-Gemini-cache) | Observatory / Provider Layer | 0.2.x → 0.4.x |
| Planned | [ST-Palimpest](https://github.com/nothingsuspiciousright/ST-Palimpest) | Memory / Manual Memory Book | 0.2.x → 0.3.x |
| Planned | [ST-Recap-Savings](https://github.com/nothingsuspiciousright/ST-Recap-Savings) | Observatory / Context Engine | 0.2.x → 0.3.x |
| Planned | [ST-extension-order](https://github.com/nothingsuspiciousright/ST-extension-order) | Settings / Workspace | 0.1.x → 0.4.x |
| Planned | [ST-counter](https://github.com/nothingsuspiciousright/ST-counter) | Reader / Observatory | 0.0.x → 0.2.x |
| Planned | [ST-Diverse-Origin](https://github.com/nothingsuspiciousright/ST-Diverse-Origin) | Narrative / Opening Engine | 0.2.x |
| Planned | [ST-Arcana-Fate-Deck](https://github.com/nothingsuspiciousright/ST-Arcana-Fate-Deck) | Narrative / Arcana | 0.2.x → 0.4.x |
| Planned | [ST-weather-effects-extension](https://github.com/nothingsuspiciousright/ST-weather-effects-extension) | Atmosphere / Visual | 0.4.x |
| Planned | [ST-incognito-mode](https://github.com/nothingsuspiciousright/ST-incognito-mode) | Privacy / Presentation | 0.1.x → 0.4.x |
| Planned | [ST-ambient-soundscape](https://github.com/nothingsuspiciousright/ST-ambient-soundscape) | Atmosphere / Audio | 0.4.x |
| Planned | [ST-Corvus-Dark-Academia-Engine](https://github.com/nothingsuspiciousright/ST-Corvus-Dark-Academia-Engine) | Narrative / Corvus + Atmosphere | 0.3.x → 0.4.x |

## 01 — St-Scene-Finder

Source: [St-Scene-Finder](https://github.com/nothingsuspiciousright/St-Scene-Finder) · Native home: **Library / Scene Finder** · Target: 0.1.x → 0.4.x.

- [ ] Перенести: Поиск AND внутри сообщения, точные фразы, словоформы RU, брайль, фильтры role/story/recap, группировка одинаковых сообщений веток, инкрементальный индекс и прямой прыжок.
- [ ] Проверить: Проверить различающиеся сообщения с одинаковым превью, повторяющиеся ветки, изменения и удаление; не сканировать все файлы повторно при тёплом поиске.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 02 — ST-facets

Source: [ST-facets](https://github.com/nothingsuspiciousright/ST-facets) · Native home: **Identity / Persona** · Target: 0.2.x → 0.4.x.

- [ ] Перенести: Один аватар, независимые описания и имена, Original, выбор per chat, редактор, токены, импорт/экспорт.
- [ ] Проверить: В промпт попадает ровно активное воплощение; исходная персона и старые сообщения неизменны; выбор сохраняется после смены чата.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 03 — Recap-Chronicle

Source: [Recap-Chronicle](https://github.com/nothingsuspiciousright/Recap-Chronicle) · Native home: **Memory / Chronicle, Genesis, Anima** · Target: 0.3.x.

- [ ] Перенести: Тома, эпохи, капсулы, source coverage, evidence, protected memory, двуязычные сущности, HIDDEN/knowledge permissions, Anima, Genesis и диагностика фактического промпта. Учитывать активные свайпы и ветки.
- [ ] Проверить: Аудит актуальных веток и форматов перед переносом; миграция с сохранением связей и источников, тесты конфликтов, пропущенных рекапов и критических событий; не выдавать локальный preview за отправленный промпт.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 04 — ST-Gemini-cache

Source: [ST-Gemini-cache](https://github.com/nothingsuspiciousright/ST-Gemini-cache) · Native home: **Observatory / Provider Layer** · Target: 0.2.x → 0.4.x.

- [ ] Перенести: HIT/MISS/UNKNOWN по usage, Token Audit всех наблюдаемых генераций, диагностика префикса Prefix Guardian, журнал квоты/отказов/резервов, опциональный явный cache_control только при подтверждённой поддержке.
- [ ] Проверить: Отделять reported usage, оценки, запрос квоты, резерв и фактическое списание; неизвестное не равно нулю. Без дополнительных платных запросов, перестановки контекста и утечек ключей. Явный кеш только opt-in с предупреждением о плате.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 05 — ST-Palimpest

Source: [ST-Palimpest](https://github.com/nothingsuspiciousright/ST-Palimpest) · Native home: **Memory / Manual Memory Book** · Target: 0.2.x → 0.3.x.

- [ ] Перенести: Самостоятельный ручной менеджер сводной памяти: отдельный контекст без RP-пресета, API micro-presets/connection profiles, черновики, потоковые checkpoints, продолжение прерванной генерации, версии per chat, восстановление, TXT/JSON, токены.
- [ ] Проверить: Активная книга не меняется до Apply. Продолжение использует исходный snapshot и накопленный draft. Chronicle и Palimpest могут сосуществовать, но один текст не инъектируется дважды; явный выбор источника, общий бюджет. Исходник Palimpest AGPL-3.0; проверить лицензионные условия до повторного использования кода.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 06 — ST-Recap-Savings

Source: [ST-Recap-Savings](https://github.com/nothingsuspiciousright/ST-Recap-Savings) · Native home: **Observatory / Context Engine** · Target: 0.2.x → 0.3.x.

- [ ] Перенести: Экономия от русской narrative → recap трансформации, last complete estimate per chat/model/provider, сохранение числового результата при ошибке/отмене/перезагрузке.
- [ ] Проверить: Развести гипотетическую экономию всего чата и фактическое уменьшение outgoing payload; не вычитать экономию повторно из уже выделенного бюджета. Ноль является корректным результатом.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 07 — ST-extension-order

Source: [ST-extension-order](https://github.com/nothingsuspiciousright/ST-extension-order) · Native home: **Settings / Workspace** · Target: 0.1.x → 0.4.x.

- [ ] Перенести: Настраиваемый порядок панелей встроенных модулей: drag/drop, клавиатура, перенос между колонками, сохранение и reset.
- [ ] Проверить: Порядок UI не изменяет порядок выполнения prompt hooks; отдельный детерминированный pipeline. Проверить touch/keyboard и восстановление порядка.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 08 — ST-counter

Source: [ST-counter](https://github.com/nothingsuspiciousright/ST-counter) · Native home: **Reader / Observatory** · Target: 0.0.x → 0.2.x.

- [ ] Перенести: Recap & Model Stats: токены сообщения и EN-рекапа, имя модели, подсветка переходов внутри рекапов, визуальные разделители переходов, карточки diary/letter/note и U+2800.
- [ ] Проверить: Без повторных DOM-обходов всей истории; считать по ревизии сообщения/свайпа/токенизатора, маркировать оценки; безопасно рендерить поля как данные, не HTML.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 09 — ST-Diverse-Origin

Source: [ST-Diverse-Origin](https://github.com/nothingsuspiciousright/ST-Diverse-Origin) · Native home: **Narrative / Opening Engine** · Target: 0.2.x.

- [ ] Перенести: 96 creative lenses (12×8), 16 environment angles, неповторяющиеся циклы, per-chat deck/reset, только первый ответ и его свайпы.
- [ ] Проверить: Не вмешиваться в поздние ходы, quiet/summary calls и фиксированный канон. Проверить порядок вызовов, отсутствие утечек инструкции в следующие запросы.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 10 — ST-Arcana-Fate-Deck

Source: [ST-Arcana-Fate-Deck](https://github.com/nothingsuspiciousright/ST-Arcana-Fate-Deck) · Native home: **Narrative / Arcana** · Target: 0.2.x → 0.4.x.

- [ ] Перенести: 22 Старших Аркана × прямое/перевёрнутое положение; расклады 1/2/3; ручное вплетение на один ход, Auto-Fate 5–100%, макрос tarot_fate и визуал колоды.
- [ ] Проверить: Скрытая от ленты, но видимая в prompt inspector директива; явная политика отмены/повтора/свайпа, отсутствие повторной инъекции; reduced motion.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 11 — ST-weather-effects-extension

Source: [ST-weather-effects-extension](https://github.com/nothingsuspiciousright/ST-weather-effects-extension) · Native home: **Atmosphere / Visual** · Target: 0.4.x.

- [ ] Перенести: 9 эффектов: светлячки, снег, дождь, дым/туман, сакура, лучи, момидзи, искры/пепел, плёнка/VHS. Ручные сочетания, фон/поверх чата, Auto-Weather RU/EN и затухание.
- [ ] Проверить: Один ограниченный визуальный слой, без обхода DOM истории; авто не отключает ручные эффекты, API errors игнорируются, пауза в фоне, reduced motion и low-power.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 12 — ST-incognito-mode

Source: [ST-incognito-mode](https://github.com/nothingsuspiciousright/ST-incognito-mode) · Native home: **Privacy / Presentation** · Target: 0.1.x → 0.4.x.

- [ ] Перенести: Быстрое скрытие имён, версий и аватарок карточек, чёрный фон, опционально маскировка чата.
- [ ] Проверить: Проверить все поверхности, recent и профиль; маскировка не меняет данные. Это screenshot/privacy UI, не шифрование и не гарантированная анонимизация текста; отдельный preview перед публикацией.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 13 — ST-ambient-soundscape

Source: [ST-ambient-soundscape](https://github.com/nothingsuspiciousright/ST-ambient-soundscape) · Native home: **Atmosphere / Audio** · Target: 0.4.x.

- [ ] Перенести: 13 процедурных Web Audio дорожек без внешних MP3, микшер, громкость, fade, синхронизация с погодой и Auto-Audio RU/EN.
- [ ] Проверить: Общий аудиодвижок, запуск после пользовательского действия, mute/stop, прекращение фоновой работы по настройкам; не дублировать аудиографы.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.

## 14 — ST-Corvus-Dark-Academia-Engine

Source: [ST-Corvus-Dark-Academia-Engine](https://github.com/nothingsuspiciousright/ST-Corvus-Dark-Academia-Engine) · Native home: **Narrative / Corvus + Atmosphere** · Target: 0.3.x → 0.4.x.

- [ ] Перенести: Mens Sana HUD, RU/EN триггеры рассудка, настраиваемые сюжетные prompt directives, redacted secrets, виньетка/аберрация/дрожь, процедурные шёпоты и глитчи.
- [ ] Проверить: Добровольный per-chat жанровый режим; отдельные toggles эффектов и звук, безопасный reduced motion, состояние/история свайпов согласованы, секреты визуально скрыты, но права знания определяет Memory Engine.
- [ ] Аудит исходной версии, миграции данных/настроек, регрессии и интеграционные тесты.


## Cross-module architecture

- Reader: один парсер структуры сообщений и переходов, один виртуальный viewport, метаданные по стабильному ID и ревизии. Не пересчитывать токены при каждой прокрутке.
- Library: общий индекс поиска, веток и ревизий.
- Prompt Engine: явно упорядоченные стадии, immutable request snapshot, единый контекстный бюджет, provenance сегментов, отмена/повтор без случайного повторного применения одноразовых директив. Facets, Diverse Origin, Arcana, Corvus, Chronicle и Palimpest используют формальные контракты, а не перехваты чужого промпта.
- Observatory: единый источник метрик, но независимые значения provider usage, tokenizer estimate, quota and cache diagnostics, savings. Не складывать несопоставимые единицы.
- Atmosphere: общий scene-event bus, один контроллер визуальных слоёв и один аудиомикшер; weather, soundscape, Corvus могут координироваться с Anima, сохраняя ручные настройки. Отключённые модули не должны выполнять постоянную работу; auto modes используют только актуальный snapshot, не обходят DOM.
- Settings: порядок панелей, visibility, feature toggles и сохранение профилей; визуальная перестановка не определяет порядок компиляции промпта.
- Privacy: режим скриншотов не является защитой хранилища; приватные данные и ключи остаются под отдельными правилами безопасности.

## Beta gate

- [ ] Все 14 обязательных источников имеют нативный эквивалент и подтверждённое покрытие функций; любое осознанное изменение scope согласуется с владельцем проекта.
- [ ] Проверены совместная работа, отключение модулей, import/export настроек, отсутствие дублирования инъекций, lifecycle и реальное Android/Termux performance.
- [ ] Никаких обязательных установок ST extensions для этих функций. Необязательные возможности поставляются в ядре/встроенных модулях и включаются по выбору пользователя.
