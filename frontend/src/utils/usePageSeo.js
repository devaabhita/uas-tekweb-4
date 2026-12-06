import { useEffect } from 'react'

const APP_TITLE = 'Ruang Kampus - Undiksha'
const DEFAULT_DESCRIPTION =
  'Sistem Informasi Peminjaman Ruangan Kampus lintas 8 fakultas Universitas Pendidikan Ganesha.'

function upsertMetaTag(selector, attrName, attrValue, content) {
  let tag = document.head.querySelector(selector)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attrName, attrValue)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

/**
 * Mengatur title halaman dan meta tag SEO secara dinamis setiap kali rute atau data berubah.
 */
export function usePageSeo({ title, description } = {}) {
  const resolvedTitle = title ? `${title} | ${APP_TITLE}` : APP_TITLE
  const resolvedDescription = description || DEFAULT_DESCRIPTION

  useEffect(() => {
    document.title = resolvedTitle
    upsertMetaTag('meta[name="description"]', 'name', 'description', resolvedDescription)
    upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', resolvedTitle)
    upsertMetaTag(
      'meta[property="og:description"]',
      'property',
      'og:description',
      resolvedDescription,
    )
  }, [resolvedTitle, resolvedDescription])
}
