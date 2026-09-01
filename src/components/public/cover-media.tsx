'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { MediaAsset } from '@/lib/database.types';
import { publicUrl } from '@/lib/media';

/**
 * The image (or video thumbnail) inside a project card.
 *
 * Video covers show a still frame and only start playing on hover or keyboard
 * focus, so the index stays quiet. Reduced-motion users never get playback.
 */
export function CoverMedia({
  asset,
  alt,
  sizes,
  priority = false,
  hovered,
}: {
  asset: MediaAsset | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  hovered: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const url = publicUrl(asset);

  // Playback is a side effect on a DOM node, so it happens after render rather
  // than while reading the ref during it.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (hovered && !reduce) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [hovered]);

  if (!asset || !url || failed) {
    return (
      <div className="media-empty absolute inset-0">
        <span className="t-meta">No cover yet</span>
      </div>
    );
  }

  if (asset.mime_type.startsWith('video/')) {
    return (
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={alt}
        onError={() => setFailed(true)}
      >
        <source src={`${url}#t=0.1`} type={asset.mime_type} />
      </video>
    );
  }

  return (
    <Image
      src={url}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={asset.mime_type === 'image/gif'}
      className="object-cover"
      onError={() => setFailed(true)}
    />
  );
}
