/* DELETE /api/keys/:id -> revokes one key owned by the caller. Session only. Trusted origin required.
   A key that belongs to another account returns 404, so existence is never revealed. */
import { requireUser } from '../../lib/auth.js';
import { revokeApiKey } from '../../lib/api-keys.js';
import { requireMethod, requireTrustedOrigin, sendError, sendJson, sendUnexpected } from '../../lib/http.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['DELETE'])) return;
  if (!requireTrustedOrigin(req, res)) return;

  try {
    const user = await requireUser(req, res);
    if (!user) return;

    const keyId = String(req.query?.id ?? '');
    if (!UUID_PATTERN.test(keyId)) {
      return sendError(res, 404, 'not_found', 'API key tidak ditemukan.');
    }

    const revoked = await revokeApiKey(user.id, keyId);
    if (!revoked) {
      return sendError(res, 404, 'not_found', 'API key tidak ditemukan atau sudah dicabut.');
    }
    return sendJson(res, 200, { ok: true, id: keyId, status: 'revoked' });
  } catch (error) {
    return sendUnexpected(res, 'keys/revoke', error);
  }
}
