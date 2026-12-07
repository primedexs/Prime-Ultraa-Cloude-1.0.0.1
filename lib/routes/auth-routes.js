/* Auth route handlers: register, login, logout, me, confirm.
   Served through api/auth/[action].js. Kept in lib/ so that Vercel counts one function for all five routes. */
import { createAuthClient, getAdminClient } from '../supabase.js';
import { createRateLimiter } from '../support/core.js';
import { clearSessionCookies, ensureProfile, REFRESH_COOKIE, requireUser, setSessionCookies } from '../auth.js';
import { loadAccount, validateDisplayName, validateEmail, validatePassword } from '../account.js';
import {
  clientIp,
  parseCookies,
  readJsonBody,
  redirect,
  requireMethod,
  requireTrustedOrigin,
  sendError,
  sendHttpError,
  sendJson,
  sendUnexpected,
} from '../http.js';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,256}$/;
const registerLimiter = createRateLimiter({ limit: 5, windowMs: 60 * 1000 });
const loginLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 1000 });
const confirmLimiter = createRateLimiter({ limit: 20, windowMs: 60 * 1000 });

const REGISTER_ACCEPTED = {
  status: 'confirmation_required',
  message: 'Akun dibuat. Cek email Anda dan klik tautan konfirmasi sebelum login.',
};

export async function register(req, res) {
  if (!requireMethod(req, res, ['POST'])) return;
  if (!requireTrustedOrigin(req, res)) return;

  const quota = registerLimiter.take(`register:${clientIp(req)}`);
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

    return sendJson(res, 202, REGISTER_ACCEPTED);
  } catch (error) {
    if (error?.status && error?.code) return sendHttpError(res, error);
    return sendUnexpected(res, 'auth/register', error);
  }
}

export async function login(req, res) {
  if (!requireMethod(req, res, ['POST'])) return;
  if (!requireTrustedOrigin(req, res)) return;

  const quota = loginLimiter.take(`login:${clientIp(req)}`);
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

export async function logout(req, res) {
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

export async function me(req, res) {
  if (!requireMethod(req, res, ['GET'])) return;

  try {
    const user = await requireUser(req, res);
    if (!user) return;

    const account = await loadAccount(user.id);
    return sendJson(res, 200, {
      user: { id: user.id, email: user.email ?? null },
      profile: account.profile,
      plan: account.plan,
      subscription: account.subscription,
    });
  } catch (error) {
    return sendUnexpected(res, 'auth/me', error);
  }
}

export async function confirm(req, res) {
  if (!requireMethod(req, res, ['GET'])) return;

  const origin = (process.env.APP_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!origin) return sendError(res, 503, 'config_missing', 'Konfigurasi APP_ORIGIN belum diisi.');

  const failed = `${origin}/?auth=confirm_failed`;
  const quota = confirmLimiter.take(`confirm:${clientIp(req)}`);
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
