import '@fontsource/onest/400.css';
import '@fontsource/onest/600.css';
import '@fontsource/onest/700.css';
import '../shared/base.css';
import './landing.css';
import { appLink } from '../shared/hosts.js';
import './doc.css';

// Застосунок — на app.<домен>: ведемо туди напряму, без зайвої переадресації.
document.querySelectorAll('a[href^="/app/"]').forEach((a) => { a.href = appLink(a.getAttribute('href').slice(5)); });
