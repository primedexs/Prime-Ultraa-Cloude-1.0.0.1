/* POST /api/auth/login
   Email and password. On success the server sets httpOnly session cookies. Tokens are never returned in the body. */
import { createAuthClient } from '../../lib/supabase.js';
import { createRateLimiter } from '../../lib/support/core.js';
import { ensureProfile, setSessionCookies } from '../../lib/auth.js';
import { validateEmail } from '../../lib/account.js';
import {
  clientIp,
  readJsonBody,
  requireMethod,
  requireTrustedOrigin,
  sendError,
  sendHttpError,
  sendJson,
  sendUnexpected,
} from '../../lib/http.js';

const limiter = createRateLimiter({ limit: 10, windowMs: 60 * 1000 });

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['POST'])) return;
  if (!requireTrustedOrigin(req, res)) return;

  const quota = limiter.take(`login:${clientIp(req)}`);
  if (!quota.allowed) {
    res.setHeader('Retry-After', String(quota.retryAfter));
    return sendError(res, 429, 'rate_limited', 'Terlalu banyak percobaan login. Coba lagi sebentar.');
  }

  try {
    const body = await readJsonBody(req);
    const email = validateEmail(body.email);
    if (typeof body.password !== 'string' || body.password.length < 1 || body.password.length > 72) {
      return sendError(res, 401, 'invalid_credentials', 'Email atau password salah.');
    }

    const { data, error } = await createAuthClient().auth.signInWithPassword({
      email,
      password: body.password,
    });

    if (error) {
      if (error.code === 'email_not_confirmed') {
        return sendError(res, 403, 'email_not_confirmed', 'Konfirmasi email Anda terlebih dahulu. Cek kotak masuk.');
      }
      if (error.status === 429 || error.code === 'over_request_rate_limit') {
        res.setHeader('Retry-After', '60');
        return sendError(res, 429, 'rate_limited', 'Terlalu banyak percobaan login. Coba lagi nanti.');
      }
      return sendError(res, 401, 'invalid_credentials', 'Email atau password salah.');
    }

    if (!data?.session || !data?.user) {
      return sendError(res, 401, 'invalid_credentials', 'Email atau password salah.');
    }

    setSessionCookies(res, data.session);
    await ensureProfile(data.user.id);
    return sendJson(res, 200, { user: { id: data.user.id, email: data.user.email ?? null } });
  } catch (error) {
    if (error?.status && error?.code) return sendHttpError(res, error);
    return sendUnexpected(res, 'auth/login', error);
  }
}
