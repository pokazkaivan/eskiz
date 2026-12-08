import { describe, it, expect } from 'vitest';
import { browserLang } from '../../src/shared/prefs.js';
import { t, plural, useLang, DICT } from '../../src/app/i18n.js';

describe('мова', () => {
  it('за браузером: українська лише якщо вона раніше за англійську', () => {
    expect(browserLang(['uk-UA', 'en'])).toBe('uk');
    expect(browserLang(['en-US', 'uk'])).toBe('en');
    expect(browserLang(['de-DE', 'uk'])).toBe('uk');
    expect(browserLang(['de-DE', 'fr'])).toBe('en');
    expect(browserLang([])).toBe('en');
  });
  it('обидва словники мають однакові ключі', () => {
    expect(Object.keys(DICT.en).sort()).toEqual(Object.keys(DICT.uk).sort());
  });
  it('підстановки й множина', () => {
    useLang('uk');
    expect(t('board.n', { n: 3 })).toBe('Дошка 3');
    expect([1, 2, 5, 11, 21, 22, 25].map((n) => plural(n, 'n.boards'))).toEqual(['дошка', 'дошки', 'дошок', 'дошок', 'дошка', 'дошки', 'дошок']);
    useLang('en');
    expect(t('board.n', { n: 3 })).toBe('Board 3');
    expect([1, 2].map((n) => plural(n, 'n.boards'))).toEqual(['board', 'boards']);
  });
});
