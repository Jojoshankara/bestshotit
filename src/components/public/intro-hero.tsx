'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { HeroMedia } from '@/components/public/hero-media';
import { useHydrated } from '@/lib/use-hydrated';
import type { HeroSettingsWithAssets } from '@/lib/queries/settings';

export const INTRO_SESSION_KEY = 'bestshotit:intro-seen';

/**
 * Runs in <head>, before any of the page body is parsed.
 *
 * It only stamps a flag on <html> — the hiding itself is done by a CSS rule in
 * globals.css. Nothing here touches an element React owns, so there is no
 * hydration mismatch and no client-rendered script tag.
 */
export const INTRO_BOOT_SCRIPT = `
(function () {
  try {
    if (window.sessionStorage.getItem('${INTRO_SESSION_KEY}') === '1') {
      document.documentElement.setAttribute('data-intro-seen', '1');
    }
  } catch (e) {}
})();
`;

function alreadySeenThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
  } catch {
    // Private browsing blocks sessionStorage; the intro simply shows again.
    return false;
  }
}

export function IntroHero({ hero }: { hero: HeroSettingsWithAssets }) {
  const hydrated = useHydrated();
  const [phase, setPhase] = useState<'idle' | 'leaving' | 'gone'>('idle');
  const [reducedMotion, setReducedMotion] = useState(false);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Skipping is decided from session state, not from an effect, so the first
  // hydrated render already knows the answer. The CSS rule driven by the boot
  // script has meanwhile kept the element hidden, so there is no flash either
  // way.
  const skipped =
    hydrated && hero.display_mode === 'once_per_session' && alreadySeenThisSession();

  const visible = !skipped && phase !== 'gone';

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  // Body scroll lock is an external-system side effect, so it belongs here.
  useEffect(() => {
    if (visible) {
      document.documentElement.setAttribute('data-intro-locked', 'true');
    } else {
      document.documentElement.removeAttribute('data-intro-locked');
    }
    return () => document.documentElement.removeAttribute('data-intro-locked');
  }, [visible]);

  useEffect(() => {
    const timer = timerRef.current;
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Focus the CTA once the intro is up, so Tab order starts in the right place.
  useEffect(() => {
    if (hydrated && visible && phase === 'idle') {
      ctaRef.current?.focus({ preventScroll: true });
    }
  }, [hydrated, visible, phase]);

  const duration = reducedMotion ? 120 : hero.transition_duration;

  const reveal = useCallback(() => {
    if (phase !== 'idle') return;

    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Nothing to do — the intro will show again next load.
    }

    setPhase('leaving');

    timerRef.current = setTimeout(() => {
      setPhase('gone');

      // Hand keyboard and screen-reader focus to the revealed page.
      const target =
        document.getElementById('main-heading') ?? document.getElementById('main');
      if (target) {
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }, duration);
  }, [duration, phase]);

  if (!visible) return null;

  const leaving = phase === 'leaving';

  return (
    <div
      id="intro-hero"
      data-display-mode={hero.display_mode}
      role="dialog"
      aria-modal="true"
      aria-label={hero.title}
      className="fixed inset-0 z-[100]"
      style={{
        height: '100svh',
        background: 'var(--bg)',
        opacity: leaving ? 0 : 1,
        transform: leaving && !reducedMotion ? 'translateY(-2.5%) scale(1.015)' : 'none',
        clipPath: leaving && !reducedMotion ? 'inset(0 0 100% 0)' : 'inset(0 0 0 0)',
        transition: `opacity ${duration}ms var(--ease), transform ${duration}ms var(--ease), clip-path ${duration}ms var(--ease)`,
        pointerEvents: leaving ? 'none' : undefined,
      }}
    >
      <HeroMedia
        asset={hero.hero_asset}
        poster={hero.poster_asset}
        focalX={Number(hero.focal_x)}
        focalY={Number(hero.focal_y)}
        reducedMotion={reducedMotion}
      />

      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: `rgb(var(--overlay) / ${Number(hero.overlay_opacity)})` }}
      />

      <div className="relative flex h-full flex-col items-center justify-center px-[var(--gutter)] text-center">
        <h1
          className="t-display max-w-[18ch]"
          style={{
            color: '#ffffff',
            textShadow: '0 1px 40px rgb(0 0 0 / 0.35)',
            animation: reducedMotion ? 'none' : 'rise-in 0.9s var(--ease) 0.1s both',
          }}
        >
          {hero.title}
        </h1>

        <button
          ref={ctaRef}
          type="button"
          onClick={reveal}
          className="intro-cta mt-10 inline-flex min-h-[3rem] items-center justify-center rounded-[2px] border px-8 py-3 text-[0.8125rem] font-medium tracking-[0.14em] uppercase transition-colors duration-300"
          style={{
            animation: reducedMotion ? 'none' : 'rise-in 0.9s var(--ease) 0.25s both',
          }}
        >
          {hero.cta_label}
        </button>
      </div>
    </div>
  );
}
