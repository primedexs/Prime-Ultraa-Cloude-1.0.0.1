/* POST /api/auth/register
   Creates the account. Email confirmation is required before login.
   The response is identical for new and existing emails, so the API never reveals which emails are registered. */
import { createAuthClient, getAdminClient } from '../../lib/supabase.js';
import { createRateLimiter } from '../../lib/support/core.js';
import { validateDisplayName, validateEmail, validatePassword } from '../../lib/account.js';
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

const limiter = createRateLimiter({ limit: 5, windowMs: 60 * 1000 });
const ACCEPTED = {
  status: 'confirmation_required',
  message: 'Akun dibuat. Cek email Anda dan klik tautan konfirmasi sebelum login.',
};

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['POST'])) return;
  if (!requireTrustedOrigin(req, res)) return;

  const quota = limiter.take(`register:${clientIp(req)}`);
  if (!quota.allowed) {
    res.setHeader('Retry-After', String(quota.retryAfter));
    return sendError(res, 429, 'rate_limited', 'Terlalu banyak percobaan. Coba lagi sebentar.');
  }

  try {
    const body = await readJsonBody(req);
    const email = validateEmail(body.email);
    const password = validatePassword(body.password);
    const displayName = validateDisplayName(body.display_name);

    const { data, error } = await createAuthClient().auth.signUp({ email, password });

    if (error && error.code !== 'user_already_exists') {
      if (error.status === 429 || error.code === 'over_email_send_rate_limit') {
        res.setHeader('Retry-After', '60');
        return sendError(res, 429, 'rate_limited', 'Terlalu banyak email dikirim. Coba lagi nanti.');
      }
      if (error.code === 'weak_password') {
        return sendError(res, 400, 'weak_password', 'Password terlalu lemah.');
      }
      return sendError(res, 400, 'signup_failed', 'Pendaftaran belum berhasil. Periksa data Anda.');
    }

    // A new account has at least one identity. Existing accounts return none, and that is never reported.
    const created = Array.isArray(data?.user?.identities) && data.user.identities.length > 0;
    if (created) {
      const { error: profileError } = await getAdminClient()
        .from('pu_profiles')
        .upsert(
          { user_id: data.user.id, display_name: displayName },
          { onConflict: 'user_id', ignoreDuplicates: true }
        );
      if (profileError) throw profileError;
    }

    return sendJson(res, 202, ACCEPTED);
  } catch (error) {
    if (error?.status && error?.code) return sendHttpError(res, error);
    return sendUnexpected(res, 'auth/register', error);
  }
}
