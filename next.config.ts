import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typescript: {
    // Allow builds even if there are type errors during migration
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
