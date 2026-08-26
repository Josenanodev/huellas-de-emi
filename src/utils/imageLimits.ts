/** Shared image limits for client crop/export and server validation. */

export const MAX_IMAGE_COUNT = 6;

/** Legacy data-URL storage cap (existing pets). */
export const MAX_STORED_IMAGE_CHARS = 450 * 1024;

/** Input file before crop (JPG / PNG / WebP only). */
export const MAX_RAW_IMAGE_FILE_SIZE = 25 * 1024 * 1024;

/** Exported main WebP (server rejects above this). */
export const MAX_MAIN_WEBP_BYTES = 2 * 1024 * 1024;

/** Exported thumb WebP (server rejects above this). */
export const MAX_THUMB_WEBP_BYTES = 256 * 1024;

export const MAIN_WEBP_QUALITY = 0.85;
export const THUMB_WEBP_QUALITY = 0.73;

export const ALLOWED_CROP_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_CROP_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;

export const ALLOWED_CROP_IMAGE_ACCEPT = [
  'image/jpeg',
  'image/png',
  'image/webp',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
].join(',');

export const ALLOWED_CROP_IMAGE_FORMATS_LABEL = 'JPG, PNG o WebP';

export const PET_IMAGE_MAIN_FILENAME = 'image.webp';
export const PET_IMAGE_THUMB_FILENAME = 'image_t.webp';
export const PET_IMAGE_MAIN_FIELD = 'main';
export const PET_IMAGE_THUMB_FIELD = 'thumb';
