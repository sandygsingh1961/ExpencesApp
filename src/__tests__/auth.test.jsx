import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ sendOtp: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() }));
vi.mock('../authService.js', () => ({ authService: api }));

import { AuthProvider, SESSION_HOURS, useAuth } from '../auth.jsx';
import Login from '../pages/Login.jsx';
import Register from '../pages/Register.jsx';
import OtpStep from '../components/OtpStep.jsx';
import MobileInput, { isValidMobile } from '../components/MobileInput.jsx';
import EmailInput, { isValidEmail } from '../components/EmailInput.jsx';

beforeEach(() => { Object.values(api).forEach((f) => f.mockReset()); api.sendOtp.mockResolvedValue({ sentTo: 's***@gmail.com' }); });

const inPage = (ui) => render(<MemoryRouter><AuthProvider>{ui}</AuthProvider></MemoryRouter>);
const put = (el, value) => fireEvent.change(el, { target: { value } });

describe('isValidMobile / isValidEmail', () => {
  it.each([['9876543210', true], ['6000000000', true], ['5876543210', false], ['0123456789', false], ['98765432', false], ['98765432101', false], ['98765 43210', false], ['abcdefghij', false], ['', false]])('mobile "%s" -> %s', (v, ok) => expect(isValidMobile(v)).toBe(ok));
  it.each([['a@b.com', true], ['sandy.s+x@mail.co.in', true], ['a@b', false], ['@b.com', false], ['a b@c.com', false], ['a@b@c.com', false], ['plain', false], ['', false], [`${'a'.repeat(250)}@b.com`, false]])('email "%s" -> %s', (v, ok) => expect(isValidEmail(v)).toBe(ok));
});

describe('MobileInput and EmailInput', () => {
  it('the mobile box keeps digits only and at most 10', () => {
    const onChange = vi.fn();
    render(<MobileInput value="" onChange={onChange} />);
    const input = screen.getByPlaceholderText(/10-digit/);
    expect(input.maxLength).toBe(10);
    put(input, '98a-76 5');
    expect(onChange).toHaveBeenCalledWith('98765');
  });
  it('the email box trims spaces and has a 254 limit', () => {
    const onChange = vi.fn();
    render(<EmailInput value="" onChange={onChange} />);
    const input = screen.getByPlaceholderText(/Email address/);
    expect(input.maxLength).toBe(254);
    put(input, ' a@b.com ');
    expect(onChange).toHaveBeenCalledWith('a@b.com');
  });
});

describe('Login page', () => {
  it('Send OTP stays disabled until 10 digits are typed', () => {
    inPage(<Login />);
    const button = screen.getByRole('button', { name: 'Send OTP' });
    expect(button.disabled).toBe(true);
    put(screen.getByPlaceholderText(/10-digit/), '987654321');
    expect(button.disabled).toBe(true);
    put(screen.getByPlaceholderText(/10-digit/), '9876543210');
    expect(button.disabled).toBe(false);
  });

  it('a number that does not start with 6-9 shows an error and sends nothing', () => {
    inPage(<Login />);
    put(screen.getByPlaceholderText(/10-digit/), '5876543210');
    fireEvent.submit(document.querySelector('form'));
    expect(screen.getByText('Enter a valid 10-digit mobile number')).toBeTruthy();
    expect(api.sendOtp).not.toHaveBeenCalled();
  });

  it('stays on the mobile screen while the code is being sent, then opens the OTP screen', async () => {
    let finish;
    api.sendOtp.mockReturnValue(new Promise((r) => { finish = r; }));
    inPage(<Login />);
    put(screen.getByPlaceholderText(/10-digit/), '9876543210');
    fireEvent.submit(document.querySelector('form'));
    expect(screen.getByRole('button', { name: 'Sending…' }).disabled).toBe(true);
    expect(screen.queryByPlaceholderText('------')).toBeNull();
    finish({ sentTo: 's***@gmail.com' });
    expect(await screen.findByPlaceholderText('------')).toBeTruthy();
    expect(screen.getByText('s***@gmail.com')).toBeTruthy();
  });

  it.each([
    ['Number not registered. Please sign up first.'],
    ['Please wait 30 seconds before asking for another OTP.'],
    ['Could not send the OTP email. Please try again in a moment.'],
    ['Cannot reach the server. Please check your connection.'],
  ])('on the error "%s" it never opens the OTP screen and shows the reason', async (message) => {
    api.sendOtp.mockRejectedValue(new Error(message));
    inPage(<Login />);
    put(screen.getByPlaceholderText(/10-digit/), '9876543210');
    fireEvent.submit(document.querySelector('form'));
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByPlaceholderText('------')).toBeNull();
    expect(screen.getByPlaceholderText(/10-digit/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send OTP' }).disabled).toBe(false); // can try again
  });

  it('pressing Send OTP twice sends one request', async () => {
    api.sendOtp.mockReturnValue(new Promise(() => {}));
    inPage(<Login />);
    put(screen.getByPlaceholderText(/10-digit/), '9876543210');
    fireEvent.submit(document.querySelector('form'));
    fireEvent.submit(document.querySelector('form'));
    expect(api.sendOtp).toHaveBeenCalledTimes(1);
  });

  it('logs in with the right code and keeps the user but never a token', async () => {
    api.login.mockResolvedValue({ name: 'Sandy', mobile: '9876543210', token: 'SECRET' });
    const Probe = () => { const { user } = useAuth(); return <p>{user ? `in:${user.name}` : 'out'}</p>; };
    inPage(<><Login /><Probe /></>);
    put(screen.getByPlaceholderText(/10-digit/), '9876543210');
    fireEvent.submit(document.querySelector('form'));
    put(await screen.findByPlaceholderText('------'), '123456');
    fireEvent.submit(document.querySelector('form'));
    expect(await screen.findByText('in:Sandy')).toBeTruthy();
    expect(localStorage.getItem('session')).not.toContain('SECRET');
    expect(localStorage.getItem('sessionStartedAt')).toBeTruthy();
  });
});

describe('Register page', () => {
  const fill = ({ name = 'Sandy', mobile = '9876543210', email = 'a@b.com' } = {}) => {
    put(screen.getByPlaceholderText(/name/i), name);
    put(screen.getByPlaceholderText(/10-digit/), mobile);
    put(screen.getByPlaceholderText(/Email address/), email);
    fireEvent.submit(document.querySelector('form'));
  };

  it.each([
    [{ name: 'A' }, 'Please enter your full name'],
    [{ name: '   ' }, 'Please enter your full name'],
    [{ mobile: '1234567890' }, 'Enter a valid 10-digit mobile number'],
    [{ email: 'nope' }, 'Enter a valid email address'],
    [{ email: 'a@b' }, 'Enter a valid email address'],
  ])('refuses %j', (over, message) => {
    inPage(<Register />);
    fill(over);
    expect(screen.getByText(message)).toBeTruthy();
    expect(api.sendOtp).not.toHaveBeenCalled();
  });

  it('sends the OTP to the typed email for a valid form', async () => {
    inPage(<Register />);
    fill();
    await waitFor(() => expect(api.sendOtp).toHaveBeenCalledWith('9876543210', { registering: true, email: 'a@b.com' }));
  });

  it.each([['This number is already registered.'], ['This email is already registered.'], ['Too many OTP requests for this email. Please try again later.']])('on the error "%s" it never opens the OTP screen', async (message) => {
    api.sendOtp.mockRejectedValue(new Error(message));
    inPage(<Register />);
    fill();
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByPlaceholderText('------')).toBeNull();
    expect(screen.getByRole('button', { name: 'Send OTP' }).disabled).toBe(false);
  });

  it('opens the OTP screen only after the code was sent', async () => {
    inPage(<Register />);
    fill();
    expect(await screen.findByPlaceholderText('------')).toBeTruthy();
  });
});

describe('OTP step', () => {
  const step = (props = {}) => render(<OtpStep sentTo="s***@gmail.com" onResend={vi.fn().mockResolvedValue({ sentTo: 'x***@y.com' })} onVerify={vi.fn().mockResolvedValue()} onBack={vi.fn()} {...props} />);

  it('takes digits only, up to 6, and Verify needs all 6', () => {
    step();
    const input = screen.getByPlaceholderText('------');
    expect(input.maxLength).toBe(6);
    put(input, '12a3-45');
    expect(input.value).toBe('12345');
    expect(screen.getByRole('button', { name: 'Verify' }).disabled).toBe(true);
    put(input, '123456');
    expect(screen.getByRole('button', { name: 'Verify' }).disabled).toBe(false);
  });

  it('shows the error for a wrong code and lets the person try again', async () => {
    step({ onVerify: vi.fn().mockRejectedValue(new Error('Incorrect or expired OTP.')) });
    put(screen.getByPlaceholderText('------'), '111111');
    fireEvent.submit(document.querySelector('form'));
    expect(await screen.findByText('Incorrect or expired OTP.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Verify' }).disabled).toBe(false);
  });

  it('Resend is locked for 30 seconds', () => {
    vi.useFakeTimers();
    step();
    const resend = () => screen.getByText(/Resend/);
    expect(resend().disabled).toBe(true);
    expect(resend().textContent).toMatch(/30s/);
    for (let i = 0; i < 30; i++) act(() => { vi.advanceTimersByTime(1000); });
    expect(resend().disabled).toBe(false);
    vi.useRealTimers();
  });

  it('Change number goes back', () => {
    const onBack = vi.fn();
    step({ onBack });
    fireEvent.click(screen.getByText('Change number'));
    expect(onBack).toHaveBeenCalled();
  });
});

describe('Session (automatic log-off after 12 hours)', () => {
  const Probe = () => { const { user, login } = useAuth(); return <><p>{user ? 'in' : 'out'}</p><button onClick={() => login({ name: 'S', mobile: '9876543210' })}>go</button></>; };

  it('is 12 hours long', () => expect(SESSION_HOURS).toBe(12));

  it('opening the app after 12 hours starts at the login page', () => {
    localStorage.setItem('session', JSON.stringify({ name: 'S' }));
    localStorage.setItem('sessionStartedAt', String(Date.now() - 12 * 3600_000 - 1000));
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(screen.getByText('out')).toBeTruthy();
    expect(localStorage.getItem('session')).toBeNull();
  });

  it('inside the 12 hours the user stays logged in', () => {
    localStorage.setItem('session', JSON.stringify({ name: 'S' }));
    localStorage.setItem('sessionStartedAt', String(Date.now() - 3600_000));
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(screen.getByText('in')).toBeTruthy();
  });

  it('logs off by itself when the 12 hours run out', () => {
    vi.useFakeTimers();
    render(<AuthProvider><Probe /></AuthProvider>);
    fireEvent.click(screen.getByText('go'));
    expect(screen.getByText('in')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(12 * 3600_000 + 1000); });
    expect(screen.getByText('out')).toBeTruthy();
    expect(api.logout).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('the server saying "not logged in" logs the user out', () => {
    localStorage.setItem('session', JSON.stringify({ name: 'S' }));
    localStorage.setItem('sessionStartedAt', String(Date.now()));
    render(<AuthProvider><Probe /></AuthProvider>);
    act(() => { window.dispatchEvent(new Event('auth:unauthorized')); });
    expect(screen.getByText('out')).toBeTruthy();
  });
});
