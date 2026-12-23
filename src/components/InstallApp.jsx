import { useEffect, useState } from 'react';

// "Install app": adds Expences Management to the phone's home screen so it opens like an app, full screen and offline.
//  - Android / Chrome: the browser offers an install prompt; this shows a button for it.
//  - iPhone / iPad (Safari has no prompt): shows the two steps (Share, then Add to Home Screen).
//  - Already installed (opened from the home screen): shows nothing.
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

let deferred = null; // the browser's install prompt, kept until the button is pressed
window.addEventListener?.('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; window.dispatchEvent(new Event('install:ready')); });

export default function InstallApp({ compact = false }) {
  const [ready, setReady] = useState(Boolean(deferred));
  const [installed, setInstalled] = useState(standalone());
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const on = () => setReady(true);
    const done = () => { deferred = null; setInstalled(true); };
    window.addEventListener('install:ready', on);
    window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('install:ready', on); window.removeEventListener('appinstalled', done); };
  }, []);

  if (installed) return null;

  const install = async () => {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice.catch(() => {});
      deferred = null; setReady(false);
    } else setHelp(true);
  };

  return (
    <section className={`install-card${compact ? ' compact' : ''}`}>
      <div className="ic-main">
        <span className="ic-icon">📲</span>
        <div>
          <b>Install the app</b>
          <small>Open it from your home screen, full screen, even with no internet.</small>
        </div>
        <button type="button" className="btn small" onClick={install}>{ready ? 'Install' : 'How to'}</button>
      </div>
      {help && (
        <ol className="ic-steps">
          {isIos() ? (
            <>
              <li>Open this page in <b>Safari</b>.</li>
              <li>Tap the <b>Share</b> button <span aria-hidden>⎋</span> at the bottom.</li>
              <li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li>
            </>
          ) : (
            <>
              <li>Open this page in <b>Chrome</b> over <b>https</b>.</li>
              <li>Tap the <b>⋮ menu</b> at the top right.</li>
              <li>Choose <b>Install app</b> (or <b>Add to Home screen</b>).</li>
            </>
          )}
        </ol>
      )}
    </section>
  );
}
