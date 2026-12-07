/* Hash router with access rules. Pages: #/login, #/register, #/dashboard/<section>.
   The server enforces access as well (session cookie and /api/auth/me). This file decides only which screen is shown. */
import { getAuth } from './auth.js';

const PUBLIC_PAGES = new Set(['login', 'register']);
const PROTECTED_PAGES = new Set(['dashboard']);
const DEFAULT_PROTECTED = 'dashboard/overview';

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return '';
  }
}

export function parseHash(hash = location.hash) {
  const [page = '', section = ''] = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(safeDecode);
  return { page: page || 'dashboard', section: section || 'overview' };
}

// render({ page, section, auth }) is supplied by the app. The router only chooses the screen.
export function createRouter({ render }) {
  let currentKey = null;

  function replace(path) {
    history.replaceState(null, '', `#/${path}`);
    return route();
  }

  async function route() {
    const auth = getAuth();
    if (auth.status === 'unknown') return; // session check is still running

    const authenticated = auth.status === 'authenticated';
    const { page, section } = parseHash();

    if (!PUBLIC_PAGES.has(page) && !PROTECTED_PAGES.has(page)) {
      return replace(authenticated ? DEFAULT_PROTECTED : 'login');
    }
    if (PUBLIC_PAGES.has(page) && authenticated) return replace(DEFAULT_PROTECTED);
    if (PROTECTED_PAGES.has(page) && !authenticated) return replace('login');

    const key = `${page}/${section}`;
    if (key === currentKey) return;
    currentKey = key;
    render({ page, section, auth });
  }

  return {
    start() {
      window.addEventListener('hashchange', route);
      window.addEventListener('auth:changed', route);
      return route();
    },
    navigate(path) {
      const target = `#/${path}`;
      if (location.hash === target) return route();
      location.hash = target;
    },
    refresh() {
      currentKey = null;
      return route();
    },
  };
}
