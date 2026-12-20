export function localCertificateAvailable() {
  return import.meta.env.DEV && window.location.protocol === 'https:'
    && ['localhost', 'app.localhost', '127.0.0.1'].includes(window.location.hostname)
}

export async function includeLocalTenantCertificate(slug: string): Promise<void> {
  const response = await fetch('/api/local/tenant-certificate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-PlaceHub-Local': 'certificate' },
    body: JSON.stringify({ slug }),
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error ?? 'Não foi possível atualizar o certificado local.')
}
