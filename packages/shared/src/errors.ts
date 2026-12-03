import {z} from 'zod';

/** Body of every non-2xx API response. `code` is stable and maps to a translated message in the UI. */
export const ApiErrorBody = z.object({
  code: z.string(),
  message: z.string().optional(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBody>;
