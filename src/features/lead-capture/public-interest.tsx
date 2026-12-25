import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { usePublicTenant } from '@/features/tenants/api'
import { captureSession } from './capture'

export function PublicCaptureEntry({ slug }: { slug: string }) {
  const { data: tenant } = usePublicTenant(slug)
  const location = useLocation()
  useEffect(() => {
    if (tenant) captureSession(tenant.id)
  }, [tenant?.id, location.search]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
