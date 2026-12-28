import { storage } from '../firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

/**
 * Resizes and compresses an image in browser using canvas.
 * Produces crisp web-optimized JPEG data URL or Blob.
 */
export async function compressImage(
  file: File,
  maxWidth = 1400,
  maxHeight = 1400,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context not available'));
          return;
        }

        // Draw with white background in case of transparent PNG
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads an image either to Firebase Storage if active,
 * or falls back to a size-bounded compressed Base64 data URL.
 */
export async function uploadRecipePhoto(file: File): Promise<string> {
  const compressedDataUrl = await compressImage(file, 1200, 1200, 0.8);

  try {
    // Attempt Firebase Storage upload if available
    const response = await fetch(compressedDataUrl);
    const blob = await response.blob();
    const filename = `recipes/${Date.now()}-${Math.random().toString(36).substring(2, 9)}.jpg`;
    const storageRef = ref(storage, filename);
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    const downloadUrl = await getDownloadURL(storageRef);
    return downloadUrl;
  } catch (err) {
    console.warn('Storage bucket upload not available; storing high-quality compressed image in Firestore directly.', err);
    if (compressedDataUrl.length <= 390000) return compressedDataUrl;
    for (const [maxSide, quality] of [[1200, 0.72], [1200, 0.6], [1000, 0.58], [800, 0.55]]) {
      const smaller = await compressImage(file, maxSide, maxSide, quality);
      if (smaller.length <= 390000) return smaller;
    }
    throw new Error('Photo is too large to store. Try a smaller image.');
  }
}
