// Застосунок живе на піддомені app. (app.eskiz.me, app.beta.eskiz.me), лендінг і документи — на основному
// домені (eskiz.me, beta.eskiz.me). На інших адресах (localhost, службові *.vercel.app) усе як раніше: /app/.
const host = () => location.hostname;
export const isAppHost = () => /^app\./.test(host());
export const isSiteHost = () => /^(beta\.)?eskiz\.me$/.test(host());
/** Адреса лендінгу для посилань із застосунку ('' — той самий сайт). */
export const siteOrigin = () => (isAppHost() ? location.protocol + '//' + host().slice(4) : '');
/** Шлях до застосунку на поточному сайті. */
export const appBase = () => (isAppHost() ? '/' : '/app/');
/** Посилання з лендінгу на застосунок: rest — те, що після /app/ (наприклад '#signup'). */
export const appLink = (rest = '') => (isSiteHost() ? location.protocol + '//app.' + host() + '/' + rest : '/app/' + rest);
