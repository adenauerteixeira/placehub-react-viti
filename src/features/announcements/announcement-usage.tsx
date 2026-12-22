import { useQuery } from '@tanstack/react-query'
import { BarChart3 } from 'lucide-react'
import { supabase } from '@/lib/supabase'

type Usage = { published_count: number; reserved_count: number; listing_limit: number | null; unpublished_count: number; unpublished_limit: number }

export function AnnouncementUsage({ tenantId }: { tenantId: string }) {
  const usage = useQuery({
    queryKey: ['announcements', tenantId, 'usage'],
    queryFn: async (): Promise<Usage> => {
      const { data, error } = await supabase.rpc('tenant_announcement_usage')
      if (error) throw error
      return (data as Usage[])[0]
    },
  })
  if (usage.isError) return <p className="text-muted-foreground mb-4 text-sm">Não foi possível consultar o consumo do plano.</p>
  if (!usage.data) return null
  const { published_count, reserved_count, listing_limit, unpublished_count, unpublished_limit } = usage.data
  return <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border bg-muted/35 p-4 text-sm">
    <div className="flex items-center gap-2 font-semibold"><BarChart3 size={17} /> Consumo de anúncios</div>
    <span>Publicados · <strong>{published_count} / {listing_limit ?? 'sem limite definido'}</strong></span>
    <span>Não publicados · <strong>{unpublished_count} / {unpublished_limit}</strong></span>
    <span>Reservados · <strong>{reserved_count}</strong></span>
  </div>
}
