// Екран входу: вхід, реєстрація, вхід за посиланням, відновлення пароля.
import { siteOrigin } from '../shared/hosts.js';
import { esc } from './model.js';

const EYE = '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function createAuthUI({ backend, onGuest }) {
  const root = document.getElementById('auth');
  const view = document.getElementById('aview');
  let mode = 'signin', email = '', notice = '';

  const pw = (id, label, auto) => `<label class="field"><span>${label}</span><div class="pwrap"><input id="${id}" type="password" autocomplete="${auto}" minlength="8" required><button type="button" data-eye="${id}" aria-label="Показати пароль">${EYE}</button></div></label>`;
  const emailField = () => `<label class="field"><span>Електронна пошта</span><input id="aemail" type="email" autocomplete="email" inputmode="email" required value="${esc(email)}"></label>`;
  const guestLink = () => `<div class="aguest"><button type="button" class="link" data-go="guest">Спробувати без реєстрації →</button></div>`;

  function render() {
    let h = '';
    if (mode === 'signin' || mode === 'signup') {
      const up = mode === 'signup';
      h = `<h1>${up ? 'Створіть акаунт' : 'З поверненням'}</h1><p class="sub">${up ? 'Ваші дошки будуть на всіх пристроях і в безпеці.' : 'Увійдіть, щоб відкрити свої дошки.'}</p>
        <div class="tabs" role="tablist"><button type="button" role="tab" data-go="signin" class="${up ? '' : 'on'}" aria-selected="${!up}">Вхід</button><button type="button" role="tab" data-go="signup" class="${up ? 'on' : ''}" aria-selected="${up}">Реєстрація</button></div>
        <form id="aform" novalidate>${notice ? `<p class="ok">${notice}</p>` : ''}${emailField()}${pw('apass', up ? 'Придумайте пароль' : 'Пароль', up ? 'new-password' : 'current-password')}${up ? '<p class="legal" style="margin:-4px 0 12px">Щонайменше 8 символів.</p>' : ''}<p class="err" id="aerr" role="alert"></p>
        <button class="btn pri" type="submit">${up ? 'Зареєструватися' : 'Увійти'}</button></form>
        <div class="alinks"><button type="button" class="link" data-go="magic">Увійти за посиланням на пошту</button>${up ? '' : '<button type="button" class="link" data-go="forgot">Забули пароль?</button>'}</div>
        ${up ? '<p class="legal">Реєструючись, ви погоджуєтесь з <a href="' + siteOrigin() + '/terms/">Умовами користування</a> і <a href="' + siteOrigin() + '/privacy/">Політикою конфіденційності</a>.</p>' : ''}${guestLink()}`;
    } else if (mode === 'magic' || mode === 'forgot') {
      const mg = mode === 'magic';
      h = `<h1>${mg ? 'Вхід без пароля' : 'Відновлення пароля'}</h1><p class="sub">${mg ? 'Надішлемо на пошту посилання — відкрийте його, і ви в акаунті. Якщо акаунта ще немає, ми його створимо.' : 'Надішлемо посилання, за яким можна задати новий пароль.'}</p>
        <form id="aform" novalidate>${emailField()}<p class="err" id="aerr" role="alert"></p><button class="btn pri" type="submit">Надіслати посилання</button></form>
        <div class="alinks"><button type="button" class="link" data-go="signin">← Назад до входу</button></div>`;
    } else if (mode === 'sent') {
      h = `<h1>Перевірте пошту</h1><p class="ok">${notice}</p><p class="sub">Лист може прийти за хвилину-дві. Не бачите — зазирніть у «Спам» або «Промоакції».</p>
        <div class="alinks"><button type="button" class="link" data-go="signin">← Назад до входу</button></div>`;
    }
    view.innerHTML = h;
    const f = document.getElementById('aform');
    if (f) f.addEventListener('submit', submit);
    const first = view.querySelector('#aemail');
    if (first && !first.value) setTimeout(() => first.focus(), 30);
    else if (view.querySelector('#apass')) setTimeout(() => view.querySelector('#apass').focus(), 30);
  }

  view.addEventListener('click', (e) => {
    const eye = e.target.closest('[data-eye]');
    if (eye) { const i = document.getElementById(eye.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; eye.setAttribute('aria-label', i.type === 'password' ? 'Показати пароль' : 'Сховати пароль'); return; }
    const go = e.target.closest('[data-go]');
    if (!go) return;
    const em = document.getElementById('aemail');
    if (em) email = em.value.trim();
    if (go.dataset.go === 'guest') return onGuest();
    notice = '';
    mode = go.dataset.go;
    render();
  });

  async function submit(e) {
    e.preventDefault();
    const err = document.getElementById('aerr'), btn = e.target.querySelector('button[type=submit]');
    const em = document.getElementById('aemail'), pass = document.getElementById('apass');
    email = em.value.trim().toLowerCase();
    err.textContent = '';
    if (!EMAIL_RE.test(email)) { err.textContent = 'Введіть коректну адресу пошти.'; em.focus(); return; }
    if (pass && pass.value.length < 8) { err.textContent = 'Пароль має містити щонайменше 8 символів.'; pass.focus(); return; }
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Зачекайте…';
    try {
      if (mode === 'signin') {
        await backend.signIn(email, pass.value);
      } else if (mode === 'signup') {
        const r = await backend.signUp(email, pass.value);
        if (r.needsConfirm) { notice = `Ми надіслали лист на <b>${esc(email)}</b>. Відкрийте посилання з нього, щоб підтвердити пошту й увійти.`; mode = 'sent'; render(); }
      } else if (mode === 'magic') {
        await backend.magicLink(email);
        notice = `Посилання для входу надіслано на <b>${esc(email)}</b>.`; mode = 'sent'; render();
      } else if (mode === 'forgot') {
        await backend.resetPassword(email);
        notice = `Якщо акаунт з поштою <b>${esc(email)}</b> існує, ми надіслали на неї посилання для нового пароля.`; mode = 'sent'; render();
      }
    } catch (ex) {
      if (err.isConnected) err.textContent = backend.humanError(ex);
    } finally {
      if (btn.isConnected) { btn.disabled = false; btn.textContent = label; }
    }
  }

  return {
    show(m = 'signin', msg = '') { mode = m; notice = msg; render(); root.hidden = false; document.title = 'Вхід — Ескіз'; },
    hide() { root.hidden = true; },
  };
}
