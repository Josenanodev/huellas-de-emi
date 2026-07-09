export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const;

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'] as const;

export const ALLOWED_IMAGE_ACCEPT = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.heic',
  '.heif',
].join(',');

export const ALLOWED_IMAGE_FORMATS_LABEL = 'JPG, PNG, WebP o HEIC (fotos de iPhone)';

/** Raw uploads are optimized client-side before save. */
export const MAX_RAW_IMAGE_FILE_SIZE = 20 * 1024 * 1024;

const EXTENSION_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
};

export function getImageFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex < 0) return '';
  return fileName.slice(dotIndex).toLowerCase();
}

export function getImageMimeType(file: File): string {
  const normalizedType = file.type.trim().toLowerCase();
  if (normalizedType) return normalizedType;
  return EXTENSION_TO_MIME[getImageFileExtension(file.name)] || '';
}

export function isHeicImageFile(file: File): boolean {
  const mimeType = getImageMimeType(file);
  if (mimeType === 'image/heic' || mimeType === 'image/heif') return true;

  const extension = getImageFileExtension(file.name);
  return extension === '.heic' || extension === '.heif';
}

export function isAllowedImageFile(file: File): boolean {
  const mimeType = getImageMimeType(file);
  if (ALLOWED_IMAGE_MIME_TYPES.includes(mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return true;
  }

  const extension = getImageFileExtension(file.name);
  return ALLOWED_IMAGE_EXTENSIONS.includes(extension as (typeof ALLOWED_IMAGE_EXTENSIONS)[number]);
}

export async function prepareImageFileForUpload(file: File): Promise<File> {
  if (!isHeicImageFile(file)) return file;

  const { default: heic2any } = await import('heic2any');
  const converted = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.9,
  });

  const blob = Array.isArray(converted) ? converted[0] : converted;
  if (!(blob instanceof Blob)) {
    throw new Error('No se pudo convertir la imagen HEIC');
  }

  const baseName = file.name.replace(/\.(heic|heif)$/i, '') || 'image';
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
}
