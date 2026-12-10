// Живі демо-дошки першого екрана: однаковий рендер у скрипті збірки (статичний HTML) і в браузері (перемикач сценаріїв).
// Картка: [x, y, w, h, колір, html]. Лінії маркера: [d, колір]. Поле — 1000×520.

const INK = { o: '#ff8a3d', p: '#ff5f9e', b: '#2f8fff', g: '#2fb355', v: '#8b6cff' };
const todo = (t, on) => `<div class="todo${on ? ' on' : ''}"><i></i><span>${t}</span></div>`;
const li = (t) => `<p class="li">${t}</p>`;

export const SCENES = {
  en: {
    week: { label: 'Plan the week', cards: [
      [40, 40, 270, 226, 'k', `<h3>This week</h3>${todo('Send mockups to the client', 1)}${todo('Team call at 3 pm')}${todo('Update my portfolio')}<p class="small">Drag the cards — it’s a live demo</p>`],
      [340, 30, 250, 250, 'y', `<h3>Launch checklist</h3>${todo('Landing copy', 1)}${todo('Pricing page', 1)}${todo('Email to subscribers')}<hr><p>Release on <b>Friday</b></p>`],
      [620, 60, 230, 150, 'p', `<h3>Ideas</h3>${li('No-meeting Wednesday')}${li('Weekly review')}`],
      [90, 300, 220, 150, 'b', `<h3>Reading</h3>${li('The Design of Everyday Things')}${li('Shape Up')}`],
      [780, 300, 190, 130, 'g done', `<span class="badge"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span><h3>Morning run</h3>${todo('5 km', 1)}${todo('Stretching', 1)}`],
    ], ink: [['M610 300 Q 680 400 760 372', 'o'], ['M742 358 L760 372 L738 380', 'o'], ['M100 482 q 30 -14 60 0 t 60 0 t 60 0', 'b'], ['M912 120 l9 20 22 3 -16 15 4 22 -19 -11 -19 11 4 -22 -16 -15 22 -3z', 'p']] },
    trip: { label: 'Plan a trip', cards: [
      [40, 40, 280, 250, 'b', `<h3>Lisbon, 4 days</h3>${todo('Flights', 1)}${todo('Apartment in Alfama', 1)}${todo('Tram 28 tickets')}${todo('Sunset at Miradouro')}<hr><p>Budget: <b>$900</b></p>`],
      [360, 60, 240, 190, 'o', `<h3>Packing</h3>${li('Sunscreen')}${li('Comfy shoes')}${li('Power bank')}`],
      [640, 30, 300, 170, 'y', `<h3>Day 1</h3>${li('Belém & pastéis de nata')}${li('LX Factory')}${li('Dinner in Bairro Alto')}`],
      [400, 300, 250, 160, 'g', `<h3>Bookings</h3>${todo('Fado show, Sat', 1)}${todo('Sintra day trip')}`],
      [720, 300, 230, 150, 'p', `<h3>Souvenirs</h3>${li('Azulejo tile')}${li('Sardine tin')}`],
    ], ink: [['M320 160 Q 340 120 356 128', 'o'], ['M343 116 L357 128 L340 134', 'o'], ['M660 230 q 40 -10 80 0 t 80 0', 'p'], ['M160 330 q 60 60 220 40', 'b'], ['M364 360 L382 371 L362 382', 'b']] },
    brain: { label: 'Brainstorm', cards: [
      [40, 60, 240, 150, 'v', `<h3>Problem</h3><p>Plans live in five different apps</p>`],
      [380, 30, 260, 170, 'y', `<h3>Idea</h3><p>One canvas for notes, to-dos and sketches</p>`],
      [720, 70, 240, 200, 'g', `<h3>Next step</h3>${todo('Interview 5 users')}${todo('Clickable prototype')}`],
      [180, 300, 260, 150, 'k', `<h3>Must-have</h3><p>First board in <b>30 seconds</b></p>`],
      [560, 310, 240, 150, 'p', `<h3>Risks</h3>${li('Too many features')}${li('Mobile first?')}`],
    ], ink: [['M282 130 Q 330 80 374 96', 'o'], ['M360 84 L375 97 L356 104', 'o'], ['M510 115 m -170 0 a 170 100 0 1 0 340 0 a 170 100 0 1 0 -340 0', 'p'], ['M650 110 Q 690 110 714 140', 'o'], ['M701 126 L715 141 L696 144', 'o'], ['M200 470 q 50 -14 100 0 t 100 0', 'b']] },
    study: { label: 'Study for exams', cards: [
      [40, 40, 260, 230, 'b', `<h3>Biology exam</h3>${todo('Cells & organelles', 1)}${todo('Genetics')}${todo('Ecosystems')}<hr><p>Exam on <b>June 12</b></p>`],
      [340, 40, 280, 180, 'y', `<h3>Formulas</h3><p><code>ΔG = ΔH − TΔS</code></p><p><code>pV = nRT</code></p>`],
      [660, 40, 290, 170, 'g', `<h3>Done this week</h3>${todo('Chapter 4 notes', 1)}${todo('Practice test', 1)}`],
      [120, 310, 260, 150, 'p', `<h3>Ask the tutor</h3>${li('Meiosis vs mitosis')}${li('Krebs cycle')}`],
      [480, 280, 260, 170, 'o', `<h3>Schedule</h3>${li('Mon, Wed — 2 h')}${li('Sat — mock exam')}`],
    ], ink: [['M620 130 Q 640 160 660 150', 'o'], ['M342 230 q 50 12 100 0 t 100 0', 'p'], ['M800 260 a 40 40 0 1 0 1 0', 'b']] },
  },
  uk: {
    week: { label: 'План на тиждень', cards: [
      [40, 40, 270, 226, 'k', `<h3>Цей тиждень</h3>${todo('Надіслати макети клієнту', 1)}${todo('Дзвінок з командою о 15:00')}${todo('Оновити портфоліо')}<p class="small">Потягніть картки — це жива демка</p>`],
      [340, 30, 250, 250, 'y', `<h3>Запуск</h3>${todo('Тексти лендінга', 1)}${todo('Сторінка цін', 1)}${todo('Лист підписникам')}<hr><p>Реліз у <b>п’ятницю</b></p>`],
      [620, 60, 230, 150, 'p', `<h3>Ідеї</h3>${li('Середа без зустрічей')}${li('Огляд тижня')}`],
      [90, 300, 220, 150, 'b', `<h3>Читати</h3>${li('Дизайн звичних речей')}${li('Shape Up')}`],
      [780, 300, 190, 130, 'g done', `<span class="badge"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span><h3>Пробіжка</h3>${todo('5 км', 1)}${todo('Розтяжка', 1)}`],
    ], ink: [['M610 300 Q 680 400 760 372', 'o'], ['M742 358 L760 372 L738 380', 'o'], ['M100 482 q 30 -14 60 0 t 60 0 t 60 0', 'b'], ['M912 120 l9 20 22 3 -16 15 4 22 -19 -11 -19 11 4 -22 -16 -15 22 -3z', 'p']] },
    trip: { label: 'Поїздка', cards: [
      [40, 40, 280, 250, 'b', `<h3>Карпати, 3 дні</h3>${todo('Забронювати хатинку', 1)}${todo('Квитки на потяг', 1)}${todo('Маршрут на Говерлу')}${todo('Термос і ліхтарик')}<hr><p>Бюджет: <b>8 000 грн</b></p>`],
      [360, 60, 240, 190, 'o', `<h3>Взяти</h3>${li('Дощовик')}${li('Зручне взуття')}${li('Павербанк')}`],
      [640, 30, 300, 170, 'y', `<h3>День 1</h3>${li('Ворохта й віадук')}${li('Обід із бограчем')}${li('Захід сонця на горі')}`],
      [400, 300, 250, 160, 'g', `<h3>Броні</h3>${todo('Хатинка, пт–нд', 1)}${todo('Джипінг у суботу')}`],
      [720, 300, 230, 150, 'p', `<h3>Привезти</h3>${li('Бринза')}${li('Чай з трав')}`],
    ], ink: [['M320 160 Q 340 120 356 128', 'o'], ['M343 116 L357 128 L340 134', 'o'], ['M660 230 q 40 -10 80 0 t 80 0', 'p'], ['M160 330 q 60 60 220 40', 'b'], ['M364 360 L382 371 L362 382', 'b']] },
    brain: { label: 'Мозковий штурм', cards: [
      [40, 60, 240, 150, 'v', `<h3>Проблема</h3><p>Плани розкидані по п’яти застосунках</p>`],
      [380, 30, 260, 170, 'y', `<h3>Ідея</h3><p>Одне полотно для нотаток, справ і ескізів</p>`],
      [720, 70, 240, 200, 'g', `<h3>Наступний крок</h3>${todo('5 інтерв’ю з людьми')}${todo('Клікабельний прототип')}`],
      [180, 300, 260, 150, 'k', `<h3>Обов’язково</h3><p>Перша дошка за <b>30 секунд</b></p>`],
      [560, 310, 240, 150, 'p', `<h3>Ризики</h3>${li('Забагато функцій')}${li('Спершу телефон?')}`],
    ], ink: [['M282 130 Q 330 80 374 96', 'o'], ['M360 84 L375 97 L356 104', 'o'], ['M510 115 m -170 0 a 170 100 0 1 0 340 0 a 170 100 0 1 0 -340 0', 'p'], ['M650 110 Q 690 110 714 140', 'o'], ['M701 126 L715 141 L696 144', 'o'], ['M200 470 q 50 -14 100 0 t 100 0', 'b']] },
    study: { label: 'Навчання', cards: [
      [40, 40, 260, 230, 'b', `<h3>Іспит з біології</h3>${todo('Клітина й органели', 1)}${todo('Генетика')}${todo('Екосистеми')}<hr><p>Іспит <b>12 червня</b></p>`],
      [340, 40, 280, 180, 'y', `<h3>Формули</h3><p><code>ΔG = ΔH − TΔS</code></p><p><code>pV = nRT</code></p>`],
      [660, 40, 290, 170, 'g', `<h3>Зроблено за тиждень</h3>${todo('Конспект розділу 4', 1)}${todo('Пробний тест', 1)}`],
      [120, 310, 260, 150, 'p', `<h3>Спитати викладача</h3>${li('Мейоз і мітоз')}${li('Цикл Кребса')}`],
      [480, 280, 260, 170, 'o', `<h3>Розклад</h3>${li('Пн, Ср — 2 год')}${li('Сб — пробний іспит')}`],
    ], ink: [['M620 130 Q 640 160 660 150', 'o'], ['M342 230 q 50 12 100 0 t 100 0', 'p'], ['M800 260 a 40 40 0 1 0 1 0', 'b']] },
  },
};

/** HTML дошки сценарію: картки й лінії маркера. */
export function sceneHTML(scene) {
  const cards = scene.cards.map(([x, y, w, h, c, html], i) =>
    `<article class="dcard c-${c}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:${i + 2}">${html}</article>`).join('');
  const ink = `<svg class="ink" viewBox="0 0 1000 520" aria-hidden="true">${scene.ink.map(([d, c]) => `<path d="${d}" stroke="${INK[c]}"/>`).join('')}</svg>`;
  return ink + cards;
}
