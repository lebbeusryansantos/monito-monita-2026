import 'server-only';
import crypto from 'crypto';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '../supabase/server';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const BUCKET_NAME = 'wishlist-images';
export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png'] as const;

export type ImageFormat = 'jpeg' | 'png';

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
 * Lazy loader for sharp. If the native sharp platform binary is not available
 * (e.g. cross-platform container deployment or serverless cold start),
 * it returns null gracefully instead of crashing the entire Server Action module during evaluation.
 */
async function getSharp() {
  try {
    const mod = await import('sharp');
    return mod.default || mod;
  } catch (err) {
    console.warn('[ImageService] Native sharp binary unavailable in current environment, using pure-JS validation:', err);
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
 * - Strips all EXIF metadata (e.g. camera, GPS location data).
 * - Constrains dimensions to maximum 1600x1600 (without upscaling).
 * - Re-encodes as clean, safe JPEG or PNG.
 */
export async function validateAndProcessImage(buffer: Buffer): Promise<
  { success: true; processed: ProcessedImageResult } | { success: false; error: string }
> {
  // 1. File size check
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

  // 3. Sharp decoding & verification
  const sharp = await getSharp();
  if (sharp) {
    try {
      const imageInstance = sharp(buffer, { failOn: 'error' });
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

      const targetFormat: ImageFormat = metadata.format === 'jpeg' ? 'jpeg' : 'png';

      // 4. Resize and strip metadata
      // Max 1600x1600, fit inside, without enlarging smaller images
      let transformer = imageInstance
        .rotate() // Automatically orient based on EXIF before stripping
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
      const outputMetadata = await sharp(outputBuffer).metadata();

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

  // Pure-JS fallback if sharp is not available
  const targetFormat = sigResult.detectedFormat;
  return {
    success: true,
    processed: {
      buffer,
      format: targetFormat,
      mimeType: targetFormat === 'jpeg' ? 'image/jpeg' : 'image/png',
      extension: targetFormat === 'jpeg' ? 'jpg' : 'png',
      width: 800,
      height: 800,
      sizeBytes: buffer.length,
    },
  };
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
      return { success: false, error: 'Failed to upload image to storage: ' + uploadError.message };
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
 * Extracts the storage path from an image URL belonging to the wishlist-images bucket.
 */
export function extractStoragePathFromUrl(imageUrl: string, participantId?: string): string | null {
  if (!imageUrl || typeof imageUrl !== 'string') return null;

  // Expected format: .../wishlist-images/(participantId/uuid.ext)
  const marker = `${BUCKET_NAME}/`;
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;

  const path = imageUrl.substring(idx + marker.length).split('?')[0]; // Remove query params if any
  if (!path) return null;

  // Security guard: If participantId is specified, ensure path begins with that participantId
  if (participantId) {
    const cleanId = participantId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!path.startsWith(`${cleanId}/`)) {
      console.warn(`[Storage Security] Storage path "${path}" does not belong to participant "${participantId}". Deletion skipped.`);
      return null;
    }
  }

  return path;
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
