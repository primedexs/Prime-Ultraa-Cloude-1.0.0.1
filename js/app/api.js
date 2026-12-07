/* Single entry point for every backend call.
   The browser sends session cookies (credentials: 'include'). This module never reads, stores, or logs tokens. */

export const PRIMARY_ORIGIN = 'https://prime-ultraa-cloud.vercel.app';
const DEFAULT_TIMEOUT_MS = 20000;

export class ApiError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const FALLBACK = {
  network_error: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
  timeout: 'Server terlambat merespons. Silakan coba lagi.',
  unauthenticated: 'Sesi Anda telah berakhir. Silakan login kembali.',
  internal_error: 'Terjadi kesalahan di server. Silakan coba lagi.',
  http_error: 'Permintaan belum berhasil. Silakan coba lagi.',
};

// Cookie login only works on the primary origin (cookies are SameSite=Lax and the server checks Origin).
export function isPrimaryOrigin() {
  return location.origin === PRIMARY_ORIGIN;
}

export async function api(path, { method = 'GET', body, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers = { Accept: 'application/json' };
  const init = { method, headers, credentials: 'include', cache: 'no-store', signal: controller.signal };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(path, init);
    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const data = isJson ? await response.json().catch(() => null) : null;

    if (!response.ok) {
      const code = data?.error || (response.status === 401 ? 'unauthenticated' : 'http_error');
      const message = data?.message || FALLBACK[code] || FALLBACK.http_error;
      // A protected endpoint answered 401: the session is gone. Auth endpoints handle 401 themselves.
      if (response.status === 401 && !path.startsWith('/api/auth/')) {
        window.dispatchEvent(new CustomEvent('session:expired'));
      }
      throw new ApiError(response.status, code, message, data ?? {});
    }
    return data ?? {};
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error?.name === 'AbortError') throw new ApiError(0, 'timeout', FALLBACK.timeout);
    throw new ApiError(0, 'network_error', FALLBACK.network_error);
  } finally {
    clearTimeout(timer);
  }
}

export const get = (path, options = {}) => api(path, { ...options, method: 'GET' });
export const post = (path, body, options = {}) => api(path, { ...options, method: 'POST', body });
export const patch = (path, body, options = {}) => api(path, { ...options, method: 'PATCH', body });
export const del = (path, options = {}) => api(path, { ...options, method: 'DELETE' });
