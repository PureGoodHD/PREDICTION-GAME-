import { z } from "zod";

const unitValue = z.number().min(0).max(1);

export const playerIdSchema = z.string().uuid();
export const playerBodySchema = z.object({ id: playerIdSchema }).strict();
export const featuresSchema = z.object({
  size: z.number().min(0).max(1),
  spread: z.number().min(0).max(4),
  thumb: z.number().min(0).max(4),
  curled: unitValue,
  fingers: z.object({
    thumb: unitValue,
    index: unitValue,
    middle: unitValue,
    ring: unitValue,
    pinky: unitValue
  }).strict()
}).strict();

export const readingBodySchema = z.object({ features: featuresSchema, mature: z.boolean().optional() }).strict();
export const ratingBodySchema = z.object({ action: z.enum(["accept", "argue", "reroll"]) }).strict();
export const matureBodySchema = z.union([
  z.object({ confirmed: z.literal(true) }).strict(),
  z.object({ enabled: z.literal(false) }).strict(),
  z.object({ confirmed: z.literal(false) }).strict()
]);
export const feedbackBodySchema = z.object({
  kind: z.enum(["bug", "fortune", "other"]),
  message: z.string().trim().min(1).max(1200)
}).strict();
