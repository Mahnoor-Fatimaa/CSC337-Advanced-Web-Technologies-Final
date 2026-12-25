import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  // The backend folder has its own lockfile; pin the root to this app.
  turbopack: { root: path.resolve(__dirname) },
  poweredByHeader: false,
};

export default nextConfig;
