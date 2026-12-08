// Людські повідомлення про помилки авторизації та мережі.
const ERR = [
  [/invalid login credentials/i, 'Неправильна пошта або пароль.'],
  [/email not confirmed/i, 'Пошту ще не підтверджено. Перевірте лист від Ескізу (і папку «Спам»).'],
  [/user already registered|already been registered/i, 'Акаунт з цією поштою вже існує. Увійдіть або відновіть пароль.'],
  [/password should be at least|weak password|password is too weak/i, 'Пароль занадто простий: щонайменше 8 символів, літери й цифри.'],
  [/rate limit|too many requests|security purposes/i, 'Забагато спроб. Зачекайте хвилину й спробуйте знову.'],
  [/unable to validate email|invalid email|email address .* is invalid/i, 'Перевірте адресу пошти.'],
  [/same password|different from the old/i, 'Новий пароль має відрізнятися від старого.'],
  [/signups not allowed|signup is disabled/i, 'Реєстрацію тимчасово вимкнено.'],
  [/failed to fetch|network|load failed/i, 'Немає з’єднання з сервером. Перевірте інтернет.'],
];
export const humanError = (e) => {
  const m = String((e && (e.message || e.error_description)) || e || '');
  for (const [re, t] of ERR) if (re.test(m)) return t;
  return 'Щось пішло не так. Спробуйте ще раз.';
};
