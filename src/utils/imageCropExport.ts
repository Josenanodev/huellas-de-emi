import {
  MAIN_ASPECT,
  THUMB_ASPECT,
  outputMainSize,
  outputThumbSize,
  sourceRect,
  type Gesture,
  type Size,
} from './imageGeometry';
import {
  ALLOWED_CROP_IMAGE_EXTENSIONS,
  ALLOWED_CROP_IMAGE_MIME_TYPES,
  MAIN_WEBP_QUALITY,
  MAX_RAW_IMAGE_FILE_SIZE,
  THUMB_WEBP_QUALITY,
} from './imageLimits';

export type DecodedImageSource = {
  source: CanvasImageSource;
  size: Size;
  cleanup: () => void;
};

export class ImageCropError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'invalid_type'
      | 'file_too_large'
      | 'decode_failed'
      | 'webp_unsupported',
  ) {
    super(message);
    this.name = 'ImageCropError';
  }
}

const EXTENSION_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function getExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex < 0) return '';
  return fileName.slice(dotIndex).toLowerCase();
}

export function getCropImageMimeType(file: File): string {
  const normalized = file.type.trim().toLowerCase();
  if (normalized) return normalized;
  return EXTENSION_TO_MIME[getExtension(file.name)] || '';
}

export function isAllowedCropImageFile(file: File): boolean {
  const mimeType = getCropImageMimeType(file);
  if (ALLOWED_CROP_IMAGE_MIME_TYPES.includes(mimeType as (typeof ALLOWED_CROP_IMAGE_MIME_TYPES)[number])) {
    return true;
  }
  const extension = getExtension(file.name);
  return ALLOWED_CROP_IMAGE_EXTENSIONS.includes(
    extension as (typeof ALLOWED_CROP_IMAGE_EXTENSIONS)[number],
  );
}

export function assertAllowedCropImageFile(file: File): void {
  if (!isAllowedCropImageFile(file)) {
    throw new ImageCropError(
      'Formato de imagen no permitido. Usa JPG, PNG o WebP.',
      'invalid_type',
    );
  }
  if (file.size > MAX_RAW_IMAGE_FILE_SIZE) {
    throw new ImageCropError(
      'La imagen supera el máximo de 25 MB.',
      'file_too_large',
    );
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('decode failed'));
    image.src = src;
  });
}

/**
 * Decode with EXIF orientation applied when possible.
 * Prefer createImageBitmap; fall back to Image + object URL.
 */
export async function decodeImageFile(file: File): Promise<DecodedImageSource> {
  assertAllowedCropImageFile(file);

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        size: { w: bitmap.width, h: bitmap.height },
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to Image + object URL.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadHtmlImage(objectUrl);
    return {
      source: image,
      size: { w: image.naturalWidth, h: image.naturalHeight },
      cleanup: () => {
        URL.revokeObjectURL(objectUrl);
        image.removeAttribute('src');
      },
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    throw new ImageCropError(
      'No se pudo leer la imagen. Prueba con otro archivo JPG, PNG o WebP.',
      'decode_failed',
    );
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function exportWebpFromSource(
  source: CanvasImageSource,
  sourceSize: Size,
  gesture: Gesture,
  aspect: number,
  quality: number,
  sizeForOutput: (crop: Size) => Size,
): Promise<Blob> {
  const crop = sourceRect(sourceSize, gesture, aspect);
  const out = sizeForOutput(crop);
  const canvas = document.createElement('canvas');
  canvas.width = out.w;
  canvas.height = out.h;

  const context = canvas.getContext('2d');
  if (!context) {
    canvas.width = 0;
    canvas.height = 0;
    throw new ImageCropError(
      'Tu navegador no pudo preparar el lienzo de exportación.',
      'webp_unsupported',
    );
  }

  context.drawImage(
    source,
    crop.x,
    crop.y,
    crop.w,
    crop.h,
    0,
    0,
    out.w,
    out.h,
  );

  const blob = await canvasToBlob(canvas, 'image/webp', quality);
  canvas.width = 0;
  canvas.height = 0;

  if (!blob || blob.type !== 'image/webp') {
    throw new ImageCropError(
      'Tu navegador no soporta exportar WebP. Actualiza el navegador e intenta de nuevo.',
      'webp_unsupported',
    );
  }

  return blob;
}

export async function exportCroppedWebpPair(
  source: CanvasImageSource,
  sourceSize: Size,
  gesture: Gesture,
): Promise<{ main: Blob; thumb: Blob }> {
  const [main, thumb] = await Promise.all([
    exportWebpFromSource(
      source,
      sourceSize,
      gesture,
      MAIN_ASPECT,
      MAIN_WEBP_QUALITY,
      outputMainSize,
    ),
    exportWebpFromSource(
      source,
      sourceSize,
      gesture,
      THUMB_ASPECT,
      THUMB_WEBP_QUALITY,
      outputThumbSize,
    ),
  ]);

  return { main, thumb };
}

export function drawCropPreview(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  sourceSize: Size,
  gesture: Gesture,
  aspect: number,
): void {
  const crop = sourceRect(sourceSize, gesture, aspect);
  const context = canvas.getContext('2d');
  if (!context) return;

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    source,
    crop.x,
    crop.y,
    crop.w,
    crop.h,
    0,
    0,
    canvas.width,
    canvas.height,
  );
}
