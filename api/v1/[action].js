/* /api/v1/:action -> me (GET), usage (GET). One Vercel function for both routes.
   Route logic lives in lib/routes/v1-routes.js. */
import { me, usage } from '../../lib/routes/v1-routes.js';
import { sendError } from '../../lib/http.js';

const ROUTES = { me, usage };

export default async function handler(req, res) {
  const action = typeof req.query?.action === 'string' ? req.query.action : '';
  if (!Object.prototype.hasOwnProperty.call(ROUTES, action)) {
    return sendError(res, 404, 'not_found', 'Endpoint tidak ditemukan.');
  }
  return ROUTES[action](req, res);
}
