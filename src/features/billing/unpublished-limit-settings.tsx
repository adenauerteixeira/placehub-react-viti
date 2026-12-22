import { useQuery } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { supabase } from '@/lib/supabase'
import { useBillingSubmit } from './api'

export function UnpublishedLimitSettings() {
  const settings = useQuery({
    queryKey: ['billing', 'listing-quota-settings'],
    queryFn: async (): Promise<{ unpublished_limit: number }> => {
      const { data, error } = await supabase.from('listing_quota_settings').select('unpublished_limit').eq('id', true).single()
      if (error) throw error
      return data as { unpublished_limit: number }
    },
  })
  const { run, pending } = useBillingSubmit()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const limit = Number(new FormData(event.currentTarget).get('limit'))
    if (Number.isSafeInteger(limit) && limit >= 0) await run('billing_save_unpublished_limit', { p_limit: limit })
  }
  return <section className="mb-5 rounded-xl border bg-muted/35 p-5">
    <h2 className="font-semibold">Limite global de anúncios não publicados</h2>
    <p className="my-2 text-sm text-muted-foreground">Aplica-se a todos os planos, por imobiliária. Inclui rascunhos, reservados, vendidos e inativos.</p>
    {settings.isError && <p className="text-sm">Não foi possível carregar o limite. <button type="button" className="underline" onClick={() => void settings.refetch()}>Tentar novamente</button></p>}
    {settings.data && <form key={settings.data.unpublished_limit} onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">Quantidade máxima
        <Input name="limit" type="number" min={0} max={2147483647} step={1} required defaultValue={settings.data.unpublished_limit} className="w-32" />
      </label>
      <Button disabled={pending}>Salvar limite</Button>
    </form>}
  </section>
}
