import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authService } from '../authService.js';
import { useAuth } from '../auth.jsx';
import MobileInput, { isValidMobile } from '../components/MobileInput.jsx';
import EmailInput, { isValidEmail } from '../components/EmailInput.jsx';
import Brand from '../components/Logo.jsx';
import OtpStep from '../components/OtpStep.jsx';

export default function Register() {
  const { login } = useAuth();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [step, setStep] = useState('details');
  const [sent, setSent] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const sendOtp = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError('Please enter your full name');
    if (!isValidMobile(mobile)) return setError('Enter a valid 10-digit mobile number');
    if (!isValidEmail(email)) return setError('Enter a valid email address');
    setError('');
    setSent({});
    setStep('otp'); // show the OTP screen at once; the code is sent in the background
    try {
      setSent(await authService.sendOtp(mobile, { registering: true, email }));
    } catch (err) {
      setStep('details'); // e.g. already registered: go back and show why
      setError(err.message);
    }
  };

  return (
    <main className="screen center">
      <Brand size={84} stacked />
      <h1>Create account</h1>
      {step === 'details' ? (
        <form onSubmit={sendOtp} noValidate>
          <p className="muted">Register with your mobile number. We email you a one-time code.</p>
          <input
            className="input"
            placeholder="Full name"
            autoComplete="name"
            value={name}
            onChange={(e) => { setName(e.target.value); setError(''); }}
          />
          <MobileInput value={mobile} onChange={(v) => { setMobile(v); setError(''); }} />
          <EmailInput value={email} onChange={(v) => { setEmail(v); setError(''); }} />
          {error && <p className="error">{error}</p>}
          <button className="btn" disabled={!name.trim() || mobile.length !== 10 || !email || busy}>{busy ? 'Sending…' : 'Send OTP'}</button>
        </form>
      ) : (
        <OtpStep
          sentTo={sent.sentTo}
          onResend={() => authService.sendOtp(mobile, { registering: true, email })}
          onVerify={async (otp) => login(await authService.register({ name: name.trim(), mobile, email }, otp))}
          onBack={() => setStep('details')}
        />
      )}
      <p className="footer">Already registered? <Link to="/login">Log in</Link></p>
    </main>
  );
}
