/* Prime AI Support core: input validation, rate limiting, Gemini call and HTTP handler.
   The API key is read on the server only. It is never returned in responses or logs. */
import { buildSystemInstruction } from './system-prompt.js';

export const LIMITS = {
  messageChars: 1000,
  historyItems: 12,
  bodyChars: 16000,
  timeoutMs: 20000,
  maxOutputTokens: 700,
};

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function failure(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

export function readSupportConfig(env = {}) {
  const limit = Number.parseInt(env.SUPPORT_RATE_LIMIT_PER_MINUTE || '10', 10);
  return {
    apiKey: (env.GEMINI_API_KEY || '').trim(),
    model: (env.GEMINI_MODEL || '').trim(),
    enabled: env.SUPPORT_ENABLED !== 'false',
    rateLimitPerMinute: Number.isInteger(limit) && limit > 0 ? limit : 10,
  };
}

export function validateChatPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, code: 'invalid_input', message: 'Format permintaan tidak valid.' };
  }
  if (typeof body.message !== 'string') {
    return { ok: false, code: 'invalid_input', message: 'Pesan wajib diisi.' };
  }
  const message = body.message.replace(CONTROL_CHARS, '').trim();
  if (!message) {
    return { ok: false, code: 'invalid_input', message: 'Pesan tidak boleh kosong.' };
  }
  if (message.length > LIMITS.messageChars) {
    return { ok: false, code: 'message_too_long', message: `Pesan maksimal ${LIMITS.messageChars} karakter.` };
  }
  if (body.history !== undefined && !Array.isArray(body.history)) {
    return { ok: false, code: 'invalid_input', message: 'Riwayat percakapan tidak valid.' };
  }
  const history = [];
  for (const item of (body.history ?? []).slice(-LIMITS.historyItems)) {
    if (!item || typeof item !== 'object' || !['user', 'model'].includes(item.role) || typeof item.text !== 'string') {
      return { ok: false, code: 'invalid_input', message: 'Riwayat percakapan tidak valid.' };
    }
    const text = item.text.replace(CONTROL_CHARS, '').trim().slice(0, LIMITS.messageChars);
    if (text) history.push({ role: item.role, text });
  }
  return { ok: true, message, history };
}

// Fixed window limiter kept in memory. Serverless instances do not share this state,
// so production should move the counter to a shared store (for example Supabase).
export function createRateLimiter({ limit, windowMs = 60000 }) {
  const windows = new Map();
  return {
    take(key, now = Date.now()) {
      if (windows.size > 5000) {
        for (const [name, entry] of windows) {
          if (now >= entry.reset) windows.delete(name);
        }
      }
      const entry = windows.get(key);
      if (!entry || now >= entry.reset) {
        windows.set(key, { count: 1, reset: now + windowMs });
        return { allowed: true, retryAfter: 0 };
      }
      if (entry.count >= limit) {
        return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.reset - now) / 1000)) };
      }
      entry.count += 1;
      return { allowed: true, retryAfter: 0 };
    },
  };
}

export function createGeminiGenerator({ apiKey, model }) {
  let clientPromise = null;
  return async function generate({ message, history }) {
    if (!apiKey || !model) throw failure('not_configured');
    if (!clientPromise) {
      clientPromise = import('@google/genai')
        .then(({ GoogleGenAI }) => new GoogleGenAI({ apiKey }))
        .catch(error => {
          clientPromise = null;
          throw error;
        });
    }
    const ai = await clientPromise;
    // Gemini expects the conversation to start with a user turn.
    const first = history.findIndex(turn => turn.role === 'user');
    const turns = [...history.slice(first === -1 ? history.length : first), { role: 'user', text: message }];
    const contents = turns.map(turn => ({ role: turn.role, parts: [{ text: turn.text }] }));

    let response;
    try {
      response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: buildSystemInstruction(),
          temperature: 0.3,
          maxOutputTokens: LIMITS.maxOutputTokens,
        },
      });
    } catch (error) {
      console.error('[prime-support] Gemini request failed:', error?.status ?? 'unknown');
      throw failure('upstream_error');
    }
    const text = typeof response?.text === 'string' ? response.text.trim() : '';
    if (!text) throw failure('upstream_error');
    return text;
  };
}

function parseJson(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    throw failure('invalid_json');
  }
}

async function readBody(req) {
  if (req.body !== undefined) {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    if (raw.length > LIMITS.bodyChars) throw failure('payload_too_large');
    return typeof req.body === 'string' ? parseJson(req.body) : req.body;
  }
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > LIMITS.bodyChars) throw failure('payload_too_large');
  }
  return parseJson(raw);
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(failure('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function clientKey(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  const first = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '';
  return first || req.socket?.remoteAddress || 'unknown';
}

export function createSupportHandler({ generate, enabled = true, limitPerMinute = 10, timeoutMs = LIMITS.timeoutMs }) {
  const limiter = createRateLimiter({ limit: limitPerMinute });

  return async function supportChat(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return res.status(405).json({ error: 'method_not_allowed', message: 'Gunakan metode POST.' });
    }
    if (!enabled) {
      return res.status(503).json({ error: 'disabled', message: 'Prime AI Support sedang nonaktif.' });
    }

    const quota = limiter.take(clientKey(req));
    if (!quota.allowed) {
      res.setHeader('Retry-After', String(quota.retryAfter));
      return res.status(429).json({ error: 'rate_limited', message: 'Terlalu banyak permintaan. Coba lagi sebentar.' });
    }

    let body;
    try {
      body = await readBody(req);
    } catch (error) {
      if (error?.code === 'payload_too_large') {
        return res.status(413).json({ error: 'payload_too_large', message: 'Pesan terlalu besar.' });
      }
      return res.status(400).json({ error: 'invalid_json', message: 'Format permintaan tidak valid.' });
    }

    const checked = validateChatPayload(body);
    if (!checked.ok) {
      return res.status(400).json({ error: checked.code, message: checked.message });
    }

    try {
      const reply = await withTimeout(generate({ message: checked.message, history: checked.history }), timeoutMs);
      return res.status(200).json({ reply });
    } catch (error) {
      const code = error?.code;
      if (code === 'not_configured') {
        return res.status(503).json({ error: 'not_configured', message: 'Prime AI Support belum dikonfigurasi. Hubungi admin.' });
      }
      if (code === 'timeout') {
        return res.status(504).json({ error: 'timeout', message: 'Permintaan terlalu lama. Silakan coba lagi.' });
      }
      return res.status(502).json({ error: 'upstream_error', message: 'Layanan AI sedang sibuk. Silakan coba lagi.' });
    }
  };
}
