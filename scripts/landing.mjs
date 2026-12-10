// Генерує головну сторінку двома мовами з одного шаблону: index.html (англійська) і uk/index.html.
//   node scripts/landing.mjs
// Тексти — тут, у T; живі демо-дошки першого екрана — src/landing/scenes.js.
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SCENES, sceneHTML } from '../src/landing/scenes.js';

const ROOT = resolve(import.meta.dirname, '..');
const LOGO = '<span class="logo"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="11" height="9" rx="2.5"/><path d="M9 20c3-1 6-4 11-4"/></svg></span>';
const ARROW = '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const ICON = {
  canvas: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="8.5" y="8.5" width="7" height="7" rx="1.5"/>',
  chart: '<path d="M5 20v-8M10 20V5M15 20v-6M20 20V9"/>',
  offline: '<path d="M7 18h10a4 4 0 0 0 .6-8 6 6 0 0 0-11.4 1.4A3.4 3.4 0 0 0 7 18z"/><path d="M4 4l16 16"/>',
  png: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M21 15l-5-5-9 9"/>',
  guest: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  keys: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  shield: '<path d="M12 3l7 3v6c0 4.4-3 7.8-7 9-4-1.2-7-4.6-7-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
  noeye: '<path d="M3 12s3.5-6.5 9-6.5S21 12 21 12s-3.5 6.5-9 6.5S3 12 3 12z"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/>',
  export: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/>',
};
const ic = (k) => `<span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg></span>`;
const THEME = {
  en: { system: 'System theme', light: 'Light theme', dark: 'Dark theme', group: 'Theme' },
  uk: { system: 'Системна тема', light: 'Світла тема', dark: 'Темна тема', group: 'Тема' },
};

const T = {
  en: {
    lang: 'en', home: '/', name: 'Eskiz', other: { href: '/uk/', code: 'uk', label: 'УК' }, self: 'EN',
    title: 'Eskiz — thoughts, to-dos and sketches on one canvas',
    desc: 'Eskiz is an infinite board for visual planning: cards with notes and checklists, a marker on top of everything, images and sync across your devices. Free to start, right in your browser.',
    ogDesc: 'Lay out your thoughts on an infinite board: cards, checklists, a marker and images. Syncs across your devices.',
    ogLocale: 'en_US', ogAlt: 'uk_UA', currency: 'USD', ld: 'An infinite board with cards, checklists, images and a marker that syncs across your devices.',
    navAria: 'Sections', nav: [['#product', 'Product'], ['#uses', 'Use cases'], ['#start', 'Get started'], ['#faq', 'FAQ']],
    signin: 'Sign in', getStarted: 'Get started free', homeAria: 'Eskiz — home', langAria: 'Language',
    h1: 'Your thinking, laid out on one canvas',
    lead: 'Eskiz is an infinite board for people who plan with their eyes: cards with notes and to-dos, a marker on top of everything, images — and every change synced across your devices.',
    cta1: 'Start for free', cta2: 'Try without signing up', note: 'Free to start · No card needed · Works in any browser',
    pick: 'Show me a board for', demoAria: 'A live sample Eskiz board. Drag the cards, or pick the marker and draw.',
    tools: ['Select and move (V)', 'Card (1)', 'Marker (2)', 'Eraser (3)'], colors: 'Marker colour', hint: 'It’s live — pick the marker and draw', newCard: 'New card', newCardP: 'Drag me anywhere',
    story: { kicker: 'Sound familiar?', h: 'Your plans are scattered across a dozen places',
      steps: ['A to-do in notes. A link in a chat. A sketch on a napkin. A screenshot lost somewhere in your gallery.', 'Eskiz pulls it all onto one canvas — as cards you can move, tick off and connect.', 'Now the whole plan fits on one screen. And it’s finally clear what to do next.'],
      frags: { notesApp: 'Notes', notes: ['Train tickets', 'Thermos & flashlight'], chatApp: 'Chat', chat: 'Look at this cabin! cabins.example/forest', photo: 'IMG_2041.jpg', napkin: 'route?', remindApp: 'Reminder', remind: 'Fri, 6 pm — leave for the station', budgetApp: 'Calculator', budget: '$350 total',
        cTrip: 'Weekend trip', cCabin: 'Cabin', cCabinP: 'Forest cabin, 2 nights', cRoute: 'Route', cRouteP: 'Station → lake → summit', cWhen: 'Friday', cWhenP: 'Leave at <b>6 pm</b>', cBudget: 'Budget', cBudgetP: '<b>$350</b> total' } },
    tabsH: 'Everything a plan needs — and nothing it doesn’t',
    tabsSub: 'Cards, a marker and images live on the same infinite canvas, so the whole picture fits on one screen.',
    tryIt: 'Try it now',
    tabs: [
      { id: 'plan', tab: 'Cards & to-dos', h: 'Turn a messy thought into a clear plan', p: 'Press 1 and drag across the canvas — a card is ready. Write in markdown, tick off to-dos and pick from seven colours.', pts: ['Headings, lists, checkboxes, code and links', 'A card is done when all its to-dos are checked', 'Snap to grid keeps the board tidy'], alt: 'An Eskiz board with colourful cards: a weekly to-do list, a launch checklist and a reading list' },
      { id: 'marker', tab: 'Marker', h: 'Circle, connect and underline — right on the board', p: 'The marker draws on top of cards and images, so ideas connect where they are. Hold Shift for a perfectly straight line.', pts: ['Straight lines with Shift: horizontal, vertical, diagonal', 'The eraser only touches drawings, never cards', 'Seven colours and three thicknesses'], alt: 'Product ideas laid out on cards, connected with marker arrows and circles' },
      { id: 'images', tab: 'Images', h: 'Drop in photos and screenshots as stickers', p: 'Paste or drag an image onto the board. Eskiz adds a white sticker border, and you can move, resize and rotate it.', pts: ['Cut-out PNGs keep their shape', 'Images are compressed without visible loss', 'Rotate freely or in 15° steps with Shift'], alt: 'A kitchen moodboard with photo stickers, a plant cut-out and cards with a shopping list' },
      { id: 'trash', tab: 'Boards & trash', h: 'Many boards, and nothing gets lost', p: 'Keep separate boards for work, trips and studies. A deleted board waits in the trash for 30 days, ready to restore on any device.', pts: ['Restore in one click, on any device', 'Download a backup of all boards at any time', 'Changes sync the moment you’re back online'], alt: 'The Eskiz boards menu with the trash open and two deleted boards ready to restore' },
    ],
    stats: [['$0', 'to start — no card needed'], ['5 boards', 'on the free plan'], ['30 days', 'to restore a deleted board'], ['1 tab', 'is all it takes — nothing to install']],
    gridH: 'Small details that make it a joy',
    grid: [
      ['canvas', 'An infinite canvas', 'Zoom out to see the whole plan, zoom in to work. Space + drag to move around.'],
      ['chart', 'A productivity chart', 'See how many cards you finished on each of the last seven days.'],
      ['offline', 'Works offline', 'On a train or underground, your boards still open and edit — and sync later.'],
      ['png', 'Export as PNG or PDF', 'Save any board as an image to share it, or print it as a PDF.'],
    ],
    usesH: 'What people lay out on Eskiz',
    uses: [['A trip', 'Route, bookings, a packing list and the budget — side by side instead of in five different notes.'], ['A work project', 'Stages, tasks and call notes. Colours for priorities, the marker for connections.'], ['Studying', 'Notes, topics to review and exam checklists, all on one screen.']],
    privKicker: 'Privacy', privH: 'Only you can see your boards',
    privP: 'Your boards hold your plans and ideas, so we built Eskiz the way we’d want it for our own notes.',
    trust: [['shield', 'Only your account opens them', 'Access is checked by the server itself, not just by the app.'], ['globe', 'Stored in the EU', 'Our database runs in Frankfurt and follows the GDPR.'], ['noeye', 'No ads, no trackers', 'We don’t show ads and never sell or share your data.'], ['export', 'Yours to take or delete', 'Download a backup any time, or delete everything in two clicks.']],
    finalCards: [['k', 'This week', ['Send mockups', 'Team call']], ['p', 'Idea', 'One canvas for everything'], ['b', 'Weekend', ['Book a cabin', 'Train tickets']], ['g', 'Morning run', ['5 km', 'Stretching']]],
    privBtn: 'Privacy Policy', privHref: '/privacy/',
    bigH: ['Thinking is easier when you ', 'can see it'], bigP: 'Lay out this week on Eskiz — it takes a minute, and the first board is already waiting.', bigBtn: 'Create a free account',
    startH: 'Need help getting started?',
    start: [['guest', 'Try without signing up', 'Open a sample board in your browser. Nothing to install.', '/app/#guest'], ['keys', 'Keyboard shortcuts', '1 for a card, 2 for the marker, 3 for the eraser. The ? button lists the rest.', '/app/#guest'], ['lock', 'Privacy & your data', 'What we store, where, and how to export or delete it.', '/privacy/'], ['mail', 'Write to us', 'Questions, bugs or ideas — we read every email.', 'mailto:%VITE_CONTACT_EMAIL%']],
    faqH: 'Questions',
    faq: [
      ['How much does Eskiz cost?', 'Eskiz is free to start: every feature, sync across devices and up to 5 boards. More boards will come with a paid plan.'],
      ['Can I use it without an account?', 'Yes. Without an account, your boards are stored in this browser only. When you sign up, Eskiz offers to move them to your account.'],
      ['Which devices does it work on?', 'Any modern browser — Chrome, Safari, Firefox, Edge — on your computer, tablet and phone. On a phone you can add Eskiz to the home screen like an app.'],
      ['What happens if I lose my internet connection?', 'Your boards keep working. Changes are saved on the device and sent to the cloud as soon as you’re back online.'],
      ['I deleted a board by mistake. Can I get it back?', 'Yes. Deleted boards stay in the trash for 30 days: open the boards menu → Trash → Restore.'],
      ['How do I keep a separate copy of my boards?', 'The account menu has “Download backup” (a .json file) and “Print or PDF”. You can restore everything from the backup file.'],
      ['How do I delete my account?', 'Account menu → “Delete account”. Your account and all boards are deleted permanently.'],
    ],
    foot: { features: 'Features', product: 'Product', res: 'Resources', company: 'Contact', open: 'Open Eskiz', guest: 'Try as a guest', privacy: 'Privacy', terms: 'Terms of Use', docs: 'Documents', privHref: '/privacy/', termsHref: '/terms/' },
  },
  uk: {
    lang: 'uk', home: '/uk/', name: 'Ескіз', other: { href: '/', code: 'en', label: 'EN' }, self: 'УК',
    title: 'Ескіз — думки, справи й ескізи на одному полотні',
    desc: 'Ескіз — нескінченна дошка для візуального планування: картки з нотатками й чеклистами, маркер поверх усього, картинки й синхронізація між пристроями. Безкоштовно для старту, просто в браузері.',
    ogDesc: 'Розкладіть думки на нескінченній дошці: картки, чеклисти, маркер і картинки. Синхронізується між пристроями.',
    ogLocale: 'uk_UA', ogAlt: 'en_US', currency: 'UAH', ld: 'Нескінченна дошка з картками, чеклистами, картинками й маркером, що синхронізується між пристроями.',
    navAria: 'Розділи', nav: [['#product', 'Продукт'], ['#uses', 'Сценарії'], ['#start', 'З чого почати'], ['#faq', 'Питання']],
    signin: 'Увійти', getStarted: 'Почати безкоштовно', homeAria: 'Ескіз — на головну', langAria: 'Мова',
    h1: 'Ваші думки, розкладені на одному полотні',
    lead: 'Ескіз — нескінченна дошка для тих, хто планує очима: картки з нотатками й справами, маркер поверх усього, картинки — і кожна зміна на всіх ваших пристроях.',
    cta1: 'Почати безкоштовно', cta2: 'Спробувати без реєстрації', note: 'Безкоштовно для старту · Без картки · Працює в будь-якому браузері',
    pick: 'Покажіть дошку для', demoAria: 'Жива демо-дошка Ескізу. Перетягуйте картки або візьміть маркер і малюйте.',
    tools: ['Виділення й переміщення (V)', 'Картка (1)', 'Маркер (2)', 'Гумка (3)'], colors: 'Колір маркера', hint: 'Це жива дошка — візьміть маркер і малюйте', newCard: 'Нова картка', newCardP: 'Перетягніть мене куди завгодно',
    story: { kicker: 'Знайомо?', h: 'Ваші плани розкидані по десятку місць',
      steps: ['Справа — в нотатках. Посилання — в чаті. Схема — на серветці. Скриншот — десь у галереї.', 'Ескіз збирає все на одне полотно — картками, які можна рухати, відмічати й з’єднувати.', 'Тепер увесь план — на одному екрані. І нарешті ясно, що робити далі.'],
      frags: { notesApp: 'Нотатки', notes: ['Квитки на потяг', 'Термос і ліхтарик'], chatApp: 'Чат', chat: 'Глянь, яка хатинка! cabins.example/forest', photo: 'IMG_2041.jpg', napkin: 'маршрут?', remindApp: 'Нагадування', remind: 'Пт, 18:00 — виїзд на вокзал', budgetApp: 'Калькулятор', budget: '8 000 грн разом',
        cTrip: 'Вихідні в горах', cCabin: 'Хатинка', cCabinP: 'У лісі, 2 ночі', cRoute: 'Маршрут', cRouteP: 'Вокзал → озеро → вершина', cWhen: 'П’ятниця', cWhenP: 'Виїзд о <b>18:00</b>', cBudget: 'Бюджет', cBudgetP: '<b>8 000 грн</b> разом' } },
    tabsH: 'Усе, що потрібно для плану, і нічого зайвого',
    tabsSub: 'Картки, маркер і картинки живуть на одному нескінченному полотні — уся картина вміщується на один екран.',
    tryIt: 'Спробувати зараз',
    tabs: [
      { id: 'plan', tab: 'Картки й справи', h: 'Перетворіть хаос у голові на ясний план', p: 'Натисніть 1 і потягніть по полотну — картка готова. Пишіть у markdown, відмічайте справи й обирайте з семи кольорів.', pts: ['Заголовки, списки, чекбокси, код і посилання', 'Картка завершена, коли відмічені всі справи', 'Прив’язка до сітки тримає дошку охайною'], alt: 'Дошка Ескізу з кольоровими картками: справи на тиждень, чеклист запуску й список для читання' },
      { id: 'marker', tab: 'Маркер', h: 'Обводьте, з’єднуйте й підкреслюйте просто на дошці', p: 'Маркер малює поверх карток і картинок, тож ідеї з’єднуються там, де вони є. Затисніть Shift — і лінія буде рівною.', pts: ['Рівні лінії з Shift: горизонталь, вертикаль, діагональ', 'Гумка стирає лише малюнок, не картки', 'Сім кольорів і три товщини'], alt: 'Ідеї продукту на картках, з’єднані стрілками й колами маркера' },
      { id: 'images', tab: 'Картинки', h: 'Додавайте фото й скриншоти як наліпки', p: 'Вставте або перетягніть картинку на дошку. Ескіз додасть білу рамку наліпки, а ви зможете рухати, масштабувати й повертати її.', pts: ['Вирізані PNG зберігають свою форму', 'Картинки стискаються без помітної втрати якості', 'Поворот вільний або кроком 15° із Shift'], alt: 'Мудборд кухні з фото-наліпками, вирізаною рослиною й картками зі списком покупок' },
      { id: 'trash', tab: 'Дошки й кошик', h: 'Багато дощок — і нічого не губиться', p: 'Тримайте окремі дошки для роботи, поїздок і навчання. Видалена дошка 30 днів чекає в кошику, і її можна відновити на будь-якому пристрої.', pts: ['Відновлення в один клік, на будь-якому пристрої', 'Резервна копія всіх дощок — будь-коли', 'Зміни синхронізуються, щойно з’явиться інтернет'], alt: 'Меню дощок Ескізу з відкритим кошиком і двома видаленими дошками, готовими до відновлення' },
    ],
    stats: [['0 грн', 'щоб почати — без картки'], ['5 дощок', 'на безкоштовному тарифі'], ['30 днів', 'щоб відновити видалену дошку'], ['1 вкладка', 'і все працює — нічого не треба встановлювати']],
    gridH: 'Дрібниці, з якими приємно працювати',
    grid: [
      ['canvas', 'Нескінченне полотно', 'Віддаліться, щоб побачити весь план, наблизьтесь, щоб працювати. Пробіл + тягнути — рух полотном.'],
      ['chart', 'Графік продуктивності', 'Скільки карток ви завершили в кожен із останніх семи днів.'],
      ['offline', 'Працює без інтернету', 'У потязі чи в метро дошки відкриваються й редагуються — і синхронізуються пізніше.'],
      ['png', 'Експорт у PNG чи PDF', 'Збережіть будь-яку дошку картинкою, щоб поділитися, або роздрукуйте в PDF.'],
    ],
    usesH: 'Що розкладають на Ескізі',
    uses: [['Поїздку', 'Маршрут, броні, список речей і бюджет — поруч, а не в п’яти різних нотатках.'], ['Робочий проєкт', 'Етапи, задачі й нотатки з дзвінків. Кольори для пріоритетів, маркер для зв’язків.'], ['Навчання', 'Конспекти, теми на повторення й чеклисти до іспиту — на одному екрані.']],
    privKicker: 'Приватність', privH: 'Ваші дошки бачите лише ви',
    privP: 'На дошках — ваші плани й думки, тож ми зробили Ескіз таким, яким хотіли б його для власних нотаток.',
    trust: [['shield', 'Відкриває лише ваш акаунт', 'Доступ перевіряє сам сервер, а не тільки застосунок.'], ['globe', 'Дані зберігаються в ЄС', 'База даних працює у Франкфурті й підпадає під GDPR.'], ['noeye', 'Без реклами й трекерів', 'Ми не показуємо рекламу й не продаємо та не передаємо ваші дані.'], ['export', 'Усе ваше — забрати чи видалити', 'Резервна копія будь-коли, а видалити все можна у два кліки.']],
    finalCards: [['k', 'Цей тиждень', ['Надіслати макети', 'Дзвінок з командою']], ['p', 'Ідея', 'Одне полотно для всього'], ['b', 'Вихідні', ['Забронювати хатинку', 'Квитки на потяг']], ['g', 'Пробіжка', ['5 км', 'Розтяжка']]],
    privBtn: 'Політика конфіденційності', privHref: '/uk/privacy/',
    bigH: ['Думати легше, коли ', 'бачиш'], bigP: 'Розкладіть цей тиждень на Ескізі — це займе хвилину, а перша дошка вже чекає.', bigBtn: 'Створити безкоштовний акаунт',
    startH: 'З чого почати?',
    start: [['guest', 'Спробувати без реєстрації', 'Відкрийте приклад дошки в браузері. Нічого не треба встановлювати.', '/app/#guest'], ['keys', 'Гарячі клавіші', '1 — картка, 2 — маркер, 3 — гумка. Кнопка «?» покаже решту.', '/app/#guest'], ['lock', 'Приватність і ваші дані', 'Що ми зберігаємо, де, і як усе експортувати чи видалити.', '/uk/privacy/'], ['mail', 'Напишіть нам', 'Питання, помилки чи ідеї — ми читаємо кожен лист.', 'mailto:%VITE_CONTACT_EMAIL%']],
    faqH: 'Питання',
    faq: [
      ['Скільки коштує Ескіз?', 'Почати можна безкоштовно: усі можливості, синхронізація між пристроями й до 5 дощок. Більше дощок буде в платному тарифі.'],
      ['Чи можна користуватися без реєстрації?', 'Так. Без акаунта дошки зберігаються лише в цьому браузері. Коли зареєструєтесь, Ескіз запропонує перенести їх в акаунт.'],
      ['На яких пристроях працює?', 'У будь-якому сучасному браузері — Chrome, Safari, Firefox, Edge — на комп’ютері, планшеті й телефоні. На телефоні Ескіз можна додати на головний екран як застосунок.'],
      ['Що буде, якщо зникне інтернет?', 'Дошки продовжать працювати. Зміни збережуться на пристрої й надішлються в хмару, щойно з’явиться зв’язок.'],
      ['Я випадково видалив дошку. Її можна повернути?', 'Так. Видалені дошки 30 днів лежать у кошику: меню дощок → Кошик → Відновити.'],
      ['Як зберегти дошки окремо?', 'У меню акаунта є «Завантажити резервну копію» (файл .json) і «Друк або PDF». З файлу копії можна відновити все.'],
      ['Як видалити акаунт?', 'Меню акаунта → «Видалити акаунт». Акаунт і всі дошки буде видалено назавжди.'],
    ],
    foot: { features: 'Можливості', product: 'Продукт', res: 'Ресурси', company: 'Контакти', open: 'Відкрити Ескіз', guest: 'Спробувати як гість', privacy: 'Конфіденційність', terms: 'Умови користування', docs: 'Документи', privHref: '/uk/privacy/', termsHref: '/uk/terms/' },
  },
};

// ── Типограф: нерозривні пробіли після коротких слів і перед тире, щоб рядки не закінчувались на «в», «на», «a», «the». ──
const SHORT = {
  uk: 'в|у|і|й|з|із|зі|о|а|та|не|ні|до|на|за|по|від|для|що|як|це|чи|без|під|над|при|про|ще|вже|його|її|їх|все|усе|раз|те|той|тут|там|де|бо|аж|же|ж|ми|ви|ти|він|вона|можна|до',
  en: 'a|an|the|to|of|in|on|at|by|for|and|or|is|it|as|no|so|be|we|you|your|our|my|its|with|from|into|any|all|one|two|than|that|this|now|up',
};
function ty(str, lang) {
  if (typeof str !== 'string') return str;
  const re = new RegExp(`(^|[\\s(«“"])(${SHORT[lang]}) `, 'gi');
  let out = str;
  for (let i = 0; i < 2; i++) out = out.replace(re, (m, a, w) => `${a}${w} `); // двічі: «і на столі»
  return out.replace(/ ([—–]) /g, ' $1 ').replace(/(\d) (\d{3})/g, '$1 $2').replace(/(\d) (грн|км|хв|год|днів|дощок|boards|days|min|km|h)\b/g, '$1 $2');
}
/** Рекурсивно пропускає всі рядки текстів мови через типограф (крім посилань і службових полів). */
const SKIP = new Set(['lang', 'home', 'href', 'privHref', 'termsHref', 'currency', 'ogLocale', 'ogAlt', 'id']);
function typo(o, lang, key) {
  if (typeof o === 'string') return SKIP.has(key) || /^[/#]|^mailto:/.test(o) ? o : ty(o, lang);
  if (Array.isArray(o)) return o.map((x) => typo(x, lang, key));
  if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typo(v, lang, k)]));
  return o;
}
/** Заголовок по словах — для поступової появи. Нерозривні пробіли тримають пари слів разом. */
const words = (t) => t.split(' ').map((w, i) => `<span class="w" style="--i:${i}"><span>${w}</span></span>`).join(' ');

const USE_ART = [
  '<span class="c-y" style="left:8%;top:12%;width:42%;height:52%"></span><span class="c-b" style="left:56%;top:20%;width:36%;height:34%"></span><span class="c-k" style="left:30%;top:62%;width:40%;height:28%"></span>',
  '<span class="c-o" style="left:10%;top:16%;width:30%;height:40%"></span><span class="c-o" style="left:46%;top:16%;width:30%;height:40%"></span><span class="c-g" style="left:28%;top:62%;width:44%;height:28%"></span>',
  '<span class="c-v" style="left:12%;top:12%;width:76%;height:30%"></span><span class="c-p" style="left:12%;top:50%;width:36%;height:38%"></span><span class="c-k" style="left:52%;top:50%;width:36%;height:38%"></span>',
];

/** Епізод «хаос → порядок»: шматки планів із різних застосунків (raw) і те, чим вони стають на дошці (card).
 *  from/to: [x, y, w, h, поворот] на сцені 1000×560. */
function storyHTML(S) {
  const F = S.frags;
  const todo = (t, on) => `<div class="todo${on ? ' on' : ''}"><i></i><span>${t}</span></div>`;
  const items = [
    { k: 'notes', from: [10, 20, 230, 150, -8], to: [40, 96, 260, 190, 0], c: 'y',
      raw: `<div class="raw notes"><small>${F.notesApp}</small>${F.notes.map((n) => `<p>☐ ${n}</p>`).join('')}</div>`,
      card: `<h3>${F.cTrip}</h3>${todo(F.notes[0])}${todo(F.notes[1])}` },
    { k: 'chat', from: [700, 0, 260, 110, 6], to: [330, 96, 250, 130, 0], c: 'b',
      raw: `<div class="raw chat"><small>${F.chatApp}</small><p class="bubble">${F.chat}</p></div>`,
      card: `<h3>${F.cCabin}</h3><p>${F.cCabinP}</p>` },
    { k: 'photo', from: [400, 330, 220, 170, -12], to: [610, 90, 330, 210, 3], c: 'ph',
      raw: '<div class="raw photo"><span class="img"></span><small>' + F.photo + '</small></div>',
      card: '<span class="img"></span>' },
    { k: 'napkin', from: [30, 330, 230, 170, 9], to: [40, 320, 260, 140, 0], c: 'k',
      raw: `<div class="raw napkin"><svg viewBox="0 0 200 120" aria-hidden="true"><path d="M14 96 C 50 40, 80 100, 112 58 S 170 30, 186 18"/><circle cx="186" cy="18" r="6"/><circle cx="14" cy="96" r="6"/></svg><small>${F.napkin}</small></div>`,
      card: `<h3>${F.cRoute}</h3><p>${F.cRouteP}</p>` },
    { k: 'remind', from: [740, 380, 240, 86, -4], to: [330, 260, 250, 120, 0], c: 'o',
      raw: `<div class="raw remind"><small>${F.remindApp}</small><p>${F.remind}</p></div>`,
      card: `<h3>${F.cWhen}</h3><p>${F.cWhenP}</p>` },
    { k: 'budget', from: [330, 30, 200, 116, 5], to: [620, 330, 220, 120, -2], c: 'g',
      raw: `<div class="raw calc"><small>${F.budgetApp}</small><p>${F.budget}</p></div>`,
      card: `<h3>${F.cBudget}</h3><p>${F.cBudgetP}</p>` },
  ];
  return items.map((it) => `<div class="frag f-${it.k}" data-from="${it.from.join(',')}" data-to="${it.to.join(',')}" style="width:${it.to[2]}px;height:${it.to[3]}px;transform:translate(${it.to[0]}px,${it.to[1]}px) rotate(${it.to[4]}deg);--m:1">${it.raw}<article class="fcardx ${it.c === 'ph' ? 'sticker' : 'c-' + it.c}">${it.card}</article></div>`).join('');
}

function page(L) {
  L = typo(L, L.lang);
  const th = THEME[L.lang], scenes = SCENES[L.lang], first = Object.keys(scenes)[0];
  const shot = (id, alt, eager) => ['light', 'dark'].map((m) =>
    `<img class="shot-${m}" src="/landing/${id}-${L.lang}-${m}.webp" width="2160" height="1320" alt="${m === 'light' ? alt : ''}"${m === 'dark' ? ' aria-hidden="true"' : ''} loading="${eager ? 'eager' : 'lazy'}" decoding="async">`).join('');
  const tabs = L.tabs.map((t, i) => `<button type="button" role="tab" id="tab-${t.id}" aria-controls="panel-${t.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span>${t.tab}</span><i class="prog" aria-hidden="true"></i></button>`).join('');
  const panels = L.tabs.map((t, i) => `
    <div class="panel" role="tabpanel" id="panel-${t.id}" aria-labelledby="tab-${t.id}"${i ? ' hidden' : ''}>
      <div class="ptext"><h3>${t.h}</h3><p>${t.p}</p><ul class="pts">${t.pts.map((x) => `<li>${CHECK}<span>${x}</span></li>`).join('')}</ul><a class="more" href="/app/#guest">${L.tryIt} ${ARROW}</a></div>
      <figure class="frame" data-tilt>${shot(t.id, t.alt, i === 0)}</figure>
    </div>`).join('');
  const count = (n) => n.replace(/(\d+)/, '<span data-count="$1">$1</span>');
  const TOOLS = ['<svg viewBox="0 0 24 24"><path d="M6 3.5l12.5 8-5.6 1.4-2.7 5.6z"/></svg>', '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="3"/><path d="M8 10h8M8 14h5"/></svg>', '<svg viewBox="0 0 24 24"><path d="M4 20l1.2-4.2L16 5l3 3L8.2 18.8z"/></svg>', '<svg viewBox="0 0 24 24"><path d="M9 20h11"/><path d="M4.5 15.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L12 18H7z"/></svg>'];
  const toolIds = ['select', 'card', 'marker', 'eraser'];
  const INKC = [['k', '#17171a'], ['o', '#ff8a3d'], ['p', '#ff5f9e'], ['b', '#2f8fff'], ['g', '#2fb355'], ['v', '#8b6cff']];
  return `<!DOCTYPE html>
<html lang="${L.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<script>document.documentElement.classList.add('js')</script>
<title>${L.title}</title>
<meta name="description" content="${L.desc}">
<link rel="canonical" href="%VITE_SITE_URL%${L.home}">
<meta property="og:type" content="website">
<meta property="og:locale" content="${L.ogLocale}">
<meta property="og:locale:alternate" content="${L.ogAlt}">
<meta property="og:site_name" content="${L.name}">
<meta property="og:title" content="${L.title}">
<meta property="og:description" content="${L.ogDesc}">
<meta property="og:url" content="%VITE_SITE_URL%${L.home}">
<meta property="og:image" content="%VITE_SITE_URL%/og.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#121214" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" as="image" href="/landing/plan-${L.lang}-light.webp" media="(prefers-color-scheme: light)">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication","name":"${L.name}","applicationCategory":"ProductivityApplication","operatingSystem":"Web","inLanguage":"${L.lang}","offers":{"@type":"Offer","price":"0","priceCurrency":"${L.currency}"},"description":"${L.ld}"}</script>
</head>
<body class="landing">
<!-- Згенеровано scripts/landing.mjs — редагуйте шаблон, а не цей файл. -->
<header class="nav">
  <a class="brand" href="${L.home}" aria-label="${L.homeAria}">${LOGO}${L.name}</a>
  <nav class="links" aria-label="${L.navAria}">${L.nav.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</nav>
  <div class="nav-tools"><div class="seg" role="radiogroup" aria-label="${th.group}"><button type="button" role="radio" aria-checked="false" data-theme="system" title="${th.system}" aria-label="${th.system}"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg></button><button type="button" role="radio" aria-checked="false" data-theme="light" title="${th.light}" aria-label="${th.light}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button><button type="button" role="radio" aria-checked="false" data-theme="dark" title="${th.dark}" aria-label="${th.dark}"><svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg></button></div><nav class="seg" aria-label="${L.langAria}">${L.lang === 'en' ? `<a href="/" hreflang="en" lang="en" data-lang="en" class="on" aria-current="page">EN</a><a href="/uk/" hreflang="uk" lang="uk" data-lang="uk">УК</a>` : `<a href="/" hreflang="en" lang="en" data-lang="en">EN</a><a href="/uk/" hreflang="uk" lang="uk" data-lang="uk" class="on" aria-current="page">УК</a>`}</nav></div>
  <div class="nav-cta"><a class="btn ghost" href="/app/#signin">${L.signin}</a><a class="btn pri" href="/app/#signup">${L.getStarted}</a></div>
</header>

<main>
<section class="hero">
  <h1 class="split">${words(L.h1)}</h1>
  <p class="lead intro" style="--d:.35s">${L.lead}</p>
  <div class="cta intro" style="--d:.5s"><a class="btn pri big" href="/app/#signup">${L.cta1}</a><a class="btn big" href="/app/#guest" id="tryguest">${L.cta2}</a></div>
  <p class="note intro" style="--d:.6s">${L.note}</p>
  <div class="picker intro" style="--d:.7s" role="group" aria-label="${L.pick}"><span class="plabel">${L.pick}</span>${Object.entries(scenes).map(([k, s]) => `<button type="button" class="chip${k === first ? ' on' : ''}" data-scene="${k}" aria-pressed="${k === first}">${s.label}</button>`).join('')}</div>
  <div class="scene-wrap intro" style="--d:.8s" id="scenewrap" data-tool="select">
    <div class="appbar" aria-hidden="true"><span class="pill">${LOGO}<b>${L.name}</b><i></i><span id="scenename">${scenes[first].label}</span></span><span class="pill tools"><i></i><i></i><i></i></span></div>
    <div class="scene" id="scene" aria-label="${L.demoAria}">${sceneHTML(scenes[first])}</div>
    <p class="dhint" id="dhint">${L.hint}</p>
    <div class="dbar" role="toolbar" aria-label="${L.demoAria}">${toolIds.map((t, i) => `<button type="button" data-tool="${t}" title="${L.tools[i]}" aria-label="${L.tools[i]}" aria-pressed="${i === 0}"${i === 0 ? ' class="on"' : ''}>${TOOLS[i]}</button>`).join('')}<span class="dsep"></span>${INKC.map(([k, c], i) => `<button type="button" class="dot c-${k}${i === 1 ? ' on' : ''}" data-ink="${c}" aria-label="${L.colors} ${i + 1}" aria-pressed="${i === 1}"></button>`).join('')}</div>
  </div>
  <script type="application/json" id="demo-i18n">${JSON.stringify({ newCard: L.newCard, newCardP: L.newCardP })}</script>
</section>

<section class="story" id="story" aria-labelledby="story-h">
  <div class="story-pin">
    <div class="story-text">
      <p class="kicker">${L.story.kicker}</p>
      <h2 id="story-h">${L.story.h}</h2>
      <ol class="story-steps">${L.story.steps.map((t, i) => `<li data-step="${i}"${i === 0 ? ' class="on"' : ''}>${t}</li>`).join('')}</ol>
    </div>
    <div class="story-stage" id="storystage" aria-hidden="true">
      <div class="story-board"><div class="appbar"><span class="pill">${LOGO}<b>${L.name}</b><i></i><span>${L.story.frags.cTrip}</span></span></div>
        <svg class="ink" viewBox="0 0 1000 560"><path class="sdraw" d="M300 190 Q 318 170 330 160" stroke="#ff8a3d"/><path class="sdraw" d="M316 156 L331 160 L322 173" stroke="#ff8a3d"/><path class="sdraw" d="M455 400 Q 520 470 612 400" stroke="#2f8fff"/><path class="sdraw" d="M596 396 L613 399 L604 414" stroke="#2f8fff"/><path class="sdraw" d="M640 470 q 40 -12 80 0 t 80 0" stroke="#ff5f9e"/></svg>
      </div>
      <div class="story-scene" id="storyscene">${storyHTML(L.story)}</div>
    </div>
  </div>
</section>

<section class="band" id="product">
  <div class="head" data-reveal><h2>${L.tabsH}</h2><p class="sub">${L.tabsSub}</p></div>
  <div class="tabs" role="tablist" aria-label="${L.tabsH}" data-reveal>${tabs}</div>
  <div class="panels" data-reveal>${panels}</div>
</section>

<section class="stats" aria-label="${L.name}">
  <div class="sgrid" data-reveal="stagger">${L.stats.map(([n, t]) => `<div class="stat"><b>${count(n)}</b><span>${t}</span></div>`).join('')}</div>
</section>

<section class="band">
  <div class="head" data-reveal><h2>${L.gridH}</h2></div>
  <div class="cards4" data-reveal="stagger">${L.grid.map(([k, h, p], i) => `<article class="fcard t${i}">${ic(k)}<h3>${h}</h3><p>${p}</p></article>`).join('')}</div>
</section>

<section class="band tint" id="uses">
  <div class="head" data-reveal><h2>${L.usesH}</h2></div>
  <div class="uses" data-reveal="stagger">${L.uses.map(([h, p], i) => `<article><div class="ub">${USE_ART[i]}</div><h3>${h}</h3><p>${p}</p></article>`).join('')}</div>
</section>

<section class="band dark" id="privacy">
  <div class="privgrid">
    <div class="priv" data-reveal><p class="kicker">${L.privKicker}</p><h2>${L.privH}</h2><p>${L.privP}</p><a class="btn" href="${L.privHref}">${L.privBtn} ${ARROW}</a></div>
    <ul class="trust" data-reveal="stagger">${L.trust.map(([k, h, p]) => `<li>${ic(k)}<h3>${h}</h3><p>${p}</p></li>`).join('')}</ul>
  </div>
</section>

<section class="band final">
  <div class="fdeco" aria-hidden="true">${L.finalCards.map(([c, h, body], i) => `<article class="fc fc${i} c-${c}${i === 3 ? ' done' : ''}" data-par="${[0.08, -0.06, 0.1, -0.05][i]}">${i === 3 ? '<span class="badge"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span>' : ''}<h3>${h}</h3>${Array.isArray(body) ? body.map((t, j) => `<div class="todo${i === 3 || j === 0 ? ' on' : ''}"><i></i><span>${t}</span></div>`).join('') : `<p>${body}</p>`}</article>`).join('')}
    <svg class="fink" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice"><path d="M262 118 l9 20 22 3 -16 15 4 22 -19 -11 -19 11 4 -22 -16 -15 22 -3z" stroke="#ff5f9e"/></svg>
  </div>
  <div class="finner">
    <h2 data-reveal>${L.bigH[0]}<span class="hl">${L.bigH[1]}<svg viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M4 16 C 60 6, 120 22, 180 12 S 270 8, 296 14"/></svg></span></h2>
    <p class="fsub" data-reveal>${L.bigP}</p>
    <div class="cta" data-reveal><span class="cta-wrap"><svg class="cta-arrow" viewBox="0 0 120 70" aria-hidden="true"><path d="M6 10 C 40 2, 70 20, 84 44" stroke="#ff8a3d"/><path d="M70 40 L86 48 L90 30" stroke="#ff8a3d"/></svg><a class="btn pri big" href="/app/#signup">${L.bigBtn}</a></span><a class="btn big" href="/app/#guest">${L.cta2}</a></div>
    <ul class="fchips" data-reveal="stagger">${L.note.split(' · ').map((t) => `<li>${CHECK}<span>${t}</span></li>`).join('')}</ul>
  </div>
</section>

<section class="band" id="start">
  <div class="head" data-reveal><h2>${L.startH}</h2></div>
  <div class="links4" data-reveal="stagger">${L.start.map(([k, h, p, href]) => `<a class="lcard" href="${href}">${ic(k)}<h3>${h}\u00a0${ARROW}</h3><p>${p}</p></a>`).join('')}</div>
</section>

<section class="band" id="faq">
  <div class="head" data-reveal><h2>${L.faqH}</h2></div>
  <div class="faq" data-reveal>${L.faq.map(([q, a]) => `\n    <details><summary>${q}</summary><div class="ans"><p>${a}</p></div></details>`).join('')}
  </div>
</section>
</main>

<footer class="foot">
  <div class="fcols">
    <div class="fbrand"><a class="brand" href="${L.home}">${LOGO}${L.name}</a><p>© <span id="yr">2026</span> ${L.name}</p></div>
    <nav aria-label="${L.foot.product}"><h4>${L.foot.product}</h4><a href="#product">${L.foot.features}</a><a href="#uses">${L.nav[1][1]}</a><a href="/app/#signin">${L.foot.open}</a><a href="/app/#guest">${L.foot.guest}</a></nav>
    <nav aria-label="${L.foot.res}"><h4>${L.foot.res}</h4><a href="#start">${L.nav[2][1]}</a><a href="#faq">${L.nav[3][1]}</a></nav>
    <nav aria-label="${L.foot.docs}"><h4>${L.foot.docs}</h4><a href="${L.foot.privHref}">${L.foot.privacy}</a><a href="${L.foot.termsHref}">${L.foot.terms}</a></nav>
    <nav aria-label="${L.foot.company}"><h4>${L.foot.company}</h4><a href="mailto:%VITE_CONTACT_EMAIL%">%VITE_CONTACT_EMAIL%</a></nav>
  </div>
</footer>
<script type="application/json" id="scenes">${JSON.stringify(Object.fromEntries(Object.entries(scenes).map(([k, s]) => [k, { label: s.label, html: sceneHTML(s) }])))}</script>
<script type="module" src="/src/landing/landing.js"></script>
</body>
</html>
`;
}

writeFileSync(resolve(ROOT, 'index.html'), page(T.en));
writeFileSync(resolve(ROOT, 'uk/index.html'), page(T.uk));
console.log('index.html, uk/index.html');
