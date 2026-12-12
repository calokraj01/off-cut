import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // OFF-CUT is almost entirely per-user, request-time data (sessions, reservations,
  // inventory), so we use classic dynamic rendering instead of Cache Components.
  cacheComponents: false,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Listing photos are uploaded through Server Actions (max 4 images × 5 MB, validated server-side).
      bodySizeLimit: "22mb",
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" }],
  },
};

export default nextConfig;
