import {
  BadgeCheck, Banknote, BarChart3, CalendarDays, CircleDollarSign, Headset, Image, Layers3,
  List, Palette, Star, Wallet, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { type TenantPlanLimits } from './api'
import { type TenantPaymentDetails } from './payment-api'
import { formatBillingDate, formatReais, invoicePixCode, settingsPixCode, todayBrazil, type PaymentSettings } from './billing-utils'
import { PixQr } from './pix-qr'
import './tenant-billing-details.css'

function DetailRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | number }) {
  return <div className="ph-billing-row">
    <span className="ph-billing-label"><Icon size={17} aria-hidden="true" />{label}</span>
    <strong>{value}</strong>
  </div>
}

export function ContractDetails({ plan, monthly }: { plan: TenantPlanLimits; monthly: number | null }) {
  return <section className="ph-billing-panel">
    <header className="ph-billing-heading">
      <span className="ph-billing-icon"><Layers3 size={23} /></span>
      <div><p>Contrato da imobiliária</p><h2>Plano contratado</h2></div>
      <span className="ph-billing-badge"><BadgeCheck size={15} /> {plan.plan_name}</span>
    </header>
    <div className="ph-billing-table">
      <DetailRow icon={CircleDollarSign} label="Mensalidade do plano" value={monthly === null ? 'Indisponível' : monthly === 0 ? 'Isento' : formatReais(monthly)} />
      <DetailRow icon={List} label="Anúncios ativos" value={plan.active_listing_limit ?? 'A definir'} />
      <DetailRow icon={Image} label="Fotos por anúncio" value={plan.photo_limit} />
      <DetailRow icon={Star} label="Destaques por mês" value={plan.monthly_feature_limit ?? 'A definir'} />
      <DetailRow icon={Palette} label="Identidade visual" value={plan.branding_level === 'full' ? 'Completa' : plan.branding_level === 'basic' ? 'Básica' : 'A definir'} />
      <DetailRow icon={BarChart3} label="Relatórios" value={plan.reports_level === 'extended' ? 'Ampliados' : plan.reports_level === 'basic' ? 'Básicos' : 'A definir'} />
      <DetailRow icon={Headset} label="Atendimento prioritário" value={plan.priority_support === null ? 'A definir' : plan.priority_support ? 'Sim' : 'Não'} />
    </div>
  </section>
}

export function PaymentDetailsPanel({ details, settings }: { details: TenantPaymentDetails; settings: PaymentSettings | null }) {
  const courtesy = details.monthly_cents === 0
  const hasInvoice = !!details.invoice_id && details.amount_cents !== null
  const code = hasInvoice
    ? invoicePixCode({ id: details.invoice_id!, status: 'open', amount_cents: details.amount_cents! }, settings)
    : courtesy ? null : settingsPixCode(settings)
  const overdue = !!details.due_date && details.due_date < todayBrazil()
  async function copyPix() {
    if (!code) return
    try { await navigator.clipboard.writeText(code); toast.success('Pix Copia e Cola copiado.') }
    catch { toast.error('Não foi possível copiar o Pix.') }
  }
  return <section className="ph-billing-panel">
    <header className="ph-billing-heading">
      <span className="ph-billing-icon"><Wallet size={23} /></span>
      <div><p>Recebimento PlaceHub</p><h2>Dados para pagamento</h2></div>
      <span className={'ph-billing-badge' + (overdue ? ' is-overdue' : '')}>
        {hasInvoice ? overdue ? 'Vencida' : 'Em aberto' : courtesy ? 'Cortesia' : 'Sem fatura aberta'}
      </span>
    </header>
    <div className="ph-payment-grid">
      <div className="ph-billing-table">
        <DetailRow icon={Banknote} label={hasInvoice ? 'Valor a pagar' : 'Mensalidade de referência'}
          value={(hasInvoice ? details.amount_cents : details.monthly_cents) === null ? 'Indisponível'
            : formatReais((hasInvoice ? details.amount_cents : details.monthly_cents)!)} />
        <DetailRow icon={CalendarDays} label="Vencimento" value={details.due_date ? formatBillingDate(details.due_date) : 'Sem fatura aberta'} />
        {settings?.beneficiary && <DetailRow icon={BadgeCheck} label="Beneficiário" value={settings.beneficiary} />}
        {settings?.pix_key && <DetailRow icon={Wallet} label="Chave Pix" value={settings.pix_key} />}
        {settings?.bank_instructions && <DetailRow icon={Banknote} label="Dados adicionais" value={settings.bank_instructions} />}
        <p className="ph-billing-note">{hasInvoice ? 'O valor inclui os ajustes da fatura, quando houver.' : courtesy ? 'Plano de cortesia, sem novas mensalidades.' : 'A mensalidade é uma referência. O pagamento estará disponível quando houver fatura aberta.'}</p>
      </div>
      {code && <div className="ph-qr-box">
        <h3>{hasInvoice ? 'QR Code da fatura' : 'QR Code da chave Pix'}</h3>
        <PixQr code={code} />
        {hasInvoice ? <Button type="button" size="sm" onClick={() => void copyPix()}>Copiar Pix</Button>
          : <p className="ph-billing-note">Sem valor de cobrança definido.</p>}
      </div>}
    </div>
    <p className="ph-billing-note">A baixa ocorre após conferência do crédito pela PlaceHub.</p>
  </section>
}

