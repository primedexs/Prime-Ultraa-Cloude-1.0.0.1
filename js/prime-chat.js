/* Vercel Serverless Function: POST /api/support/chat */
import { createGeminiGenerator, createSupportHandler, readSupportConfig } from '../../lib/support/core.js';

const config = readSupportConfig(process.env);

export default createSupportHandler({
  generate: createGeminiGenerator(config),
  enabled: config.enabled,
  limitPerMinute: config.rateLimitPerMinute,
});
