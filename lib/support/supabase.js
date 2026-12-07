/* Supabase clients for server-side code only.
   SUPABASE_SERVICE_ROLE_KEY bypasses RLS. Never import this file in browser code. */
import { createClient } from '@supabase/supabase-js';

const NO_SESSION_STORAGE = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

function readEnv(name, fallbacks = []) {
  for (const candidate of [name, ...fallbacks]) {
    const value = (process.env[candidate] || '').trim();
    if (value) return value;
  }
  const error = new Error(`Missing environment variable: ${name}`);
  error.code = 'config_missing';
  throw error;
}

let adminClient = null;

// Data access (tables and RPC). Uses the service role, so every query must already be authorized by the caller.
export function getAdminClient() {
  if (!adminClient) {
    adminClient = createClient(readEnv('SUPABASE_URL'), readEnv('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: NO_SESSION_STORAGE,
    });
  }
  return adminClient;
}

// Auth calls (sign up, sign in, token checks). A new client per call, so no session is shared between requests.
export function createAuthClient() {
  return createClient(readEnv('SUPABASE_URL'), readEnv('SUPABASE_PUBLISHABLE_KEY', ['SUPABASE_ANON_KEY']), {
    auth: NO_SESSION_STORAGE,
  });
}
