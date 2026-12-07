/* /api/auth/:action -> register (POST), login (POST), logout (POST), me (GET), confirm (GET).
   One Vercel function for all five routes, so the project stays within the Hobby plan limit.
   Route logic lives in lib/routes/auth-routes.js. */
import { confirm, login, logout, me, register } from '../../lib/routes/auth-routes.js';
import { sendError } from '../../lib/http.js';

const ROUTES = { register, login, logout, me, confirm };

export default async function handler(req, res) {
  const action = typeof req.query?.action === 'string' ? req.query.action : '';
  if (!Object.prototype.hasOwnProperty.call(ROUTES, action)) {
    return sendError(res, 404, 'not_found', 'Endpoint tidak ditemukan.');
  }
  return ROUTES[action](req, res);
}
