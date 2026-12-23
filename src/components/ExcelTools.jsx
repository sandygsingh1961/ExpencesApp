import { buildXlsx, downloadXlsx } from '../utils/xlsx.js';

const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Download / WhatsApp / Email buttons for a grid. `rows` is the table (first row = headings), `title` names the file.
// Phones hand the real .xlsx file to the share sheet (pick WhatsApp or Gmail). Where files cannot be shared, the file is
// downloaded and WhatsApp / the mail app opens with the table as text, so it can be sent or the file attached.
export default function ExcelTools({ title, rows }) {
  const clean = title.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || 'Spences';
  const name = `${clean} ${new Date().toISOString().slice(0, 10)}`;
  const sheet = clean.slice(0, 31) || 'Sheet1';
  const text = () => `${clean}\n\n${rows.map((r) => r.join(' | ')).join('\n')}`;

  const download = () => downloadXlsx(name, sheet, rows);

  const send = async (via) => {
    try {
      const file = new File([buildXlsx(sheet, rows)], `${name}.xlsx`, { type: MIME });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: clean, text: `${clean} (Excel)`, files: [file] });
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return; // the sheet was closed
    }
    download(); // no file sharing here: keep the file, then open the app with the table as text
    if (via === 'whatsapp') window.open(`https://wa.me/?text=${encodeURIComponent(text())}`, '_blank', 'noopener');
    else window.location.href = `mailto:?subject=${encodeURIComponent(clean)}&body=${encodeURIComponent(`${text()}\n\n(The Excel file was downloaded: attach ${name}.xlsx)`)}`;
  };

  return (
    <div className="grid-tools">
      <button type="button" className="tool" title="Download Excel" aria-label="Download Excel" onClick={download}>📥<span>Excel</span></button>
      <button type="button" className="tool" title="Share Excel on WhatsApp" aria-label="Share Excel on WhatsApp" onClick={() => send('whatsapp')}>💬<span>WhatsApp</span></button>
      <button type="button" className="tool" title="Share Excel by email" aria-label="Share Excel by email" onClick={() => send('email')}>✉️<span>Email</span></button>
    </div>
  );
}
