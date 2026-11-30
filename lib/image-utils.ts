const ASSET_BASE_URL =
  process.env.NEXT_PUBLIC_ASSET_URL ??
  (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(/\/api\/?$/, '');

export const MAX_IMAGE_BYTES = 1024 * 1024; // 1 MB strict limit
const TARGET_COMPRESSED_BYTES = 950 * 1024; // 950 KB safety margin under 1 MB
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Construct a robust URL for the employee photo.
 * Handles absolute URLs, relative paths, and provides a fallback avatar.
 */
export const getPhotoUrl = (photoUrl: string | undefined, fullName: string) => {
  if (!photoUrl || photoUrl.trim() === '') {
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=random&size=128`;
  }
  if (/^https?:\/\//i.test(photoUrl) || photoUrl.startsWith('data:image/')) {
    return photoUrl;
  }

  const sanitizedPath = photoUrl.startsWith('/') ? photoUrl : `/${photoUrl}`;
  return `${ASSET_BASE_URL}${sanitizedPath}`;
};

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? '';
  const padding = (base64.match(/=+$/)?.[0].length ?? 0);
  return Math.floor((base64.length * 3) / 4) - padding;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file.'));
    };
    img.src = objectUrl;
  });
}

export interface CompressedImageResult {
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
}

/**
 * Validates image MIME type, automatically resizes & compresses it via Canvas
 * so the final payload is strictly less than 1 MB.
 */
export async function compressAndValidateImage(file: File): Promise<CompressedImageResult> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Only PNG, JPG, and WEBP images are allowed.');
  }

  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression is not supported in this browser.');
  }

  // Prefer WebP; fall back to JPEG if browser cannot encode WebP
  const supportsWebP = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  const mimeType = supportsWebP ? 'image/webp' : 'image/jpeg';

  const maxDimensions = [1024, 800, 600];
  const qualities = [0.82, 0.7, 0.58, 0.45, 0.32];

  let bestDataUrl = '';
  let bestBytes = Infinity;

  for (const maxDim of maxDimensions) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const quality of qualities) {
      const candidate = canvas.toDataURL(mimeType, quality);
      const bytes = estimateDataUrlBytes(candidate);
      if (bytes < bestBytes) {
        bestBytes = bytes;
        bestDataUrl = candidate;
      }
      if (bytes <= TARGET_COMPRESSED_BYTES) {
        return {
          dataUrl: candidate,
          originalBytes: file.size,
          compressedBytes: bytes,
        };
      }
    }
  }

  if (bestBytes >= MAX_IMAGE_BYTES) {
    throw new Error('Image must be less than 1 MB even after compression. Please choose a smaller photo.');
  }

  return {
    dataUrl: bestDataUrl,
    originalBytes: file.size,
    compressedBytes: bestBytes,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
