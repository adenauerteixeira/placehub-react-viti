import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { errorMessage } from '@/lib/errors'

export type PlatformPaymentNotification = {
  event_id: string; tenant_id: string | null; tenant_name: string | null; invoice_id: string | null
  action: 'receipt_submitted' | 'receive'; amount_cents: number | null; created_at: string; read_at: string | null
}

export function usePlatformNotificationCount() {
  return useQuery({
    queryKey: ['platform-notifications', 'count'], refetchInterval: 30_000,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc('platform_payment_notification_unread_count')
      if (error) throw error
      return Number(data ?? 0)
    },
  })
}

export function usePlatformNotifications() {
  return useQuery({
    queryKey: ['platform-notifications', 'list'], refetchInterval: 30_000,
    queryFn: async (): Promise<PlatformPaymentNotification[]> => {
      const { data, error } = await supabase.rpc('platform_payment_notifications', { p_limit: 100 })
      if (error) throw error
      return data as PlatformPaymentNotification[]
    },
  })
}

export function useReadPlatformNotification() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (eventId: string | null) => {
      const { error } = await supabase.rpc('platform_read_payment_notification', { p_event: eventId })
      if (error) throw error
    },
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['platform-notifications'] }) },
    onError: (error) => toast.error(errorMessage(error)),
  })
}
