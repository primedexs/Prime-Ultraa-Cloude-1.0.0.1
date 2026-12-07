
/* Server-side Supabase connectivity diagnostic. */

const SUPABASE_URL = (process.env.SUPABASE_URL || '')
  .trim()
  .replace(/\/$/, '');

const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({
      ok: false,
      error: 'method_not_allowed'
    });
  }

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(503).json({
      ok: false,
      error: 'supabase_not_configured'
    });
  }

  let parsed;

  try {
    parsed = new URL(SUPABASE_URL);
  } catch {
    return res.status(503).json({
      ok: false,
      error: 'invalid_supabase_url'
    });
  }

  if (
    parsed.protocol !== 'https:' ||
    !parsed.hostname.endsWith('.supabase.co')
  ) {
    return res.status(503).json({
      ok: false,
      error: 'invalid_supabase_url'
    });
  }

  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/plans?select=*&limit=1`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(8000)
      }
    );

    if (!response.ok) {
      let upstream = {};

      try {
        const body = await response.json();

        upstream = {
          code: typeof body.code === 'string'
            ? body.code.slice(0, 80)
            : undefined,

          message: typeof body.message === 'string'
            ? body.message.slice(0, 240)
            : undefined,

          hint: typeof body.hint === 'string'
            ? body.hint.slice(0, 240)
            : undefined
        };
      } catch {
        // Ignore non-JSON upstream responses.
      }

      return res.status(502).json({
        ok: false,
        error: 'supabase_request_failed',
        upstream_status: response.status,
        upstream_error: upstream
      });
    }

    return res.status(200).json({
      ok: true,
      service: 'supabase',
      database: 'reachable',
      table: 'plans'
    });

  } catch {
    return res.status(502).json({
      ok: false,
      error: 'supabase_unreachable'
    });
  }
}
