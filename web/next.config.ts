import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

// A static policy, on purpose. A nonce-based policy would drop 'unsafe-inline' from
// script-src, but Next only applies nonces while rendering a request, so every route
// would stop being prerendered (see the CSP guide in node_modules/next/dist/docs).
// What this policy does enforce: the page cannot be framed, cannot load code or
// styles from another origin, and cannot send data to another origin with fetch,
// XHR, WebSocket, beacons or form posts. That backs the workshop page's "nothing is
// uploaded" statement in the browser instead of only in tests.
const contentSecurityPolicy = [
  "default-src 'self'",
  // Next's prerendered HTML carries inline bootstrap scripts; dev needs eval for React's tooling.
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  // Inline style attributes and styled-jsx blocks are used throughout the pages.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // For browsers that predate frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // The app uses none of these; the clipboard write behind "Copy link" is unaffected.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
