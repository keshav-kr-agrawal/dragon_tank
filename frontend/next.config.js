// The browser talks to /api on this same site and Next.js forwards it to the FastAPI backend.
const backend = process.env.BACKEND_URL || 'http://localhost:8000'

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  experimental: { proxyTimeout: 120000 },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend.replace(/\/$/, '')}/api/:path*` }]
  }
}

module.exports = nextConfig
