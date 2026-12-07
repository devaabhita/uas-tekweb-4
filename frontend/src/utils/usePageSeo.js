import { useEffect } from 'react'

const APP_TITLE = 'Ruang Kampus - Undiksha'
const DEFAULT_DESCRIPTION =
  'Sistem Informasi Peminjaman Ruangan Kampus lintas 8 fakultas Universitas Pendidikan Ganesha.'
const DEFAULT_KEYWORDS =
  'peminjaman ruangan, ruang kampus, Undiksha, booking ruangan, laboratorium, aula'

function upsertMetaTag(selector, attrName, attrValue, content) {
  let tag = document.head.querySelector(selector)
  if (!content) {
    if (tag) tag.remove()
    return
  }
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attrName, attrValue)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function upsertCanonicalLink(href) {
  let link = document.head.querySelector('link[rel="canonical"]')
  if (!href) {
    if (link) link.remove()
    return
  }
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', href)
}

function upsertJsonLd(data) {
  const existing = document.head.querySelector('script[data-seo-jsonld="true"]')
  if (!data) {
    if (existing) existing.remove()
    return
  }

  const script = existing ?? document.createElement('script')
  script.setAttribute('type', 'application/ld+json')
  script.setAttribute('data-seo-jsonld', 'true')
  script.textContent = JSON.stringify(data)
  if (!existing) {
    document.head.appendChild(script)
  }
}

/**
 * Mengatur title, meta tag SEO, Open Graph, canonical URL, dan JSON-LD secara dinamis.
 */
export function usePageSeo({
  title,
  description,
  keywords,
  image,
  canonicalPath,
  type = 'website',
  noIndex = false,
  jsonLd = null,
} = {}) {
  const resolvedTitle = title ? `${title} | ${APP_TITLE}` : APP_TITLE
  const resolvedDescription = description || DEFAULT_DESCRIPTION
  const resolvedKeywords = keywords || DEFAULT_KEYWORDS
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : ''

  useEffect(() => {
    const origin = window.location.origin
    const resolvedUrl = canonicalPath ? `${origin}${canonicalPath}` : window.location.href
    const resolvedImage = image
      ? image.startsWith('http')
        ? image
        : `${origin}${image.startsWith('/') ? '' : '/'}${image}`
      : `${origin}/favicon.png`

    document.title = resolvedTitle
    upsertMetaTag('meta[name="description"]', 'name', 'description', resolvedDescription)
    upsertMetaTag('meta[name="keywords"]', 'name', 'keywords', resolvedKeywords)
    upsertMetaTag(
      'meta[name="robots"]',
      'name',
      'robots',
      noIndex ? 'noindex, nofollow' : 'index, follow',
    )

    upsertMetaTag('meta[property="og:type"]', 'property', 'og:type', type)
    upsertMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', APP_TITLE)
    upsertMetaTag('meta[property="og:locale"]', 'property', 'og:locale', 'id_ID')
    upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', resolvedTitle)
    upsertMetaTag(
      'meta[property="og:description"]',
      'property',
      'og:description',
      resolvedDescription,
    )
    upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', resolvedUrl)
    upsertMetaTag('meta[property="og:image"]', 'property', 'og:image', resolvedImage)

    upsertMetaTag(
      'meta[name="twitter:card"]',
      'name',
      'twitter:card',
      image ? 'summary_large_image' : 'summary',
    )
    upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', resolvedTitle)
    upsertMetaTag(
      'meta[name="twitter:description"]',
      'name',
      'twitter:description',
      resolvedDescription,
    )
    upsertMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', resolvedImage)

    upsertCanonicalLink(noIndex ? null : resolvedUrl)
    upsertJsonLd(serializedJsonLd ? JSON.parse(serializedJsonLd) : null)

    return () => {
      upsertJsonLd(null)
    }
  }, [
    resolvedTitle,
    resolvedDescription,
    resolvedKeywords,
    image,
    canonicalPath,
    type,
    noIndex,
    serializedJsonLd,
  ])
}
