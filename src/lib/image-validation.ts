import sharp from 'sharp';

export const KNOWLEDGE_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
export const KNOWLEDGE_IMAGE_MIN_DIMENSION = 600;
export const KNOWLEDGE_IMAGE_MAX_DIMENSION = 8000;

export interface ValidatedImage {
  format: 'jpeg' | 'png' | 'webp' | 'avif';
  mime: string;
  width: number;
  height: number;
}

const FORMAT_TO_MIME: Record<string, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};

/** Magic-byte checks so a renamed non-image cannot pass on MIME alone. */
export function detectImageSignature(buffer: Buffer): ValidatedImage['format'] | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) {
    return 'png';
  }
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  if (
    buffer.toString('ascii', 4, 8) === 'ftyp' &&
    ['avif', 'avis'].includes(buffer.toString('ascii', 8, 12))
  ) {
    return 'avif';
  }
  return null;
}

export async function validateKnowledgeImage(
  buffer: Buffer,
  declaredMime: string,
  options: { minDimension?: number } = {}
): Promise<{ ok: true; value: ValidatedImage } | { ok: false; error: string }> {
  if (!buffer?.length || buffer.length > KNOWLEDGE_IMAGE_MAX_BYTES) {
    return { ok: false, error: 'Image must be 4 MB or smaller.' };
  }
  const signature = detectImageSignature(buffer);
  if (!signature) return { ok: false, error: 'File content is not a recognised JPEG, PNG, WebP or AVIF image.' };

  const expectedMime = FORMAT_TO_MIME[signature];
  const normalizedMime = String(declaredMime || '').toLowerCase().trim();
  const acceptedMimes = new Set([expectedMime, 'image/jpg']);
  if (normalizedMime && !acceptedMimes.has(normalizedMime)) {
    return { ok: false, error: 'Declared file type does not match the image contents.' };
  }
  if (signature === 'jpeg' && normalizedMime === 'image/png') {
    return { ok: false, error: 'Declared file type does not match the image contents.' };
  }

  try {
    const metadata = await sharp(buffer, { limitInputPixels: 64_000_000 }).metadata();
    if (!metadata.width || !metadata.height) return { ok: false, error: 'Could not read image dimensions.' };
    const min = options.minDimension ?? KNOWLEDGE_IMAGE_MIN_DIMENSION;
    if (metadata.width < min || metadata.height < min) {
      return { ok: false, error: `Image must be at least ${min}×${min} pixels.` };
    }
    if (metadata.width > KNOWLEDGE_IMAGE_MAX_DIMENSION || metadata.height > KNOWLEDGE_IMAGE_MAX_DIMENSION) {
      return { ok: false, error: `Image must not exceed ${KNOWLEDGE_IMAGE_MAX_DIMENSION} pixels per side.` };
    }
    return {
      ok: true,
      value: {
        format: signature,
        mime: expectedMime,
        width: metadata.width,
        height: metadata.height,
      },
    };
  } catch {
    return { ok: false, error: 'Malformed or unsupported image file.' };
  }
}
