import { z } from 'zod';
import { ACCEPTED_MIME_TYPES, maxBytesForMime } from '@/lib/media';
import { parseMoneyToMinor } from '@/lib/money';

const trimmed = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v.length === 0 ? null : v))
    .nullable();

const uuidOrNull = z
  .string()
  .trim()
  .transform((v) => (v.length === 0 ? null : v))
  .nullable()
  .refine((v) => v === null || z.string().uuid().safeParse(v).success, {
    message: 'Invalid asset reference.',
  });

export const themeSchema = z.enum(['light', 'dark', 'system']);
export const statusSchema = z.enum(['draft', 'published']);
export const displayModeSchema = z.enum(['contained', 'wide', 'full_bleed', 'paired']);

export const navItemSchema = z.object({
  label: trimmed(40).min(1, 'Label is required.'),
  href: trimmed(200).min(1, 'Link is required.'),
  visible: z.boolean(),
});

export const socialLinkSchema = z.object({
  label: trimmed(40).min(1, 'Label is required.'),
  href: trimmed(300).min(1, 'Link is required.'),
});

export const siteSettingsSchema = z.object({
  site_name: trimmed(80).min(1, 'Site name is required.'),
  wordmark: trimmed(80).min(1, 'Wordmark is required.'),
  logo_light_asset_id: uuidOrNull,
  logo_dark_asset_id: uuidOrNull,
  default_theme: themeSchema,
  nav_items: z.array(navItemSchema).max(8),
  social_links: z.array(socialLinkSchema).max(10),
  contact_email: optionalText(160).refine(
    (v) => v === null || z.string().email().safeParse(v).success,
    { message: 'Enter a valid email address.' },
  ),
  contact_phone: optionalText(60),
  footer_text: trimmed(200),
  seo_title: trimmed(120).min(1, 'SEO title is required.'),
  seo_description: trimmed(300),
  contact_form_enabled: z.boolean(),
});

export const heroSettingsSchema = z.object({
  enabled: z.boolean(),
  title: trimmed(120).min(1, 'Hero title is required.'),
  cta_label: trimmed(40).min(1, 'CTA label is required.'),
  hero_asset_id: uuidOrNull,
  poster_asset_id: uuidOrNull,
  overlay_opacity: z.coerce.number().min(0).max(1),
  focal_x: z.coerce.number().min(0).max(100),
  focal_y: z.coerce.number().min(0).max(100),
  display_mode: z.enum(['once_per_session', 'every_load']),
  transition_duration: z.coerce.number().int().min(300).max(1200),
});

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const projectSchema = z.object({
  title: trimmed(140).min(1, 'Title is required.'),
  slug: trimmed(140)
    .min(1, 'Slug is required.')
    .regex(SLUG_PATTERN, 'Use lowercase letters, numbers and single hyphens.'),
  short_description: optionalText(280),
  description: optionalText(6000),
  category: optionalText(80),
  client: optionalText(120),
  project_year: z
    .string()
    .trim()
    .transform((v) => (v.length === 0 ? null : Number(v)))
    .nullable()
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1900 && v <= 2200), {
      message: 'Enter a four-digit year.',
    }),
  credits: optionalText(1000),
  location: optionalText(160),
  cover_asset_id: uuidOrNull,
  is_featured: z.boolean(),
  featured_order: z.coerce.number().int().min(0).max(999),
  status: statusSchema,
  seo_title: optionalText(120),
  seo_description: optionalText(300),
});

export const pageSectionSchema = z.object({
  id: z.string().min(1),
  section_type: z.string().min(1).max(60),
  content: z.record(z.string(), z.unknown()),
  sort_order: z.coerce.number().int().min(0).max(999),
  is_visible: z.boolean(),
});

export const pageEditorSchema = z.object({
  page_slug: z.enum(['home', 'about', 'contact']),
  sections: z.array(pageSectionSchema).max(30),
});

export const mediaAssetMetadataSchema = z.object({
  id: z.string().uuid(),
  alt_text: trimmed(300),
  caption: optionalText(500),
});

/** Server-side revalidation of what the browser uploaded. */
export const mediaRecordSchema = z
  .object({
    storage_path: trimmed(400).min(1),
    original_filename: trimmed(300).min(1),
    mime_type: z.string().refine((v) => ACCEPTED_MIME_TYPES.includes(v), {
      message: 'Unsupported file type.',
    }),
    size_bytes: z.coerce.number().int().min(1),
    width: z.coerce.number().int().positive().nullable(),
    height: z.coerce.number().int().positive().nullable(),
    alt_text: trimmed(300).default(''),
  })
  .refine((v) => v.size_bytes <= maxBytesForMime(v.mime_type), {
    message: 'File exceeds the size limit for its type.',
    path: ['size_bytes'],
  });

export const projectMediaItemSchema = z.object({
  media_asset_id: z.string().uuid(),
  sort_order: z.coerce.number().int().min(0).max(999),
  alt_text: optionalText(300),
  caption: optionalText(500),
  display_mode: displayModeSchema,
});

export const projectMediaSchema = z.object({
  project_id: z.string().uuid(),
  items: z.array(projectMediaItemSchema).max(200),
});

export const contactSchema = z.object({
  name: trimmed(120).min(1, 'Please tell me your name.'),
  email: trimmed(200).email('Enter a valid email address.'),
  message: trimmed(4000).min(10, 'Please add a little more detail.'),
  // Honeypot: real people never fill this in. Deliberately permissive so a bot
  // that fills it gets a normal-looking success rather than a field error that
  // would tell it what happened. See submitContactForm.
  website: z.string().max(200).optional(),
});

export const loginSchema = z.object({
  email: trimmed(200).email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

/** Flattens a ZodError into the `{ field: message }` shape the forms render. */

/* ---------------------------------------------------------------------------
 * Booking platform (Phase 2)
 *
 * Prices arrive from forms as major-unit strings ("1500.50") and are stored as
 * integer minor units. The transform below is the single place that conversion
 * happens for admin input.
 * ------------------------------------------------------------------------ */

const moneyMinor = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const minor = parseMoneyToMinor(v);
    if (minor === null) {
      ctx.addIssue({ code: 'custom', message: 'Enter an amount like 1500 or 1500.50.' });
      return z.NEVER;
    }
    return minor;
  });

export const availabilityStatusSchema = z.enum([
  'available',
  'booked',
  'not_working',
  'unavailable',
  'break',
  'premium_only',
]);

export const blockStatusSchema = z.enum(['not_working', 'unavailable', 'break']);

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.');

export const serviceSchema = z.object({
  id: z.string().uuid().optional(),
  name: trimmed(120).min(1, 'Name is required.'),
  slug: trimmed(120)
    .min(1, 'Slug is required.')
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens.'),
  category: trimmed(60).min(1, 'Category is required.'),
  description: optionalText(2000),
  price: moneyMinor,
  duration_minutes: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === '') return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n <= 0) {
        ctx.addIssue({ code: 'custom', message: 'Enter a whole number of minutes.' });
        return z.NEVER;
      }
      return n;
    })
    .nullable(),
  cover_asset_id: uuidOrNull,
  is_active: z.boolean(),
});

export const addonSchema = z.object({
  id: z.string().uuid().optional(),
  service_id: uuidOrNull,
  name: trimmed(120).min(1, 'Name is required.'),
  description: optionalText(1000),
  price: moneyMinor,
  is_active: z.boolean(),
});

export const bookingSettingsSchema = z.object({
  currency: trimmed(8).min(1, 'Currency is required.'),
  deposit_percent: z.coerce
    .number()
    .int('Use a whole percentage.')
    .min(0, 'Cannot be below 0%.')
    .max(100, 'Cannot exceed 100%.'),
  premium_fee_mode: z.enum(['fixed', 'percent']),
  // A fixed premium is money; a percentage is a plain number. Validated
  // against the mode in the action, where both fields are visible together.
  premium_fee_value: z.string().trim(),
  premium_description: trimmed(500).min(1, 'Tell customers why the date costs more.'),
  default_day_status: z.enum(['available', 'unavailable']),
  min_notice_days: z.coerce.number().int().min(0, 'Cannot be negative.'),
  max_advance_days: z.coerce.number().int().min(1, 'Must be at least one day.'),
  bookings_paused_from: isoDate.nullable().or(z.literal('').transform(() => null)),
});

export const availabilityDaySchema = z.object({
  day: isoDate,
  status: availabilityStatusSchema,
  note: optionalText(300),
  premium_fee: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === '') return null;
      const minor = parseMoneyToMinor(v);
      if (minor === null) {
        ctx.addIssue({ code: 'custom', message: 'Enter an amount like 500.' });
        return z.NEVER;
      }
      return minor;
    })
    .nullable(),
});

export const availabilityBlockSchema = z
  .object({
    id: z.string().uuid().optional(),
    starts_on: isoDate,
    // Empty means "until further notice".
    ends_on: isoDate.nullable().or(z.literal('').transform(() => null)),
    status: blockStatusSchema,
    reason: optionalText(300),
  })
  .refine((v) => v.ends_on === null || v.ends_on >= v.starts_on, {
    message: 'The end date cannot be before the start date.',
    path: ['ends_on'],
  });

/** One reference file already uploaded to the private bucket. */
export const inspirationFileSchema = z.object({
  storage_path: trimmed(400).min(1),
  original_filename: trimmed(200).min(1),
  mime_type: trimmed(120).min(1),
  size_bytes: z.coerce.number().int().min(0),
});

export const bookingRequestSchema = z.object({
  name: trimmed(120).min(1, 'Please tell us your name.'),
  email: trimmed(200).email('Enter an email address you can access.'),
  phone: trimmed(40).min(6, 'Enter a phone number we can reach you on.'),
  event_date: isoDate,
  concept: trimmed(4000).min(10, 'Tell us a little more about the project.'),
  // Maps of id -> quantity. Validated against the database in the action;
  // nothing the browser sends about price is trusted.
  services: z.record(z.string().uuid(), z.coerce.number().int().min(0).max(20)),
  addons: z.record(z.string().uuid(), z.coerce.number().int().min(0).max(20)),
  payment_choice: z.enum(['full', 'deposit']),
  files: z.array(inspirationFileSchema).max(10, 'Ten files maximum.'),
  // Honeypot, same convention as contactSchema.
  website: z.string().max(200).optional(),
});

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
