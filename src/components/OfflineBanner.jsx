import { useState } from 'react';
import useSyncStatus from '../hooks/useSyncStatus.js';
import { backupJson, discardFailed, sync } from '../offline/sync.js';

// A strip at the top: "You are offline" with how many changes wait on the device, "Syncing…", and entries the server
// refused. It also lets the person save everything that is waiting as a file.
export default function OfflineBanner() {
  const { online, pending, syncing, failed, lastSynced } = useSyncStatus();
  const [open, setOpen] = useState(false);

  const saveFile = async () => {
    const blob = new Blob([await backupJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `expences-offline-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  if (online && !pending && !syncing && !failed.length) return null;

  const tone = !online ? 'off' : syncing ? 'sync' : failed.length && !pending ? 'bad' : 'wait';
  const text = !online
    ? `You are offline. ${pending ? `${pending} change${pending > 1 ? 's are' : ' is'} saved on this phone` : 'Changes are saved on this phone'} and will upload when the internet is back.`
    : syncing ? `Uploading ${pending} change${pending > 1 ? 's' : ''}…`
    : pending ? `${pending} change${pending > 1 ? 's' : ''} waiting to upload.`
    : `${failed.length} entr${failed.length > 1 ? 'ies were' : 'y was'} not accepted by the server.`;

  return (
    <div className={`offline-banner ${tone}`} role="status">
      <div className="ob-row">
        <span className="ob-icon">{!online ? '📴' : syncing ? '🔄' : failed.length && !pending ? '⚠️' : '⏳'}</span>
        <span className="ob-text">{text}</span>
        {(pending > 0 || failed.length > 0) && <button type="button" className="ob-btn" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Details'}</button>}
      </div>
      {open && (
        <div className="ob-more">
          {online && pending > 0 && !syncing && <button type="button" className="ob-btn solid" onClick={() => sync()}>Sync now</button>}
          <button type="button" className="ob-btn solid" onClick={saveFile}>Save waiting data as a file</button>
          {lastSynced && <small>Last synced {new Date(lastSynced).toLocaleString()}</small>}
          {failed.map((f, i) => (
            <div className="ob-failed" key={i}>
              <b>{f.type === 'create' ? 'New entry' : f.type === 'update' ? 'Edit' : 'Delete'} · {f.key || 'entry'}</b>
              <span>{f.error}</span>
              <button type="button" className="ob-btn" onClick={() => discardFailed(i)}>Discard</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
