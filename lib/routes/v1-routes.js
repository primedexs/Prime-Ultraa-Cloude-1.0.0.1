/* /api/v1 route handlers: me and usage. Both are metered: one request per call.
   Served through api/v1/[action].js. */
import { authenticate, meter } from '../account.js';
import { getUsageSummary } from '../usage.js';
import { requireMethod, sendHttpError, sendJson, sendUnexpected } from '../http.js';

export async function me(req, res) {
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

export async function usage(req, res) {
  if (!requireMethod(req, res, ['GET'])) return;

  try {
    const caller = await authenticate(req, res, { allowApiKey: true });
    if (!caller) return;

    const quota = await meter(res, caller, '/api/v1/usage');
    if (!quota) return;

    const summary = await getUsageSummary(caller.userId);
    return sendJson(res, 200, summary);
  } catch (error) {
    if (error?.status && error?.code) return sendHttpError(res, error);
    return sendUnexpected(res, 'v1/usage', error);
  }
}
