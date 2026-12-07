/* GET   /api/profile -> account, profile, plan, and active subscription. Session only. Does not consume quota.
   PATCH /api/profile -> updates display_name only. Session only. Trusted origin required.
   Email and password changes are not part of this endpoint. */
import { getAdminClient } from '../lib/supabase.js';
import { requireUser } from '../lib/auth.js';
import { loadAccount, validateDisplayName } from '../lib/account.js';
import {
  readJsonBody,
  requireMethod,
  requireTrustedOrigin,
  sendError,
  sendHttpError,
  sendJson,
  sendUnexpected,
} from '../lib/http.js';

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['GET', 'PATCH'])) return;

  try {
    if (req.method === 'PATCH' && !requireTrustedOrigin(req, res)) return;

    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'PATCH') {
      const body = await readJsonBody(req);
      if (!Object.prototype.hasOwnProperty.call(body, 'display_name')) {
        return sendError(res, 400, 'invalid_display_name', 'Nama tampilan harus 1 sampai 80 karakter.');
      }
      const displayName = validateDisplayName(body.display_name);

      const { error } = await getAdminClient()
        .from('pu_profiles')
        .upsert(
          { user_id: user.id, display_name: displayName, updated_at: new Date().toISOString() },
          { onConflict: 'user_id' }
        );
      if (error) throw error;
    }

    const account = await loadAccount(user.id);
    return sendJson(res, 200, {
      user: { id: user.id, email: user.email ?? null },
      profile: account.profile,
      plan: account.plan,
      subscription: account.subscription,
    });
  } catch (error) {
    if (error?.status && error?.code) return sendHttpError(res, error);
    return sendUnexpected(res, 'profile', error);
  }
}
