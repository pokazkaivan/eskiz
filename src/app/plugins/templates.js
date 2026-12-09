// Бета: шаблони для нової дошки.
import { currentLang } from '../i18n.js';

const C = (api, x, y, w, h, c, text, z = 1) => ({ id: api.uid(), x, y, w, h, c, z, text, done: false, doneAt: null });

const T = {
  uk: {
    name: 'Шаблони дощок',
    desc: 'Під час створення нової дошки можна обрати шаблон: тиждень, подорож, проєкт або ретро.',
    title: 'Нова дошка',
    body: 'Почніть з порожньої дошки або з шаблону — картки можна змінити чи видалити.',
    empty: 'Порожня',
    week: 'Тиждень', days: ['Понеділок', 'Вівторок', 'Середа', 'Четвер', 'Пʼятниця', 'Субота', 'Неділя'],
    trip: 'Подорож',
    tripCards: ['## Маршрут\n1. Звідки\n2. Куди\n3. Що подивитися', '### Бронювання\n- [ ] Житло\n- [ ] Квитки туди\n- [ ] Квитки назад\n- [ ] Страховка', '### Речі\n- [ ] Документи\n- [ ] Зарядки\n- [ ] Аптечка\n- [ ] Одяг за погодою', '### Бюджет\n- Житло:\n- Дорога:\n- Їжа:'],
    project: 'Проєкт',
    projectCards: ['## Ідеї', '## У роботі', '## Готово', '### Задача\nОпис\n- [ ] Перший крок'],
    retro: 'Ретро',
    retroCards: ['### Що спрацювало\n- ', '### Що покращити\n- ', '### Дії\n- [ ] '],
  },
  en: {
    name: 'Board templates',
    desc: 'When creating a new board, you can pick a template: week, trip, project or retro.',
    title: 'New board',
    body: 'Start with an empty board or a template — you can change or delete the cards.',
    empty: 'Empty',
    week: 'Week', days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    trip: 'Trip',
    tripCards: ['## Route\n1. From\n2. To\n3. What to see', '### Bookings\n- [ ] Accommodation\n- [ ] Tickets there\n- [ ] Tickets back\n- [ ] Insurance', '### Packing\n- [ ] Documents\n- [ ] Chargers\n- [ ] First aid kit\n- [ ] Clothes for the weather', '### Budget\n- Stay:\n- Travel:\n- Food:'],
    project: 'Project',
    projectCards: ['## Ideas', '## In progress', '## Done', '### Task\nDescription\n- [ ] First step'],
    retro: 'Retro',
    retroCards: ['### What went well\n- ', '### What to improve\n- ', '### Actions\n- [ ] '],
  },
};
const L = T[currentLang()];

export const TEMPLATES = {
  week: {
    name: L.week,
    cards: (api) => L.days.map((d, i) =>
      C(api, (i % 4) * 264, Math.floor(i / 4) * 240, 240, 216, i < 5 ? 'k' : 'y', `### ${d}\n- [ ] `, i + 1)),
  },
  trip: {
    name: L.trip,
    cards: (api) => [
      C(api, 0, 0, 288, 240, 'y', L.tripCards[0], 1),
      C(api, 312, 0, 264, 240, 'b', L.tripCards[1], 2),
      C(api, 600, 0, 240, 240, 'k', L.tripCards[2], 3),
      C(api, 312, 264, 264, 168, 'g', L.tripCards[3], 4),
    ],
  },
  project: {
    name: L.project,
    cards: (api) => [
      C(api, 0, 0, 264, 96, 'y', L.projectCards[0], 1),
      C(api, 288, 0, 264, 96, 'b', L.projectCards[1], 2),
      C(api, 576, 0, 264, 96, 'g', L.projectCards[2], 3),
      C(api, 0, 120, 264, 144, 'k', L.projectCards[3], 4),
    ],
  },
  retro: {
    name: L.retro,
    cards: (api) => [
      C(api, 0, 0, 264, 288, 'g', L.retroCards[0], 1),
      C(api, 288, 0, 264, 288, 'p', L.retroCards[1], 2),
      C(api, 576, 0, 264, 288, 'k', L.retroCards[2], 3),
    ],
  },
};

export default {
  id: 'templates',
  name: L.name,
  desc: L.desc,
  setup(api) {
    api.on('newBoard', () => {
      api.dialog({
        title: L.title,
        body: `<p>${L.body}</p>`,
        buttons: [
          { label: L.empty, kind: 'pri', value: 'empty' },
          ...Object.entries(TEMPLATES).map(([k, t]) => ({ label: t.name, value: k })),
        ],
      }).then((v) => {
        if (!v) return;
        const t = TEMPLATES[v];
        const nb = v === 'empty' ? api.createBoard() : api.createBoard({ name: t.name, cards: t.cards(api) });
        if (nb) api.renameBoard(nb.id); // null — ліміт дощок (повідомлення вже показано)
      });
      return true;
    });
  },
};
