// Share an entry (text and its pictures) or download its pictures.

const toFile = async (src, name) => {
  const blob = await (await fetch(src)).blob();
  return new File([blob], `${name}.jpg`, { type: blob.type || 'image/jpeg' });
};

// Phones open the share sheet (WhatsApp, Instagram, ...) with the pictures attached. Elsewhere WhatsApp opens with the
// text ready (a web link cannot carry a picture, so download it and attach it there). Instagram has no web link for text.
export async function shareEntry(text, title, images = []) {
  try {
    if (navigator.share) {
      const files = await Promise.all(images.map((src, i) => toFile(src, `expences-${i + 1}`)));
      const data = files.length && navigator.canShare?.({ files }) ? { title, text, files } : { title, text };
      await navigator.share(data);
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return; // the user closed the sheet
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

export function downloadImages(images, name = 'screenshot') {
  images.forEach((src, i) => {
    const a = document.createElement('a');
    a.href = src;
    a.download = `${name}${images.length > 1 ? `-${i + 1}` : ''}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
}
