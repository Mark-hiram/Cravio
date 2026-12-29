import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from './firebase';
import { sanitizeId } from './validation';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB before compression
const MAX_OUTPUT_DIMENSION = 960;
const JPEG_QUALITY = 0.82;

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
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

async function compressDishImage(file: File): Promise<Blob> {
  const img = await loadImage(file);
  const { naturalWidth: width, naturalHeight: height } = img;
  if (!width || !height) {
    throw new Error('Selected image appears to be empty.');
  }

  let targetWidth = width;
  let targetHeight = height;
  if (width > MAX_OUTPUT_DIMENSION || height > MAX_OUTPUT_DIMENSION) {
    if (width >= height) {
      targetWidth = MAX_OUTPUT_DIMENSION;
      targetHeight = Math.max(1, Math.round((height / width) * MAX_OUTPUT_DIMENSION));
    } else {
      targetHeight = MAX_OUTPUT_DIMENSION;
      targetWidth = Math.max(1, Math.round((width / height) * MAX_OUTPUT_DIMENSION));
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not prepare image for upload.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Could not compress image. Try a JPG or PNG photo.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

function formatStorageUploadError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  if (code === 'storage/unauthorized') {
    return 'Upload blocked by Firebase Storage rules. Enable Storage and allow authenticated uploads to menu-images/{hotelId}/{fileName} in the Firebase Console.';
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return 'Firebase Storage is not set up yet. Open Firebase Console -> Storage -> Get started to enable photo uploads.';
  }
  if (code === 'storage/retry-limit-exceeded') {
    return 'Upload timed out due to a weak connection. Please try again.';
  }
  if (code === 'storage/canceled') {
    return 'Image upload was cancelled.';
  }
  if (code === 'storage/quota-exceeded') {
    return 'Firebase Storage quota reached. Try picking a preset photo or pasting an HTTPS image link.';
  }
  return error instanceof Error
    ? error.message
    : 'Could not upload image right now. Please try again.';
}

export function validateDishImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return 'Choose a JPG, PNG, WebP, or GIF image.';
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    return 'Image is too large (max 10 MB).';
  }
  return null;
}

export async function uploadDishImage(
  file: File,
  hotelId: string,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const validationError = validateDishImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const compressedBlob = await compressDishImage(file);
  const safeHotelId = sanitizeId(hotelId);
  const randomTag = Math.random().toString(36).slice(2, 8);
  const storagePath = `menu-images/${safeHotelId}/${Date.now()}-${randomTag}.jpg`;
  const storageRef = ref(storage, storagePath);

  return new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, compressedBlob, {
      contentType: 'image/jpeg',
      cacheControl: 'public,max-age=31536000',
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (onProgress && snapshot.totalBytes > 0) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        console.error('[Cravio Image Upload Error]', error);
        reject(new Error(formatStorageUploadError(error)));
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve(downloadUrl);
        } catch (error) {
          reject(new Error(formatStorageUploadError(error)));
        }
      },
    );
  });
}
