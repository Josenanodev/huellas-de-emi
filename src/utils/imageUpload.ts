import { MAX_STORED_IMAGE_CHARS } from './imageLimits';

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
export const MAX_RAW_IMAGE_FILE_SIZE = 30 * 1024 * 1024;

const EXTENSION_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
};

const MAX_IMAGE_DIMENSIONS = [1280, 1024, 800, 640];
const IMAGE_QUALITIES = [0.72, 0.6, 0.5, 0.4, 0.3];

export class OptimizedImageTooLargeError extends Error {
  constructor(public readonly dataUrlLength: number) {
    super('Optimized image too large');
    this.name = 'OptimizedImageTooLargeError';
  }
}

interface LoadedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup?: () => void;
}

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

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No se pudo leer la imagen'));
    image.src = src;
  });
}

async function loadImageSource(source: File | Blob | string): Promise<LoadedImage> {
  if (typeof source === 'string') {
    const image = await loadHtmlImage(source);
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
  }

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to object URLs when ImageBitmap is unavailable.
    }
  }

  const objectUrl = URL.createObjectURL(source);
  try {
    const image = await loadHtmlImage(objectUrl);
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('No se pudo convertir la imagen'));
    reader.readAsDataURL(blob);
  });
}

async function renderImageToDataUrl(
  loadedImage: LoadedImage,
  maxDimension: number,
  quality: number,
): Promise<string | null> {
  const scale = Math.min(1, maxDimension / Math.max(loadedImage.width, loadedImage.height));
  const width = Math.max(1, Math.round(loadedImage.width * scale));
  const height = Math.max(1, Math.round(loadedImage.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) return null;

  context.drawImage(loadedImage.source, 0, 0, width, height);

  const blob =
    (await canvasToBlob(canvas, 'image/jpeg', quality)) ||
    (await canvasToBlob(canvas, 'image/webp', quality));

  if (!blob) return null;

  return blobToDataUrl(blob);
}

export async function optimizeImageToDataUrl(source: File | Blob | string): Promise<string> {
  const loadedImage = await loadImageSource(source);

  try {
    let smallestDataUrl = '';

    for (const maxDimension of MAX_IMAGE_DIMENSIONS) {
      for (const quality of IMAGE_QUALITIES) {
        const dataUrl = await renderImageToDataUrl(loadedImage, maxDimension, quality);
        if (!dataUrl) continue;

        if (dataUrl.length <= MAX_STORED_IMAGE_CHARS) {
          return dataUrl;
        }

        if (!smallestDataUrl || dataUrl.length < smallestDataUrl.length) {
          smallestDataUrl = dataUrl;
        }
      }
    }

    throw new OptimizedImageTooLargeError(smallestDataUrl.length);
  } finally {
    loadedImage.cleanup?.();
  }
}

export async function prepareImageFileForUpload(file: File): Promise<File> {
  if (!isHeicImageFile(file)) return file;

  const { default: heic2any } = await import('heic2any');
  const converted = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.82,
  });

  const blob = Array.isArray(converted) ? converted[0] : converted;
  if (!(blob instanceof Blob)) {
    throw new Error('No se pudo convertir la imagen HEIC');
  }

  const baseName = file.name.replace(/\.(heic|heif)$/i, '') || 'image';
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
}
