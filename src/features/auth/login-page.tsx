import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/field'
import { Input } from '@/components/ui/input'
import { ThemeToggle } from '@/components/theme-toggle'
import { ThemeScopeProvider } from '@/lib/theme-scope'
import { useTheme } from '@/lib/theme-provider'
import { supabase } from '@/lib/supabase'
import { loginErrorMessage, TENANT_ACCESS_CHECK_FAILED, TENANT_ACCESS_DENIED } from './login-feedback'
import { TenantBrand } from '@/features/tenant-branding/tenant-brand'
import { usePublicTenant } from '@/features/tenants/api'
import { PlaceHubBrand } from '@/features/platform-branding/placehub-brand'
import { AppVersion } from '@/components/app-version'
import './premium-login.css'

const loginSchema = z.object({
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe a senha.'),
})
type LoginForm = z.infer<typeof loginSchema>

function ArchitectureIllustration() {
  return <svg className="login-architecture" viewBox="0 0 520 275" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax meet">
    <defs>
      <pattern id="login-grid" width="25" height="25" patternUnits="userSpaceOnUse">
        <path d="M25 0H0V25" fill="none" stroke="#9eb1c8" strokeOpacity=".13" strokeWidth="1" />
      </pattern>
      <linearGradient id="login-building-fill" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#304762" stopOpacity=".88" /><stop offset="1" stopColor="#17283f" stopOpacity=".4" />
      </linearGradient>
    </defs>
    <rect width="520" height="275" fill="url(#login-grid)" />
    <g stroke="#d5b678" strokeWidth="1.3" strokeLinejoin="round">
      <path d="M32 242 254 180 496 239 273 275Z" fill="#1c3048" strokeOpacity=".4" />
      <path d="M101 220V126L153 104 198 119V209L147 232Z" fill="url(#login-building-fill)" strokeOpacity=".8" />
      <path d="m101 126 46 16 51-23M147 142v90M153 104v28" strokeOpacity=".65" />
      <path d="m203 210 0-150 57-28 66 25v147l-60 29Z" fill="url(#login-building-fill)" />
      <path d="m203 60 63 23 60-26M266 83v150M260 32v34" strokeOpacity=".85" />
      <path d="M337 214V100l45-22 62 23v110l-51 25Z" fill="url(#login-building-fill)" strokeOpacity=".85" />
      <path d="m337 100 56 21 51-20M393 121v115M382 78v32" strokeOpacity=".7" />
      <g strokeOpacity=".48">
        {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M210 ${79 + i * 19}l49 18 M273 ${98 + i * 19}l46-21`} />)}
        {Array.from({ length: 4 }, (_, i) => <path key={i} d={`M108 ${143 + i * 17}l32 11 M154 ${154 + i * 17}l36-16`} />)}
        {Array.from({ length: 4 }, (_, i) => <path key={i} d={`M345 ${118 + i * 20}l40 15 M400 ${133 + i * 20}l37-15`} />)}
      </g>
    </g>
    <g stroke="#9eb1c8" strokeOpacity=".25" strokeDasharray="3 5">
      <path d="M20 250 255 187 510 250M83 239 310 275M177 221l233 54M14 212h490M185 24v220" />
    </g>
  </svg>
}

export function LoginPage({ tenantSlug, switchingAccount = false, verificationFailed = false, checkingAccess = false }: { tenantSlug?: string; switchingAccount?: boolean; verificationFailed?: boolean; checkingAccess?: boolean }) {
  const queryClient = useQueryClient()
  const [submitting, setSubmitting] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [scope, setScope] = useState<HTMLDivElement | null>(null)
  const { resolvedTheme } = useTheme()
  const { data: tenant } = usePublicTenant(tenantSlug ?? null)
  const dark = resolvedTheme === 'dark'
  const isTenantLogin = !!tenantSlug
  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values: LoginForm) {
    setLoginError(null)
    setSubmitting(true)
    try {
      const { data, error } = await supabase.auth.signInWithPassword(values)
      if (error) {
        setLoginError(loginErrorMessage(error))
        return
      }
      if (data.user) {
        void queryClient.invalidateQueries({ queryKey: ['profile', data.user.id] })
      }
      if (tenantSlug) {
        const access = await supabase.rpc('current_tenant_id').abortSignal(AbortSignal.timeout(15000))
        if (access.error) {
          setLoginError(TENANT_ACCESS_CHECK_FAILED)
        } else if (!access.data) {
          setLoginError(TENANT_ACCESS_DENIED)
        }
      }
    } catch (error) {
      setLoginError(loginErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return <ThemeScopeProvider value={scope}>
    <div className={isTenantLogin ? "premium-login" : "premium-login placehub-platform-scope platform-login"} ref={setScope}>
      <header className="login-header">
        <div className="login-header-inner">
          <div className="login-brand">
            {tenant ? <TenantBrand tenant={tenant} dark={dark} /> : <PlaceHubBrand />}
            <AppVersion />
          </div>
          <nav aria-label="Navegação de acesso" className="login-header-actions">
            {isTenantLogin && <Button asChild variant="ghost"><Link to="/">Anúncios</Link></Button>}
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main className="login-main">
        <div className="login-panel">
          <section className="login-intro" aria-labelledby="login-intro-title">
            <div className="login-intro-copy">
              <div className="login-kicker"><span className="login-kicker-rule" />{isTenantLogin ? 'Área de gestão' : 'Console da plataforma'}<AppVersion /></div>
              <h1 id="login-intro-title">{isTenantLogin ? 'Gestão imobiliária com visão estratégica.' : 'Sua plataforma em uma visão completa.'}</h1>
              <p>{isTenantLogin ? 'Conecte oportunidades, pessoas e resultados em um único ambiente.' : 'Gerencie imobiliárias, identidades e acessos em um só ambiente.'}</p>
            </div>
            <div className="login-art"><ArchitectureIllustration /></div>
            <div className="login-intro-footer"><ShieldCheck size={16} /> Acesso seguro {isTenantLogin ? 'à sua equipe' : 'à plataforma'}</div>
          </section>
          <section className="login-form-panel" aria-labelledby="login-form-title">
            <div className="login-form-content">
              <div className="login-form-icon"><ShieldCheck size={22} strokeWidth={1.8} /></div>
              <p className="login-form-eyebrow">{isTenantLogin ? 'Acesso da equipe' : 'Acesso administrativo'}</p>
              <h2 id="login-form-title">{isTenantLogin ? 'Acesse sua conta' : 'Entrar no PlaceHub'}</h2>
              <p className="login-form-description">Informe seus dados para continuar{tenant?.name ? ` na ${tenant.name}` : ''}.</p>
              {checkingAccess && <p className="login-form-description" role="status">Verificando seu acesso à imobiliária…</p>}
              {(loginError || switchingAccount) && !checkingAccess && <p className="login-feedback" role="alert">
                {loginError || (verificationFailed ? TENANT_ACCESS_CHECK_FAILED : TENANT_ACCESS_DENIED)}
              </p>}
              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
                  <Input id="email" type="email" autoComplete="email" placeholder="seu@email.com" {...register('email')} aria-invalid={!!errors.email} />
                </Field>
                <Field label="Senha" htmlFor="password" error={errors.password?.message}>
                  <div className="login-password">
                    <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Digite sua senha" {...register('password')} aria-invalid={!!errors.password} />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={showPassword}>
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </Field>
                <Button type="submit" disabled={submitting || checkingAccess} className="login-submit">
                  {submitting ? <><Loader2 className="animate-spin" size={18} /> Entrando…</> : <>Entrar <ArrowRight size={18} /></>}
                </Button>
              </form>
            </div>
          </section>
        </div>
      </main>
      <footer className="login-footer">© {new Date().getFullYear()} {tenant ? <>{tenant.name} <span>·</span> Plataforma PlaceHub</> : 'Plataforma PlaceHub'}</footer>
    </div>
  </ThemeScopeProvider>
}
