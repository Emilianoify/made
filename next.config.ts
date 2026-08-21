import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Set `CSP_REPORT_ONLY=true` to ship the policy as
 * `Content-Security-Policy-Report-Only`: violations are logged to the browser
 * console but nothing is blocked. Useful for validating the policy against the
 * real deployment before enforcing it.
 */
const cspReportOnly = process.env.CSP_REPORT_ONLY === "true";

const CLOUDINARY_ORIGIN = "https://res.cloudinary.com";

/**
 * Content Security Policy for the Next 16 App Router.
 *
 * `script-src` and `style-src` keep `'unsafe-inline'` on purpose. The App
 * Router streams RSC payloads through inline `<script>` tags
 * (`self.__next_f.push(...)`) on every page, and server-rendered components —
 * `next/image` among them — emit inline `style` attributes. A bare
 * `script-src 'self'` blanks the menu.
 *
 * The strict alternative is a per-request nonce generated in `src/proxy.ts`.
 * It is deliberately NOT used here: a nonce forces every page it covers into
 * dynamic rendering (Next's own documentation says so), which would take the
 * static public menu — the hot path of this app — off the static/cached path,
 * and it would require widening the proxy matcher from two page routes to the
 * whole site. That is a real architectural change, and it cannot be validated
 * from here because there is no test suite and CSP only fails in a browser.
 * Everything that does not need to be loose is locked down instead.
 */
function buildContentSecurityPolicy(): string {
  const scriptSrc = ["'self'", "'unsafe-inline'"];
  const connectSrc = ["'self'"];

  if (!isProduction) {
    // The dev bundler compiles modules with `eval`, and React Fast Refresh
    // talks to the dev server over a websocket.
    scriptSrc.push("'unsafe-eval'");
    connectSrc.push("ws:", "wss:");
  }

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
    // Belt and braces with X-Frame-Options below; frame-ancestors is the one
    // modern browsers actually honour.
    "frame-ancestors": ["'none'"],
    "frame-src": ["'none'"],
    "form-action": ["'self'"],
    "script-src": scriptSrc,
    "style-src": ["'self'", "'unsafe-inline'"],
    // `data:`/`blob:` are required by the admin image-upload preview; Cloudinary
    // serves every product image.
    "img-src": ["'self'", "data:", "blob:", CLOUDINARY_ORIGIN],
    "font-src": ["'self'", "data:"],
    "connect-src": connectSrc,
    "media-src": ["'self'"],
    "manifest-src": ["'self'"],
    "worker-src": ["'self'", "blob:"],
  };

  return Object.entries(directives)
    .map(([directive, sources]) => `${directive} ${sources.join(" ")}`)
    .join("; ");
}

const nextConfig: NextConfig = {
  // Next advertises itself through `X-Powered-By` by default. It buys nothing
  // and hands an attacker the framework to look up known issues against.
  poweredByHeader: false,

  async headers() {
    const securityHeaders = [
      {
        key: cspReportOnly
          ? "Content-Security-Policy-Report-Only"
          : "Content-Security-Policy",
        value: buildContentSecurityPolicy(),
      },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: [
          "accelerometer=()",
          "camera=()",
          "geolocation=()",
          "gyroscope=()",
          "magnetometer=()",
          "microphone=()",
          "payment=()",
          "usb=()",
        ].join(", "),
      },
    ];

    if (isProduction) {
      // Only meaningful over TLS, and sticky for a year once a browser has seen
      // it. Drop `includeSubDomains` if the client serves any sibling subdomain
      // without a certificate.
      securityHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }

    if (!isProduction) {
      // Development-only tunnel convenience. This must never ship to
      // production, where it is just a fingerprintable header.
      securityHeaders.push({
        key: "ngrok-skip-browser-warning",
        value: "true",
      });
    }

    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        port: "",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
