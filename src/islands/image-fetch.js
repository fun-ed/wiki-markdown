import { sendToBackground } from './message-bus.js';

export async function fetchPageImages(urls) {
  const remoteUrls = urls.filter((url) => !url.startsWith('blob:'));
  const images = remoteUrls.length > 0
    ? await sendToBackground({ type: 'fetchImagesAsBase64', urls: remoteUrls })
    : {};

  // Page-created blobs are scoped to the source page's storage partition.
  for (const url of urls) {
    if (!url.startsWith('blob:')) continue;
    try {
      if (new URL(url).origin !== location.origin) continue;
      const response = await fetch(url);
      if (!response.ok) continue;
      const blob = await response.blob();
      if (!blob.type.startsWith('image/') || blob.size === 0) continue;
      images[url] = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
    } catch {
      // Revoked blobs cannot be exported after their owning page changes.
    }
  }

  return images;
}
