/* GET /api/auth/me
   The verified caller, profile, current plan, and active paid subscription. Does not consume quota. */
import { requireUser } from '../../lib/auth.js';
import { loadAccount } from '../../lib/account.js';
import { requireMethod, sendJson, sendUnexpected } from '../../lib/http.js';

export default async function handler(req, res) {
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
