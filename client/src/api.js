export const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const getToken = () => localStorage.getItem('token');

// "Human pass" from the human check (Cloudflare Turnstile). Valid for 24 hours.
const PASS_KEY = 'humanPass';
export const getPass = () => {
  try { return localStorage.getItem(PASS_KEY); } catch { return null; }
};
export const setPass = (p) => {
  try { p ? localStorage.setItem(PASS_KEY, p) : localStorage.removeItem(PASS_KEY); } catch { /* storage unavailable */ }
};
// True if a pass is saved and still has at least a minute left.
export const hasValidPass = () => {
  const p = getPass();
  if (!p) return false;
  try {
    const payload = JSON.parse(atob(p.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.exp * 1000 > Date.now() + 60000;
  } catch {
    return false;
  }
};
export const setToken = (t) => (t ? localStorage.setItem('token', t) : localStorage.removeItem('token'));

// JSON body, or pass a FormData as `body` for file uploads
export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const pass = getPass();
  if (pass) headers['X-Human-Pass'] = pass;
  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${API}/api${path}`, {
    method,
    headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Something went wrong');
    err.code = data.code;
    // The server wants a human check first: open it right away.
    if (data.code === 'captcha_required') {
      setPass(null);
      window.dispatchEvent(new Event('omnishelf:captcha'));
    }
    throw err;
  }
  return data;
}

// Files are either on this server (relative path) or in cloud storage (full https URL).
export const fileUrl = (p) => (!p ? '' : /^https?:/.test(p) ? p : `${API}${p}`);

// Link that makes the browser save the file instead of opening it.
export const downloadUrl = (p) => {
  const u = fileUrl(p);
  return /^https?:\/\/[^/]+\.supabase\.co/.test(u) ? `${u}${u.includes('?') ? '&' : '?'}download=` : u;
};
