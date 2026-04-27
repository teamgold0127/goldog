import type { NextConfig } from "next";
import path from "node:path";

const isProd = process.env.NODE_ENV === "production";

// HTTP security headers (HSTS preload, frame-ancestors 'none', strict CSP).
// Only GitHub OAuth + GitHub avatars (camo) are whitelisted as external sources.
const csp = [
  "default-src 'self'",
  // some Next.js inline scripts (runtime hydration) — introduce a nonce if strict mode is required
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://avatars.githubusercontent.com https://*.githubusercontent.com",
  "font-src 'self' data:",
  // SSE/EventSource is same-origin; GitHub/Render API is called server-side only → connect-src self
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "form-action 'self' https://github.com",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  isProd ? "upgrade-insecure-requests" : "",
]
  .filter(Boolean)
  .join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Content-Security-Policy", value: csp },
];

const productionOnlyHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  // bullmq/ioredis/Prisma are Node-only — mark as external modules so webpack does not
  // pull them into the client bundle graph. Prevents unresolved 'child_process'/'net'/'worker_threads'
  // build failures on the instrumentation.ts → lib/queue.ts → bullmq path.
  serverExternalPackages: [
    "bullmq",
    "ioredis",
    "@prisma/client",
    "@octokit/rest",
    "@octokit/auth-app",
  ],
  experimental: {
    serverActions: {
      bodySizeLimit: "1mb",
    },
  },
  // replace Node-only modules with empty modules in Edge runtime builds.
  // instrumentation.ts does an early return when NEXT_RUNTIME!=='nodejs', but
  // webpack's dynamic import graph analysis follows lib/queue → bullmq/ioredis/crypto/
  // projects/render/sync/github and causes a build failure. aliasing lib/queue itself
  // to an empty module in the Edge build breaks the graph and allows the build to succeed.
  webpack(config, { nextRuntime }) {
    if (nextRuntime === "edge") {
      const queueAbs = path.resolve(process.cwd(), "src/lib/queue");
      config.resolve = config.resolve || {};
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        bullmq: false,
        ioredis: false,
        [queueAbs]: false,
        [`${queueAbs}.ts`]: false,
      };
    }
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [...securityHeaders, ...(isProd ? productionOnlyHeaders : [])],
      },
      // /api/* — disable caching + prevent proxy/CDN caching
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, no-cache, must-revalidate, max-age=0" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
