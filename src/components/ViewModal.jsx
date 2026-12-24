import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { downloadImages, shareEntry } from '../utils/share.js';

// Shows the uploaded screenshot(s) of one entry, with Share (WhatsApp / share sheet) and Download.
// The ✕ button and Close are always on screen (only the pictures scroll), Escape closes it, and the page behind stays put.
export default function ViewModal({ images, title, text, onClose }) {
  const file = title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'screenshot';

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = old; };
  }, [onClose]);

  // Drawn on the page itself (not inside the screen's content), so nothing - not even the menu bar - can cover it.
  return createPortal(
    <div className="overlay" onClick={onClose}>
      <div className="modal viewer" role="dialog" aria-modal="true" aria-label="Screenshot" onClick={(e) => e.stopPropagation()}>
        <div className="viewer-head">
          <h3>{title}</h3>
          <button type="button" className="viewer-x" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="viewer-images">
          {images.map((src, i) => <img key={i} src={src} alt={`Screenshot ${i + 1}`} />)}
        </div>
        <div className="viewer-foot">
          <div className="actions">
            <button className="btn" onClick={() => shareEntry(text, title, images)}>💬 Share on WhatsApp</button>
            <button className="btn" onClick={() => downloadImages(images, file)}>⬇️ Download</button>
          </div>
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
