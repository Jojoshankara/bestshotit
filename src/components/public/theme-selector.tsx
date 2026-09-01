'use client';

import { useTheme } from 'next-themes';
import { useHydrated } from '@/lib/use-hydrated';

const OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const;

/**
 * Three-state control (not a toggle). Rendered as a radiogroup so screen
 * readers announce the current choice, and arrow keys move between options.
 *
 * Before mount we render the same markup with nothing selected, so the server
 * and client agree and there is no hydration warning.
 */
export function ThemeSelector({ className = '' }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const hydrated = useHydrated();

  const current = hydrated ? (theme ?? 'system') : null;

  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const next = OPTIONS[(index + delta + OPTIONS.length) % OPTIONS.length];
    setTheme(next.value);
    const group = event.currentTarget.closest('[role="radiogroup"]');
    const buttons = group?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    buttons?.[OPTIONS.findIndex((o) => o.value === next.value)]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className={`inline-flex items-center gap-px rounded-[3px] border border-[var(--border)] p-px ${className}`}
    >
      {OPTIONS.map((option, index) => {
        const selected = current === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (current === null && index === 2) ? 0 : -1}
            onClick={() => setTheme(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className="rounded-[2px] px-2.5 py-1 text-[0.6875rem] font-medium tracking-[0.08em] uppercase transition-colors"
            style={{
              background: selected ? 'var(--text)' : 'transparent',
              color: selected ? 'var(--bg)' : 'var(--text-faint)',
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
