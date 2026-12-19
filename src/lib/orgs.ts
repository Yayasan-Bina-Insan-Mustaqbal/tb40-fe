export const orgs = [
  { slug: 'yayasan-bina-insan-mustaqbal', name: 'Yayasan Bina Insan Mustaqbal' },
  { slug: 'rumah-belajar-al-fitrah', name: 'Rumah Belajar Al Fithrah' },
] as const

export function findOrg(slug: unknown) {
  return orgs.find((org) => org.slug === slug)
}

export function resolveOrg(
  data?: { org_name?: unknown; org_id?: unknown } | null,
  urlSlug?: string,
  savedSlug?: string,
) {
  const org = findOrg(data?.org_id) ?? findOrg(urlSlug) ?? findOrg(savedSlug)
  const name = typeof data?.org_name === 'string' ? data.org_name.trim() : ''
  return { name: name || org?.name, slug: org?.slug }
}
