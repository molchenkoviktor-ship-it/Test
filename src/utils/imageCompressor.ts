/**
 * Image compression and device gallery download utility
 * Optimizes mobile camera photos for fast Firebase sync and persists them to the phone's gallery.
 */

/**
 * Compresses an image file (from camera or file input) using an HTML5 Canvas.
 * Resizes large dimensions to max 960px and adaptively compresses JPEG to <= ~70KB
 * so Firestore Enterprise Read Units (counted per 4KB) stay minimal while preserving readability.
 */
export async function compressImage(
  file: File,
  maxWidth = 960,
  maxHeight = 960,
  quality = 0.58,
  maxDataUrlLength = 95000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image for compression'));
    };

    img.onload = () => {
      try {
        URL.revokeObjectURL(objectUrl);
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context not available'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        let currentQuality = quality;
        let compressedDataUrl = canvas.toDataURL('image/jpeg', currentQuality);

        // Adaptive quality step-down to keep Firestore document payload compact
        while (compressedDataUrl.length > maxDataUrlLength && currentQuality > 0.34) {
          currentQuality = Math.max(0.34, Number((currentQuality - 0.1).toFixed(2)));
          compressedDataUrl = canvas.toDataURL('image/jpeg', currentQuality);
        }

        // Clean up canvas references
        canvas.width = 0;
        canvas.height = 0;
        resolve(compressedDataUrl);
      } catch (err) {
        reject(err);
      }
    };

    img.src = objectUrl;
  });
}

/**
 * Automatically triggers saving / downloading a photo to the user's phone Downloads / Gallery.
 */
export function downloadPhotoToDevice(dataUrl: string, filename?: string): void {
  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename || `audit_photo_${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch (err) {
    console.warn('Failed to download photo to device:', err);
  }
}
