import path from 'node:path';
import type { NextConfig } from 'next';

const securityHeaders = [
  // Nobody embeds this app, and a framed copy is how clicks get hijacked.
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Invite links carry their token in the address, so it must not travel to a
  // video site the client opens from here.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],

  // Emits `.next/standalone` — a self-contained server with only the modules
  // the app actually traced, so the runtime image does not have to carry the
  // whole workspace's node_modules. That is what `apps/web/Dockerfile` copies.
  //
  // Vercel builds its own output and does not need it; leaving it on there is
  // at best redundant work and at worst fights the platform's builder. `VERCEL`
  // is set by Vercel during the build, so the Docker path is untouched.
  output: process.env.VERCEL ? undefined : 'standalone',

  // Tracing has to start at the monorepo root, not at apps/web: hoisted
  // dependencies and `@wizzapp/shared` both live above this package, and
  // without this they are left out of the standalone bundle.
  outputFileTracingRoot: path.join(__dirname, '../..'),

  // The API is a separate service (spec §11: api + web + postgres containers),
  // so the browser talks to it directly over CORS rather than through a proxy.
  //
  // `env` inlines this at BUILD time. Setting NEXT_PUBLIC_API_URL in the
  // container's environment at runtime does nothing — it must be a build
  // argument. See DEPLOYMENT.md.
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
  },
};

export default nextConfig;
