import { useEffect, useState } from 'react';

// Shared OTP step for login and registration.
// `onResend()` asks for a new code and resolves to { sentTo }; `onVerify(code)` throws when the code is wrong.
// `sentTo` is the masked email the server sent the code to.
export default function OtpStep({ sentTo: firstSentTo, onResend, onVerify, onBack }) {
  const [sentTo, setSentTo] = useState(firstSentTo);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(30);
  const [busy, setBusy] = useState(false);

  useEffect(() => setSentTo(firstSentTo), [firstSentTo]); // arrives after the screen is shown

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const resend = async () => {
    try {
      const sent = await onResend();
      setSentTo(sent.sentTo);
      setInput('');
      setError('');
      setSeconds(30);
    } catch (err) {
      setError(err.message);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onVerify(input);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="muted">Enter the 6-digit code sent to {sentTo ? <b>{sentTo}</b> : 'your email (sending…)'}</p>
      <input
        className="input otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="------"
        value={input}
        onChange={(e) => { setInput(e.target.value.replace(/\D/g, '')); setError(''); }}
        autoFocus
      />
      {error && <p className="error">{error}</p>}
      <button className="btn" disabled={input.length !== 6 || busy}>{busy ? 'Verifying…' : 'Verify'}</button>
      <div className="row">
        <button type="button" className="link" onClick={onBack}>Change number</button>
        <button type="button" className="link" onClick={resend} disabled={seconds > 0}>
          {seconds > 0 ? `Resend in ${seconds}s` : 'Resend OTP'}
        </button>
      </div>
    </form>
  );
}
