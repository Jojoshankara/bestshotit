import { revalidatePath } from 'next/cache';

/** Public surfaces that depend on site-wide settings. */
export function revalidateSiteWide() {
  revalidatePath('/', 'layout');
}

export function revalidateHome() {
  revalidatePath('/');
}

export function revalidateProjects(slugs: (string | null | undefined)[] = []) {
  revalidatePath('/projects');
  revalidatePath('/');
  for (const slug of slugs) {
    if (slug) revalidatePath(`/projects/${slug}`);
  }
}

export function revalidatePageBySlug(slug: 'home' | 'about' | 'contact') {
  revalidatePath(slug === 'home' ? '/' : `/${slug}`);
}

/**
 * Public surfaces that read the service catalogue, pricing or availability.
 * The booking routes arrive in Phase 3; revalidating a path that does not
 * exist yet is a harmless no-op, so this can be wired up now.
 */
export function revalidateBooking() {
  revalidatePath('/book');
  revalidatePath('/services');
  revalidatePath('/contact');
}
