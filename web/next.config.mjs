const csp = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:", "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join('; ');

export default {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    const riservata = [{ key: 'Cache-Control', value: 'no-store' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' }];
    return [{ source: '/admin/:path*', headers: riservata }, { source: '/api/admin/:path*', headers: riservata }, { source: '/:path*', headers: [
      { key: 'Content-Security-Policy', value: csp },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
  // i vecchi indirizzi restano validi: privacy.html è quello scritto nella scheda dello Store
  async redirects() {
    return [
      ['/index.html', '/'], ['/en/index.html', '/en'], ['/privacy.html', '/privacy'], ['/en/privacy.html', '/en/privacy'],
      ['/downloads/RoomCast-Setup.exe', '/download/windows'], ['/downloads/RoomCast.apk', '/download/android'],
      ['/downloads/roomcast-server.tar.gz', '/download/server'],
    ].map(([source, destination]) => ({ source, destination, permanent: true }));
  },
};
