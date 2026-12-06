# Mobile-first development and test policy

Уточнение владельца проекта, 2026-12-06: основные ручные тесты проводятся на ПК ради удобства, но первичная целевая среда продукта — мобильный браузер Android с локальным сервером Termux. Desktop — полноценная адаптивная версия, а не источник требований к мобильной компоновке.

## Design contract

- Начинать UI с узкого viewport и touch interaction; расширять на desktop, а не уменьшать desktop layout до телефона.
- Проверять ширины 320/360/390/430 CSS px и landscape; размеры — тестовые ориентиры, не сведения о конкретном устройстве владельца.
- Основные действия доступны без hover, мыши или аппаратной клавиатуры. Свайпы и жесты не конфликтуют с вертикальной прокруткой, выделением текста и системными жестами; есть кнопочные альтернативы.
- Компактные панели, одна строка главных кнопок там, где помещается, secondary actions в доступном меню; никаких горизонтальных переполнений. У интерактивных элементов достаточные зоны нажатия (целевой размер 44 CSS px, не обязательно размер иконки).
- Учитывать safe areas, динамическую высоту окна и открытие экранной клавиатуры; сохранять поле ввода и позицию чтения при resize/rotation.
- Lazy media, bounded DOM/cache, низкая стоимость idle; никаких постоянных DOM scans, тяжёлых эффектов на каждом сообщении или повторной обработки всей истории при свайпе. Blur, анимации и звук отключаемы.
- Единая модель данных и общие UI-компоненты; desktop использует дополнительные колонки и пространство без отдельного несовместимого клиента.

## Test workflow

1. Automated unit/integration/browser tests on desktop/CI; browser mobile viewport, touch emulation and optional CPU throttling in addition to normal desktop tests.
2. Owner's routine manual checks on PC: installation, functionality, import/export, prompt, screenshots in responsive mode; concise reproducible checklist per milestone.
3. Real Android/Termux smoke and performance checkpoints for reader, storage/runtime, composer/keyboard, and integrated effects; collect device/browser/version and fixture size, actual long tasks, latency, memory where available. PC emulation cannot verify Android RAM, thermal/battery behavior, real touch/IME or Termux compatibility.
4. A desktop-verified feature may be marked desktop-tested; mobile verification remains separately pending until measured. Do not claim mobile release gates passed from desktop tests alone.

Do not require the owner to repeat the whole desktop test suite on a phone. Keep mobile checkpoints targeted, but retain real-device acceptance before declaring mobile readiness or migrating a live library.
