// Плагіни (бета-фічі). На гілці main список порожній — у прод фічі не потрапляють.
// Щоб випустити фічу в прод: перенесіть її файл у main і додайте сюди.
import search from './search.js';
import links from './links.js';
import templates from './templates.js';
import png from './export-png.js';
import theme from './theme.js';
import { betaPanel, readOff } from './beta-panel.js';

const all = [search, links, templates, png, theme];
const off = readOff();
export default [betaPanel(all, off), ...all.filter((p) => !off.includes(p.id))];
