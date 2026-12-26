import type { MetadataRoute } from 'next'
import { SITE_URL } from './site'

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/classes', '/privacy', '/terms'].map((path) => ({ url: `${SITE_URL}${path}` }))
}
