/* Shared HTTP helpers for Vercel Serverless Functions.
   Cookie-based mutations require an Origin that matches APP_ORIGIN. Missing or foreign Origins are rejected. */
const MAX_BODY_CHARS = 16000;

const MESSAGES = {
  payload_too_large: 'Permintaan terlalu besar.',
  invalid_json: 'Format JSON tidak valid.',
  unsupported_media_type: 'Gunakan Content-Type application/json.',
  invalid_email: 'Format email tidak valid.',
  invalid_password: 'Password harus 8 sampai 72 karakter.',
  invalid_display_name: 'Nama tampilan harus 1 sampai 80 karakter.',
};

export function httpError(status, code) {
  const error = new Error(code);
  error.status = status;
  error.code = code;
  return error;
}

export function sendJson(res, status, body) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(status).json(body);
}

export function sendError(res, status, code, message, extra = {}) {
  return sendJson(res, status, { error: code, message, ...extra });
}

export function sendHttpError(res, error) {
  return sendError(res, error.status, error.code, MESSAGES[error.code] ?? 'Permintaan tidak valid.');
}

// Logs only the error code. Never logs request bodies, tokens, or keys.
export function sendUnexpected(res, scope, error) {
  console.error(`[${scope}]`, error?.code ?? error?.name ?? 'unknown');
  return sendError(res, 500, 'internal_error', 'Terjadi kesalahan di server. Silakan coba lagi.');
}

export function requireMethod(req, res, allowed) {
  if (allowed.includes(req.method)) return true;
  res.setHeader('Allow', allowed.join(', '));
  sendError(res, 405, 'method_not_allowed', `Gunakan metode ${allowed.join(', ')}.`);
  return false;
}

function normalizeOrigin(value) {
  return String(value || '').trim().replace(/\/+$/, '').toLowerCase();
}

// Session-cookie mutations are CSRF-sensitive. A missing or different Origin is rejected (fail closed).
export function requireTrustedOrigin(req, res) {
  const expected = normalizeOrigin(process.env.APP_ORIGIN);
  if (!expected) {
    sendError(res, 503, 'config_missing', 'Konfigurasi APP_ORIGIN belum diisi.');
    return false;
  }
  const origin = normalizeOrigin(req.headers?.origin);
  if (!origin) {
    sendError(res, 403, 'origin_required', 'Permintaan ini wajib menyertakan header Origin.');
    return false;
  }
  if (origin !== expected) {
    sendError(res, 403, 'forbidden_origin', 'Permintaan tidak diizinkan dari origin ini.');
    return false;
  }
  return true;
}

// Used only as a rate-limit key. It is never used as an identity.
export function clientIp(req) {
  const forwarded = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

export function redirect(res, location) {
  res.statusCode = 303;
  res.setHeader('Location', location);
  res.setHeader('Cache-Control', 'private, no-store');
  res.end();
}

function asObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw httpError(400, 'invalid_json');
  return value;
}

function parseJson(raw) {
  if (raw.length > MAX_BODY_CHARS) throw httpError(413, 'payload_too_large');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw httpError(400, 'invalid_json');
  }
  return asObject(parsed);
}

export async function readJsonBody(req) {
  const type = String(req.headers?.['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw httpError(415, 'unsupported_media_type');

  if (req.body !== undefined) {
    if (typeof req.body === 'string') return parseJson(req.body);
    if (JSON.stringify(req.body).length > MAX_BODY_CHARS) throw httpError(413, 'payload_too_large');
    return asObject(req.body);
  }

  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY_CHARS) throw httpError(413, 'payload_too_large');
  }
  return raw ? parseJson(raw) : {};
}

export function parseCookies(req) {
  const cookies = {};
  for (const part of (req.headers?.cookie || '').split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      cookies[name] = '';
    }
  }
  return cookies;
}

export function appendSetCookie(res, cookie) {
  const existing = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', [...(existing ? [].concat(existing) : []), cookie]);
}

// __Host- cookies must be Secure, use Path=/, and have no Domain. HttpOnly keeps tokens away from JavaScript.
export function buildCookie(name, value, maxAgeSeconds) {
  const attributes = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax'];
  if (typeof maxAgeSeconds === 'number') attributes.push(`Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`);
  return attributes.join('; ');
}

export function clearCookie(name) {
  return `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
