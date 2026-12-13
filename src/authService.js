import { request } from './api/http.js';

// Login and registration. The OTP is emailed to the address given at registration.
//   POST /api/auth/otp       { mobile, purpose: 'login' | 'register', email? (register) } -> { sentTo: 'a***@gmail.com' }
//   POST /api/auth/login     { mobile, otp }                                              -> { user }  (+ HttpOnly cookie)
//   POST /api/auth/register  { name, mobile, email, otp }                                 -> { user }  (+ HttpOnly cookie)
//   POST /api/auth/logout                                                                 -> 204 (clears the cookie)
// The token itself is an HttpOnly cookie, never exposed to JavaScript.
const profileOf = ({ user }) => user;

export const authService = {
  sendOtp: async (mobile, { registering, email }) => {
    const res = await request('/api/auth/otp', {
      method: 'POST',
      body: { mobile, purpose: registering ? 'register' : 'login', ...(registering && { email }) },
    });
    return { sentTo: res?.sentTo };
  },
  login: async (mobile, otp) => profileOf(await request('/api/auth/login', { method: 'POST', body: { mobile, otp } })),
  register: async ({ name, mobile, email }, otp) =>
    profileOf(await request('/api/auth/register', { method: 'POST', body: { name, mobile, email, otp } })),
  logout: () => request('/api/auth/logout', { method: 'POST' }).catch(() => {}),
};
