/* Shared HTTP helpers for Vercel Serverless Functions. */
const MAX_BODY_CHARS = 16000;
const MUTATING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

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

// Returns true if the method is allowed. Otherwise sends 405 and returns false.
export function requireMethod(req, res, allowed) {
  if (allowed.includes(req.method)) return true;
  res.setHeader('Allow', allowed.join(', '));
  sendError(res, 405, 'method_not_allowed', `Gunakan metode ${allowed.join(', ')}.`);
  return false;
}

// Extra CSRF protection for state-changing requests. Cookies are also SameSite=Lax.
export function requireTrustedOrigin(req, res) {
  if (!MUTATING_METHODS.includes(req.method)) return true;
  const expected = (process.env.APP_ORIGIN || '').trim().replace(/\/$/, '');
  const origin = req.headers?.origin;
  if (expected && origin && origin !== expected) {
    sendError(res, 403, 'forbidden_origin', 'Permintaan tidak diizinkan dari origin ini.');
    return false;
  }
  return true;
}

function parseJson(raw) {
  if (raw.length > MAX_BODY_CHARS) throw httpError(413, 'payload_too_large');
  try {
    return JSON.parse(raw);
  } catch {
    throw httpError(400, 'invalid_json');
  }
}

export async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') return parseJson(req.body);
    if (JSON.stringify(req.body).length > MAX_BODY_CHARS) throw httpError(413, 'payload_too_large');
    return req.body ?? {};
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
