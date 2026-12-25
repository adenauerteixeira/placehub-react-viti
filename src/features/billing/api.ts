import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'
import { todayBrazil, type BillingInvoice, type PaymentSettings } from './billing-utils'

export type BillingPlan = {
  id: string; name: string; monthly_cents: number; active: boolean; description: string
  included_items: string[]; excluded_items: string[]
  active_listing_limit: number | null; monthly_feature_limit: number | null
  branding_level: 'basic' | 'full' | null; reports_level: 'basic' | 'extended' | null
  priority_support: boolean | null
}
export type Subscription = { id: string; tenant_id: string; plan_id: string; billing_day: number; next_due: string; active: boolean }
export type BillingTenant = { id: string; name: string; active: boolean }
export type BillingEvent = { id: string; tenant_id: string | null; invoice_id: string | null; actor_id: string | null; action: string; details: Record<string, unknown>; created_at: string }
export type TenantPlanLimits = {
  plan_id: string; plan_name: string; active_listing_limit: number | null; monthly_feature_limit: number | null
  photo_limit: number; branding_level: 'basic' | 'full' | null; reports_level: 'basic' | 'extended' | null
  priority_support: boolean | null
}

export function useTenantPlanLimits(tenantId: string) {
  return useQuery({
    queryKey: ['billing', 'tenant-plan-limits', tenantId],
    queryFn: async (): Promise<TenantPlanLimits | null> => {
      const { data, error } = await supabase.rpc('current_tenant_plan_limits')
      if (error) throw error
      return (data as TenantPlanLimits[])[0] ?? null
    },
  })
}

function read<T>(result: { data: unknown; error: unknown }): T {
  if (result.error) throw result.error
  return result.data as T
}

/** Nomes dos contratos vinculados às imobiliárias no console da plataforma. */
export function useTenantContractNames() {
  return useQuery({
    queryKey: ['billing', 'tenant-contract-names'],
    queryFn: async (): Promise<Record<string, string>> => {
      const [subscriptions, plans] = await Promise.all([
        supabase.from('tenant_billing_subscriptions').select('tenant_id,plan_id'),
        supabase.from('billing_plans').select('id,name'),
      ])
      if (subscriptions.error) throw subscriptions.error
      if (plans.error) throw plans.error
      const names = new Map((plans.data as Pick<BillingPlan, 'id' | 'name'>[]).map((plan) => [plan.id, plan.name]))
      const contracts: Record<string, string> = {}
      for (const subscription of subscriptions.data as Pick<Subscription, 'tenant_id' | 'plan_id'>[]) {
        const name = names.get(subscription.plan_id)
        if (name) contracts[subscription.tenant_id] = name
      }
      return contracts
    },
  })
}
export function useBillingSettings() {
  return useQuery({
    queryKey: ['billing', 'settings'],
    queryFn: async () => read<PaymentSettings>(await supabase.from('billing_settings').select('*').eq('id', true).single()),
  })
}

export function useBillingCatalog() {
  return useQuery({
    queryKey: ['billing', 'catalog'],
    queryFn: async () => {
      const [plans, tenants, subscriptions, events] = await Promise.all([
        supabase.from('billing_plans').select('*').order('name'),
        supabase.from('tenants').select('id,name,active').order('name'),
        supabase.from('tenant_billing_subscriptions').select('*'),
        supabase.from('billing_events').select('*').order('created_at', { ascending: false }).limit(30),
      ])
      return {
        plans: read<BillingPlan[]>(plans), tenants: read<BillingTenant[]>(tenants),
        subscriptions: read<Subscription[]>(subscriptions), events: read<BillingEvent[]>(events),
      }
    },
  })
}

export type BillingFilter = 'all' | 'open' | 'overdue' | 'paid' | 'cancelled'

export function useBillingInvoices(page: number, filter: BillingFilter, tenantId?: string, platform = false) {
  return useQuery({
    queryKey: ['billing', 'invoices', platform ? 'platform' : tenantId, page, filter],
    enabled: platform || !!tenantId,
    queryFn: async () => {
      let query = supabase.from('tenant_billing_invoices').select('*', { count: 'exact' })
        .order('due_date', { ascending: false }).order('id', { ascending: false })
        .range(page * 20, page * 20 + 19)
      if (tenantId) query = query.eq('tenant_id', tenantId)
      if (filter === 'overdue') query = query.eq('status', 'open').lt('due_date', todayBrazil())
      else if (filter !== 'all') query = query.eq('status', filter)
      const result = await query
      return { rows: read<BillingInvoice[]>(result), count: result.count ?? 0 }
    },
  })
}

export function useBillingAction() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ name, args = {} }: { name: string; args?: Record<string, unknown> }) => {
      const { data, error } = await supabase.rpc(name, args)
      if (error) throw error
      return data
    },
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['billing'] }) },
    onError: (error) => toast.error(errorMessage(error)),
  })
}

export function useBillingSubmit() {
  const action = useBillingAction()
  async function run(name: string, args: Record<string, unknown> = {}) {
    try {
      const result = await action.mutateAsync({ name, args })
      toast.success(name === 'billing_generate' ? 'Cobranças geradas · ' + String(result) : 'Alteração salva.')
      return true
    } catch {
      return false
    }
  }
  return { run, pending: action.isPending }
}
