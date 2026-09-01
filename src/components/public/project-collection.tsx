import { ProjectMediaItem } from '@/components/public/project-media-item';
import type { ProjectMediaItem as Item } from '@/lib/database.types';

type Row =
  | { kind: 'single'; item: Item; index: number }
  | { kind: 'pair'; items: Item[]; startIndex: number };

/**
 * Consecutive `paired` items are grouped into two-up rows. Each row carries the
 * flat index of its first item so the caller can decide what loads eagerly
 * without mutating a counter mid-render.
 */
function toRows(items: Item[]): Row[] {
  const rows: Row[] = [];
  const buffer: Item[] = [];
  let cursor = 0;

  const flush = () => {
    while (buffer.length > 0) {
      const chunk = buffer.splice(0, 2);
      rows.push(
        chunk.length === 2
          ? { kind: 'pair', items: chunk, startIndex: cursor }
          : { kind: 'single', item: chunk[0], index: cursor },
      );
      cursor += chunk.length;
    }
  };

  for (const item of items) {
    if (item.display_mode === 'paired') {
      buffer.push(item);
      continue;
    }
    flush();
    rows.push({ kind: 'single', item, index: cursor });
    cursor += 1;
  }
  flush();

  return rows;
}

export function ProjectCollection({ items }: { items: Item[] }) {
  if (items.length === 0) {
    return (
      <div className="page">
        <p className="t-body measure">
          This project does not have any media in its collection yet.
        </p>
      </div>
    );
  }

  const rows = toRows(items);

  return (
    <div className="flex flex-col gap-[clamp(3rem,8vw,9rem)]">
      {rows.map((row, rowIndex) => {
        if (row.kind === 'pair') {
          return (
            <div key={`pair-${rowIndex}`} className="page">
              <div className="grid grid-cols-1 gap-[clamp(1.5rem,4vw,3rem)] md:grid-cols-2">
                {row.items.map((item, i) => (
                  <ProjectMediaItem
                    key={item.id}
                    item={item}
                    index={row.startIndex + i}
                    paired
                  />
                ))}
              </div>
            </div>
          );
        }

        const { item, index } = row;

        if (item.display_mode === 'full_bleed') {
          return (
            <div key={item.id} className="w-full">
              <ProjectMediaItem item={item} index={index} />
            </div>
          );
        }

        return (
          <div key={item.id} className="page">
            <div
              className={
                item.display_mode === 'wide'
                  ? 'w-full'
                  : 'mx-auto w-full max-w-[min(100%,68ch)] md:max-w-[72%]'
              }
            >
              <ProjectMediaItem item={item} index={index} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
