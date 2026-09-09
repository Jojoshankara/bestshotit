import type { NextConfig } from 'next';

/**
 * Remote images are served from the project's own Supabase storage bucket, so
 * the allow-list is derived from the configured URL rather than opened up to
 * arbitrary hosts.
 */
function supabaseRemotePattern() {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return [];
  try {
    const url = new URL(raw);
    return [
      {
        protocol: url.protocol.replace(':', '') as 'http' | 'https',
        hostname: url.hostname,
        port: url.port || undefined,
        pathname: '/storage/v1/object/public/**',
      },
    ];
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: supabaseRemotePattern(),
    formats: ['image/avif', 'image/webp'],
  },
  async headers() {
    // Baseline hardening. Deliberately not a full script-src CSP: Next injects
    // inline bootstrap scripts and the app uses inline styles throughout, so a
    // strict policy would break the site. `frame-ancestors 'none'` is the part
    // that matters most here — it stops the authenticated admin and client
    // portal being framed for clickjacking — and needs no allowlist.
    const securityHeaders = [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
      },
      { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
    ];

    return [
      { source: '/:path*', headers: securityHeaders },
      // Keep the admin (and its previews) out of search indexes.
      {
        source: '/admin/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      {
        source: '/account/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
};

export default nextConfig;
