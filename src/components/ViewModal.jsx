import { downloadImages, shareEntry } from '../utils/share.js';

// Shows the uploaded screenshot(s) of one entry, with Share (WhatsApp / share sheet) and Download.
export default function ViewModal({ images, title, text, onClose }) {
  const file = title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'screenshot';
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal viewer" role="dialog" aria-label="Screenshot" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <div className="viewer-images">
          {images.map((src, i) => <img key={i} src={src} alt={`Screenshot ${i + 1}`} />)}
        </div>
        <div className="actions">
          <button className="btn" onClick={() => shareEntry(text, title, images)}>💬 Share on WhatsApp</button>
          <button className="btn" onClick={() => downloadImages(images, file)}>⬇️ Download</button>
        </div>
        <button type="button" className="btn ghost" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
