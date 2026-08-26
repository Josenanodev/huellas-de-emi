import type { APIRoute } from 'astro';
import { connectDB } from '../../../../lib/db';
import {
  getPetImageVariant,
  petImageCacheHeaders,
} from '../../../../lib/petImageStorage';
import {
  PET_IMAGE_MAIN_FILENAME,
  PET_IMAGE_THUMB_FILENAME,
} from '../../../../utils/imageLimits';

function variantFromFile(file: string | undefined): 'main' | 'thumb' | null {
  if (!file) return null;
  const normalized = file.toLowerCase();
  if (normalized === PET_IMAGE_MAIN_FILENAME) return 'main';
  if (normalized === PET_IMAGE_THUMB_FILENAME) return 'thumb';
  return null;
}

export const GET: APIRoute = async (context) => {
  try {
    await connectDB();

    const id = context.params.id;
    const variant = variantFromFile(context.params.file);
    if (!id || !variant) {
      return new Response('Not found', { status: 404 });
    }

    const bytes = await getPetImageVariant(id, variant);
    if (!bytes) {
      return new Response('Not found', { status: 404 });
    }

    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: petImageCacheHeaders(),
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
