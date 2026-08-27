import {
  PET_IMAGE_MAIN_PATH,
  PET_IMAGE_THUMB_PATH,
} from '../utils/imageLimits';

/** Accept both legacy (.../image.webp) and current (.../main) serve paths. */
const PET_IMAGE_PATH_PATTERN =
  /^\/api\/pet-images\/([a-f\d]{24})\/(image\.webp|image_t\.webp|main|thumb)$/i;

export function petImageMainUrl(id: string): string {
  return `/api/pet-images/${id}/${PET_IMAGE_MAIN_PATH}`;
}

export function petImageThumbUrl(id: string): string {
  return `/api/pet-images/${id}/${PET_IMAGE_THUMB_PATH}`;
}

export function parsePetImagePath(
  value: string,
): { id: string; variant: 'main' | 'thumb' } | null {
  const match = value.trim().match(PET_IMAGE_PATH_PATTERN);
  if (!match?.[1] || !match[2]) return null;

  const segment = match[2].toLowerCase();
  const variant =
    segment === PET_IMAGE_THUMB_PATH || segment === 'image_t.webp' ? 'thumb' : 'main';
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
