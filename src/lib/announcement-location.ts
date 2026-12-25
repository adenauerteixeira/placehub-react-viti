export function formatAnnouncementLocation({ neighborhood, city, state }: {
  neighborhood: string | null; city: string | null; state: string | null
}) {
  const cityState = [city?.trim(), state?.trim().toUpperCase()].filter(Boolean).join('/')
  return [neighborhood?.trim(), cityState].filter(Boolean).join(' · ') || '—'
}
