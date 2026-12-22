import { useQuery } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatBillingDate } from './billing-utils'

export function PublicationRestrictionNotice({ tenantId }: { tenantId: string }) {
  const restriction = useQuery({
    queryKey: ['billing', 'publication-restriction', tenantId],
    queryFn: async (): Promise<{ oldest_due: string | null; restricted_from: string | null; restricted: boolean }> => {
      const { data, error } = await supabase.rpc('tenant_publication_restriction')
      if (error) throw error
      return data[0]
    },
    refetchInterval: 60_000,
  })
  const data = restriction.data
  if (!data?.oldest_due) return null
  return <div role="status" className="mb-4 flex items-start gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-sm">
    <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-500" />
    <div><p className="font-semibold">{data.restricted ? 'Novas publicações temporariamente restritas' : 'Fatura vencida'}</p>
      <p>{data.restricted ? 'Regularize o pagamento para voltar a publicar. O acesso e o backup permanecem disponíveis.' :
        `Regularize até ${formatBillingDate(data.restricted_from!)} para evitar a restrição de novas publicações.`}</p>
    </div>
  </div>
}
