/* GET /api/v1/usage
   Metered: one request per call. Accepts an API key or a session cookie. Returns the same summary as /api/usage. */
import { authenticate, meter } from '../../lib/account.js';
import { getUsageSummary } from '../../lib/usage.js';
import { requireMethod, sendHttpError, sendJson, sendUnexpected } from '../../lib/http.js';

export default async function handler(req, res) {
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
