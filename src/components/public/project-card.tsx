'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CoverMedia } from '@/components/public/cover-media';
import { aspectRatioOf } from '@/lib/media';
import type { ProjectWithCover } from '@/lib/database.types';

/**
 * One entry in the editorial index. The whole card is a single link — image and
 * title together — so there is exactly one tab stop per project.
 */
export function ProjectCard({
  project,
  priority = false,
  sizes = '(min-width: 768px) 46vw, 92vw',
}: {
  project: ProjectWithCover;
  priority?: boolean;
  sizes?: string;
}) {
  const [hovered, setHovered] = useState(false);
  const ratio = aspectRatioOf(project.cover);

  const meta = [project.category, project.project_year?.toString()]
    .filter(Boolean)
    .join(' · ');

  const alt =
    project.cover?.alt_text?.trim() || `Cover image for the project ${project.title}`;

  return (
    <Link
      href={`/projects/${project.slug}`}
      className="group block"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <div className="media-frame w-full" style={{ aspectRatio: `${ratio}` }}>
        <div
          className="absolute inset-0 transition-transform duration-[900ms]"
          style={{
            transform: hovered ? 'scale(1.03)' : 'scale(1)',
            transitionTimingFunction: 'var(--ease)',
          }}
        >
          <CoverMedia
            asset={project.cover}
            alt={alt}
            sizes={sizes}
            priority={priority}
            hovered={hovered}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3
          className="t-h3 transition-opacity duration-300"
          style={{ opacity: hovered ? 0.62 : 1 }}
        >
          {project.title}
        </h3>
        {meta ? <p className="t-meta">{meta}</p> : null}
      </div>

      {project.short_description ? (
        <p className="t-small mt-1 max-w-[46ch]" style={{ color: 'var(--text-faint)' }}>
          {project.short_description}
        </p>
      ) : null}
    </Link>
  );
}
