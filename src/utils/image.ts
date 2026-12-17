/**
 * Preserves crisp original image quality and natural aspect ratio without cropping.
 * Small/medium files (<= 450 KB) in JPEG/PNG/WebP keep their exact original pixels
 * and alpha transparency; larger photos are scaled smoothly up to maxDim = 1440.
 */
const PASSTHROUGH_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const PASSTHROUGH_MAX_BYTES = 450 * 1024;

export function compressImageFile(file: File, maxDim = 1440, quality = 0.9): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }

    if (PASSTHROUGH_TYPES.has(file.type.toLowerCase()) && file.size <= PASSTHROUGH_MAX_BYTES) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Could not read the selected image.'));
        }
      };
      reader.onerror = () => reject(new Error('Could not read the selected image.'));
      reader.readAsDataURL(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
        if (!keepAlpha) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const outMime = keepAlpha ? 'image/webp' : 'image/jpeg';
        let dataUrl = canvas.toDataURL(outMime, quality);
        if (dataUrl.length > 680000) {
          dataUrl = canvas.toDataURL(outMime, 0.78);
        }
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image.'));
    };

    img.src = objectUrl;
  });
}
