/* GET  /api/keys -> the account's keys (no hashes), plan limits, and active count. Session only.
   POST /api/keys -> creates a key. The raw key is returned only in this response. Session only.
   The plan decides whether keys are allowed and how many can be active at once. */
import { requireUser } from '../../lib/auth.js';
import { createApiKey, listApiKeys } from '../../lib/api-keys.js';
import { loadAccount } from '../../lib/account.js';
import {
  readJsonBody,
  requireMethod,
  requireTrustedOrigin,
  sendError,
  sendHttpError,
  sendJson,
  sendUnexpected,
} from '../../lib/http.js';

const KEY_NAME_MAX = 60;

function cleanKeyName(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

export default async function handler(req, res) {
  if (!requireMethod(req, res, ['GET', 'POST'])) return;

  try {
    if (req.method === 'POST' && !requireTrustedOrigin(req, res)) return;

    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const [rows, account] = await Promise.all([listApiKeys(user.id), loadAccount(user.id)]);
      const keys = rows.map((row) => ({
        id: row.id,
        name: row.name,
        key_prefix: row.key_prefix,
        created_at: row.created_at,
        last_used_at: row.last_used_at,
        status: row.revoked_at ? 'revoked' : 'active',
      }));
      return sendJson(res, 200, {
        keys,
        plan: account.plan,
        api_keys_allowed: account.plan.api_keys_allowed,
        active_count: keys.filter((key) => key.status === 'active').length,
        limit: account.plan.max_active_keys,
      });
    }

    const body = await readJsonBody(req);
    const name = cleanKeyName(body.name);
    if (name.length < 1 || name.length > KEY_NAME_MAX) {
      return sendError(res, 400, 'invalid_key_name', `Nama API key harus 1 sampai ${KEY_NAME_MAX} karakter.`);
    }

    const result = await createApiKey(user.id, name);
    if (!result.ok) {
      if (result.error === 'plan_not_allowed') {
        return sendError(
          res,
          403,
          'plan_not_allowed',
          'Paket Free tidak dapat membuat API key. Pilih paket berbayar terlebih dahulu.',
          { plan: result.plan }
        );
      }
      if (result.error === 'key_limit_reached') {
        return sendError(
          res,
          409,
          'key_limit_reached',
          'Batas API key aktif untuk paket Anda sudah tercapai.',
          { plan: result.plan, limit: result.limit }
        );
      }
      return sendError(res, 400, 'key_creation_failed', 'API key belum dapat dibuat. Coba lagi.');
    }

    // The raw key is shown once. It is never logged and never stored in the browser.
    return sendJson(res, 201, {
      key: { id: result.id, name: result.name, key_prefix: result.keyPrefix, status: 'active' },
      raw_key: result.rawKey,
      plan: result.plan,
    });
  } catch (error) {
    if (error?.status && error?.code) return sendHttpError(res, error);
    return sendUnexpected(res, 'keys', error);
  }
}
