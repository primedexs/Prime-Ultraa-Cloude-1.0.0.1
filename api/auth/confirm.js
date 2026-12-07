/* GET /api/auth/confirm?token_hash=...&type=signup
   Verifies the email link on the server and sets the httpOnly session cookies. Tokens never reach the browser. */
import { createAuthClient } from '../../lib/supabase.js';
import { createRateLimiter } from '../../lib/support/core.js';
import { ensureProfile, setSessionCookies } from '../../lib/auth.js';
import { clientIp, redirect, requireMethod, sendError } from '../../lib/http.js';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,256}$/;
const limiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['GET'])) return;

  const origin = (process.env.APP_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!origin) return sendError(res, 503, 'config_missing', 'Konfigurasi APP_ORIGIN belum diisi.');

  const failed = `${origin}/?auth=confirm_failed`;
  const quota = limiter.take(`confirm:${clientIp(req)}`);
  if (!quota.allowed) return redirect(res, failed);

  const url = new URL(req.url || '/', origin);
  const tokenHash = url.searchParams.get('token_hash') || '';
  const type = url.searchParams.get('type');
  if (type !== 'signup' || !TOKEN_PATTERN.test(tokenHash)) return redirect(res, failed);

  try {
    const { data, error } = await createAuthClient().auth.verifyOtp({
      token_hash: tokenHash,
      type: 'signup',
    });
    if (error || !data?.session || !data?.user) return redirect(res, failed);

    setSessionCookies(res, data.session);
    await ensureProfile(data.user.id);
    return redirect(res, `${origin}/?auth=confirmed`);
  } catch (error) {
    console.error('[auth/confirm]', error?.code ?? error?.name ?? 'unknown');
    return redirect(res, failed);
  }
}
