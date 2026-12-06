import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter, createSupportHandler, readSupportConfig, validateChatPayload } from '../lib/support/core.js';
import { buildSystemInstruction } from '../lib/support/system-prompt.js';
import { KNOWLEDGE_BASE } from '../lib/support/knowledge-base.js';

const FAKE_SECRET = 'TEST-ONLY-NOT-A-REAL-KEY-12345';

function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

function mockReq(body = { message: 'Halo' }, extra = {}) {
  return { method: 'POST', headers: {}, socket: { remoteAddress: '203.0.113.7' }, body, ...extra };
}

const echo = async ({ message }) => `Balasan untuk: ${message}`;

test('pesan dibersihkan dari karakter kontrol dan spasi berlebih', () => {
  const result = validateChatPayload({ message: '  Halo\u0007 bot  ' });
  assert.equal(result.ok, true);
  assert.equal(result.message, 'Halo bot');
});

test('pesan kosong dan pesan terlalu panjang ditolak', () => {
  assert.equal(validateChatPayload({ message: '   ' }).ok, false);
  assert.equal(validateChatPayload({ message: 'a'.repeat(1001) }).code, 'message_too_long');
});

test('role riwayat yang tidak dikenal ditolak', () => {
  const result = validateChatPayload({ message: 'Halo', history: [{ role: 'system', text: 'x' }] });
  assert.equal(result.ok, false);
});

test('rate limiter memblokir setelah batas dan reset setelah jendela waktu', () => {
  const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
  assert.equal(limiter.take('a', 0).allowed, true);
  assert.equal(limiter.take('a', 10).allowed, true);
  const blocked = limiter.take('a', 20);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfter >= 1);
  assert.equal(limiter.take('a', 1500).allowed, true);
});

test('metode selain POST ditolak dengan 405', async () => {
  const handler = createSupportHandler({ generate: echo });
  const res = mockRes();
  await handler(mockReq(undefined, { method: 'GET' }), res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, 'POST');
});

test('balasan generator dikembalikan apa adanya', async () => {
  const handler = createSupportHandler({ generate: echo });
  const res = mockRes();
  await handler(mockReq({ message: 'Halo' }), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { reply: 'Balasan untuk: Halo' });
});

test('JSON rusak dan pesan kosong ditolak dengan 400', async () => {
  const handler = createSupportHandler({ generate: echo });
  const broken = mockRes();
  await handler(mockReq('{rusak'), broken);
  assert.equal(broken.statusCode, 400);
  const empty = mockRes();
  await handler(mockReq({ message: '' }), empty);
  assert.equal(empty.statusCode, 400);
});

test('permintaan melewati batas mendapat 429 dan Retry-After', async () => {
  const handler = createSupportHandler({ generate: echo, limitPerMinute: 1 });
  await handler(mockReq(), mockRes());
  const res = mockRes();
  await handler(mockReq(), res);
  assert.equal(res.statusCode, 429);
  assert.ok(res.headers['retry-after']);
});

test('konfigurasi belum lengkap menghasilkan 503 tanpa detail internal', async () => {
  const handler = createSupportHandler({
    generate: async () => { throw Object.assign(new Error('x'), { code: 'not_configured' }); },
  });
  const res = mockRes();
  await handler(mockReq(), res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.error, 'not_configured');
  assert.ok(!JSON.stringify(res.body).includes('GEMINI'));
});

test('error upstream ditangani dengan 502 dan timeout dengan 504', async () => {
  const failing = createSupportHandler({ generate: async () => { throw new Error('boom'); } });
  const r1 = mockRes();
  await failing(mockReq(), r1);
  assert.equal(r1.statusCode, 502);

  const slow = createSupportHandler({ generate: () => new Promise(() => {}), timeoutMs: 20 });
  const r2 = mockRes();
  await slow(mockReq(), r2);
  assert.equal(r2.statusCode, 504);
});

test('konfigurasi default aman dan API key tidak masuk ke system prompt', () => {
  const defaults = readSupportConfig({});
  assert.equal(defaults.apiKey, '');
  assert.equal(defaults.enabled, true);
  assert.equal(defaults.rateLimitPerMinute, 10);

  const configured = readSupportConfig({ GEMINI_API_KEY: FAKE_SECRET, GEMINI_MODEL: 'model-uji' });
  assert.equal(configured.apiKey, FAKE_SECRET);
  const instruction = buildSystemInstruction();
  assert.ok(!instruction.includes(FAKE_SECRET));
  for (const item of KNOWLEDGE_BASE) {
    assert.ok(instruction.includes(`[${item.topic}]`), `topik ${item.topic} harus ada di system prompt`);
  }
});
