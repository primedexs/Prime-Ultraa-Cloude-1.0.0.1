/* API keys: generated on the server, shown once, stored only as an HMAC-SHA256 hash. */
import { createHmac, randomBytes } from 'node:crypto';
import { getAdminClient } from './supabase.js';

const KEY_PREFIX = 'pu_live_';

function hashSecret() {
  const secret = (process.env.API_KEY_HASH_SECRET || '').trim();
  if (secret.length < 32) {
    const error = new Error('API_KEY_HASH_SECRET is missing or too short');
    error.code = 'config_missing';
    throw error;
  }
  return secret;
}

export function hashApiKey(rawKey) {
  return createHmac('sha256', hashSecret()).update(rawKey, 'utf8').digest('hex');
}

export function readBearerKey(req) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers?.authorization || '');
  return match ? match[1] : null;
}

// Creates a key for an account. The raw key is returned only here and is never stored.
export async function createApiKey(userId, name) {
  const rawKey = KEY_PREFIX + randomBytes(32).toString('base64url');
  const keyPrefix = rawKey.slice(0, 12);
  const { data, error } = await getAdminClient().rpc('pu_create_api_key', {
    p_user_id: userId,
    p_name: name,
    p_key_prefix: keyPrefix,
    p_key_hash: hashApiKey(rawKey),
    p_hash_version: 1,
  });
  if (error) throw error;
  if (!data?.ok) return { ok: false, ...data };
  return { ok: true, id: data.id, plan: data.plan, name, keyPrefix, rawKey };
}

export async function revokeApiKey(userId, keyId) {
  const { data, error } = await getAdminClient().rpc('pu_revoke_api_key', {
    p_user_id: userId,
    p_key_id: keyId,
  });
  if (error) throw error;
  return data === true;
}

// Never selects key_hash. Only the owner's keys are returned.
export async function listApiKeys(userId) {
  const { data, error } = await getAdminClient()
    .from('pu_api_keys')
    .select('id, name, key_prefix, created_at, last_used_at, revoked_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

// Maps a raw key from the Authorization header to its owner. Returns null if unknown or revoked.
export async function resolveApiKey(rawKey) {
  if (!rawKey || !rawKey.startsWith(KEY_PREFIX)) return null;
  const admin = getAdminClient();
  const { data, error } = await admin
    .from('pu_api_keys')
    .select('id, user_id')
    .eq('key_hash', hashApiKey(rawKey))
    .is('revoked_at', null)
    .maybeSingle();
  if (error) throw error;
  if (data) {
    // Best effort. A failed timestamp update must not block the request.
    admin
      .from('pu_api_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', data.id)
      .then(() => {}, () => {});
  }
  return data;
}
