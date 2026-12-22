import { ErrorState } from '@/components/list-state'
import { Button } from '@/components/ui/button'

export function BillingLoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : null
  if (code === 'PGRST202' || code === 'PGRST205') {
    return <div className="space-y-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 text-sm">
      <p>Os recursos de cobrança ainda não estão disponíveis neste ambiente. A administração da PlaceHub precisa atualizar o banco de dados.</p>
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>Tentar novamente</Button>
    </div>
  }
  return <ErrorState onRetry={onRetry} />
}
