//@ts-check

const path = require('path');
const nextBundleAnalyzer = require('@next/bundle-analyzer');

/**
 * @type {import('next').NextConfig}
 **/
const nextConfig = {
  distDir: './dist',
  turbopack: {
    root: path.join(__dirname, '../..'),
  },
  env: {
    API_URL: process.env.API_URL,
  },
};

module.exports = nextBundleAnalyzer({ enabled: process.env.ANALYZE === 'true' })(nextConfig);
