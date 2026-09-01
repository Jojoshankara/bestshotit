import type {
  HeroSettings,
  PageSection,
  PageWithSections,
  ProjectWithCover,
  SiteSettings,
} from '@/lib/database.types';

/**
 * The values the site falls back to when Supabase has not been connected yet,
 * or when a read fails. They mirror supabase/migrations/0003_seed.sql so that
 * the unconnected preview and the seeded database look the same.
 */

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: true,
  site_name: 'BestShotIt',
  wordmark: 'BestShotIt',
  logo_light_asset_id: null,
  logo_dark_asset_id: null,
  default_theme: 'system',
  nav_items: [
    { label: 'Home', href: '/', visible: true },
    { label: 'Projects', href: '/projects', visible: true },
    { label: 'About', href: '/about', visible: true },
    { label: 'Contact', href: '/contact', visible: true },
  ],
  social_links: [
    { label: 'Instagram', href: 'https://instagram.com/' },
    { label: 'Email', href: 'mailto:hello@bestshotit.example' },
  ],
  contact_email: 'hello@bestshotit.example',
  contact_phone: null,
  footer_text: 'BestShotIt',
  seo_title: 'BestShotIt',
  seo_description: 'BestShotIt — photography and creative direction. Selected work.',
  contact_form_enabled: true,
  updated_at: new Date(0).toISOString(),
};

export const DEFAULT_HERO_SETTINGS: HeroSettings = {
  id: true,
  enabled: true,
  title: 'Welcome to BestShotIt',
  cta_label: "Let's Work",
  hero_asset_id: null,
  poster_asset_id: null,
  overlay_opacity: 0.35,
  focal_x: 50,
  focal_y: 50,
  display_mode: 'once_per_session',
  transition_duration: 700,
  updated_at: new Date(0).toISOString(),
};

function section(
  section_type: PageSection['section_type'],
  sort_order: number,
  content: PageSection['content'],
): PageSection {
  const now = new Date(0).toISOString();
  return {
    id: `default-${section_type}-${sort_order}`,
    page_id: 'default',
    section_type,
    content,
    sort_order,
    is_visible: true,
    created_at: now,
    updated_at: now,
  };
}

const DEFAULT_HOME_SECTIONS: PageSection[] = [
  section('intro', 0, {
    eyebrow: 'BestShotIt',
    heading: 'Photography and creative direction for people who care how it looks.',
    body: 'A small studio practice built around light, patience and restraint. Available for commissions, editorial and brand work.',
  }),
  section('selected_work', 1, {
    heading: 'Selected Work',
    link_label: 'View all projects',
    limit: 4,
  }),
  section('about_preview', 2, {
    heading: 'Approach',
    body: 'Every commission starts with a conversation and ends with a considered edit. No filler frames, no rushed selects — a tight set of images that hold up in print and on screen.',
    link_label: 'More about the studio',
  }),
  section('services', 3, {
    heading: 'Disciplines',
    items: [
      {
        title: 'Editorial',
        body: 'Features, portraits and reportage for print and digital publications.',
      },
      {
        title: 'Brand',
        body: 'Campaign and catalogue imagery, art direction and on-set supervision.',
      },
      {
        title: 'Archive',
        body: 'Cataloguing, retouching and print preparation for existing bodies of work.',
      },
    ],
  }),
  section('contact_cta', 4, {
    heading: "Let's work",
    body: 'Currently taking commissions. Tell me about the project and the timeline.',
    link_label: 'Start a conversation',
  }),
];

const DEFAULT_ABOUT_SECTIONS: PageSection[] = [
  section('about_body', 0, {
    heading: 'About',
    body: 'BestShotIt is a photography and creative direction studio. The work runs from quiet editorial portraiture to long-form documentary series, and the process stays the same throughout: research, a small kit, and enough time on location to let something honest happen.\n\nThe studio works with publications, brands and private commissions, and handles everything from the first treatment through to the final print file.',
  }),
  section('services', 1, {
    heading: 'Disciplines',
    items: [
      { title: 'Editorial', body: 'Features, portraits and reportage.' },
      { title: 'Brand', body: 'Campaign imagery and art direction.' },
      { title: 'Archive', body: 'Cataloguing, retouching and print preparation.' },
    ],
  }),
];

const DEFAULT_CONTACT_SECTIONS: PageSection[] = [
  section('contact_body', 0, {
    heading: 'Contact',
    body: 'For commissions, prints and general enquiries. I read everything and reply to most things within a couple of days.',
  }),
];

export function defaultPage(slug: 'home' | 'about' | 'contact'): PageWithSections {
  const now = new Date(0).toISOString();
  const sections =
    slug === 'home'
      ? DEFAULT_HOME_SECTIONS
      : slug === 'about'
        ? DEFAULT_ABOUT_SECTIONS
        : DEFAULT_CONTACT_SECTIONS;

  return {
    id: `default-${slug}`,
    slug,
    title: slug === 'home' ? 'Home' : slug === 'about' ? 'About' : 'Contact',
    status: 'published',
    seo_title: null,
    seo_description: null,
    created_at: now,
    updated_at: now,
    sections,
  };
}

/**
 * The same placeholder projects as 0003_seed.sql, so the two-column index can
 * be reviewed before a database is attached. They are only ever used when
 * Supabase is unconfigured — once it is connected these are never consulted.
 */
const PLACEHOLDER_PROJECTS: {
  slug: string;
  title: string;
  year: number;
  featured: boolean;
}[] = [
  { slug: 'northern-light', title: 'Northern Light', year: 2025, featured: true },
  { slug: 'salt-and-paper', title: 'Salt & Paper', year: 2025, featured: true },
  { slug: 'the-quiet-hours', title: 'The Quiet Hours', year: 2024, featured: true },
  { slug: 'low-tide', title: 'Low Tide', year: 2024, featured: true },
  { slug: 'field-notes', title: 'Field Notes', year: 2024, featured: false },
  { slug: 'after-hours', title: 'After Hours', year: 2023, featured: false },
];

export const DEFAULT_PROJECTS: ProjectWithCover[] = PLACEHOLDER_PROJECTS.map(
  (project, index) => {
    const now = new Date(0).toISOString();
    return {
      id: `default-project-${project.slug}`,
      slug: project.slug,
      title: project.title,
      short_description: 'Placeholder project — replace from the admin.',
      description:
        'Placeholder copy. Replace this description, the cover and the media collection from the admin once Supabase is connected.',
      category: 'Sample',
      client: 'Self-initiated',
      project_year: project.year,
      credits: 'Photography — BestShotIt',
      location: 'Placeholder',
      cover_asset_id: null,
      cover: null,
      is_featured: project.featured,
      featured_order: index,
      sort_order: index,
      status: 'published',
      seo_title: null,
      seo_description: null,
      published_at: now,
      created_at: now,
      updated_at: now,
    };
  },
);
