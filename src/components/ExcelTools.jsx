import { useState } from 'react';
import { buildXlsx, downloadXlsx } from '../utils/xlsx.js';

const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// One Share button for a grid; it opens a small menu: Excel (download), WhatsApp or Email. `rows` is the table (first row = headings), `title` names the file.
// The real .xlsx file goes to the phone's share sheet (pick WhatsApp or Gmail). Browsers only allow that on a secure
// (HTTPS) page; elsewhere the file is downloaded and WhatsApp / the mail app opens with the table as text, and the
// screen says why.
export default function ExcelTools({ title, rows }) {
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const clean = title.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || 'Expences';
  const name = `${clean} ${new Date().toISOString().slice(0, 10)}`;
  const sheet = clean.slice(0, 31) || 'Sheet1';

  // The table as a monospace block (``` is monospace in WhatsApp), one line per row.
  const text = () => `*${clean}*\n\`\`\`\n${rows.map((r) => r.join(' | ')).join('\n')}\n\`\`\``;

  const download = () => downloadXlsx(name, sheet, rows);

  const send = async (via) => {
    setNote('');
    // Everything up to navigator.share runs inside the tap, which browsers require.
    const file = new File([buildXlsx(sheet, rows)], `${name}.xlsx`, { type: MIME });
    const canShareFile = window.isSecureContext && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] });
    if (canShareFile) {
      try {
        await navigator.share({ title: clean, text: `${clean} (Excel)`, files: [file] });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return; // the sheet was closed
      }
    }
    // No file sharing here: keep the file, open the app with the table as text, and tell the person what happened.
    download();
    setNote(window.isSecureContext
      ? 'This browser cannot attach a file. The Excel file was downloaded and the data is in the message; attach the file if you need it.'
      : 'Sharing the Excel file needs a secure (https) page. The file was downloaded and the data is in the message; open the app over https to attach the file automatically.');
    if (via === 'whatsapp') window.open(`https://wa.me/?text=${encodeURIComponent(text())}`, '_blank', 'noopener');
    else window.location.href = `mailto:?subject=${encodeURIComponent(clean)}&body=${encodeURIComponent(`${text()}\n\n(Attach ${name}.xlsx)`)}`;
  };

  const pick = (fn) => () => { setOpen(false); fn(); };

  return (
    <>
      <div className="grid-tools share-menu">
        <button type="button" className="tool" title="Share" aria-label="Share" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>📤<span>Share</span></button>
        {open && (
          <div className="share-pop" role="menu">
            <button type="button" role="menuitem" aria-label="Download Excel" onClick={pick(download)}>📥 Excel</button>
            <button type="button" role="menuitem" aria-label="Share Excel on WhatsApp" onClick={pick(() => send('whatsapp'))}>💬 WhatsApp</button>
            <button type="button" role="menuitem" aria-label="Share Excel by email" onClick={pick(() => send('email'))}>✉️ Email</button>
          </div>
        )}
      </div>
      {note && <p className="share-note" role="status">{note}</p>}
    </>
  );
}
