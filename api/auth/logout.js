/* POST /api/auth/logout
   Revokes the current session at Supabase (this device only) and clears the cookies.
   Cookies are cleared even if the revoke call fails. */
import { createAuthClient } from '../../lib/supabase.js';
import { REFRESH_COOKIE, clearSessionCookies } from '../../lib/auth.js';
import { parseCookies, requireMethod, requireTrustedOrigin, sendJson } from '../../lib/http.js';

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['POST'])) return;
  if (!requireTrustedOrigin(req, res)) return;

  const refreshToken = parseCookies(req)[REFRESH_COOKIE];
  if (refreshToken) {
    try {
      const client = createAuthClient();
      const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken });
      if (!error && data?.session) {
        await client.auth.signOut({ scope: 'local' });
      }
    } catch (error) {
      console.error('[auth/logout] revoke failed', error?.code ?? error?.name ?? 'unknown');
    }
  }

  clearSessionCookies(res);
  return sendJson(res, 200, { ok: true });
}
