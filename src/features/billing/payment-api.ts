import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'

export type PaymentReceipt = {
  id: string; tenant_id: string; invoice_id: string; object_path: string; submitted_at: string
  status: 'pending' | 'accepted' | 'rejected'; reviewed_at: string | null; review_reason: string | null
}

export type TenantPaymentDetails = {
  monthly_cents: number | null; invoice_id: string | null; amount_cents: number | null; due_date: string | null
}

export function useTenantPaymentDetails(tenantId: string) {
  return useQuery({
    queryKey: ['billing', 'payment-details', tenantId],
    refetchInterval: 60_000,
    queryFn: async (): Promise<TenantPaymentDetails> => {
      const { data, error } = await supabase.rpc('current_tenant_payment_details')
      if (error) throw error
      return (data as TenantPaymentDetails[])[0]
    },
  })
}

const bucket = 'tenant-payment-receipts'
const extensions: Record<string, string> = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' }

export function usePaymentReceipts(tenantId?: string, invoiceId?: string) {
  return useQuery({
    queryKey: ['billing', 'receipts', tenantId ?? 'platform', invoiceId ?? 'all'],
    enabled: !!tenantId || !!invoiceId,
    refetchInterval: 60_000,
    queryFn: async (): Promise<PaymentReceipt[]> => {
      let query = supabase.from('tenant_payment_receipts').select('*').order('submitted_at', { ascending: false })
      if (tenantId) query = query.eq('tenant_id', tenantId)
      if (invoiceId) query = query.eq('invoice_id', invoiceId)
      const { data, error } = await query
      if (error) throw error
      return data as PaymentReceipt[]
    },
  })
}

export function usePendingReceipts(enabled: boolean) {
  return useQuery({
    queryKey: ['billing', 'pending-receipts'], enabled, refetchInterval: 60_000,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase.from('tenant_payment_receipts').select('invoice_id').eq('status', 'pending')
      if (error) throw error
      return (data as { invoice_id: string }[]).map((item) => item.invoice_id)
    },
  })
}

export function useSubmitReceipt() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ tenantId, invoiceId, file }: { tenantId: string; invoiceId: string; file: File }) => {
      const ext = extensions[file.type]
      if (!ext || file.size < 1 || file.size > 5 * 1024 * 1024) throw new Error('Envie um PDF, PNG ou JPEG de até 5 MB.')
      const path = tenantId + '/' + invoiceId + '/' + crypto.randomUUID() + '.' + ext
      const upload = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false })
      if (upload.error) throw upload.error
      const result = await supabase.rpc('billing_submit_receipt', { p_invoice: invoiceId, p_path: path })
      if (result.error) {
        await supabase.storage.from(bucket).remove([path])
        throw result.error
      }
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['billing'] })
      toast.success('Comprovante enviado para análise da PlaceHub.')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
}

export async function openPaymentReceipt(path: string) {
  const tab = window.open('about:blank', '_blank')
  if (!tab) { toast.error('Permita a abertura de novas abas para ver o comprovante.'); return }
  tab.opener = null
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120)
  if (error || !data) { tab.close(); toast.error('Não foi possível abrir o comprovante.'); return }
  tab.location.href = data.signedUrl
}

export async function createPaymentReceiptUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 300)
  if (error || !data) throw error ?? new Error('Não foi possível acessar o comprovante.')
  return data.signedUrl
}

export function useTenantPaymentSummary(tenantId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['billing', 'payment-summary', tenantId],
    enabled,
    refetchInterval: 60_000,
    queryFn: async (): Promise<{ open_count: number; overdue_count: number }> => {
      const { data, error } = await supabase.rpc('tenant_payment_summary')
      if (error) throw error
      return data[0] as { open_count: number; overdue_count: number }
    },
  })
}
