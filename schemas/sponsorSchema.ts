import { z } from "zod";

import { objectIdSchema } from "./objectId";

export const MAX_SPONSORS = 12;

export const sponsorSchema = z.object({
  _id: objectIdSchema.optional(),
  name: z.string().trim().min(1, "Name is required.").max(80),
  image_url: z.string().url(),
  order: z.number().int().nonnegative(),
  created_at: z.coerce.date().optional(),
  updated_at: z.coerce.date().optional(),
});

export const sponsorInputSchema = sponsorSchema.pick({
  name: true,
  image_url: true,
});

export const sponsorOrderSchema = sponsorSchema.pick({
  order: true,
});

export type Sponsor = z.infer<typeof sponsorSchema>;
export type SponsorInput = z.infer<typeof sponsorInputSchema>;
