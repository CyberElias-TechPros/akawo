import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    reactStrictMode: true,
    poweredByHeader: false,
    // Allow preview and dynamic dev hosts cleanly
    allowedDevOrigins: ['*'],
};

export default nextConfig;
