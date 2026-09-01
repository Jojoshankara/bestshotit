'use client';

import { useState } from 'react';
import type { MediaAsset } from '@/lib/database.types';
import { publicUrl } from '@/lib/media';

type Props = {
  asset: MediaAsset | null;
  poster: MediaAsset | null;
  focalX: number;
  focalY: number;
  reducedMotion: boolean;
};

/**
 * Fills the entrance hero. Order of preference:
 *   1. the chosen video (muted, looping, inline) — or its poster under
 *      prefers-reduced-motion
 *   2. the chosen image / GIF
 *   3. the poster alone
 *   4. a theme-coloured wash, so a missing or broken file never shows as a
 *      broken element
 */
export function HeroMedia({ asset, poster, focalX, focalY, reducedMotion }: Props) {
  const [mediaFailed, setMediaFailed] = useState(false);
  const [ready, setReady] = useState(false);

  const assetUrl = publicUrl(asset);
  const posterUrl = publicUrl(poster);
  const objectPosition = `${focalX}% ${focalY}%`;

  const isVideo = Boolean(asset?.mime_type.startsWith('video/'));
  const showVideo = isVideo && assetUrl && !mediaFailed && !reducedMotion;
  const showImage = !isVideo && assetUrl && !mediaFailed;
  const stillUrl = showImage ? assetUrl : posterUrl;

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ background: 'var(--surface-sunken)' }}
    >
      {/* Poster / still sits underneath so there is never a blank frame while
          a video buffers. */}
      {stillUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={stillUrl}
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition }}
          onError={() => setMediaFailed(true)}
        />
      ) : null}

      {showVideo ? (
        <video
          key={assetUrl}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
          style={{ objectPosition, opacity: ready ? 1 : 0 }}
          poster={posterUrl ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          onCanPlay={() => setReady(true)}
          onError={() => setMediaFailed(true)}
        >
          <source src={assetUrl} type={asset?.mime_type} />
        </video>
      ) : null}
    </div>
  );
}
