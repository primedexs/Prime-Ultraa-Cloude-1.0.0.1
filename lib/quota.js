/* Account quota. Every metered request is counted per user through pu_consume_request (service role only). */
import { getAdminClient } from './supabase.js';
import { sendError } from './http.js';

export async function consumeQuota({ userId, apiKeyId = null, source, endpoint }) {
  const { data, error } = await getAdminClient().rpc('pu_consume_request', {
    p_user_id: userId,
    p_api_key_id: apiKeyId,
    p_source: source,
    p_endpoint: endpoint,
  });
  if (error) throw error;
  return data;
}

export async function getEffectivePlan(userId) {
  const { data, error } = await getAdminClient().rpc('pu_effective_plan', { p_user_id: userId });
  if (error) throw error;
  return data;
}

export function attachQuotaHeaders(res, quota) {
  res.setHeader('X-Quota-Limit', quota.limit === null ? 'unlimited' : String(quota.limit));
  res.setHeader('X-Quota-Remaining', quota.remaining === null ? 'unlimited' : String(quota.remaining));
}

export function sendQuotaExceeded(res, quota) {
  const resetMs = quota.reset_at ? new Date(quota.reset_at).getTime() : Date.now() + 86400000;
  res.setHeader('Retry-After', String(Math.max(1, Math.ceil((resetMs - Date.now()) / 1000))));
  return sendError(res, 429, 'quota_exceeded', 'Kuota 24 jam Anda sudah habis.', {
    plan: quota.plan,
    limit: quota.limit,
    used: quota.used,
    reset_at: quota.reset_at,
  });
}
