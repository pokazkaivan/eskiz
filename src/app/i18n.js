// Тексти застосунку двома мовами. Ключі однакові для обох мов; {name} — підстановки.
import { savedLang, browserLang } from '../shared/prefs.js';
import { siteOrigin } from '../shared/hosts.js';

const uk = {
  'app.title': 'Ескіз — ваші дошки',
  'app.desc': 'Нотатки, справи й маркер на одному нескінченному полотні.',
  brand: 'Ескіз',
  canvas: 'Полотно дошки',
  boards: 'Дошки',
  undo: 'Скасувати', 'undo.t': 'Скасувати (Ctrl+Z)',
  redo: 'Повторити', 'redo.t': 'Повторити (Ctrl+Shift+Z)',
  help: 'Довідка', 'help.t': 'Гарячі клавіші',
  account: 'Акаунт',
  'tool.select': 'Виділення', 'tool.select.t': 'Виділення (V)',
  'tool.card': 'Картка', 'tool.card.t': 'Картка (1)',
  'tool.marker': 'Маркер', 'tool.marker.t': 'Маркер (2)',
  'tool.eraser': 'Гумка', 'tool.eraser.t': 'Гумка (3)',
  'marker.width': 'Товщина маркера',
  'marker.color': 'Колір маркера',
  'card.color': 'Колір нових карток',
  chart: 'Графік продуктивності', 'chart.t': 'Продуктивність',
  snap: 'Прив’язка до сітки', 'snap.t': 'Прив’язка до сітки (G)',
  'snap.on': 'Прив’язка до сітки увімкнена', 'snap.off': 'Прив’язка до сітки вимкнена',
  'zoom.out': 'Зменшити', 'zoom.in': 'Збільшити', fit: 'Показати все', 'fit.t': 'Показати все (Shift+1)',
  'add.block': 'Додати блок',
  done: 'Готово', 'done.mark': 'Позначити готовою',
  dup: 'Дублювати', 'dup.t': 'Дублювати (Ctrl+D)',
  del: 'Видалити', 'del.t': 'Видалити (Del)',
  'ins.h': 'Заголовок', 'ins.t': 'Справа', 'ins.d': 'Розділювач',
  'empty.h': 'Порожня дошка',
  'empty.p': 'Натисніть <kbd>1</kbd> і потягніть по полотну, щоб створити картку. <kbd>2</kbd> — маркер.',
  'empty.btn': 'Створити картку',
  'boot.open': 'Відкриваємо дошки…',
  'boot.sync': 'Синхронізуємо дошки…',
  'help.html': `<h3>Інструменти</h3>
  <dl><dt><kbd>1</kbd></dt><dd>Картка — затисніть і потягніть по полотну</dd><dt><kbd>2</kbd></dt><dd>Маркер — малюйте поверх усього</dd><dt><kbd>3</kbd></dt><dd>Гумка — стирає лінії маркера</dd><dt><kbd>V</kbd> <kbd>Esc</kbd></dt><dd>Виділення й переміщення</dd></dl>
  <h3>Полотно</h3>
  <dl><dt>Подвійний клік</dt><dd>Редагувати картку</dd><dt><kbd>Пробіл</kbd> + тягнути</dt><dd>Рухати полотно</dd><dt>Ctrl + колесо</dt><dd>Масштаб</dd><dt><kbd>G</kbd></dt><dd>Прив’язка до сітки</dd><dt><kbd>Shift</kbd> <kbd>1</kbd></dt><dd>Показати все</dd><dt>Ctrl <kbd>Z</kbd> / <kbd>D</kbd></dt><dd>Скасувати / дублювати</dd><dt><kbd>Del</kbd></dt><dd>Видалити картку</dd><dt>Ctrl <kbd>P</kbd></dt><dd>Друк або PDF</dd></dl>
  <h3>Markdown у картках</h3>
  <dl><dt># ## ###</dt><dd>Заголовки</dd><dt>- [ ]</dt><dd>Справи, клік — відмітити</dd><dt>- або 1.</dt><dd>Списки</dd><dt>**ж** *к* \`код\`</dt><dd>Жирний, курсив, код</dd><dt>[текст](https://…)</dt><dd>Посилання</dd><dt>---</dt><dd>Розділювач</dd></dl>
  <p>Картка стає завершеною, коли відмічені всі справи або натиснуто «Готово».</p>`,

  // Статус синхронізації
  'st.local': 'Без акаунта: дошки зберігаються лише на цьому пристрої',
  'st.nocloud': 'Хмарне сховище не підключено: дошки зберігаються лише на цьому пристрої',
  'st.connecting': 'Підключення до хмари…',
  'st.saving': 'Зберігаємо…',
  'st.saved': 'Збережено в хмарі',
  'st.synced': 'Синхронізовано на всіх ваших пристроях',
  'st.offline': 'Немає інтернету. Зміни збережено на пристрої й буде надіслано, щойно з’явиться зв’язок',
  'st.error': 'Не вдалося синхронізувати. Повторюємо спробу; зміни збережено на пристрої',

  // Редактор
  'nothing.undo': 'Нічого скасовувати',
  'peek': 'Під карткою схована інша — натисніть, щоб підняти',
  'peek.a': 'Показати сховану картку',
  'card.text': 'Текст картки',
  'card.ph': 'Пишіть тут…\n# заголовок, - [ ] справа, --- розділювач',
  'card.empty': 'Порожня картка — двічі клацніть, щоб писати',
  'card.deleted': 'Картку видалено · Ctrl+Z — повернути',
  'card.done': 'Картку завершено',
  'chart.total': 'завершено карток за 7 днів',
  'chart.today': 'Сьог.',
  'chart.note': 'Картка завершена, коли відмічені всі справи або натиснуто «Готово».',
  days: ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  'board.name': 'Назва дошки',
  'board.rename': 'Перейменувати',
  'board.del': 'Видалити дошку',
  'board.del.q': 'Видалити?',
  'board.new': 'Нова дошка',
  'board.n': 'Дошка {n}',
  'board.default': 'Дошка',
  'board.deleted': 'Дошку видалено',
  'trash.title': 'Кошик',
  'trash.hint': 'Видалені дошки зберігаються {n} днів, потім зникають назавжди разом із картинками.',
  'trash.until': 'зникне {d}',
  'trash.restore': 'Відновити',
  'trash.purge': 'Видалити назавжди',
  'trash.purge.q': 'Назавжди?',
  'trash.empty': 'Кошик порожній',
  'trash.moved': 'Дошку перенесено в кошик',
  'trash.restored': 'Дошку відновлено',
  'board.limit.btn': 'Ліміт: {n} дощок',
  'board.limit.msg': 'На безкоштовному тарифі — до {n} дощок. Видаліть непотрібну, щоб створити нову. Більше дощок буде в платному тарифі.',
  'board.limit.skipped': 'Не перенесено дощок: {n} — ліміт безкоштовного тарифу. Звільніть місце й імпортуйте ще раз.',
  'board.limit.cloud': 'Дошку «{name}» не збережено в хмарі: ліміт безкоштовного тарифу. Вона лишається на цьому пристрої.',
  close: 'Закрити',
  cancel: 'Скасувати',
  save: 'Зберегти',
  'backup.done': 'Резервну копію завантажено',
  'backup.file': 'eskiz-dosky',
  colors: { k: 'Чорний', y: 'Жовтий', o: 'Помаранчевий', p: 'Рожевий', v: 'Бузковий', b: 'Блакитний', g: 'Зелений' },

  // Акаунт і меню
  'acc.guest': 'Без акаунта',
  'acc.login': 'Увійти або зареєструватися',
  'acc.export': 'Завантажити резервну копію',
  'acc.import': 'Відновити з файлу',
  'acc.print': 'Друк або PDF',
  'acc.pass': 'Змінити пароль',
  'acc.logout': 'Вийти',
  'acc.delete': 'Видалити акаунт',
  'acc.about': 'Про Ескіз',
  'acc.lang': 'Мова',
  'acc.theme': 'Тема',
  'theme.system': 'Як у системі', 'theme.light': 'Світла', 'theme.dark': 'Темна',
  'banner.text': 'Без акаунта дошки є лише на цьому пристрої.',
  'banner.in': 'Увійти',
  'n.boards': ['дошка', 'дошки', 'дошок'],
  'import.q': 'Перенести дошки в акаунт?',
  'import.body': 'На цьому пристрої є {n} {boards}, створених без акаунта: {list}. Перенести їх, щоб вони були на всіх ваших пристроях?',
  'import.no': 'Не зараз', 'import.yes': 'Перенести',
  'import.done': 'Дошки перенесено в акаунт', 'import.same': 'Ці дошки вже є в акаунті',
  'restore.bad': 'Не вдалося прочитати файл резервної копії',
  'restore.q': 'Відновити дошки з файлу',
  'restore.body': 'У файлі {n} {boards}. Додати їх до наявних чи замінити всі поточні дошки?',
  'restore.replace': 'Замінити все', 'restore.add': 'Додати', 'restore.done': 'Дошки відновлено',
  'pass.title': 'Новий пароль', 'pass.new': 'Новий пароль', 'pass.repeat': 'Повторіть пароль',
  'pass.min': 'Щонайменше 8 символів.', 'pass.mismatch': 'Паролі не збігаються.',
  'pass.done': 'Пароль змінено', 'pass.fail': 'Пароль не змінено',
  'pass.recover.title': 'Задайте новий пароль',
  'pass.recover.body': 'Ви перейшли за посиланням для відновлення. Введіть новий пароль для акаунта.',
  'logout.q': 'Не всі зміни збережено в хмарі',
  'logout.body': 'Зараз немає зв’язку з сервером. Якщо вийти, останні зміни залишаться лише на цьому пристрої й з’являться в акаунті, коли ви знову увійдете тут.',
  'logout.anyway': 'Вийти все одно',
  'delacc.q': 'Видалити акаунт назавжди?',
  'delacc.body': 'Буде видалено акаунт <b>{email}</b> і всі ваші дошки на всіх пристроях. Скасувати це неможливо. Радимо спершу завантажити резервну копію.',
  'delacc.word': 'видалити',
  'delacc.label': 'Щоб підтвердити, введіть слово «видалити»',
  'delacc.err': 'Введіть слово «видалити».',
  'delacc.btn': 'Видалити акаунт',
  'delacc.done': 'Акаунт і всі дошки видалено.',
  'delacc.fail': 'Не вдалося видалити акаунт',
  'link.expired': 'Посилання застаріло або вже використане. Увійдіть ще раз або надішліть нове.',

  // Вхід
  'auth.title': 'Вхід — Ескіз',
  'auth.email': 'Електронна пошта',
  'auth.show': 'Показати пароль', 'auth.hide': 'Сховати пароль',
  'auth.guest': 'Спробувати без реєстрації →',
  'auth.up.h': 'Створіть акаунт', 'auth.in.h': 'З поверненням',
  'auth.up.sub': 'Ваші дошки будуть на всіх пристроях і в безпеці.', 'auth.in.sub': 'Увійдіть, щоб відкрити свої дошки.',
  'auth.tab.in': 'Вхід', 'auth.tab.up': 'Реєстрація',
  'auth.pass.new': 'Придумайте пароль', 'auth.pass': 'Пароль', 'auth.pass.hint': 'Щонайменше 8 символів.',
  'auth.up.btn': 'Зареєструватися', 'auth.in.btn': 'Увійти',
  'auth.magic.link': 'Увійти за посиланням на пошту', 'auth.forgot.link': 'Забули пароль?',
  'auth.legal': 'Реєструючись, ви погоджуєтесь з <a href="{terms}">Умовами користування</a> і <a href="{privacy}">Політикою конфіденційності</a>.',
  'auth.magic.h': 'Вхід без пароля', 'auth.forgot.h': 'Відновлення пароля',
  'auth.magic.sub': 'Надішлемо на пошту посилання — відкрийте його, і ви в акаунті. Якщо акаунта ще немає, ми його створимо.',
  'auth.forgot.sub': 'Надішлемо посилання, за яким можна задати новий пароль.',
  'auth.send': 'Надіслати посилання', 'auth.back': '← Назад до входу',
  'auth.sent.h': 'Перевірте пошту',
  'auth.sent.sub': 'Лист може прийти за хвилину-дві. Не бачите — зазирніть у «Спам» або «Промоакції».',
  'auth.bad.email': 'Введіть коректну адресу пошти.',
  'auth.bad.pass': 'Пароль має містити щонайменше 8 символів.',
  'auth.wait': 'Зачекайте…',
  'auth.sent.confirm': 'Ми надіслали лист на <b>{email}</b>. Відкрийте посилання з нього, щоб підтвердити пошту й увійти.',
  'auth.sent.magic': 'Посилання для входу надіслано на <b>{email}</b>.',
  'auth.sent.reset': 'Якщо акаунт з поштою <b>{email}</b> існує, ми надіслали на неї посилання для нового пароля.',

  // Помилки сервера
  'err.creds': 'Неправильна пошта або пароль.',
  'err.unconfirmed': 'Пошту ще не підтверджено. Перевірте лист від Ескізу (і папку «Спам»).',
  'err.exists': 'Акаунт з цією поштою вже існує. Увійдіть або відновіть пароль.',
  'err.weak': 'Пароль занадто простий: щонайменше 8 символів, літери й цифри.',
  'err.rate': 'Забагато спроб. Зачекайте хвилину й спробуйте знову.',
  'err.email': 'Перевірте адресу пошти.',
  'err.same': 'Новий пароль має відрізнятися від старого.',
  'err.nosignup': 'Реєстрацію тимчасово вимкнено.',
  'err.net': 'Немає з’єднання з сервером. Перевірте інтернет.',
  'err.other': 'Щось пішло не так. Спробуйте ще раз.',

  // Демо-дошка
  'demo.name': 'Мої плани',
  'demo.cards': [
    '# Привіт!\nЦя картка підтримує **markdown**.\n\n- [x] Двічі клацніть, щоб редагувати\n- [ ] Потягніть за кут, щоб змінити розмір\n- [ ] Клавіші 1, 2, 3 — інструменти\n\n*Це приклад дошки — змініть або видаліть.*',
    '## Поїздка в Карпати\n- [x] Забронювати хатинку\n- [ ] Квитки на потяг\n- [ ] Термос і ліхтарик\n- [ ] Маршрут на Говерлу\n---\nВиїзд у **п’ятницю ввечері**',
    '### Домашній кабінет\n- Лампа з теплим світлом\n- Полиця для книжок\n- Рослина біля вікна\n---\nБюджет: **до 6 000 грн**',
    '### Сюрприз\nЦя картка схована під іншою',
    '### Свічки\n1. Віск і ґноти\n2. Олії: кедр, лаванда\n3. Тест горіння — `4 год`',
    '### Ранкова пробіжка\n- [x] 5 км\n- [x] Розтяжка',
  ],
};

const en = {
  'app.title': 'Eskiz — your boards',
  'app.desc': 'Notes, to-dos and a marker on one infinite canvas.',
  brand: 'Eskiz',
  canvas: 'Board canvas',
  boards: 'Boards',
  undo: 'Undo', 'undo.t': 'Undo (Ctrl+Z)',
  redo: 'Redo', 'redo.t': 'Redo (Ctrl+Shift+Z)',
  help: 'Help', 'help.t': 'Keyboard shortcuts',
  account: 'Account',
  'tool.select': 'Select', 'tool.select.t': 'Select (V)',
  'tool.card': 'Card', 'tool.card.t': 'Card (1)',
  'tool.marker': 'Marker', 'tool.marker.t': 'Marker (2)',
  'tool.eraser': 'Eraser', 'tool.eraser.t': 'Eraser (3)',
  'marker.width': 'Marker width',
  'marker.color': 'Marker color',
  'card.color': 'New card color',
  chart: 'Productivity chart', 'chart.t': 'Productivity',
  snap: 'Snap to grid', 'snap.t': 'Snap to grid (G)',
  'snap.on': 'Snap to grid on', 'snap.off': 'Snap to grid off',
  'zoom.out': 'Zoom out', 'zoom.in': 'Zoom in', fit: 'Fit to screen', 'fit.t': 'Fit to screen (Shift+1)',
  'add.block': 'Add block',
  done: 'Done', 'done.mark': 'Mark as done',
  dup: 'Duplicate', 'dup.t': 'Duplicate (Ctrl+D)',
  del: 'Delete', 'del.t': 'Delete (Del)',
  'ins.h': 'Heading', 'ins.t': 'To-do', 'ins.d': 'Divider',
  'empty.h': 'Empty board',
  'empty.p': 'Press <kbd>1</kbd> and drag on the canvas to create a card. <kbd>2</kbd> is the marker.',
  'empty.btn': 'Create a card',
  'boot.open': 'Opening your boards…',
  'boot.sync': 'Syncing your boards…',
  'help.html': `<h3>Tools</h3>
  <dl><dt><kbd>1</kbd></dt><dd>Card — press and drag on the canvas</dd><dt><kbd>2</kbd></dt><dd>Marker — draw on top of everything</dd><dt><kbd>3</kbd></dt><dd>Eraser — removes marker lines</dd><dt><kbd>V</kbd> <kbd>Esc</kbd></dt><dd>Select and move</dd></dl>
  <h3>Canvas</h3>
  <dl><dt>Double-click</dt><dd>Edit a card</dd><dt><kbd>Space</kbd> + drag</dt><dd>Pan the canvas</dd><dt>Ctrl + wheel</dt><dd>Zoom</dd><dt><kbd>G</kbd></dt><dd>Snap to grid</dd><dt><kbd>Shift</kbd> <kbd>1</kbd></dt><dd>Fit to screen</dd><dt>Ctrl <kbd>Z</kbd> / <kbd>D</kbd></dt><dd>Undo / duplicate</dd><dt><kbd>Del</kbd></dt><dd>Delete card</dd><dt>Ctrl <kbd>P</kbd></dt><dd>Print or PDF</dd></dl>
  <h3>Markdown in cards</h3>
  <dl><dt># ## ###</dt><dd>Headings</dd><dt>- [ ]</dt><dd>To-dos, click to check</dd><dt>- or 1.</dt><dd>Lists</dd><dt>**b** *i* \`code\`</dt><dd>Bold, italic, code</dd><dt>[text](https://…)</dt><dd>Link</dd><dt>---</dt><dd>Divider</dd></dl>
  <p>A card is complete when all its to-dos are checked or you press “Done”.</p>`,

  'st.local': 'No account: boards are saved on this device only',
  'st.nocloud': 'Cloud storage is not connected: boards are saved on this device only',
  'st.connecting': 'Connecting to the cloud…',
  'st.saving': 'Saving…',
  'st.saved': 'Saved to the cloud',
  'st.synced': 'Synced across all your devices',
  'st.offline': 'You’re offline. Changes are saved on this device and will sync as soon as you’re back online',
  'st.error': 'Couldn’t sync. Retrying; your changes are saved on this device',

  'nothing.undo': 'Nothing to undo',
  'peek': 'Another card is hidden underneath — click to bring it up',
  'peek.a': 'Show hidden card',
  'card.text': 'Card text',
  'card.ph': 'Write here…\n# heading, - [ ] to-do, --- divider',
  'card.empty': 'Empty card — double-click to write',
  'card.deleted': 'Card deleted · Ctrl+Z to undo',
  'card.done': 'Card completed',
  'chart.total': 'cards completed in 7 days',
  'chart.today': 'Today',
  'chart.note': 'A card is complete when all its to-dos are checked or you press “Done”.',
  days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  'board.name': 'Board name',
  'board.rename': 'Rename',
  'board.del': 'Delete board',
  'board.del.q': 'Delete?',
  'board.new': 'New board',
  'board.n': 'Board {n}',
  'board.default': 'Board',
  'board.deleted': 'Board deleted',
  'trash.title': 'Trash',
  'trash.hint': 'Deleted boards are kept for {n} days, then removed for good along with their images.',
  'trash.until': 'removed {d}',
  'trash.restore': 'Restore',
  'trash.purge': 'Delete forever',
  'trash.purge.q': 'Forever?',
  'trash.empty': 'Trash is empty',
  'trash.moved': 'Board moved to trash',
  'trash.restored': 'Board restored',
  'board.limit.btn': 'Limit: {n} boards',
  'board.limit.msg': 'The free plan includes up to {n} boards. Delete one you don’t need to create a new one. More boards will come with a paid plan.',
  'board.limit.skipped': 'Boards not moved: {n} — free plan limit. Free up space and import again.',
  'board.limit.cloud': 'Board “{name}” wasn’t saved to the cloud: free plan limit. It stays on this device.',
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  'backup.done': 'Backup downloaded',
  'backup.file': 'eskiz-boards',
  colors: { k: 'Black', y: 'Yellow', o: 'Orange', p: 'Pink', v: 'Lilac', b: 'Blue', g: 'Green' },

  'acc.guest': 'No account',
  'acc.login': 'Sign in or sign up',
  'acc.export': 'Download backup',
  'acc.import': 'Restore from file',
  'acc.print': 'Print or PDF',
  'acc.pass': 'Change password',
  'acc.logout': 'Sign out',
  'acc.delete': 'Delete account',
  'acc.about': 'About Eskiz',
  'acc.lang': 'Language',
  'acc.theme': 'Theme',
  'theme.system': 'System', 'theme.light': 'Light', 'theme.dark': 'Dark',
  'banner.text': 'Without an account, your boards live on this device only.',
  'banner.in': 'Sign in',
  'n.boards': ['board', 'boards'],
  'import.q': 'Move boards to your account?',
  'import.body': 'This device has {n} {boards} created without an account: {list}. Move them so they’re on all your devices?',
  'import.no': 'Not now', 'import.yes': 'Move',
  'import.done': 'Boards moved to your account', 'import.same': 'These boards are already in your account',
  'restore.bad': 'Couldn’t read the backup file',
  'restore.q': 'Restore boards from file',
  'restore.body': 'The file has {n} {boards}. Add them to your boards or replace all current boards?',
  'restore.replace': 'Replace all', 'restore.add': 'Add', 'restore.done': 'Boards restored',
  'pass.title': 'New password', 'pass.new': 'New password', 'pass.repeat': 'Repeat password',
  'pass.min': 'At least 8 characters.', 'pass.mismatch': 'Passwords don’t match.',
  'pass.done': 'Password changed', 'pass.fail': 'Password not changed',
  'pass.recover.title': 'Set a new password',
  'pass.recover.body': 'You followed a password reset link. Enter a new password for your account.',
  'logout.q': 'Not all changes are saved to the cloud',
  'logout.body': 'There’s no connection to the server right now. If you sign out, your latest changes will stay on this device only and will appear in your account when you sign in here again.',
  'logout.anyway': 'Sign out anyway',
  'delacc.q': 'Delete your account forever?',
  'delacc.body': 'This deletes the account <b>{email}</b> and all your boards on every device. This can’t be undone. We recommend downloading a backup first.',
  'delacc.word': 'delete',
  'delacc.label': 'To confirm, type the word “delete”',
  'delacc.err': 'Type the word “delete”.',
  'delacc.btn': 'Delete account',
  'delacc.done': 'Your account and all boards have been deleted.',
  'delacc.fail': 'Couldn’t delete the account',
  'link.expired': 'This link has expired or was already used. Sign in again or request a new one.',

  'auth.title': 'Sign in — Eskiz',
  'auth.email': 'Email',
  'auth.show': 'Show password', 'auth.hide': 'Hide password',
  'auth.guest': 'Try without signing up →',
  'auth.up.h': 'Create your account', 'auth.in.h': 'Welcome back',
  'auth.up.sub': 'Your boards will be safe and on all your devices.', 'auth.in.sub': 'Sign in to open your boards.',
  'auth.tab.in': 'Sign in', 'auth.tab.up': 'Sign up',
  'auth.pass.new': 'Create a password', 'auth.pass': 'Password', 'auth.pass.hint': 'At least 8 characters.',
  'auth.up.btn': 'Sign up', 'auth.in.btn': 'Sign in',
  'auth.magic.link': 'Sign in with an email link', 'auth.forgot.link': 'Forgot password?',
  'auth.legal': 'By signing up, you agree to the <a href="{terms}">Terms of Use</a> and <a href="{privacy}">Privacy Policy</a>.',
  'auth.magic.h': 'Sign in without a password', 'auth.forgot.h': 'Reset your password',
  'auth.magic.sub': 'We’ll email you a link — open it and you’re in. If you don’t have an account yet, we’ll create one.',
  'auth.forgot.sub': 'We’ll send you a link to set a new password.',
  'auth.send': 'Send link', 'auth.back': '← Back to sign in',
  'auth.sent.h': 'Check your email',
  'auth.sent.sub': 'The email can take a minute or two. Don’t see it? Check your Spam or Promotions folder.',
  'auth.bad.email': 'Enter a valid email address.',
  'auth.bad.pass': 'Your password must be at least 8 characters.',
  'auth.wait': 'Please wait…',
  'auth.sent.confirm': 'We sent an email to <b>{email}</b>. Open the link in it to confirm your email and sign in.',
  'auth.sent.magic': 'A sign-in link was sent to <b>{email}</b>.',
  'auth.sent.reset': 'If an account with <b>{email}</b> exists, we’ve sent it a link to set a new password.',

  'err.creds': 'Wrong email or password.',
  'err.unconfirmed': 'Your email isn’t confirmed yet. Check the email from Eskiz (and your Spam folder).',
  'err.exists': 'An account with this email already exists. Sign in or reset your password.',
  'err.weak': 'This password is too weak: use at least 8 characters with letters and numbers.',
  'err.rate': 'Too many attempts. Wait a minute and try again.',
  'err.email': 'Check the email address.',
  'err.same': 'The new password must be different from the old one.',
  'err.nosignup': 'Sign-ups are temporarily disabled.',
  'err.net': 'Can’t reach the server. Check your internet connection.',
  'err.other': 'Something went wrong. Please try again.',

  'demo.name': 'My plans',
  'demo.cards': [
    '# Hello!\nThis card supports **markdown**.\n\n- [x] Double-click to edit\n- [ ] Drag the corner to resize\n- [ ] Keys 1, 2, 3 switch tools\n\n*This is a sample board — change it or delete it.*',
    '## Weekend in the mountains\n- [x] Book a cabin\n- [ ] Train tickets\n- [ ] Thermos and flashlight\n- [ ] Plan the hiking route\n---\nLeaving **Friday evening**',
    '### Home office\n- Warm desk lamp\n- Bookshelf\n- A plant by the window\n---\nBudget: **up to $150**',
    '### Surprise\nThis card is hidden under another one',
    '### Candles\n1. Wax and wicks\n2. Oils: cedar, lavender\n3. Burn test — `4 h`',
    '### Morning run\n- [x] 5 km\n- [x] Stretching',
  ],
};

export const DICT = { uk, en };
let lang = null;

/** Поточна мова застосунку: вибір людини, інакше мова браузера. */
export function currentLang() {
  if (!lang) lang = savedLang() || browserLang();
  return lang;
}
/** Для тестів і перемикача без перезавантаження. */
export function useLang(l) { lang = DICT[l] ? l : 'en'; }

/** Текст за ключем з підстановками {name}. Відсутній ключ → англійська → сам ключ. */
export function t(key, vars) {
  const d = DICT[currentLang()];
  let s = key in d ? d[key] : key in en ? en[key] : key;
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

/** Множина: українська — 1 / 2–4 / 5+, англійська — 1 / інше. */
export function plural(n, key) {
  const f = t(key);
  if (currentLang() !== 'uk') return n === 1 ? f[0] : f[1];
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return f[2];
  if (b === 1) return f[0];
  if (b >= 2 && b <= 4) return f[1];
  return f[2];
}

/** Перекласти статичну розмітку: data-t → текст, data-t-title / data-t-aria → атрибути, data-t-html → HTML. */
export function translateDom(root = document) {
  document.documentElement.lang = currentLang();
  root.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  root.querySelectorAll('[data-t-html]').forEach((el) => { el.innerHTML = t(el.dataset.tHtml); });
  root.querySelectorAll('[data-t-title]').forEach((el) => { el.title = t(el.dataset.tTitle); });
  root.querySelectorAll('[data-t-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.tAria)); });
}

/** Адреси юридичних сторінок мовою інтерфейсу. */
export const docUrl = (p) => siteOrigin() + (currentLang() === 'uk' ? '/uk/' + p + '/' : '/' + p + '/');
