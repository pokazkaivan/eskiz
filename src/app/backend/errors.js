// Людські повідомлення про помилки авторизації та мережі (мовою інтерфейсу).
import { t } from '../i18n.js';

const ERR = [
  [/invalid login credentials/i, 'err.creds'],
  [/email not confirmed/i, 'err.unconfirmed'],
  [/user already registered|already been registered/i, 'err.exists'],
  [/password should be at least|weak password|password is too weak/i, 'err.weak'],
  [/rate limit|too many requests|security purposes/i, 'err.rate'],
  [/unable to validate email|invalid email|email address .* is invalid/i, 'err.email'],
  [/same password|different from the old/i, 'err.same'],
  [/signups not allowed|signup is disabled/i, 'err.nosignup'],
  [/failed to fetch|network|load failed/i, 'err.net'],
];
export const humanError = (e) => {
  const m = String((e && (e.message || e.error_description)) || e || '');
  for (const [re, k] of ERR) if (re.test(m)) return t(k);
  return t('err.other');
};
