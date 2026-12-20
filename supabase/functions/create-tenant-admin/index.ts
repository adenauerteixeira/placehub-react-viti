import { createClient } from 'jsr:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-placehub-tenant',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Método inválido.' }, 405)
  const authorization = req.headers.get('Authorization')
  if (!authorization) return json({ error: 'Não autenticado.' }, 401)

  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
  const { data: { user }, error: authError } = await caller.auth.getUser()
  if (authError || !user) return json({ error: 'Não autenticado.' }, 401)

  const admin = createClient(url, serviceKey)
  const { data: profile } = await admin.from('profiles').select('role, is_active').eq('id', user.id).single()
  if (profile?.role !== 'super_admin' || !profile.is_active) {
    return json({ error: 'Você não tem permissão para vincular administradores.' }, 403)
  }

  let body: { tenant_id?: string; email?: string; password?: string; full_name?: string; mode?: string }
  try { body = await req.json() } catch { return json({ error: 'Requisição inválida.' }, 400) }
  if (!body || typeof body !== 'object' || typeof body.email !== 'string') return json({ error: 'Requisição inválida.' }, 400)
  const { tenant_id, password, full_name, mode = 'new' } = body
  const email = body.email?.trim().toLowerCase()
  if (!tenant_id || !email || !['new', 'existing'].includes(mode ?? '')) {
    return json({ error: 'Informe a imobiliária, o e-mail e o tipo de vínculo.' }, 400)
  }
  const { data: tenant } = await admin.from('tenants').select('id').eq('id', tenant_id).single()
  if (!tenant) return json({ error: 'Imobiliária não encontrada.' }, 404)

  let userId: string
  if (mode === 'existing') {
    const { data: matches, error } = await admin.rpc('find_auth_user_by_email', { p_email: email })
    if (error) return json({ error: 'Não foi possível consultar a conta.' }, 500)
    const existing = matches?.[0]
    if (!existing || !existing.is_active || existing.role === 'super_admin') {
      return json({ error: 'Conta ativa elegível não encontrada.' }, 404)
    }
    userId = existing.id
  } else {
    if (typeof password !== 'string' || password.length < 8) return json({ error: 'Informe uma senha de pelo menos 8 caracteres.' }, 400)
    const { data: created, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { tenant_id, role: 'tenant_admin', full_name: full_name || null },
    })
    if (error || !created.user) {
      if (error?.code === 'email_exists' || error?.message.includes('already been registered')) {
        return json({ error: 'Este e-mail já existe. Selecione Vincular conta existente.' }, 409)
      }
      return json({ error: 'Não foi possível criar a conta.' }, 400)
    }
    userId = created.user.id
  }

  const { error: linkError } = await admin.rpc('link_tenant_admin', {
    p_user_id: userId, p_tenant_id: tenant_id,
  })
  if (linkError) return json({ error: 'Não foi possível concluir o vínculo. Tente vincular a conta existente.' }, 500)

  if (mode === 'new') {
    try {
      await fetch(url + '/functions/v1/send-notification-email', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + serviceKey, apikey: serviceKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'welcome', user_id: userId }),
      })
    } catch { /* o vínculo já foi concluído */ }
  }
  return json({ user: { id: userId, email }, linked: mode === 'existing' })
})
