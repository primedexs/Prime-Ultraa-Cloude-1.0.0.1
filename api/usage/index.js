/* GET /api/usage -> quota (rolling 24 hours), seven 24-hour buckets, and the 50 most recent requests.
   Session only. Does not consume quota. */
import { requireUser } from '../../lib/auth.js';
import { getUsageSummary } from '../../lib/usage.js';
import { requireMethod, sendHttpError, sendJson, sendUnexpected } from '../../lib/http.js';

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['GET'])) return;

  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const summary = await getUsageSummary(user.id);
    return sendJson(res, 200, summary);
  } catch (error) {
    if (error?.status && error?.code) return sendHttpError(res, error);
    return sendUnexpected(res, 'usage', error);
  }
}
