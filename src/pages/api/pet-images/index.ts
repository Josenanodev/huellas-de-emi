import type { APIRoute } from 'astro';
import { checkAdmin } from '../../../utils/auth';
import { connectDB } from '../../../lib/db';
import {
  createPetImagePair,
  readPetImagePairFromFormData,
  unauthorizedResponse,
  validationErrorResponse,
} from '../../../lib/petImageStorage';

export const POST: APIRoute = async (context) => {
  try {
    await connectDB();

    if (!checkAdmin(context)) {
      return unauthorizedResponse();
    }

    const formData = await context.request.formData();
    const { main, thumb } = await readPetImagePairFromFormData(formData);
    const pair = await createPetImagePair(main, thumb);

    return new Response(JSON.stringify(pair), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const validationResponse = validationErrorResponse(error);
    if (validationResponse) return validationResponse;

    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
