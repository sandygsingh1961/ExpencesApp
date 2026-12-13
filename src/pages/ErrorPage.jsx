import { Link, useNavigate, useParams } from 'react-router-dom';
import { ERROR_CODES, OFFLINE_ERROR } from '../data/errors.js';

// Full-screen error page. Give it a `code` (404, 500, ...) or `offline`; `onRetry` overrides the Try again action.
export default function ErrorPage({ code, offline = false, onRetry }) {
  const params = useParams();
  const navigate = useNavigate();
  const number = Number(code ?? params.code);
  const known = ERROR_CODES[number];
  const error = offline ? OFFLINE_ERROR : known || ERROR_CODES[404];
  const shown = offline ? null : known ? number : 404;
  const retry = onRetry || (() => window.location.reload());

  const actions = {
    home: <Link className="btn" to="/dashboard">Go to Dashboard</Link>,
    login: <Link className="btn" to="/login">Go to Login</Link>,
    retry: <button className="btn" onClick={retry}>Try again</button>,
    back: <button className="btn" onClick={() => navigate(-1)}>Go back</button>,
  };

  return (
    <main className="screen center error-page">
      <div className="logo">{error.icon}</div>
      {shown && <p className="error-code">{shown}</p>}
      <h1>{error.title}</h1>
      <p className="muted">{error.message}</p>
      {actions[error.action]}
      {shown !== 404 && !offline && <Link className="link" to="/dashboard">Back to home</Link>}
    </main>
  );
}

// /error lists every code the app can show.
export function ErrorIndex() {
  return (
    <main className="screen error-page">
      <h1>Error codes</h1>
      <ul className="list codes">
        {Object.entries(ERROR_CODES).map(([code, e]) => (
          <li key={code}>
            <Link to={`/error/${code}`} className="entry-line">
              <span className="ico">{e.icon}</span>
              <div className="entry-text"><b>{code} · {e.title}</b><small>{e.message}</small></div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
