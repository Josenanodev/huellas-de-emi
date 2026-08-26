import {
  PET_IMAGE_MAIN_FIELD,
  PET_IMAGE_MAIN_FILENAME,
  PET_IMAGE_THUMB_FIELD,
  PET_IMAGE_THUMB_FILENAME,
} from './imageLimits';

export type UploadedPetImagePair = {
  id: string;
  mainUrl: string;
  thumbUrl: string;
};

export async function uploadPetImagePair(
  main: Blob,
  thumb: Blob,
  adminPassword: string,
): Promise<UploadedPetImagePair> {
  const formData = new FormData();
  formData.append(PET_IMAGE_MAIN_FIELD, main, PET_IMAGE_MAIN_FILENAME);
  formData.append(PET_IMAGE_THUMB_FIELD, thumb, PET_IMAGE_THUMB_FILENAME);

  const response = await fetch('/api/pet-images', {
    method: 'POST',
    headers: {
      'X-Admin-Password': adminPassword,
    },
    body: formData,
  });

  if (!response.ok) {
    let errorMessage = 'No se pudieron subir las imágenes';
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) errorMessage = body.error;
    } catch {
      // keep default
    }
    const error = new Error(errorMessage) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  return (await response.json()) as UploadedPetImagePair;
}

/** Fire-and-forget safe delete; failures are ignored (idempotent cleanup). */
export async function deletePetImagePair(
  id: string,
  adminPassword: string,
): Promise<void> {
  try {
    await fetch(`/api/pet-images/${id}`, {
      method: 'DELETE',
      headers: {
        'X-Admin-Password': adminPassword,
      },
    });
  } catch {
    // Ignore network errors on cleanup.
  }
}
