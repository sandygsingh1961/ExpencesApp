// The app calls the .NET API on its own origin (`/api/...`). In development Vite proxies it to VITE_API_URL
// (see vite.config.js); in production serve the app and the API behind one HTTPS reverse proxy.
// Login is a cookie the API sets as HttpOnly + Secure + SameSite=Strict, so JavaScript never sees a token.

// Never send credentials over plain http outside local development.
// Set VITE_ALLOW_HTTP=true at build time to allow plain http (testing only; passwords and OTP codes then travel unencrypted).
const allowHttp = import.meta.env.VITE_ALLOW_HTTP === 'true';
const insecure = !allowHttp && import.meta.env.PROD && location.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname);


export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status; // 0 = the server could not be reached
  }
}

// ASP.NET Core returns ProblemDetails ({ title, detail, errors }); pick the most useful message.
const messageOf = (problem, fallback) =>
  (problem?.errors && Object.values(problem.errors).flat()[0]) || problem?.detail || problem?.title || problem?.message || fallback;

export async function request(path, { method = 'GET', body } = {}) {
  if (insecure) throw new ApiError(0, 'This app must be opened over HTTPS to reach the server.');
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin', // sends the HttpOnly login cookie
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest', // the API rejects writes without it (CSRF defence in depth)
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw Object.assign(new ApiError(0, 'Cannot reach the server. Please check your connection.'), { offline: true });
  }

  // Session expired or missing: AuthProvider listens for this and logs the user out.
  // (Not for the login calls themselves, where 401 just means a wrong OTP.)
  if (response.status === 401 && !path.startsWith('/api/auth/')) window.dispatchEvent(new Event('auth:unauthorized'));

  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new ApiError(response.status, messageOf(problem, response.statusText || 'Request failed'));
  }
  return response.status === 204 ? null : response.json();
}
