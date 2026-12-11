/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,

  // the site and its API are one app on one origin, so no CORS headers are sent
  async headers() {
    return [
      // basic protection on every page: no framing by other sites (clickjacking),
      // no MIME sniffing, no full URLs leaked to other sites, no camera/mic/location
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // the service worker must never be cached, or phones keep an old one
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },

  // lectures now live inside courses: old lesson-list links go to the catalog
  async redirects() {
    return [
      { source: "/posts", destination: "/courses", permanent: false },
      { source: "/posts/categories/:category", destination: "/courses?category=:category", permanent: false },
    ];
  },
};

export default nextConfig;
