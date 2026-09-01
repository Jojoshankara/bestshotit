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
