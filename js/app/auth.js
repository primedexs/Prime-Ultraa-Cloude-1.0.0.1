/* Browser session state. The server is the source of truth (GET /api/auth/me).
   Nothing about the session is written to localStorage or sessionStorage. */
import { api, ApiError } from './api.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const encoder = new TextEncoder();
const state = { status: 'unknown', user: null }; // unknown | anonymous | authenticated

export function getAuth() {
  return { status: state.status, user: state.user };
}

function setAuth(status, user = null) {
  state.status = status;
  state.user = user;
  window.dispatchEvent(new CustomEvent('auth:changed', { detail: getAuth() }));
}

// Called on page load. Returns the account, or null when nobody is logged in.
// Network or server errors are thrown and the status stays 'unknown'.
export async function restoreSession() {
  try {
    const data = await api('/api/auth/me');
    setAuth('authenticated', data.user);
    return data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setAuth('anonymous');
      return null;
    }
    throw error;
  }
}

export async function login({ email, password }) {
  const data = await api('/api/auth/login', {
    method: 'POST',
    body: { email: email.trim(), password },
  });
  setAuth('authenticated', data.user);
  return data;
}

// The account is created, but login stays blocked until the email link is clicked.
// The response is the same for new and existing emails, so it reveals nothing about registration.
export function register({ email, password, displayName }) {
  return api('/api/auth/register', {
    method: 'POST',
    body: {
      email: email.trim(),
      password,
      display_name: displayName.trim() || undefined,
    },
  });
}

export async function logout() {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } finally {
    setAuth('anonymous');
  }
}

export function validateLogin({ email, password }) {
  const errors = {};
  if (!isValidEmail(email)) errors.email = 'Masukkan alamat email yang valid.';
  if (!password) errors.password = 'Password wajib diisi.';
  return errors;
}

export function validateRegistration({ email, password, displayName }) {
  const errors = {};
  if (!isValidEmail(email)) errors.email = 'Masukkan alamat email yang valid.';
  const bytes = encoder.encode(password).length;
  if (bytes < 8 || bytes > 72) errors.password = 'Password harus 8 sampai 72 karakter.';
  if (displayName.trim().length > 80) errors.displayName = 'Nama tampilan maksimal 80 karakter.';
  return errors;
}

function isValidEmail(value) {
  const email = value.trim();
  return email.length > 0 && email.length <= 254 && EMAIL_PATTERN.test(email);
}

// A protected endpoint answered 401, so the session is gone.
window.addEventListener('session:expired', () => setAuth('anonymous'));
