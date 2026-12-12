/**
 * Photo upload to Cloudinary, straight from the browser with an unsigned upload preset.
 * Only the cloud name and preset name are used here: both are public by design.
 * Never put the Cloudinary API secret in a VITE_ variable, it would be visible to everyone.
 */

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim() || '';
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim() || '';

export const isCloudinaryReady = () => !!CLOUD_NAME && !!UPLOAD_PRESET;

/** The biggest file we accept before shrinking it (phone camera photos are 3–12 MB). */
const MAX_INPUT_BYTES = 15 * 1024 * 1024;
const ACCEPTED = /^image\/(jpeg|png|webp|heic|heif)$/i;

/**
 * Shrinks a photo to at most `maxSide` pixels on its longest side, so uploads are quick
 * and use little of the free Cloudinary quota. Keeps transparency (logos) by using WebP.
 */
async function shrink(file: File, maxSide: number): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 600 * 1024) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    // the browser cannot read this format (e.g. HEIC on some PCs): let Cloudinary handle it
    return file;
  }
}

export interface UploadOptions {
  /** Cloudinary tag, to find the photos later (e.g. "menu", "logo"). */
  tag: string;
  maxSide?: number;
}

/** Uploads a photo and returns its https link. Throws an Error with a message for staff. */
export async function uploadImage(file: File, { tag, maxSide = 1200 }: UploadOptions): Promise<string> {
  if (!isCloudinaryReady()) {
    throw new Error('Photo upload is not set up (VITE_CLOUDINARY_CLOUD_NAME / VITE_CLOUDINARY_UPLOAD_PRESET).');
  }
  if (!ACCEPTED.test(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error('Please choose a JPG, PNG or WebP photo.');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('This photo is too big (max 15 MB).');
  }

  const body = new FormData();
  body.append('file', await shrink(file, maxSide));
  body.append('upload_preset', UPLOAD_PRESET);
  body.append('tags', `kridha,${tag}`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUD_NAME)}/image/upload`, {
      method: 'POST',
      body,
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || typeof data?.secure_url !== 'string') {
      throw new Error(data?.error?.message ? `Upload failed: ${data.error.message}` : 'Upload failed. Please try again.');
    }
    return data.secure_url as string;
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw new Error('Upload took too long. Check the internet and try again.');
    if (err instanceof TypeError) throw new Error('No internet. Please connect and try again.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * A Cloudinary link resized for display, in the best format for the phone (WebP/AVIF).
 * Other links are returned unchanged.
 */
export function optimizedImageUrl(url: string, width = 600): string {
  const marker = '/image/upload/';
  if (!url.includes('res.cloudinary.com') || !url.includes(marker)) return url;
  const [head, tail] = url.split(marker);
  // already has a transformation (e.g. "f_auto,...") before the version or path
  if (/^[a-z]{1,3}_[^/]+\//.test(tail)) return url;
  return `${head}${marker}f_auto,q_auto,c_limit,w_${width}/${tail}`;
}
