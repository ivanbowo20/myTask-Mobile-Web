/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === "production";
const isVercel = process.env.VERCEL === "1";

const nextConfig = {
  output: "standalone",
  distDir: isProd ? ".next" : ".next-dev",
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion", "@phosphor-icons/react"],
  },
  async headers() {
    const scriptSrc = isProd
      ? "script-src 'self' 'unsafe-inline'"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'";
    const connectSrc = isProd
      ? "connect-src 'self' https: wss://*.supabase.co"
      : "connect-src 'self' https: ws: wss:";
    // Ketat DENY di Vercel; di luar Vercel (AI Studio dev/shared preview) izinkan iframe AI Studio
    const frameAncestors = isVercel
      ? "frame-ancestors 'none'"
      : "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.usercontent.goog";
    const cspValue = [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https:",
      connectSrc,
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https://accounts.google.com",
      frameAncestors,
    ].join("; ");

    const securityHeaders = [
      {
        // Security & Egress protection headers
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          ...(isVercel
            ? [
                {
                  key: "X-Frame-Options",
                  value: "DENY",
                },
              ]
            : []),
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: cspValue,
          },
        ],
      },
    ];

    // Di development, JANGAN pasang cache 1 tahun agar chunk JS tidak desinkronisasi!
    if (!isProd) {
      return securityHeaders;
    }

    // Di production, aktifkan cache jangka panjang untuk performa optimal
    return [
      {
        // Service Worker wajib revalidate langsung agar update PWA selalu instan
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
      {
        // Manifest wajib revalidate langsung agar update metadata PWA selalu instan
        source: "/manifest.json",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
      {
        // Cache aset statis & gambar hingga 1 tahun di browser dan CDN
        source: "/:all*(svg|jpg|jpeg|png|webp|ico|woff|woff2)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Cache Next.js built static chunks (JS & CSS)
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      ...securityHeaders,
    ];
  },
};

module.exports = nextConfig;
