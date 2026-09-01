import Image from 'next/image';
import { aspectRatioOf, publicUrl } from '@/lib/media';
import type { ProjectMediaItem as Item } from '@/lib/database.types';

/**
 * One asset inside a project collection.
 *
 * The stored width/height reserves the space before the file arrives, so
 * nothing below it shifts as the page loads.
 */
export function ProjectMediaItem({
  item,
  index,
  paired = false,
}: {
  item: Item;
  index: number;
  paired?: boolean;
}) {
  const url = publicUrl(item.asset);
  if (!url) return null;

  const ratio = aspectRatioOf(item.asset);
  const alt = item.alt_text?.trim() || item.asset.alt_text?.trim() || '';
  const caption = item.caption ?? item.asset.caption;
  const isVideo = item.asset.mime_type.startsWith('video/');

  const sizes = paired
    ? '(min-width: 768px) 45vw, 92vw'
    : item.display_mode === 'full_bleed'
      ? '100vw'
      : item.display_mode === 'wide'
        ? '(min-width: 1500px) 1500px, 92vw'
        : '(min-width: 900px) 68vw, 92vw';

  return (
    <figure className="w-full">
      <div className="media-frame w-full" style={{ aspectRatio: `${ratio}` }}>
        {isVideo ? (
          <video
            className="h-full w-full object-cover"
            controls
            preload="metadata"
            playsInline
            aria-label={alt || `Video ${index + 1} from this project`}
          >
            <source src={url} type={item.asset.mime_type} />
            Your browser cannot play this video.
          </video>
        ) : (
          <Image
            src={url}
            alt={alt}
            fill
            sizes={sizes}
            loading={index < 1 ? 'eager' : 'lazy'}
            priority={index < 1}
            unoptimized={item.asset.mime_type === 'image/gif'}
            className="object-cover"
          />
        )}
      </div>

      {caption ? (
        <figcaption className="t-small mt-3" style={{ color: 'var(--text-faint)' }}>
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
