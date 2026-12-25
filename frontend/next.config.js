// The browser talks to /api on this same site and Next.js forwards it to the FastAPI backend.
const backend = process.env.BACKEND_URL || 'http://localhost:8000'

// Pages stay cached and fast because this policy needs no code per visitor. It stops other sites from framing us,
// loading foreign scripts or sending data elsewhere. Development needs eval for hot reload, so it is production only.
const policy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${process.env.NEXT_PUBLIC_API_URL || ''}`.trim(),
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ')

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  poweredByHeader: false,
  experimental: { proxyTimeout: 120000 },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend.replace(/\/$/, '')}/api/:path*` }]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          ...(process.env.NODE_ENV === 'production' ? [{ key: 'Content-Security-Policy', value: policy }] : []),
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' }
        ]
      }
    ]
  }
}

module.exports = nextConfig
