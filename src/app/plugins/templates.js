// Бета: шаблони для нової дошки.
const C = (api, x, y, w, h, c, text, z = 1) => ({ id: api.uid(), x, y, w, h, c, z, text, done: false, doneAt: null });

export const TEMPLATES = {
  week: {
    name: 'Тиждень',
    cards: (api) => ['Понеділок', 'Вівторок', 'Середа', 'Четвер', 'Пʼятниця', 'Субота', 'Неділя'].map((d, i) =>
      C(api, (i % 4) * 264, Math.floor(i / 4) * 240, 240, 216, i < 5 ? 'k' : 'y', `### ${d}\n- [ ] `, i + 1)),
  },
  trip: {
    name: 'Подорож',
    cards: (api) => [
      C(api, 0, 0, 288, 240, 'y', '## Маршрут\n1. Звідки\n2. Куди\n3. Що подивитися', 1),
      C(api, 312, 0, 264, 240, 'b', '### Бронювання\n- [ ] Житло\n- [ ] Квитки туди\n- [ ] Квитки назад\n- [ ] Страховка', 2),
      C(api, 600, 0, 240, 240, 'k', '### Речі\n- [ ] Документи\n- [ ] Зарядки\n- [ ] Аптечка\n- [ ] Одяг за погодою', 3),
      C(api, 312, 264, 264, 168, 'g', '### Бюджет\n- Житло:\n- Дорога:\n- Їжа:', 4),
    ],
  },
  project: {
    name: 'Проєкт',
    cards: (api) => [
      C(api, 0, 0, 264, 96, 'y', '## Ідеї', 1),
      C(api, 288, 0, 264, 96, 'b', '## У роботі', 2),
      C(api, 576, 0, 264, 96, 'g', '## Готово', 3),
      C(api, 0, 120, 264, 144, 'k', '### Задача\nОпис\n- [ ] Перший крок', 4),
    ],
  },
  retro: {
    name: 'Ретро',
    cards: (api) => [
      C(api, 0, 0, 264, 288, 'g', '### Що спрацювало\n- ', 1),
      C(api, 288, 0, 264, 288, 'p', '### Що покращити\n- ', 2),
      C(api, 576, 0, 264, 288, 'k', '### Дії\n- [ ] ', 3),
    ],
  },
};

export default {
  id: 'templates',
  name: 'Шаблони дощок',
  desc: 'Під час створення нової дошки можна обрати шаблон: тиждень, подорож, проєкт або ретро.',
  setup(api) {
    api.on('newBoard', () => {
      api.dialog({
        title: 'Нова дошка',
        body: '<p>Почніть з порожньої дошки або з шаблону — картки можна змінити чи видалити.</p>',
        buttons: [
          { label: 'Порожня', kind: 'pri', value: 'empty' },
          ...Object.entries(TEMPLATES).map(([k, t]) => ({ label: t.name, value: k })),
        ],
      }).then((v) => {
        if (!v) return;
        const t = TEMPLATES[v];
        const nb = v === 'empty' ? api.createBoard() : api.createBoard({ name: t.name, cards: t.cards(api) });
        api.renameBoard(nb.id);
      });
      return true;
    });
  },
};
