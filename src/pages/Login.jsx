import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authService } from '../authService.js';
import { useAuth } from '../auth.jsx';
import MobileInput, { isValidMobile } from '../components/MobileInput.jsx';
import Brand from '../components/Logo.jsx';
import InstallApp from '../components/InstallApp.jsx';
import OtpStep from '../components/OtpStep.jsx';

export default function Login() {
  const { login } = useAuth();
  const [mobile, setMobile] = useState('');
  const [step, setStep] = useState('mobile');
  const [sent, setSent] = useState({});
  const [error, setError] = useState('');

  const sendOtp = async (e) => {
    e.preventDefault();
    if (!isValidMobile(mobile)) return setError('Enter a valid 10-digit mobile number');
    // Show the OTP screen at once; the code is sent in the background (the server's email step is the slow part).
    setError('');
    setSent({});
    setStep('otp');
    try {
      setSent(await authService.sendOtp(mobile, { registering: false }));
    } catch (err) {
      setStep('mobile'); // e.g. number not registered: go back and show why
      setError(err.message);
    }
  };

  return (
    <main className="screen center">
      <Brand size={84} stacked />
      <h1>Welcome back</h1>
      {step === 'mobile' ? (
        <form onSubmit={sendOtp} noValidate>
          <p className="muted">Log in with your mobile number</p>
          <MobileInput value={mobile} onChange={(v) => { setMobile(v); setError(''); }} />
          {error && <p className="error">{error}</p>}
          <button className="btn" disabled={mobile.length !== 10}>Send OTP</button>
        </form>
      ) : (
        <OtpStep
          sentTo={sent.sentTo}
          onResend={() => authService.sendOtp(mobile, { registering: false })}
          onVerify={async (otp) => login(await authService.login(mobile, otp))}
          onBack={() => setStep('mobile')}
        />
      )}
      <InstallApp compact />
      <p className="footer">New here? <Link to="/register">Create account</Link></p>
    </main>
  );
}
