// Optional visitor accounts. Every call fails softly: the museum stays fully
// usable as a guest, including in the offline demo where /api is absent.

export class AccountError extends Error {
  constructor(code, { status, fields = {}, message } = {}) {
    super(message ?? code);
    this.name = 'AccountError';
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

function readCookie(cookies, name) {
  const entry = cookies.split(';').map(part => part.trim()).find(part => part.startsWith(name + '='));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : '';
}

function flattenErrors(body) {
  if (!body || typeof body !== 'object') return {};
  return Object.fromEntries(Object.entries(body).map(([key, value]) =>
    [key, Array.isArray(value) ? value.join(' ') : String(value)]));
}

export function isAccount(value) {
  return value && typeof value === 'object' && 'user' in value
    && (value.user === null || (typeof value.user?.username === 'string' && typeof value.user?.displayName === 'string'))
    && (value.progress === null || (typeof value.progress === 'object' && !Array.isArray(value.progress)));
}

export function createAccountClient({ fetcher, cookies = () => '', timeoutMs = 6000 }) {
  async function call(url, { method = 'GET', body, retried = false } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      const headers = { Accept: 'application/json' };
      if (method !== 'GET') {
        headers['Content-Type'] = 'application/json';
        headers['X-CSRFToken'] = readCookie(cookies(), 'csrftoken');
      }
      response = await fetcher(url, {
        method, headers, credentials: 'same-origin', signal: controller.signal,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new AccountError(controller.signal.aborted ? 'timeout' : 'unavailable');
    } finally {
      clearTimeout(timer);
    }
    if (response.status === 204) return null;
    let data = null;
    try { data = await response.json(); } catch { /* handled below */ }
    if (response.ok) {
      if (!isAccount(data)) throw new AccountError('invalid-response', { status: response.status });
      return data;
    }
    if (response.status === 404 || response.status >= 500) throw new AccountError('unavailable', { status: response.status });
    if (response.status === 429) throw new AccountError('throttled', { status: 429, message: 'Trop de tentatives. Patientez une minute avant de réessayer.' });
    if (response.status === 403 && /csrf/i.test(String(data?.detail))) {
      // Missing or rotated token: fetch a fresh one once, then retry. Only
      // writes carry a token, and the refresh itself never retries.
      if (!retried && method !== 'GET') {
        try { await call('/api/account/', { retried: true }); } catch { /* report the original refusal */ }
        return call(url, { method, body, retried: true });
      }
      throw new AccountError('csrf', { status: 403, message: 'La vérification de sécurité du navigateur a échoué. Rechargez la page, puis réessayez.' });
    }
    if (response.status === 401 || response.status === 403) throw new AccountError('forbidden', { status: response.status, message: 'Votre session a expiré. Reconnectez-vous.' });
    const fields = flattenErrors(data);
    throw new AccountError('rejected', { status: response.status, fields, message: fields.detail ?? fields.non_field_errors });
  }

  return {
    me: () => call('/api/account/'),
    signup: ({ username, password, displayName, progress }) =>
      call('/api/account/signup/', { method: 'POST', body: { username, password, displayName, ...(progress ? { progress } : {}) } }),
    login: ({ username, password }) => call('/api/account/login/', { method: 'POST', body: { username, password } }),
    logout: () => call('/api/account/logout/', { method: 'POST', body: {} }),
    save: progress => call('/api/account/progress/', { method: 'PUT', body: { progress } }),
    remove: password => call('/api/account/delete/', { method: 'POST', body: { password } }),
  };
}

export const accountClient = createAccountClient({
  fetcher: (...args) => fetch(...args),
  cookies: () => document.cookie,
});
