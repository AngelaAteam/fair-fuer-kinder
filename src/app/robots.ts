import type { MetadataRoute } from 'next'

// Bis zum Start: keine Suchmaschinen. Admin und geheime Links ohnehin nie.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } }
}
