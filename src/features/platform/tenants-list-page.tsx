import { useMemo, useState } from 'react'
import { Building2, CircleCheckBig, CircleX, Pencil, Plus, UserPlus, Layers3, Link2, Trash2, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DataTable, type DataTableColumn } from '@/components/data-table'
import { EmptyState, ErrorState } from '@/components/list-state'
import { errorMessage } from '@/lib/errors'
import { tenantLocalPortalUrl, tenantProductionPortalUrl } from '@/lib/subdomain'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TableSkeleton } from '@/components/table-skeleton'
import { LinkAdminDialog } from '@/features/tenants/link-admin-dialog'
import { TenantFormDialog } from '@/features/tenants/tenant-form-dialog'
import { useTenantAdmins, useTenants, useToggleTenantActive, type Tenant } from '@/features/tenants/api'
import { useTenantContractNames } from '@/features/billing/api'
import { useConfirm } from '@/hooks/use-confirm'
import { DeleteTenantDialog } from '@/features/tenants/delete-tenant-dialog'
import './tenants-list-page.css'

export function TenantsListPage() {
  const { data: tenants, isLoading, isError, refetch } = useTenants()
  const { data: tenantAdmins } = useTenantAdmins()
  const { data: contractNames, isError: contractsError } = useTenantContractNames()
  const toggleActive = useToggleTenantActive()
  const { confirm } = useConfirm()

  const adminEmailsByTenant = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const admin of tenantAdmins ?? []) {
      map.set(admin.tenant_id, [...(map.get(admin.tenant_id) ?? []), admin.email])
    }
    return map
  }, [tenantAdmins])

  const [createOpen, setCreateOpen] = useState(false)
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null)
  const [linkingTenant, setLinkingTenant] = useState<Tenant | null>(null)
  const [deletingTenant, setDeletingTenant] = useState<Tenant | null>(null)
  // Precisa vir de `data`, não de uma closure em `columns` — ver nota em
  // partners-list-page.tsx.
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())

  async function handleToggleActive(tenant: Tenant, active: boolean) {
    if (!active) {
      const confirmed = await confirm({
        title: 'Desativar imobiliária?',
        description: `${tenant.name} deixará de estar acessível para usuários e visitantes até ser ativada novamente.`,
        confirmLabel: 'Desativar',
        variant: 'destructive',
      })
      if (!confirmed) return
    }
    setPendingIds((prev) => new Set(prev).add(tenant.id))
    try {
      await toggleActive.mutateAsync({ id: tenant.id, active })
      toast.success(active ? 'Imobiliária ativada.' : 'Imobiliária desativada.')
    } catch (error) {
      toast.error('Não foi possível atualizar o status', {
        description: errorMessage(error),
      })
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev)
        next.delete(tenant.id)
        return next
      })
    }
  }

  const tenantsWithPending = tenants?.map((t) => ({ ...t, _pending: pendingIds.has(t.id) }))
  const activeTenants = tenants?.filter((tenant) => tenant.active).length ?? 0
  const inactiveTenants = tenants?.length ? tenants.length - activeTenants : 0

  const columns: DataTableColumn<Tenant & { _pending: boolean }>[] = [
    {
      accessorKey: 'name',
      header: 'Nome',
      cell: ({ row }) => <span className="tenant-name">
        <span className="tenant-name-icon" aria-hidden="true"><Building2 size={17} /></span>
        <span className="font-semibold">{row.original.name}</span>
      </span>,
    },
    {
      accessorKey: 'slug',
      header: 'Subdomínio',
      cell: (info) => <span className="text-muted-foreground">{info.getValue()}</span>,
    },
    {
      accessorKey: 'custom_domain',
      header: 'Domínio próprio',
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.custom_domain ?? '—'}</span>,
    },
    {
      id: 'portal',
      header: 'Portal',
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row }) => {
        const local = tenantLocalPortalUrl(row.original)
        const production = tenantProductionPortalUrl(row.original)
        if (!production) return <span className="text-muted-foreground">—</span>
        return (
          <div className="flex items-center gap-1">
            {local && <PortalLink href={local} name={row.original.name} />}
            <PortalLink href={production} name={row.original.name} production />
          </div>
        )
      },
    },
    {
      id: 'admins',
      accessorFn: (row) => (adminEmailsByTenant.get(row.id) ?? []).join(', ') || '—',
      header: 'Administrador',
      cell: (info) => <span className="text-muted-foreground">{info.getValue()}</span>,
    },
    {
      id: 'active',
      accessorFn: (row) => (row.active ? 'Ativa' : 'Inativa'),
      header: 'Status',
      cell: ({ row }) => {
        const tenant = row.original
        return (
          <div className="flex items-center gap-2">
            <Switch
              className="tenant-switch"
              checked={tenant.active}
              onCheckedChange={(checked) => handleToggleActive(tenant, checked)}
              disabled={tenant._pending}
              aria-label={tenant.active ? 'Desativar imobiliária' : 'Ativar imobiliária'}
            />
            <Badge variant="outline" className={tenant.active ? 'tenant-status tenant-status-active' : 'tenant-status tenant-status-inactive'}>
              {tenant.active ? 'Ativa' : 'Inativa'}
            </Badge>
          </div>
        )
      },
    },
    {
      accessorKey: 'created_at',
      header: 'Criada em',
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {new Date(row.original.created_at).toLocaleDateString('pt-BR')}
        </span>
      ),
    },
    {
      id: 'contract',
      header: 'Contrato',
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row }) => {
        const name = contractNames?.[row.original.id]?.trim()
        if (!name) {
          return <span className="text-muted-foreground" title={contractsError ? 'Não foi possível carregar os contratos.' : 'Sem contrato vinculado'}>—</span>
        }
        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0} aria-label={'Contrato: ' + name} className="inline-flex min-w-7 items-center justify-center rounded-md border px-2 py-1 text-sm font-semibold">
                {Array.from(name)[0].toLocaleUpperCase('pt-BR')}
              </span>
            </TooltipTrigger>
            <TooltipContent sideOffset={6}>{name}</TooltipContent>
          </Tooltip>
        )
      },
    },
    {
      id: 'actions',
      header: 'Ação',
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Editar"
            onClick={() => setEditingTenant(row.original)}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Vincular administrador"
            onClick={() => setLinkingTenant(row.original)}
          >
            <UserPlus className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive hover:text-destructive"
            aria-label={`Excluir imobiliária ${row.original.name}`}
            title="Excluir imobiliária"
            disabled={row.original._pending}
            onClick={() => setDeletingTenant(row.original)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="tenant-directory flex flex-col gap-6">
      <section className="tenant-directory-hero">
        <div className="tenant-directory-heading">
          <span className="tenant-eyebrow"><Layers3 size={15} aria-hidden="true" /> Console da plataforma</span>
          <h1>Imobiliárias</h1>
          <p>Gerencie os ambientes e acessos da plataforma.</p>
        </div>
        <Button className="tenant-create-button" onClick={() => setCreateOpen(true)}>
          <Plus size={18} /> Nova imobiliária
        </Button>
      </section>
      {tenants && (
        <section className="tenant-summary" aria-label="Resumo das imobiliárias">
          <TenantMetric label="Imobiliárias" value={tenants.length} icon={Building2} />
          <TenantMetric label="Ativas" value={activeTenants} icon={CircleCheckBig} />
          <TenantMetric label="Inativas" value={inactiveTenants} icon={CircleX} />
        </section>
      )}
      <Card className="tenant-directory-panel">
        <CardContent className="tenant-directory-content">
          <div className="tenant-panel-heading">
            <div>
              <span className="tenant-section-label">Gestão de ambientes</span>
              <h2>Diretório de imobiliárias</h2>
            </div>
          </div>
          {isLoading && <TableSkeleton columns={9} />}

          {isError && (
            <ErrorState title="Não foi possível carregar as imobiliárias." onRetry={() => refetch()} />
          )}

          {tenants && tenants.length === 0 && (
            <EmptyState title="Nenhuma imobiliária cadastrada ainda." />
          )}

          {tenantsWithPending && tenantsWithPending.length > 0 && (
            <DataTable
              columns={columns}
              data={tenantsWithPending}
              searchPlaceholder="Buscar por nome, subdomínio..."
              ariaLabel="Imobiliárias"
            />
          )}
        </CardContent>

        <TenantFormDialog open={createOpen} onOpenChange={setCreateOpen} onCreated={setLinkingTenant} />
        <TenantFormDialog
          open={!!editingTenant}
          onOpenChange={(open) => !open && setEditingTenant(null)}
          tenant={editingTenant ?? undefined}
        />
        {deletingTenant && (
          <DeleteTenantDialog tenant={deletingTenant} onClose={() => setDeletingTenant(null)} />
        )}
        {linkingTenant && (
          <LinkAdminDialog
            open={!!linkingTenant}
            onOpenChange={(open) => !open && setLinkingTenant(null)}
            tenant={linkingTenant}
          />
        )}
      </Card>
    </div>
  )
}

function TenantMetric({ label, value, icon: Icon }: { label: string; value: number; icon: LucideIcon }) {
  return (
    <div className="tenant-metric">
      <span className="tenant-metric-icon" aria-hidden="true"><Icon size={21} strokeWidth={1.8} /></span>
      <div>
        <p className="tenant-metric-value">{value.toLocaleString('pt-BR')}</p>
        <p className="tenant-metric-label">{label}</p>
      </div>
    </div>
  )
}

function PortalLink({ href, name, production = false }: { href: string; name: string; production?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button asChild variant="ghost" size="icon"
          className={production ? 'text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300' : undefined}>
          <a href={href} target="_blank" rel="noopener noreferrer"
            aria-label={'Abrir portal ' + (production ? 'de produção' : 'local') + ' de ' + name + ' em nova aba'}>
            <Link2 className="size-4" aria-hidden="true" />
          </a>
        </Button>
      </TooltipTrigger>
      <TooltipContent sideOffset={6} className="max-w-sm break-all">{href}</TooltipContent>
    </Tooltip>
  )
}
