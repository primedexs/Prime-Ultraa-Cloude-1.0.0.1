/* GET /api/plans
   Public plan catalogue from pu_plans. Read-only. Contains no account data. */
import { getAdminClient } from '../lib/supabase.js';
import { requireMethod, sendJson, sendUnexpected } from '../lib/http.js';

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['GET'])) return;
  try {
    const { data, error } = await getAdminClient()
      .from('pu_plans')
      .select('code, name, price_idr, request_limit_24h, api_keys_allowed, max_active_keys')
      .order('price_idr', { ascending: true });
    if (error) throw error;
    return sendJson(res, 200, { plans: data ?? [] });
  } catch (error) {
    return sendUnexpected(res, 'plans', error);
  }
}
