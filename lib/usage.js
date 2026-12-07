/* Usage read model for the dashboard and /api/v1 responses. Read-only.
   The 24-hour window follows the same rule as pu_consume_request: created_at > now() - 24 hours. */
import { getAdminClient } from './supabase.js';

const DAY_MS = 24 * 60 * 60 * 1000;

async function loadPlan(userId) {
  const admin = getAdminClient();
  const { data: planCode, error: codeError } = await admin.rpc('pu_effective_plan', { p_user_id: userId });
  if (codeError) throw codeError;

  const { data: plan, error: planError } = await admin
    .from('pu_plans')
    .select('code, name, request_limit_24h')
    .eq('code', planCode)
    .single();
  if (planError) throw planError;
  return plan;
}

async function countEvents(userId, fromIso, toIso = null) {
  let query = getAdminClient()
    .from('pu_usage_events')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gt('created_at', fromIso);
  if (toIso) query = query.lte('created_at', toIso);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

export async function getUsageSummary(userId) {
  const now = Date.now();
  const windowStart = new Date(now - DAY_MS).toISOString();
  const admin = getAdminClient();

  const [plan, used, oldest] = await Promise.all([
    loadPlan(userId),
    countEvents(userId, windowStart),
    admin
      .from('pu_usage_events')
      .select('created_at')
      .eq('user_id', userId)
      .gt('created_at', windowStart)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);
  if (oldest.error) throw oldest.error;

  const limit = plan.request_limit_24h; // null means unlimited
  const resetAt = oldest.data
    ? new Date(Date.parse(oldest.data.created_at) + DAY_MS).toISOString()
    : null;

  // Seven rolling 24-hour buckets, oldest first.
  const buckets = await Promise.all(
    Array.from({ length: 7 }, (_, index) => {
      const to = new Date(now - index * DAY_MS).toISOString();
      const from = new Date(now - (index + 1) * DAY_MS).toISOString();
      return countEvents(userId, from, to).then((count) => ({ from, to, count }));
    })
  );

  const { data: recent, error: recentError } = await admin
    .from('pu_usage_events')
    .select('endpoint, source, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (recentError) throw recentError;

  return {
    plan: { code: plan.code, name: plan.name, request_limit_24h: limit },
    quota: {
      limit,
      used,
      remaining: limit === null ? null : Math.max(0, limit - used),
      reset_at: resetAt,
    },
    daily: buckets.reverse(),
    recent: recent ?? [],
  };
}
