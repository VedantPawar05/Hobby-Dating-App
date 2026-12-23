/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  async rewrites() {
    const rawTarget = (
      process.env.API_PROXY_TARGET ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:5000'
    )
      .trim()
      .replace(/\/+$/, '')
      .replace(/\/api$/i, '');

    if (!/^https?:\/\//i.test(rawTarget)) {
      return [];
    }

    return [
      {
        source: '/api/:path*',
        destination: `${rawTarget}/api/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
