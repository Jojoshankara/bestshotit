'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AssetThumb } from '@/components/admin/media-picker';
import { ConfirmDialog } from '@/components/admin/confirm-dialog';
import { deleteProject, reorderProjects, setProjectStatus } from '@/actions/projects';
import type { ProjectWithCover } from '@/lib/database.types';

export function ProjectList({ projects: initial }: { projects: ProjectWithCover[] }) {
  const [projects, setProjects] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [orderDirty, setOrderDirty] = useState(false);
  const [deleting, setDeleting] = useState<ProjectWithCover | null>(null);
  const [publishWarning, setPublishWarning] = useState<ProjectWithCover | null>(null);
  const router = useRouter();

  function move(index: number, delta: number) {
    setProjects((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setOrderDirty(true);
    setStatus(null);
  }

  function saveOrder() {
    startTransition(async () => {
      const result = await reorderProjects(projects.map((project) => project.id));
      setStatus(result);
      if (result.ok) {
        setOrderDirty(false);
        router.refresh();
      }
    });
  }

  function togglePublish(project: ProjectWithCover, acknowledge = false) {
    const next = project.status === 'published' ? 'draft' : 'published';
    startTransition(async () => {
      const result = await setProjectStatus(project.id, next, {
        acknowledgePublishWarnings: acknowledge,
      });
      setStatus(result);

      if (result.ok) {
        setPublishWarning(null);
        setProjects((current) =>
          current.map((item) =>
            item.id === project.id ? { ...item, status: next } : item,
          ),
        );
        router.refresh();
      } else if (next === 'published' && !acknowledge) {
        setPublishWarning(project);
      }
    });
  }

  function confirmDelete(project: ProjectWithCover) {
    startTransition(async () => {
      const result = await deleteProject(project.id);
      setStatus(result);
      if (result.ok) {
        setProjects((current) => current.filter((item) => item.id !== project.id));
        setDeleting(null);
        router.refresh();
      }
    });
  }

  if (projects.length === 0) {
    return (
      <div className="measure">
        <p className="t-body">
          No projects yet. Create the first one and it will appear here.
        </p>
        <Link href="/admin/projects/new" className="btn mt-6">
          New project
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p
          role="status"
          aria-live="polite"
          className="t-small"
          style={{ color: status?.ok === false ? '#a8332a' : 'var(--text-muted)' }}
        >
          {status?.message ?? (orderDirty ? 'Order changed but not saved.' : '')}
        </p>

        <div className="flex gap-3">
          {orderDirty ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={saveOrder}
              disabled={pending}
            >
              {pending ? 'Saving…' : 'Save order'}
            </button>
          ) : null}
          <Link href="/admin/projects/new" className="btn">
            New project
          </Link>
        </div>
      </div>

      <ul className="flex flex-col">
        {projects.map((project, index) => (
          <li
            key={project.id}
            className="grid grid-cols-[4rem_minmax(0,1fr)] items-start gap-4 border-b py-4 md:grid-cols-[4rem_minmax(0,1fr)_auto]"
            style={{ borderColor: 'var(--border)' }}
          >
            <div
              className="media-frame border"
              style={{ aspectRatio: '1', borderColor: 'var(--border)' }}
            >
              {project.cover ? (
                <AssetThumb asset={project.cover} />
              ) : (
                <div className="media-empty absolute inset-0" />
              )}
            </div>

            <div className="min-w-0">
              <p className="t-h3 truncate">{project.title}</p>
              <p className="t-meta mt-1 truncate">/projects/{project.slug}</p>
              <p className="t-meta mt-1">
                {project.status === 'published' ? 'Published' : 'Draft'}
                {project.is_featured ? ` · Featured #${project.featured_order + 1}` : ''}
                {' · updated '}
                {new Date(project.updated_at).toLocaleDateString()}
              </p>
            </div>

            <div className="col-span-2 flex flex-wrap items-center gap-2 md:col-span-1">
              <div className="flex gap-1">
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => move(index, -1)}
                  disabled={index === 0 || pending}
                  aria-label={`Move ${project.title} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => move(index, 1)}
                  disabled={index === projects.length - 1 || pending}
                  aria-label={`Move ${project.title} down`}
                >
                  ↓
                </button>
              </div>

              <Link href={`/admin/projects/${project.id}`} className="btn btn-quiet">
                Edit
              </Link>

              <Link
                href={
                  project.status === 'draft'
                    ? `/admin/preview/${project.slug}`
                    : `/projects/${project.slug}`
                }
                target="_blank"
                rel="noopener"
                className="btn btn-quiet"
              >
                Preview
              </Link>

              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => togglePublish(project)}
                disabled={pending}
              >
                {project.status === 'published' ? 'Unpublish' : 'Publish'}
              </button>

              <button
                type="button"
                className="btn btn-quiet"
                style={{ color: '#a8332a' }}
                onClick={() => setDeleting(project)}
                disabled={pending}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete “${deleting?.title}”?`}
        description="This removes the project and its collection ordering. The media itself stays in the library."
        confirmLabel="Delete project"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) confirmDelete(deleting);
        }}
      />

      <ConfirmDialog
        open={publishWarning !== null}
        title="Publish without a cover?"
        description="This project has no cover image, so it will show an empty tile on the projects index."
        confirmLabel="Publish anyway"
        onCancel={() => setPublishWarning(null)}
        onConfirm={() => {
          if (publishWarning) togglePublish(publishWarning, true);
        }}
      />
    </div>
  );
}
