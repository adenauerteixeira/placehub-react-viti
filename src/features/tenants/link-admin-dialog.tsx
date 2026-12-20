import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/password-input'
import { PasswordRequirements } from '@/components/password-requirements'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { capitalizeName } from '@/lib/capitalize'
import { strongPasswordSchema } from '@/lib/password'
import { supabase } from '@/lib/supabase'
import type { Tenant } from '@/features/tenants/api'

const schema = z.object({
  mode: z.enum(['new', 'existing']),
  fullName: z.string(),
  email: z.email('E-mail inválido.'),
  password: z.string(),
  confirmPassword: z.string(),
}).superRefine((value, ctx) => {
  if (value.mode === 'existing') return
  const result = strongPasswordSchema.safeParse(value.password)
  if (!result.success) ctx.addIssue({ code: 'custom', path: ['password'], message: result.error.issues[0].message })
  if (value.password !== value.confirmPassword) {
    ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'As senhas não coincidem.' })
  }
})

type FormValues = z.infer<typeof schema>

export function LinkAdminDialog({
  open,
  onOpenChange,
  tenant,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tenant: Tenant
}) {
  const [submitting, setSubmitting] = useState(false)
  const queryClient = useQueryClient()
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { mode: 'new', fullName: '', email: '', password: '', confirmPassword: '' },
  })

  useEffect(() => {
    if (open) reset({ mode: 'new', fullName: '', email: '', password: '', confirmPassword: '' })
  }, [open, reset])

  async function onSubmit(values: FormValues) {
    setSubmitting(true)
    const { data, error } = await supabase.functions.invoke('create-tenant-admin', {
      body: {
        tenant_id: tenant.id,
        email: values.email,
        mode: values.mode,
        password: values.mode === 'new' ? values.password : undefined,
        full_name: values.fullName || null,
      },
    })
    setSubmitting(false)

    if (error) {
      let message = error.message
      try {
        const body = await error.context?.json()
        if (body?.error) message = body.error
      } catch {
        // resposta sem corpo JSON legível — mantém error.message
      }
      toast.error('Não foi possível vincular o administrador', { description: message })
      return
    }

    await queryClient.invalidateQueries({ queryKey: ['tenant-admins'] })
    toast.success(`Administrador vinculado: ${data.user.email}`)
    onOpenChange(false)
  }

  const nameField = register('fullName')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Vincular administrador — {tenant.name}</DialogTitle>
          <DialogDescription>
            Crie uma conta ou vincule um usuário existente como administrador desta imobiliária.
          </DialogDescription>
        </DialogHeader>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Field label="Tipo de vínculo" htmlFor="admin-mode">
            <select id="admin-mode" className="rounded-md border bg-background px-3 py-2" {...register('mode')}>
              <option value="new">Criar conta</option>
              <option value="existing">Vincular conta existente</option>
            </select>
          </Field>
          {watch('mode') === 'new' && <Field label="Nome" htmlFor="admin-name">
            <Input
              id="admin-name"
              {...nameField}
              onBlur={(e) => {
                nameField.onBlur(e)
                setValue('fullName', capitalizeName(e.target.value))
              }}
            />
          </Field>}

          <Field label="E-mail" htmlFor="admin-email" error={errors.email?.message}>
            <Input id="admin-email" type="email" {...register('email')} aria-invalid={!!errors.email} />
          </Field>

          {watch('mode') === 'new' && <>
          <Field label="Senha" htmlFor="admin-password" error={errors.password?.message}>
            <PasswordInput
              id="admin-password"
              autoComplete="new-password"
              {...register('password')}
              aria-invalid={!!errors.password}
            />
          </Field>

          <Field
            label="Confirmar senha"
            htmlFor="admin-confirm-password"
            error={errors.confirmPassword?.message}
          >
            <PasswordInput
              id="admin-confirm-password"
              autoComplete="new-password"
              {...register('confirmPassword')}
              aria-invalid={!!errors.confirmPassword}
            />
          </Field>

          <PasswordRequirements value={watch('password')} />
          </>}
          {watch('mode') === 'existing' && <p className="text-sm text-muted-foreground">A senha atual será preservada.</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />}
              Vincular administrador
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
