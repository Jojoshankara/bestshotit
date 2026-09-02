import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProjectView } from '@/components/public/project-view';
import {
  getProjectBySlug,
  getProjectNeighbours,
  getPublishedProjectsStatic,
} from '@/lib/queries/projects';
import { publicUrl } from '@/lib/media';

export const revalidate = 60;
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  // Must not touch cookies() — this runs at build time with no request.
  const projects = await getPublishedProjectsStatic();
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return { title: 'Project not found', robots: { index: false } };

  const cover = publicUrl(project.cover);
  const description =
    project.seo_description ??
    project.short_description ??
    project.description ??
    undefined;

  return {
    // Same rule as the other pages: a hand-written SEO title wins outright.
    title: project.seo_title ? { absolute: project.seo_title } : project.title,
    description,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      type: 'article',
      title: project.seo_title ?? project.title,
      description,
      url: `/projects/${project.slug}`,
      images: cover ? [{ url: cover }] : undefined,
    },
  };
}

/**
 * Published projects only. Drafts are previewed at /admin/preview/[slug], which
 * requires an admin session — so nothing unpublished can reach this route even
 * by guessing the URL.
 */
export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;

  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  const neighbours = await getProjectNeighbours(project.slug);

  return (
    <main id="main" className="flex-1">
      <ProjectView project={project} neighbours={neighbours} />
    </main>
  );
}
