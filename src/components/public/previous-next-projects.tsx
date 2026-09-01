import Link from 'next/link';
import type { ProjectNeighbours } from '@/lib/queries/projects';

export function PreviousNextProjects({ neighbours }: { neighbours: ProjectNeighbours }) {
  const { previous, next } = neighbours;
  if (!previous && !next) return null;

  return (
    <nav
      aria-label="More projects"
      className="page hairline flex flex-col gap-6 py-[clamp(2.5rem,6vw,5rem)] sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="min-w-0">
        {previous ? (
          <Link href={`/projects/${previous.slug}`} className="group block">
            <span className="t-meta block">Previous</span>
            <span className="t-h3 link-underline mt-1 inline-block">{previous.title}</span>
          </Link>
        ) : null}
      </div>

      <div className="min-w-0 sm:text-right">
        {next ? (
          <Link href={`/projects/${next.slug}`} className="group block">
            <span className="t-meta block">Next</span>
            <span className="t-h3 link-underline mt-1 inline-block">{next.title}</span>
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
