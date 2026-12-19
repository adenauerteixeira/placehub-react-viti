import { useState } from 'react'
import { toast } from 'sonner'
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorMessage } from '@/lib/errors'
import { useDeleteTenant, type Tenant } from '@/features/tenants/api'

export function DeleteTenantDialog({ tenant, onClose }: { tenant: Tenant; onClose: () => void }) {
  const [confirmation, setConfirmation] = useState('')
  const deletion = useDeleteTenant()

  async function handleDelete() {
    if (confirmation !== tenant.slug || deletion.isPending) return
    try {
      await deletion.mutateAsync({ id: tenant.id, confirmation })
      toast.success('Imobiliária excluída.')
      onClose()
    } catch (error) {
      toast.error('Não foi possível excluir a imobiliária', { description: errorMessage(error) })
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => { if (!open && !deletion.isPending) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir imobiliária?</AlertDialogTitle>
          <AlertDialogDescription>
            A exclusão de {tenant.name} e dos dados vinculados é permanente. Digite o subdomínio {tenant.slug} para confirmar.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form onSubmit={(event) => { event.preventDefault(); void handleDelete() }} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="delete-tenant-confirmation">Subdomínio</Label>
            <Input id="delete-tenant-confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" disabled={deletion.isPending} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletion.isPending}>Cancelar</AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={confirmation !== tenant.slug || deletion.isPending}>
              {deletion.isPending ? 'Excluindo...' : 'Excluir imobiliária'}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
