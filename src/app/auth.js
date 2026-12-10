// Екран входу: вхід, реєстрація, вхід за посиланням, відновлення пароля.
import { esc } from './model.js';
import { t, docUrl } from './i18n.js';

const EYE = '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function createAuthUI({ backend, onGuest }) {
  const root = document.getElementById('auth');
  const view = document.getElementById('aview');
  let mode = 'signin', email = '', notice = '';

  const pw = (id, label, auto) => `<label class="field"><span>${label}</span><div class="pwrap"><input id="${id}" type="password" autocomplete="${auto}" minlength="8" required><button type="button" data-eye="${id}" aria-label="${t('auth.show')}">${EYE}</button></div></label>`;
  const emailField = () => `<label class="field"><span>${t('auth.email')}</span><input id="aemail" type="email" autocomplete="email" inputmode="email" required value="${esc(email)}"></label>`;
  const guestLink = () => `<div class="aguest"><button type="button" class="link" data-go="guest">${t('auth.guest')}</button></div>`;

  function render() {
    let h = '';
    if (mode === 'signin' || mode === 'signup') {
      const up = mode === 'signup';
      h = `<h1>${t(up ? 'auth.up.h' : 'auth.in.h')}</h1><p class="sub">${t(up ? 'auth.up.sub' : 'auth.in.sub')}</p>
        <div class="tabs" role="tablist"><button type="button" role="tab" data-go="signin" class="${up ? '' : 'on'}" aria-selected="${!up}">${t('auth.tab.in')}</button><button type="button" role="tab" data-go="signup" class="${up ? 'on' : ''}" aria-selected="${up}">${t('auth.tab.up')}</button></div>
        <form id="aform" novalidate>${notice ? `<p class="ok">${notice}</p>` : ''}${emailField()}${pw('apass', t(up ? 'auth.pass.new' : 'auth.pass'), up ? 'new-password' : 'current-password')}${up ? `<p class="legal" style="margin:-4px 0 12px">${t('auth.pass.hint')}</p>` : ''}<p class="err" id="aerr" role="alert"></p>
        <button class="btn pri" type="submit">${t(up ? 'auth.up.btn' : 'auth.in.btn')}</button></form>
        <div class="alinks"><button type="button" class="link" data-go="magic">${t('auth.magic.link')}</button>${up ? '' : `<button type="button" class="link" data-go="forgot">${t('auth.forgot.link')}</button>`}</div>
        ${up ? `<p class="legal">${t('auth.legal', { terms: docUrl('terms'), privacy: docUrl('privacy') })}</p>` : ''}${guestLink()}`;
    } else if (mode === 'magic' || mode === 'forgot') {
      const mg = mode === 'magic';
      h = `<h1>${t(mg ? 'auth.magic.h' : 'auth.forgot.h')}</h1><p class="sub">${t(mg ? 'auth.magic.sub' : 'auth.forgot.sub')}</p>
        <form id="aform" novalidate>${emailField()}<p class="err" id="aerr" role="alert"></p><button class="btn pri" type="submit">${t('auth.send')}</button></form>
        <div class="alinks"><button type="button" class="link" data-go="signin">${t('auth.back')}</button></div>`;
    } else if (mode === 'sent') {
      h = `<h1>${t('auth.sent.h')}</h1><p class="ok">${notice}</p><p class="sub">${t('auth.sent.sub')}</p>
        <div class="alinks"><button type="button" class="link" data-go="signin">${t('auth.back')}</button></div>`;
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
    if (eye) { const i = document.getElementById(eye.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; eye.setAttribute('aria-label', t(i.type === 'password' ? 'auth.show' : 'auth.hide')); return; }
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
    if (!EMAIL_RE.test(email)) { err.textContent = t('auth.bad.email'); em.focus(); return; }
    if (pass && pass.value.length < 8) { err.textContent = t('auth.bad.pass'); pass.focus(); return; }
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = t('auth.wait');
    try {
      if (mode === 'signin') {
        await backend.signIn(email, pass.value);
      } else if (mode === 'signup') {
        const r = await backend.signUp(email, pass.value);
        if (r.needsConfirm) { notice = t('auth.sent.confirm', { email: esc(email) }); mode = 'sent'; render(); }
      } else if (mode === 'magic') {
        await backend.magicLink(email);
        notice = t('auth.sent.magic', { email: esc(email) }); mode = 'sent'; render();
      } else if (mode === 'forgot') {
        await backend.resetPassword(email);
        notice = t('auth.sent.reset', { email: esc(email) }); mode = 'sent'; render();
      }
    } catch (ex) {
      if (err.isConnected) err.textContent = backend.humanError(ex);
    } finally {
      if (btn.isConnected) { btn.disabled = false; btn.textContent = label; }
    }
  }

  return {
    show(m = 'signin', msg = '') { mode = m; notice = msg; render(); root.hidden = false; document.title = t('auth.title'); },
    hide() { root.hidden = true; },
    /** Перемалювати після зміни мови. */
    refresh() { if (!root.hidden) render(); },
  };
}
