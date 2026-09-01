import type { Metadata, Viewport } from 'next';
import { Inter, Newsreader } from 'next/font/google';
import { ThemeProvider } from '@/components/public/theme-provider';
import { INTRO_BOOT_SCRIPT } from '@/components/public/intro-hero';
import { getSiteSettings } from '@/lib/queries/settings';
import { SITE_URL } from '@/lib/env';
import './globals.css';

const grotesk = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-grotesk',
});

const editorial = Newsreader({
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500'],
  style: ['normal', 'italic'],
  variable: '--font-editorial',
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: settings.seo_title,
      template: `%s — ${settings.site_name}`,
    },
    description: settings.seo_description,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      siteName: settings.site_name,
      title: settings.seo_title,
      description: settings.seo_description,
      url: SITE_URL,
    },
    twitter: { card: 'summary_large_image' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f5f1' },
    { media: '(prefers-color-scheme: dark)', color: '#0e0e0e' },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const settings = await getSiteSettings();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${grotesk.variable} ${editorial.variable}`}
    >
      <head>
        {/* Server-rendered once, in <head>, so it runs before the body is
            parsed and never re-renders on the client. */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider defaultTheme={settings.default_theme}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
