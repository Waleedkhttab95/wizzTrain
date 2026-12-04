import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,

  // Emits `.next/standalone` — a self-contained server with only the modules
  // the app actually traced, so the runtime image does not have to carry the
  // whole workspace's node_modules.
  output: 'standalone',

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
