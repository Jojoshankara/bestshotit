// Hand-authored to match supabase/migrations/*.sql.
// Regenerate with `supabase gen types typescript` once the CLI is linked.

export type Theme = 'light' | 'dark' | 'system';
export type PublishStatus = 'draft' | 'published';
export type MediaKind = 'image' | 'video' | 'animation';
export type HeroDisplayMode = 'once_per_session' | 'every_load';
export type MediaDisplayMode = 'contained' | 'wide' | 'full_bleed' | 'paired';

export type NavItem = { label: string; href: string; visible: boolean };
export type SocialLink = { label: string; href: string };

export type MediaAsset = {
  id: string;
  storage_bucket: string;
  storage_path: string;
  original_filename: string;
  mime_type: string;
  kind: MediaKind;
  size_bytes: number;
  width: number | null;
  height: number | null;
  aspect_ratio: number | null;
  alt_text: string;
  caption: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

/* ---------------------------------------------------------------------------
 * Booking, payments and client projects (0004/0005).
 *
 * `Job` is client work booked through the site. `Project` above is the public
 * portfolio — deliberately separate tables.
 *
 * Every *_minor field is an integer in the currency's minor unit (pesewas for
 * GHS), never a float.
 * ------------------------------------------------------------------------ */

export type AvailabilityStatus =
  'available' | 'booked' | 'not_working' | 'unavailable' | 'break' | 'premium_only';

export type BlockStatus = 'not_working' | 'unavailable' | 'break';
export type ConsultationStatus = 'new' | 'reviewed' | 'converted' | 'archived';

export type BookingStatus =
  'pending' | 'confirmed' | 'paid' | 'partially_paid' | 'completed' | 'cancelled';

export type PaymentProvider = 'paystack' | 'manual' | 'dev';
export type PaymentKind = 'deposit' | 'balance' | 'full';
export type PaymentStatus = 'pending' | 'success' | 'failed' | 'abandoned';

export type JobStatus =
  | 'consultation'
  | 'booking_pending'
  | 'booking_confirmed'
  | 'payment_pending'
  | 'payment_completed'
  | 'scheduled'
  | 'shoot_completed'
  | 'editing'
  | 'review'
  | 'revisions'
  | 'finalizing'
  | 'completed'
  | 'delivered'
  | 'cancelled';

export type Service = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string | null;
  price_minor: number;
  currency: string;
  duration_minutes: number | null;
  cover_asset_id: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

/** A null service_id means the add-on applies to any service. */
export type ServiceAddon = {
  id: string;
  service_id: string | null;
  name: string;
  description: string | null;
  price_minor: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type AvailabilityDay = {
  day: string;
  status: AvailabilityStatus;
  note: string | null;
  premium_fee_minor: number | null;
  created_at: string;
  updated_at: string;
};

/** A null ends_on means "until further notice". */
export type AvailabilityBlock = {
  id: string;
  starts_on: string;
  ends_on: string | null;
  status: BlockStatus;
  reason: string | null;
  created_at: string;
  updated_at: string;
};

export type BookingSettings = {
  id: boolean;
  currency: string;
  deposit_percent: number;
  premium_fee_mode: 'fixed' | 'percent';
  premium_fee_value: number;
  premium_description: string;
  default_day_status: 'available' | 'unavailable';
  min_notice_days: number;
  max_advance_days: number;
  bookings_paused_from: string | null;
  updated_at: string;
};

export type Consultation = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  project_date: string | null;
  concept: string;
  status: ConsultationStatus;
  source_ip: string | null;
  user_agent: string | null;
  created_at: string;
  updated_at: string;
};

export type ConsultationFile = {
  id: string;
  consultation_id: string;
  storage_bucket: string;
  storage_path: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
};

export type Booking = {
  id: string;
  reference: string;
  consultation_id: string | null;
  customer_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  event_date: string;
  status: BookingStatus;
  currency: string;
  subtotal_minor: number;
  premium_fee_minor: number;
  total_minor: number;
  deposit_required_minor: number;
  amount_paid_minor: number;
  is_premium: boolean;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
};

/** Line items snapshot name and price so past bookings never change. */
export type BookingService = {
  id: string;
  booking_id: string;
  service_id: string | null;
  name_snapshot: string;
  price_minor: number;
  quantity: number;
  created_at: string;
};

export type BookingAddon = {
  id: string;
  booking_id: string;
  addon_id: string | null;
  name_snapshot: string;
  price_minor: number;
  quantity: number;
  created_at: string;
};

export type Payment = {
  id: string;
  booking_id: string;
  provider: PaymentProvider;
  provider_reference: string | null;
  kind: PaymentKind;
  status: PaymentStatus;
  amount_minor: number;
  currency: string;
  paid_at: string | null;
  provider_payload: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export type Job = {
  id: string;
  booking_id: string;
  customer_id: string | null;
  title: string;
  status: JobStatus;
  delivery_url: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
};

export type JobStage = {
  id: string;
  job_id: string;
  stage: string;
  is_complete: boolean;
  completed_at: string | null;
  sort_order: number;
};

export type JobUpdate = {
  id: string;
  job_id: string;
  body: string;
  is_visible: boolean;
  created_by: string | null;
  created_at: string;
};

export type JobPreview = {
  id: string;
  job_id: string;
  storage_bucket: string;
  storage_path: string;
  original_filename: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  caption: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type ContactSubmission = {
  id: string;
  name: string;
  email: string;
  message: string;
  source_ip: string | null;
  user_agent: string | null;
  is_read: boolean;
  created_at: string;
};

export type SiteSettings = {
  id: boolean;
  site_name: string;
  wordmark: string;
  logo_light_asset_id: string | null;
  logo_dark_asset_id: string | null;
  default_theme: Theme;
  nav_items: NavItem[];
  social_links: SocialLink[];
  contact_email: string | null;
  contact_phone: string | null;
  footer_text: string;
  seo_title: string;
  seo_description: string;
  contact_form_enabled: boolean;
  updated_at: string;
};

export type HeroSettings = {
  id: boolean;
  enabled: boolean;
  title: string;
  cta_label: string;
  hero_asset_id: string | null;
  poster_asset_id: string | null;
  overlay_opacity: number;
  focal_x: number;
  focal_y: number;
  display_mode: HeroDisplayMode;
  transition_duration: number;
  updated_at: string;
};

export type Page = {
  id: string;
  slug: string;
  title: string;
  status: PublishStatus;
  seo_title: string | null;
  seo_description: string | null;
  created_at: string;
  updated_at: string;
};

export type SectionType =
  | 'intro'
  | 'selected_work'
  | 'about_preview'
  | 'services'
  | 'contact_cta'
  | 'about_body'
  | 'contact_body';

export type SectionContent = Record<string, unknown> & {
  eyebrow?: string;
  heading?: string;
  body?: string;
  link_label?: string;
  limit?: number;
  image_asset_id?: string | null;
  items?: { title: string; body: string }[];
};

export type PageSection = {
  id: string;
  page_id: string;
  section_type: SectionType;
  content: SectionContent;
  sort_order: number;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
};

export type Project = {
  id: string;
  slug: string;
  title: string;
  short_description: string | null;
  description: string | null;
  category: string | null;
  client: string | null;
  project_year: number | null;
  credits: string | null;
  location: string | null;
  cover_asset_id: string | null;
  is_featured: boolean;
  featured_order: number;
  sort_order: number;
  status: PublishStatus;
  seo_title: string | null;
  seo_description: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectMedia = {
  id: string;
  project_id: string;
  media_asset_id: string;
  sort_order: number;
  alt_text: string | null;
  caption: string | null;
  display_mode: MediaDisplayMode;
  created_at: string;
};

export type UserRole = 'admin' | 'viewer' | 'customer';

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
};

/** A project joined with its cover asset — what the grid renders. */
export type ProjectWithCover = Project & { cover: MediaAsset | null };

/** A collection row joined with its asset — what the detail page renders. */
export type ProjectMediaItem = ProjectMedia & { asset: MediaAsset };

export type ProjectDetail = ProjectWithCover & { media: ProjectMediaItem[] };

export type PageWithSections = Page & { sections: PageSection[] };
