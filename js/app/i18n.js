/* Static text in index.html (data-i18n, data-i18n-aria). Dynamic screens use t() from dom.js.
   The language is a display preference, stored locally. It is never used for authentication or account data. */
const STATIC = {
  'crumb.root': ['Prime Ultraa Cloud', 'Prime Ultraa Cloud'],
  'nav.workspace': ['RUANG KERJA', 'WORKSPACE'],
  'nav.overview': ['Ringkasan', 'Overview'],
  'nav.support': ['Prime AI Support', 'Prime AI Support'],
  'nav.subscription': ['Langganan', 'Subscription'],
  'nav.usage': ['Penggunaan API', 'API Usage'],
  'nav.management': ['MANAJEMEN', 'MANAGEMENT'],
  'nav.profile': ['Profil', 'Profile'],
  'nav.keys': ['Kunci API', 'API Keys'],
  'nav.settings': ['Pengaturan', 'Settings'],
  'action.logout': ['Keluar', 'Log out'],
  'action.menu': ['Menu', 'Menu'],
};

export const getLanguage = () => (document.documentElement.lang === 'en' ? 'en' : 'id');

export function applyStaticText() {
  const index = getLanguage() === 'en' ? 1 : 0;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    const pair = STATIC[element.dataset.i18n];
    if (pair) element.textContent = pair[index];
  }
  for (const element of document.querySelectorAll('[data-i18n-aria]')) {
    const pair = STATIC[element.dataset.i18nAria];
    if (pair) element.setAttribute('aria-label', pair[index]);
  }
}

export function setLanguage(lang) {
  document.documentElement.lang = lang === 'en' ? 'en' : 'id';
  try {
    localStorage.setItem('prime_language', document.documentElement.lang);
  } catch {
    // Storage unavailable: the choice lasts for this page only.
  }
  applyStaticText();
}
