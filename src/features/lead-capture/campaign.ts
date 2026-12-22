export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const
export type Campaign = Partial<Record<(typeof UTM_KEYS)[number], string>>

export function campaignFromSearch(search: string): Campaign {
  const params = new URLSearchParams(search)
  const campaign: Campaign = {}
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim().slice(0, 120)
    if (value) campaign[key] = value
  }
  return campaign
}
