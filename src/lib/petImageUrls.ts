import {
  PET_IMAGE_MAIN_FILENAME,
  PET_IMAGE_THUMB_FILENAME,
} from '../utils/imageLimits';

const PET_IMAGE_PATH_PATTERN =
  /^\/api\/pet-images\/([a-f\d]{24})\/(image\.webp|image_t\.webp)$/i;

export function petImageMainUrl(id: string): string {
  return `/api/pet-images/${id}/${PET_IMAGE_MAIN_FILENAME}`;
}

export function petImageThumbUrl(id: string): string {
  return `/api/pet-images/${id}/${PET_IMAGE_THUMB_FILENAME}`;
}

export function parsePetImagePath(
  value: string,
): { id: string; variant: 'main' | 'thumb' } | null {
  const match = value.trim().match(PET_IMAGE_PATH_PATTERN);
  if (!match?.[1] || !match[2]) return null;

  const variant = match[2].toLowerCase() === PET_IMAGE_THUMB_FILENAME ? 'thumb' : 'main';
  return { id: match[1], variant };
}

/** Prefer square thumb for card grids when the image is a stored pet-image pair. */
export function displayThumbUrl(imageUrl: string): string {
  const parsed = parsePetImagePath(imageUrl);
  if (!parsed) return imageUrl;
  return petImageThumbUrl(parsed.id);
}

export function displayMainUrl(imageUrl: string): string {
  const parsed = parsePetImagePath(imageUrl);
  if (!parsed) return imageUrl;
  return petImageMainUrl(parsed.id);
}

export function isPetImageUrl(value: string): boolean {
  return parsePetImagePath(value) !== null;
}
