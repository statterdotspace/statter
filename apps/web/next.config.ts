import path from 'path';
import type { NextConfig } from 'next';
import nextBundleAnalyzer from '@next/bundle-analyzer';

const nextConfig: NextConfig = {
  distDir: './dist',
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    root: path.join(__dirname, '../..'),
  },
  env: {
    API_URL: process.env.API_URL,
  },
};

export default nextBundleAnalyzer({ enabled: process.env.ANALYZE === 'true' })(nextConfig);
