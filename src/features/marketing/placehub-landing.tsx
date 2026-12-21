import { useEffect, useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, BarChart3, Building2, Check, ChevronRight, CircleUserRound, LayoutDashboard, Menu, MessageCircle, MessageSquare, Network, PanelsTopLeft, X } from 'lucide-react'
import { platformUrl } from '@/lib/subdomain'
import { whatsappUrl } from '@/lib/whatsapp'
import { PlaceHubBrand } from '@/features/platform-branding/placehub-brand'
import { PlaceHubIllustration, type IllustrationKind } from './placehub-illustration'
import { commercialPlans } from './placehub-commercial-catalog'
import './placehub-landing.css'
import './placehub-motion.css'

const salesWhatsApp = '5562982107150'

function salesContactUrl(plan?: string) {
  const message = plan
    ? 'Olá! Tenho interesse no plano ' + plan + ' do PlaceHub. Gostaria de saber como aderir.'
    : 'Olá! Conheci o PlaceHub e gostaria de saber mais sobre a plataforma.'
  return whatsappUrl(salesWhatsApp, message)
}

const navigation = [
  ['#plataforma', 'Plataforma'], ['#diferenciais', 'Diferenciais'], ['#como-funciona', 'Como funciona'], ['#planos', 'Planos'],
] as const

const features = [
  { icon: PanelsTopLeft, art: 'listings', title: 'Vitrine imobiliária', text: 'Organize os anúncios e apresente a carteira da imobiliária em um portal com identidade própria.', more: 'Cadastre informações, fotos e características dos imóveis para apresentar a carteira aos interessados.' },
  { icon: MessageSquare, art: 'people', title: 'Relacionamento', text: 'Centralize os contatos de interessados e acompanhe as oportunidades da equipe.', more: 'Organize leads e acompanhe os próximos contatos com os retornos agendados.' },
  { icon: LayoutDashboard, art: 'management', title: 'Gestão comercial', text: 'Acompanhe negociações, propostas, reservas e vendas em um ambiente integrado.', more: 'Veja a evolução de cada oportunidade e consulte os dados das vendas e comissões.' },
  { icon: BarChart3, art: 'reports', title: 'Visão do negócio', text: 'Consulte indicadores e relatórios para acompanhar a operação imobiliária.', more: 'Acompanhe os resultados da operação pelos indicadores disponíveis no painel da plataforma.' },
] satisfies { icon: typeof Building2; art: IllustrationKind; title: string; text: string; more: string }[]

const differentials = [
  { icon: Building2, art: 'identity', title: 'Identidade da imobiliária', text: 'Personalize a apresentação da sua imobiliária e mantenha sua vitrine reconhecível.', more: 'A identidade visual pode ser configurada no ambiente da imobiliária, conforme os recursos do plano.' },
  { icon: Network, art: 'workspace', title: 'Ambiente dedicado', text: 'Cada imobiliária conta com seu próprio espaço para organizar equipe, imóveis e operação.', more: 'O acesso da equipe é organizado no ambiente da imobiliária com permissões de uso.' },
  { icon: LayoutDashboard, art: 'journey', title: 'Continuidade comercial', text: 'Acompanhe contatos, negociações, propostas e vendas ao longo da jornada comercial.', more: 'Os registros conectam o atendimento às etapas comerciais para facilitar o acompanhamento.' },
] satisfies { icon: typeof Building2; art: IllustrationKind; title: string; text: string; more: string }[]

const steps = [
  { number: '01', art: 'register', title: 'Cadastre a imobiliária', text: 'A plataforma organiza o acesso e o ambiente da imobiliária.', more: 'Configure os dados da imobiliária e organize o acesso da equipe ao console.' },
  { number: '02', art: 'publish', title: 'Publique a carteira', text: 'Cadastre os imóveis e apresente sua vitrine aos interessados.', more: 'Preencha os dados e a mídia dos anúncios para disponibilizá-los na vitrine.' },
  { number: '03', art: 'follow', title: 'Acompanhe as oportunidades', text: 'Gerencie contatos e negociações com sua equipe.', more: 'Registre os retornos e acompanhe propostas, reservas e vendas no fluxo comercial.' },
] satisfies { number: string; art: IllustrationKind; title: string; text: string; more: string }[]

function CardMore({ children, title }: { children: string; title: string }) {
  return <details className="ph-card-more">
    <summary aria-label={'Saiba mais sobre ' + title}>Saiba mais <ArrowRight size={15} aria-hidden="true" /></summary>
    <p>{children}</p>
  </details>
}

function SectionArt({ kind }: { kind: IllustrationKind }) {
  return <div className="ph-section-art" aria-hidden="true"><PlaceHubIllustration kind={kind} /></div>
}

function GridArt({ kinds }: { kinds: IllustrationKind[] }) {
  return <div className="ph-grid-art" aria-hidden="true">
    {kinds.map((kind, index) => <div className={'ph-grid-art-item ph-grid-art-item-' + index} key={kind}>
      <PlaceHubIllustration kind={kind} />
    </div>)}
  </div>
}

function SectionNext({ number, href, label }: { number: string; href: string; label: string }) {
  return <div className="ph-section-next">
    <span>{number} / 05</span>
    <a href={href}>Próximo · {label} <ArrowDown size={16} aria-hidden="true" /></a>
  </div>
}
export function PlaceHubLandingPage() {
  useEffect(() => { document.title = 'PlaceHub | Central tecnológica imobiliária' }, [])
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('inicio')
  useEffect(() => {
    const sections = ['inicio', 'plataforma', 'diferenciais', 'como-funciona', 'planos', 'acesso']
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActiveSection(entry.target.id)
    }, { rootMargin: '-25% 0px -55% 0px' })
    for (const id of sections) {
      const section = document.getElementById(id)
      if (section) observer.observe(section)
    }
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches || !('IntersectionObserver' in window)) return

    const elements = Array.from(document.querySelectorAll<HTMLElement>(
      '.ph-section .ph-kicker, .ph-section h2, .ph-section-intro > p, .ph-feature, .ph-diff-card, .ph-step, .ph-plan, .ph-section-next, .ph-final-inner',
    ))
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.remove('ph-reveal-pending')
        entry.target.classList.add('ph-revealed')
        observer.unobserve(entry.target)
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' })

    for (const element of elements) {
      if (element.getBoundingClientRect().top < window.innerHeight * 0.96) continue
      const siblings = element.parentElement ? Array.from(element.parentElement.children) : []
      const index = siblings.indexOf(element)
      element.style.setProperty('--ph-reveal-delay', `${Math.max(0, Math.min(index, 4)) * 65}ms`)
      element.classList.add('ph-reveal-pending')
      observer.observe(element)
    }
    const showForReducedMotion = () => {
      if (!motion.matches) return
      observer.disconnect()
      for (const element of elements) element.classList.remove('ph-reveal-pending')
    }
    motion.addEventListener('change', showForReducedMotion)
    return () => {
      observer.disconnect()
      motion.removeEventListener('change', showForReducedMotion)
      for (const element of elements) {
        element.classList.remove('ph-reveal-pending', 'ph-revealed')
        element.style.removeProperty('--ph-reveal-delay')
      }
    }
  }, [])
  const login = platformUrl('/login')
  return <div className="ph-landing">
    <a className="ph-skip" href="#conteudo">Pular para o conteúdo</a>
    <header className="ph-header">
      <div className="ph-header-inner">
        <a className="ph-logo ph-header-logo" href="#inicio" aria-label="PlaceHub, início">
          <PlaceHubBrand />
        </a>
        <nav className={'ph-nav' + (menuOpen ? ' is-open' : '')} aria-label="Navegação principal">
          {navigation.map(([href, label]) => <a key={href} href={href} aria-current={activeSection === href.slice(1) ? 'location' : undefined} onClick={() => setMenuOpen(false)}>{label}</a>)}
          <a className="ph-mobile-access" href={login}>Acessar plataforma <ArrowUpRight size={16} /></a>
        </nav>
        <a className="ph-header-access" href={login}>Acessar plataforma <ArrowUpRight size={16} /></a>
        <button className="ph-menu-toggle" type="button" aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
      </div>
    </header>

    <main id="conteudo">
      <div className="ph-opening" id="inicio">
      <section className="ph-hero">
        <div className="ph-hero-art" aria-hidden="true" />
        <div className="ph-hero-inner">
          <div className="ph-hero-copy">
            <p className="ph-eyebrow"><span /> Central tecnológica imobiliária</p>
            <h1>Sua imobiliária. Seus clientes.<br /><em>Mais oportunidades.</em></h1>
            <p className="ph-hero-description">O PlaceHub conecta sua imobiliária aos clientes e às oportunidades, reunindo vitrine de imóveis, relacionamento e gestão comercial em um ambiente próprio.</p>
            <div className="ph-hero-actions">
              <a className="ph-primary" href="#planos">Explorar planos <ArrowDown size={18} /></a>
            </div>
          </div>
        </div>
      </section>

      <div className="ph-pillars" aria-label="Áreas da plataforma">
        <div className="ph-pillar-inner">
          {[
            { icon: Building2, label: 'Vitrine de imóveis' },
            { icon: CircleUserRound, label: 'Relacionamento' },
            { icon: Network, label: 'Gestão integrada' },
          ].map(({ icon: Icon, label }) => <div className="ph-pillar" key={label}><Icon size={21} /><span>{label}</span></div>)}
        </div>
      </div>

      </div>

      <section className="ph-section ph-platform" id="plataforma">
        <SectionArt kind="workspace" />
        <div className="ph-container">
          <p className="ph-kicker">A plataforma</p>
          <div className="ph-section-intro">
            <h2>Uma central para a operação imobiliária.</h2>
            <p>Da publicação dos imóveis ao acompanhamento das oportunidades, cada área trabalha em conjunto para apoiar a imobiliária.</p>
          </div>
          <div className="ph-feature-grid">
            <GridArt kinds={['workspace', 'management', 'listings']} />
            {features.map(({ icon: Icon, art, title, text, more }, index) => <article className="ph-feature" key={title}>
              <div className="ph-feature-top"><span className="ph-feature-icon"><Icon size={24} /></span><span className="ph-number">0{index + 1}</span></div>
              <div className="ph-card-art"><PlaceHubIllustration kind={art} /></div>
              <h3>{title}</h3><p>{text}</p><CardMore title={title}>{more}</CardMore>
            </article>)}
          </div>
          <SectionNext number="01" href="#diferenciais" label="Diferenciais" />
        </div>
      </section>

      <section className="ph-section ph-differentials" id="diferenciais">
        <SectionArt kind="identity" />
        <div className="ph-container">
          <p className="ph-kicker">Diferenciais</p>
          <div className="ph-section-intro">
            <h2>Uma operação com identidade e controle.</h2>
            <p>O PlaceHub reúne as áreas da imobiliária em uma experiência organizada para sua equipe.</p>
          </div>
          <div className="ph-diff-grid">
            <GridArt kinds={['identity', 'journey', 'workspace']} />
            {differentials.map(({ icon: Icon, art, title, text, more }, index) => <article className="ph-diff-card" key={title}>
              <div className="ph-diff-top"><Icon size={25} /><span>0{index + 1}</span></div>
              <div className="ph-card-art"><PlaceHubIllustration kind={art} /></div>
              <h3>{title}</h3><p>{text}</p><CardMore title={title}>{more}</CardMore>
            </article>)}
          </div>
          <SectionNext number="02" href="#como-funciona" label="Como funciona" />
        </div>
      </section>
      <section className="ph-section ph-process" id="como-funciona">
        <SectionArt kind="journey" />
        <div className="ph-container">
          <p className="ph-kicker">Como funciona</p>
          <h2>Da entrada à operação.</h2>
          <div className="ph-steps">
            <GridArt kinds={['register', 'journey', 'follow']} />
            {steps.map(({ number, art, title, text, more }) => <article className="ph-step" key={number}>
              <span>{number}</span><div className="ph-card-art"><PlaceHubIllustration kind={art} /></div>
              <h3>{title}</h3><p>{text}</p><CardMore title={title}>{more}</CardMore>
            </article>)}
          </div>
          <SectionNext number="03" href="#planos" label="Planos" />
        </div>
      </section>

      <section className="ph-section ph-pricing" id="planos">
        <SectionArt kind="plan" />
        <div className="ph-container">
          <p className="ph-kicker">Planos</p><h2>Uma opção para cada carteira.</h2>
          <p className="ph-pricing-intro">Compare os benefícios e escolha o plano que acompanha a sua operação.</p>
          <div className="ph-plan-grid">
            <GridArt kinds={['plan', 'workspace', 'journey']} />
            {commercialPlans.map((plan, index) => <article className={'ph-plan' + (plan.name === 'Profissional' ? ' is-recommended' : '')} key={plan.name}>
              {plan.name === 'Profissional' && <span className="ph-recommended">Recomendado</span>}
              <div className="ph-card-art"><PlaceHubIllustration kind="plan" level={index} /></div>
              <h3>{plan.name}</h3><p>{plan.description}</p>
              <div className="ph-price"><strong>R$ {plan.price}</strong><span>/ mês</span></div>
              <ul className="ph-plan-benefits">
                {plan.included.map(item => <li key={item}><Check size={16} aria-hidden="true" /><span>{item}</span></li>)}
              </ul>
              <details className="ph-card-more">
                <summary aria-label={'Ver limites do plano ' + plan.name}>Ver limites do plano <ArrowRight size={15} aria-hidden="true" /></summary>
                <ul className="ph-plan-limits">{plan.excluded.map(item => <li key={item}>{item}</li>)}</ul>
              </details>
              <a className="ph-plan-contact" href={salesContactUrl(plan.name)} target="_blank" rel="noopener noreferrer"
                aria-label={'Tenho interesse no plano ' + plan.name + ' pelo WhatsApp'}>
                <MessageCircle size={17} aria-hidden="true" /> Tenho interesse
              </a>
            </article>)}
          </div>
          <p className="ph-pricing-note">As cotas e os recursos comerciais previstos dependem de habilitação operacional.</p>
          <SectionNext number="04" href="#acesso" label="Falar com a equipe" />
        </div>
      </section>

      <section className="ph-final" id="acesso">
        <SectionArt kind="access" />
        <div className="ph-container ph-final-inner">
          <div><p className="ph-kicker">PlaceHub</p><h2>Sua imobiliária em uma central conectada.</h2></div>
          <a className="ph-primary" href={salesContactUrl()} target="_blank" rel="noopener noreferrer">
            Falar pelo WhatsApp <MessageCircle size={18} aria-hidden="true" />
          </a>
        </div>
      </section>
    </main>
    <footer className="ph-footer"><div className="ph-container ph-footer-inner">
      <a className="ph-logo" href="#inicio"><PlaceHubBrand /></a>
      <span>© {new Date().getFullYear()} PlaceHub</span>
      <a href="#inicio">Voltar ao topo <ChevronRight size={15} /></a>
    </div></footer>
  </div>
}
