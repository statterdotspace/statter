import path from 'path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  distDir: './dist',
  turbopack: {
    root: path.join(__dirname, '../..'),
  },
  env: {
    API_URL: process.env.API_URL,
  },
};

export default nextConfig;
