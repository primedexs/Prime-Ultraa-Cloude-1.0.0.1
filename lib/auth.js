/* Session handling with httpOnly cookies. Tokens are never stored in localStorage.
   Every request re-validates the access token with Supabase Auth (getUser). */
import { createAuthClient, getAdminClient } from './supabase.js';
import { appendSetCookie, buildCookie, clearCookie, parseCookies, sendError } from './http.js';

export const ACCESS_COOKIE = '__Host-pu_access';
export const REFRESH_COOKIE = '__Host-pu_refresh';
const REFRESH_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function setSessionCookies(res, session) {
  appendSetCookie(res, buildCookie(ACCESS_COOKIE, session.access_token, session.expires_in ?? 3600));
  appendSetCookie(res, buildCookie(REFRESH_COOKIE, session.refresh_token, REFRESH_MAX_AGE_SECONDS));
}

export function clearSessionCookies(res) {
  appendSetCookie(res, clearCookie(ACCESS_COOKIE));
  appendSetCookie(res, clearCookie(REFRESH_COOKIE));
}

function authUnavailable() {
  const error = new Error('auth_unavailable');
  error.code = 'auth_unavailable';
  return error;
}

// Supabase answers 4xx for expired or revoked tokens. Anything else is treated as a temporary outage.
function isTokenError(error) {
  return typeof error.status === 'number' && error.status >= 400 && error.status < 500;
}

// Returns the verified user, or null when there is no valid session.
export async function getCurrentUser(req, res) {
  const cookies = parseCookies(req);
  const accessToken = cookies[ACCESS_COOKIE];
  const refreshToken = cookies[REFRESH_COOKIE];

  if (accessToken) {
    const { data, error } = await createAuthClient().auth.getUser(accessToken);
    if (data?.user) return data.user;
    if (error && !isTokenError(error)) throw authUnavailable();
  }

  if (!refreshToken) return null;

  const { data, error } = await createAuthClient().auth.refreshSession({ refresh_token: refreshToken });
  if (error && !isTokenError(error)) throw authUnavailable();
  if (error || !data?.session) {
    clearSessionCookies(res);
    return null;
  }
  setSessionCookies(res, data.session);
  return data.session.user;
}

// Sends 401 or 503 and returns null when the caller is not authenticated.
export async function requireUser(req, res) {
  try {
    const user = await getCurrentUser(req, res);
    if (!user) {
      sendError(res, 401, 'unauthenticated', 'Silakan login terlebih dahulu.');
      return null;
    }
    return user;
  } catch (error) {
    if (error?.code === 'auth_unavailable') {
      sendError(res, 503, 'auth_unavailable', 'Layanan login sedang tidak tersedia. Coba lagi sebentar.');
      return null;
    }
    throw error;
  }
}

// Creates the profile row on first use. Existing rows are left untouched.
export async function ensureProfile(userId) {
  const { error } = await getAdminClient()
    .from('pu_profiles')
    .upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (error) throw error;
}
