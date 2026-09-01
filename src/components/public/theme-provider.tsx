'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ReactNode } from 'react';
import type { Theme } from '@/lib/database.types';

/**
 * next-themes writes the class onto <html> from an inline script before paint,
 * which is what keeps the site from flashing the wrong palette. The default
 * comes from site settings so an admin can decide what a first-time visitor
 * sees.
 */
export function ThemeProvider({
  children,
  defaultTheme,
}: {
  children: ReactNode;
  defaultTheme: Theme;
}) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme={defaultTheme}
      enableSystem
      disableTransitionOnChange
      storageKey="bestshotit-theme"
    >
      {children}
    </NextThemesProvider>
  );
}
