import type { APIRoute } from 'astro';
import { checkAdmin } from '../../../../utils/auth';
import { connectDB } from '../../../../lib/db';
import {
  deletePetImageById,
  unauthorizedResponse,
} from '../../../../lib/petImageStorage';

export const DELETE: APIRoute = async (context) => {
  try {
    await connectDB();

    if (!checkAdmin(context)) {
      return unauthorizedResponse();
    }

    const id = context.params.id;
    if (!id) {
      return new Response(JSON.stringify({ error: 'Invalid image id' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Idempotent: missing id still returns success.
    await deletePetImageById(id);

    return new Response(null, { status: 204 });
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
