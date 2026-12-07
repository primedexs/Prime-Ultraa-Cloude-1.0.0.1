/* GET /api/v1/me
   Metered: one request per call. Accepts an API key (Authorization: Bearer ...) or a session cookie. */
import { authenticate, meter } from '../../lib/account.js';
import { requireMethod, sendHttpError, sendJson, sendUnexpected } from '../../lib/http.js';

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['GET'])) return;

  try {
    const caller = await authenticate(req, res, { allowApiKey: true });
    if (!caller) return;

    const quota = await meter(res, caller, '/api/v1/me');
    if (!quota) return;

    return sendJson(res, 200, {
      user: { id: caller.userId },
      auth: caller.source,
      plan: quota.plan,
      quota: {
        limit: quota.limit,
        used: quota.used,
        remaining: quota.remaining,
        reset_at: quota.reset_at,
      },
    });
  } catch (error) {
    if (error?.status && error?.code) return sendHttpError(res, error);
    return sendUnexpected(res, 'v1/me', error);
  }
}
