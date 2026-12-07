/* Account context for protected routes.
   user_id comes only from a verified session cookie or a verified API key. It is never read from the request body or query. */
import { getAdminClient } from './supabase.js';
import { requireUser } from './auth.js';
import { readBearerKey, resolveApiKey } from './api-keys.js';
import { attachQuotaHeaders, consumeQuota, sendQuotaExceeded } from './quota.js';
import { httpError, sendError } from './http.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) throw httpError(400, 'invalid_email');
  return email;
}

export function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8 || Buffer.byteLength(value, 'utf8') > 72) {
    throw httpError(400, 'invalid_password');
  }
  return value;
}

export function validateDisplayName(value) {
  if (value === undefined || value === null || value === '') return null;
  const name = typeof value === 'string' ? value.trim() : '';
  if (name.length < 1 || name.length > 80) throw httpError(400, 'invalid_display_name');
  return name;
}

// Returns the verified caller, or null after sending 401.
// API keys are accepted only when allowApiKey is true. Session cookies are always accepted.
export async function authenticate(req, res, { allowApiKey = false } = {}) {
  if (allowApiKey) {
    const rawKey = readBearerKey(req);
    if (rawKey) {
      const key = await resolveApiKey(rawKey);
      if (!key) {
        sendError(res, 401, 'invalid_api_key', 'API key tidak valid atau sudah dicabut.');
        return null;
      }
      return { userId: key.user_id, apiKeyId: key.id, source: 'api_key' };
    }
  }
  const user = await requireUser(req, res);
  if (!user) return null;
  return { userId: user.id, apiKeyId: null, source: 'session' };
}

// Counts one metered request for the caller. Returns the quota result, or null after sending a response.
export async function meter(res, caller, endpoint) {
  let quota;
  try {
    quota = await consumeQuota({
      userId: caller.userId,
      apiKeyId: caller.apiKeyId,
      source: caller.source,
      endpoint,
    });
  } catch (error) {
    if (error?.code === '42501') {
      sendError(res, 403, 'forbidden_api_key', 'API key tidak terkait dengan akun ini.');
      return null;
    }
    throw error;
  }
  if (!quota?.allowed) {
    sendQuotaExceeded(res, quota ?? {});
    return null;
  }
  attachQuotaHeaders(res, quota);
  return quota;
}

// Profile, current plan, and the active paid subscription. All reads are filtered by the verified user id.
export async function loadAccount(userId) {
  const admin = getAdminClient();
  const nowIso = new Date().toISOString();

  const [profileResult, planCodeResult, subscriptionResult] = await Promise.all([
    admin.from('pu_profiles').select('display_name, avatar_url').eq('user_id', userId).maybeSingle(),
    admin.rpc('pu_effective_plan', { p_user_id: userId }),
    admin
      .from('pu_subscriptions')
      .select('plan_code, starts_at, ends_at')
      .eq('user_id', userId)
      .gt('ends_at', nowIso)
      .order('ends_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  for (const result of [profileResult, planCodeResult, subscriptionResult]) {
    if (result.error) throw result.error;
  }

  const { data: plan, error: planError } = await admin
    .from('pu_plans')
    .select('code, name, price_idr, request_limit_24h, api_keys_allowed, max_active_keys')
    .eq('code', planCodeResult.data)
    .single();
  if (planError) throw planError;

  return {
    profile: profileResult.data ?? { display_name: null, avatar_url: null },
    plan,
    subscription: subscriptionResult.data ?? null,
  };
}
