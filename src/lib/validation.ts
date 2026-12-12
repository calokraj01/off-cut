import { z } from "zod";
import { CATEGORY_IDS, CONDITION_IDS, UNITS, YEARS_OF_STUDY } from "./constants";

const trimmed = (min: number, max: number, label: string) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, min <= 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .transform((v) => (v ? v : null));

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be 72 characters or fewer.");

export const profileSchema = z.object({
  full_name: trimmed(2, 80, "Full name"),
  department: trimmed(2, 80, "Department"),
  year_of_study: z.enum(YEARS_OF_STUDY, { error: "Choose your year of study." }),
});

export const signUpSchema = profileSchema.extend({
  email: emailSchema,
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const materialSchema = z.object({
  name: trimmed(3, 80, "Material name"),
  category: z.enum(CATEGORY_IDS, { error: "Choose a category." }),
  description: trimmed(10, 1200, "Description"),
  quantity: z.coerce
    .number({ error: "Quantity must be a number." })
    .int("Quantity must be a whole number.")
    .min(0, "Quantity can’t be negative.")
    .max(500, "Quantity must be 500 or fewer."),
  unit: z.enum(UNITS, { error: "Choose a unit." }),
  dimensions: optionalText(80, "Dimensions"),
  condition: z.enum(CONDITION_IDS, { error: "Choose a condition." }),
  pickup_location_id: z.string().trim().min(1, "Choose a pickup location."),
  available_until: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "Enter a valid date.")
    .refine((v) => v === null || new Date(`${v}T23:59:59`).getTime() >= Date.now() - 86_400_000, "Date must be today or later."),
  notes: optionalText(400, "Notes"),
  keywords: z
    .string()
    .optional()
    .transform((v) =>
      Array.from(
        new Set(
          (v ?? "")
            .split(",")
            .map((k) => k.trim().toLowerCase())
            .filter((k) => k.length > 1 && k.length <= 24),
        ),
      ).slice(0, 8),
    ),
});
export type MaterialInput = z.output<typeof materialSchema>;

export const reserveSchema = z.object({
  material_id: z.string().min(1),
  quantity: z.coerce.number().int("Quantity must be a whole number.").min(1, "Reserve at least 1."),
  note: optionalText(300, "Note"),
});

export const pickupCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .transform((v) => v.replace(/^OC-?/, "").replace(/[^A-Z0-9]/g, ""))
  .pipe(z.string().length(6, "Pickup codes have 6 characters, e.g. OC-7KQ4MX."));

export const inventorySchema = z.object({
  quantity: z.coerce.number().int().min(0, "Quantity cannot be negative.").max(500),
  storage_location: optionalText(60, "Storage location"),
});

/** Turns a ZodError into a { field: message } map for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function formToObject(formData: FormData, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of keys) {
    const v = formData.get(key);
    if (typeof v === "string") out[key] = v;
  }
  return out;
}
