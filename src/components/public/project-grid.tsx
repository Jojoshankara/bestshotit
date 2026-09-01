import { ProjectCard } from '@/components/public/project-card';
import type { ProjectWithCover } from '@/lib/database.types';

/**
 * Two columns from the tablet breakpoint up, one below. The second column is
 * offset downward on wide screens so the index reads as an editorial spread
 * rather than a card catalogue.
 */
export function ProjectGrid({ projects }: { projects: ProjectWithCover[] }) {
  if (projects.length === 0) return null;

  return (
    <ul className="grid grid-cols-1 gap-x-[clamp(1.5rem,4vw,5rem)] gap-y-[clamp(3rem,7vw,8rem)] md:grid-cols-2">
      {projects.map((project, index) => (
        <li
          key={project.id}
          className={index % 2 === 1 ? 'md:mt-[clamp(3rem,8vw,10rem)]' : undefined}
        >
          <ProjectCard project={project} priority={index < 2} />
        </li>
      ))}
    </ul>
  );
}
