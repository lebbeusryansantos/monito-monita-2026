import 'server-only';
import crypto from 'crypto';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '../supabase/server';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const BUCKET_NAME = 'wishlist-images';
export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
const TRUSTED_PUBLIC_OBJECT_PREFIX = `/storage/v1/object/public/${BUCKET_NAME}/`;
const SAFE_OBJECT_FILENAME_REGEX = /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png)$/i;
const MAX_INPUT_PIXELS = 268402689; // 16384 x 16384 decompression-bomb guard

export type ImageFormat = 'jpeg' | 'png';

export type TrustedImageUrlResult =
  | { isValid: true; normalizedUrl: string; storagePath: string }
  | { isValid: false; error: string };

/**
 * Validates that a wishlist image URL strictly points to this project's configured
 * Supabase Storage `wishlist-images` bucket and belongs to the specified participant.
 *
 * Security guarantees:
 * - Rejects arbitrary external HTTP/HTTPS URLs and other Supabase projects.
 * - Rejects malformed URLs, embedded credentials, query strings, hash fragments, and path traversal.
 * - Enforces HTTPS (unless the configured Supabase URL itself is local HTTP for dev).
 * - Restricts object path to `<participantId>/<safe-filename>.(jpg|jpeg|png)`.
 */
export function validateTrustedWishlistImageUrl(
  imageUrl: string | undefined | null,
  participantId?: string,
  configuredSupabaseUrl: string | undefined = process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL
): TrustedImageUrlResult {
  if (!imageUrl || typeof imageUrl !== 'string') {
    return { isValid: false, error: 'Image URL is required.' };
  }

  const rawUrl = imageUrl.trim();
  if (!rawUrl || rawUrl.length > 1000) {
    return { isValid: false, error: 'Image URL must be 1000 characters or less.' };
  }

  // Reject embedded control characters or whitespace
  if (/[\s\u0000-\u001f\u007f]/.test(rawUrl)) {
    return { isValid: false, error: 'Image URL contains invalid characters.' };
  }

  if (!configuredSupabaseUrl || configuredSupabaseUrl.includes('your-project-id')) {
    return {
      isValid: false,
      error: 'Image storage origin is not configured. Please try again later.',
    };
  }

  let expectedOrigin: string;
  let expectedProtocol: string;
  try {
    const configuredParsed = new URL(configuredSupabaseUrl.trim());
    expectedOrigin = configuredParsed.origin;
    expectedProtocol = configuredParsed.protocol;
  } catch {
    return {
      isValid: false,
      error: 'Image storage configuration is invalid.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      isValid: false,
      error: 'Invalid image attachment reference.',
    };
  }

  // Only allow HTTPS (or HTTP solely if the configured Supabase origin itself uses HTTP, e.g. localhost)
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && expectedProtocol === 'http:')) {
    return {
      isValid: false,
      error: 'Only secure HTTPS image storage URLs are permitted.',
    };
  }

  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return {
      isValid: false,
      error: 'Image attachment URL must not contain credentials, query parameters, or fragments.',
    };
  }

  if (parsed.origin !== expectedOrigin) {
    return {
      isValid: false,
      error: 'Only photos uploaded through the wishlist uploader are allowed. External image links are not accepted.',
    };
  }

  // Block path traversal and encoded separator bypasses on raw pathname
  const rawPathname = parsed.pathname;
  if (
    rawPathname.includes('..') ||
    rawPathname.includes('\\') ||
    rawPathname.includes('//') ||
    /%2e|%2f|%5c/i.test(rawPathname)
  ) {
    return {
      isValid: false,
      error: 'Invalid image storage path.',
    };
  }

  if (!rawPathname.startsWith(TRUSTED_PUBLIC_OBJECT_PREFIX)) {
    return {
      isValid: false,
      error: 'Image URL does not reference the wishlist images storage bucket.',
    };
  }

  const storagePath = rawPathname.slice(TRUSTED_PUBLIC_OBJECT_PREFIX.length);
  const segments = storagePath.split('/');
  if (segments.length !== 2) {
    return {
      isValid: false,
      error: 'Invalid image storage object path.',
    };
  }

  const [folderParticipantId, filename] = segments;
  if (!/^[a-zA-Z0-9_-]+$/.test(folderParticipantId) || !SAFE_OBJECT_FILENAME_REGEX.test(filename)) {
    return {
      isValid: false,
      error: 'Invalid image storage filename or folder.',
    };
  }

  if (participantId) {
    const cleanId = participantId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (folderParticipantId !== cleanId) {
      return {
        isValid: false,
        error: 'Image attachment path does not match the active participant.',
      };
    }
  }

  return {
    isValid: true,
    normalizedUrl: `${expectedOrigin}${TRUSTED_PUBLIC_OBJECT_PREFIX}${storagePath}`,
    storagePath,
  };
}

export interface ProcessedImageResult {
  buffer: Buffer;
  format: ImageFormat;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
  sizeBytes: number;
}

/**
 * Lazy loader for sharp. Returns null if the native sharp binary cannot be loaded
 * so callers can fail closed cleanly without crashing module evaluation.
 */
async function getSharp() {
  try {
    const mod = await import('sharp');
    return mod.default || mod;
  } catch (err) {
    console.error('[ImageService] Native sharp binary unavailable in current environment:', err);
    return null;
  }
}

/**
 * Validates magic bytes / binary signatures of the raw buffer.
 * Rejects PDFs (%PDF-), SVGs (<?xml / <svg), WebP (RIFF....WEBP), GIFs (GIF87a/GIF89a), etc.
 */
export function validateImageSignature(buffer: Buffer): { isValid: boolean; detectedFormat?: ImageFormat; error?: string } {
  if (!buffer || buffer.length < 8) {
    return { isValid: false, error: 'The uploaded file is empty or too small to be a valid image.' };
  }

  // 1. JPEG Signature: 0xFF 0xD8 0xFF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { isValid: true, detectedFormat: 'jpeg' };
  }

  // 2. PNG Signature: 0x89 0x50 0x4E 0x47 0x0D 0x0A 0x1A 0x0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { isValid: true, detectedFormat: 'png' };
  }

  // Detect and provide clear errors for commonly misused non-image or unsupported formats
  const headerAscii = buffer.slice(0, 10).toString('ascii');
  if (headerAscii.startsWith('%PDF')) {
    return { isValid: false, error: 'PDF documents are not supported. Please upload a JPG or PNG photo.' };
  }
  if (headerAscii.startsWith('GIF87a') || headerAscii.startsWith('GIF89a')) {
    return { isValid: false, error: 'GIF animations are not supported. Please upload a static JPG or PNG photo.' };
  }
  if (headerAscii.startsWith('RIFF') && buffer.slice(8, 12).toString('ascii') === 'WEBP') {
    return { isValid: false, error: 'WebP images are not supported. Please upload a JPG or PNG photo.' };
  }
  if (headerAscii.includes('<svg') || headerAscii.includes('<?xml')) {
    return { isValid: false, error: 'SVG vector graphics are not supported. Please upload a JPG or PNG photo.' };
  }

  return { isValid: false, error: 'Unsupported file format. Only JPG and PNG images are accepted.' };
}

/**
 * Validates, decodes, sanitizes, and normalizes an image buffer using sharp.
 * - Fails closed if sharp is unavailable or decoding fails (never returns raw unprocessed bytes).
 * - Auto-orients based on EXIF orientation, then strips ALL EXIF/GPS/XMP/IPTC metadata.
 * - Constrains dimensions to maximum 1600x1600 (without upscaling).
 * - Re-encodes as clean, safe JPEG or PNG.
 */
export async function validateAndProcessImage(
  buffer: Buffer,
  sharpLoader: () => Promise<Awaited<ReturnType<typeof getSharp>>> = getSharp
): Promise<
  { success: true; processed: ProcessedImageResult } | { success: false; error: string }
> {
  // 1. File size check
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return {
      success: false,
      error: 'The uploaded file is empty. Please choose a valid JPG or PNG photo.',
    };
  }

  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    const sizeMb = (buffer.length / (1024 * 1024)).toFixed(1);
    return {
      success: false,
      error: `File size exceeds the 5 MB limit (uploaded file is ${sizeMb} MB). Please choose a smaller image.`,
    };
  }

  // 2. Binary signature check
  const sigResult = validateImageSignature(buffer);
  if (!sigResult.isValid || !sigResult.detectedFormat) {
    return { success: false, error: sigResult.error || 'Invalid image file.' };
  }

  // 3. Sharp decoding & verification (FAIL CLOSED if unavailable — never store unstripped originals)
  const sharp = await sharpLoader();
  if (!sharp) {
    console.error('[ImageService] Rejecting upload because sharp image processor is unavailable (fail-closed).');
    return {
      success: false,
      error: 'Image processing is temporarily unavailable. Please try again later or submit without a photo.',
    };
  }

  try {
    const imageInstance = sharp(buffer, {
      failOn: 'error',
      limitInputPixels: MAX_INPUT_PIXELS,
    });
    const metadata = await imageInstance.metadata();

    if (!metadata || !metadata.format) {
      return { success: false, error: 'Could not decode image data. The file appears to be corrupted.' };
    }

    if (metadata.format !== 'jpeg' && metadata.format !== 'png') {
      return {
        success: false,
        error: `Detected ${metadata.format.toUpperCase()} format. Only JPEG and PNG images are accepted.`,
      };
    }

    if (metadata.format !== sigResult.detectedFormat) {
      return {
        success: false,
        error: 'Image file format does not match its content. Please upload a valid JPG or PNG photo.',
      };
    }

    const targetFormat: ImageFormat = metadata.format === 'jpeg' ? 'jpeg' : 'png';

    // 4. Auto-orient, resize (max 1600x1600), and re-encode without metadata (strips EXIF/GPS)
    let transformer = imageInstance
      .rotate() // Automatically orient based on EXIF before metadata is stripped
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true,
      });

    if (targetFormat === 'jpeg') {
      transformer = transformer.jpeg({ quality: 85, mozjpeg: true });
    } else {
      transformer = transformer.png({ compressionLevel: 8, progressive: false });
    }

    const outputBuffer = await transformer.toBuffer();
    if (!outputBuffer || outputBuffer.length === 0) {
      return {
        success: false,
        error: 'Processed image was empty. Please try a different JPG or PNG.',
      };
    }

    const outputMetadata = await sharp(outputBuffer, { failOn: 'error' }).metadata();

    return {
      success: true,
      processed: {
        buffer: outputBuffer,
        format: targetFormat,
        mimeType: targetFormat === 'jpeg' ? 'image/jpeg' : 'image/png',
        extension: targetFormat === 'jpeg' ? 'jpg' : 'png',
        width: outputMetadata.width || 800,
        height: outputMetadata.height || 800,
        sizeBytes: outputBuffer.length,
      },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Image Processing Error] Sharp decoding failed:', msg);
    return {
      success: false,
      error: 'The image file could not be processed or is corrupted. Please try a different JPG or PNG.',
    };
  }
}

/**
 * Uploads a processed image to Supabase Storage in the 'wishlist-images' bucket.
 * Generates an unpredictable path: `${participantId}/${uuid}.${ext}`
 */
export async function uploadWishlistImageToStorage(
  participantId: string,
  processed: ProcessedImageResult
): Promise<{ success: true; imageUrl: string; storagePath: string } | { success: false; error: string }> {
  if (!isSupabaseServerConfigured) {
    return { success: false, error: 'Supabase storage is not configured.' };
  }

  const client = getSupabaseServerClient();
  if (!client) {
    return { success: false, error: 'Could not initialize storage client.' };
  }

  // Generate safe, unpredictable filename
  const fileUuid = crypto.randomUUID();
  const cleanParticipantId = participantId.replace(/[^a-zA-Z0-9_-]/g, '');
  const storagePath = `${cleanParticipantId}/${fileUuid}.${processed.extension}`;

  try {
    const { error: uploadError } = await client.storage
      .from(BUCKET_NAME)
      .upload(storagePath, processed.buffer, {
        contentType: processed.mimeType,
        upsert: false,
      });

    if (uploadError) {
      console.error('[Storage Upload Error]:', uploadError.message);
      return { success: false, error: 'Failed to upload image to storage. Please try again.' };
    }

    // Retrieve public URL
    const { data: publicUrlData } = client.storage.from(BUCKET_NAME).getPublicUrl(storagePath);

    return {
      success: true,
      imageUrl: publicUrlData.publicUrl,
      storagePath,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Storage Upload Error] Unexpected failure:', msg);
    return { success: false, error: 'An unexpected error occurred while saving the image.' };
  }
}

/**
 * Extracts and validates the exact storage object path from a trusted wishlist-images URL.
 * Rejects arbitrary origins, path traversal, or cross-participant paths.
 */
export function extractStoragePathFromUrl(
  imageUrl: string,
  participantId?: string,
  configuredSupabaseUrl?: string
): string | null {
  const validation = validateTrustedWishlistImageUrl(imageUrl, participantId, configuredSupabaseUrl);
  if (!validation.isValid) {
    if (participantId) {
      console.warn(
        `[Storage Security] Rejected image path for participant "${participantId}": ${validation.error}`
      );
    }
    return null;
  }

  return validation.storagePath;
}

/**
 * Safely deletes an image file from the wishlist-images bucket.
 * Non-blocking: logs any error but does not fail the caller.
 */
export async function deleteWishlistImageFromStorage(imageUrl: string, participantId?: string): Promise<boolean> {
  const path = extractStoragePathFromUrl(imageUrl, participantId);
  if (!path) return false;

  const client = getSupabaseServerClient();
  if (!client) return false;

  try {
    const { error } = await client.storage.from(BUCKET_NAME).remove([path]);
    if (error) {
      console.error(`[Storage Cleanup Error] Failed to delete image at ${path}:`, error.message);
      return false;
    }
    return true;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[Storage Cleanup Error] Unexpected failure for ${path}:`, msg);
    return false;
  }
}
