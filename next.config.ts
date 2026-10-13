import type { NextConfig } from 'next'

const entwicklung = process.env.NODE_ENV === 'development'
const CLOUDFLARE = 'https://challenges.cloudflare.com' // Captcha (Turnstile)

/**
 * Content-Security-Policy: Der Browser lädt nur, was hier erlaubt ist.
 * 'unsafe-inline' bei Skripten ist bewusst: Die strengere Variante (Nonce) würde jede Seite
 * bei jedem Aufruf neu bauen lassen und den Zwischenspeicher abschalten, der uns bei
 * einem Ansturm schützt. Gegen eingeschleusten Code schützt zusätzlich React, das alle
 * Eingaben nur als Text ausgibt (siehe docs/sicherheit.md).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${CLOUDFLARE}${entwicklung ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", // data: für den QR-Code der 2FA-Einrichtung
  "font-src 'self'",
  `connect-src 'self'${entwicklung ? ' ws:' : ''}`,
  `frame-src ${CLOUDFLARE}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  ...(entwicklung ? [] : ['upgrade-insecure-requests']),
].join('; ')

const sicherheitsKopf = [
  { key: 'Content-Security-Policy', value: csp },
  // Nur HTTPS, ein Jahr lang. Bewusst ohne includeSubDomains/preload: Die Seite soll umziehen können.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Links aus Mails enthalten geheime Teile — die gehen nie an fremde Seiten
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
]

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false, // verrät nicht, womit die Seite gebaut ist
  experimental: {
    serverActions: { bodySizeLimit: '256kb' }, // reicht für den CSV-Import (max. 200 KB); öffentliche Formulare brauchen nur wenige KB
  },
  async headers() {
    return [
      { source: '/:pfad*', headers: sicherheitsKopf },
      // Admin und geheime Links: nie zwischenspeichern, nie in Suchmaschinen
      ...['/admin/:pfad*', '/bestaetigen/:pfad*', '/zurueckziehen/:pfad*', '/satz'].map((source) => ({
        source,
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      })),
    ]
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
