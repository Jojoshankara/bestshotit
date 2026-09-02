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

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: 'admin' | 'viewer';
  created_at: string;
  updated_at: string;
};

/** A project joined with its cover asset — what the grid renders. */
export type ProjectWithCover = Project & { cover: MediaAsset | null };

/** A collection row joined with its asset — what the detail page renders. */
export type ProjectMediaItem = ProjectMedia & { asset: MediaAsset };

export type ProjectDetail = ProjectWithCover & { media: ProjectMediaItem[] };

export type PageWithSections = Page & { sections: PageSection[] };
