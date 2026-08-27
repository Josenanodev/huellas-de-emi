import PetImage from './models/PetImage';
import { isRealWebpBuffer } from './webpValidate';
import {
  MAX_MAIN_WEBP_BYTES,
  MAX_THUMB_WEBP_BYTES,
  PET_IMAGE_MAIN_FIELD,
  PET_IMAGE_THUMB_FIELD,
} from '../utils/imageLimits';
import { petImageMainUrl, petImageThumbUrl } from './petImageUrls';

export type PetImagePairResult = {
  id: string;
  mainUrl: string;
  thumbUrl: string;
};

export class PetImageValidationError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 413,
  ) {
    super(message);
    this.name = 'PetImageValidationError';
  }
}

async function readWebpPart(
  formData: FormData,
  field: string,
  maxBytes: number,
  label: string,
): Promise<Buffer> {
  const value = formData.get(field);
  if (!isUploadBlob(value)) {
    throw new PetImageValidationError(`Missing ${label} image`, 400);
  }

  if (value.type && value.type !== 'image/webp') {
    throw new PetImageValidationError(`Invalid ${label} MIME type`, 400);
  }

  if (value.size > maxBytes) {
    throw new PetImageValidationError(`${label} image too large`, 413);
  }

  const buffer = Buffer.from(await value.arrayBuffer());
  if (buffer.byteLength === 0) {
    throw new PetImageValidationError(`Missing ${label} image`, 400);
  }

  if (buffer.byteLength > maxBytes) {
    throw new PetImageValidationError(`${label} image too large`, 413);
  }

  if (!isRealWebpBuffer(buffer)) {
    throw new PetImageValidationError(`Invalid ${label} WebP signature`, 400);
  }

  return buffer;
}

type UploadBlob = {
  type: string;
  size: number;
  arrayBuffer: () => Promise<ArrayBuffer>;
};

function isUploadBlob(value: FormDataEntryValue | null): value is FormDataEntryValue & UploadBlob {
  return (
    typeof value === 'object' &&
    value !== null &&
    'arrayBuffer' in value &&
    typeof (value as UploadBlob).arrayBuffer === 'function' &&
    typeof (value as UploadBlob).size === 'number'
  );
}

export async function readPetImagePairFromFormData(
  formData: FormData,
): Promise<{ main: Buffer; thumb: Buffer }> {
  const [main, thumb] = await Promise.all([
    readWebpPart(formData, PET_IMAGE_MAIN_FIELD, MAX_MAIN_WEBP_BYTES, 'main'),
    readWebpPart(formData, PET_IMAGE_THUMB_FIELD, MAX_THUMB_WEBP_BYTES, 'thumb'),
  ]);

  return { main, thumb };
}

export async function createPetImagePair(
  main: Buffer,
  thumb: Buffer,
): Promise<PetImagePairResult> {
  const doc = await PetImage.create({
    main,
    thumb,
    mainSize: main.byteLength,
    thumbSize: thumb.byteLength,
  });

  const id = String(doc._id);
  return {
    id,
    mainUrl: petImageMainUrl(id),
    thumbUrl: petImageThumbUrl(id),
  };
}

/**
 * Replace: write the new pair first, return it; caller persists DB refs,
 * then deletes the old id. Never delete old before the new id is saved.
 */
export async function createReplacementPetImagePair(
  formData: FormData,
): Promise<PetImagePairResult> {
  const { main, thumb } = await readPetImagePairFromFormData(formData);
  return createPetImagePair(main, thumb);
}

export async function deletePetImageById(id: string): Promise<boolean> {
  if (!/^[a-f\d]{24}$/i.test(id)) return false;
  const result = await PetImage.deleteOne({ _id: id });
  return (result.deletedCount ?? 0) > 0;
}

export async function getPetImageVariant(
  id: string,
  variant: 'main' | 'thumb',
): Promise<Buffer | null> {
  if (!/^[a-f\d]{24}$/i.test(id)) return null;

  const projection = variant === 'main' ? { main: 1 } : { thumb: 1 };
  const doc = await PetImage.findById(id, projection).lean();
  if (!doc) return null;

  const bytes = variant === 'main' ? doc.main : doc.thumb;
  return toNodeBuffer(bytes);
}

function toNodeBuffer(value: unknown): Buffer | null {
  if (!value) return null;
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);

  if (typeof value === 'object' && value !== null) {
    const record = value as { buffer?: ArrayBufferView | ArrayBuffer; data?: number[] };
    if (record.buffer instanceof ArrayBuffer) {
      return Buffer.from(record.buffer);
    }
    if (ArrayBuffer.isView(record.buffer)) {
      return Buffer.from(record.buffer.buffer, record.buffer.byteOffset, record.buffer.byteLength);
    }
    if (Array.isArray(record.data)) {
      return Buffer.from(record.data);
    }
  }

  try {
    return Buffer.from(value as ArrayBuffer);
  } catch {
    return null;
  }
}

export function petImageCacheHeaders(): HeadersInit {
  return {
    'Content-Type': 'image/webp',
    'Cache-Control': 'public, max-age=31536000, immutable',
  };
}

export function unauthorizedResponse(): Response {
  return new Response(JSON.stringify({ error: 'Unauthorized' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function validationErrorResponse(error: unknown): Response | null {
  if (!(error instanceof PetImageValidationError)) return null;
  return new Response(JSON.stringify({ error: error.message }), {
    status: error.status,
    headers: { 'Content-Type': 'application/json' },
  });
}
