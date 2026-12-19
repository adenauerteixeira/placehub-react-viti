import type { Announcement } from '@/features/announcements/api'
import { PROPERTY_TYPE_LABELS } from '../../announcements/labels'

export function normalizePropertySearch(value: string): string {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim()
}

export function matchesPropertySearch(
  property: Pick<Announcement, 'title' | 'subtitle' | 'description' | 'reference_code' | 'city' | 'neighborhood' | 'property_type'>,
  query: string,
): boolean {
  const terms = normalizePropertySearch(query).split(/\s+/).filter(Boolean)
  if (!terms.length) return true
  const text = normalizePropertySearch([
    property.title, property.subtitle, property.description, property.reference_code,
    property.city, property.neighborhood, PROPERTY_TYPE_LABELS[property.property_type],
  ].filter(Boolean).join(' '))
  return terms.every((term) => text.includes(term))
}
