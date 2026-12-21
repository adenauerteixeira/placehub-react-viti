import { useEffect, useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, BarChart3, Building2, Check, ChevronRight, CircleUserRound, LayoutDashboard, Menu, MessageSquare, Network, PanelsTopLeft, X } from 'lucide-react'
import { platformUrl } from '@/lib/subdomain'
import { PlaceHubBrand } from '@/features/platform-branding/placehub-brand'
import './placehub-landing.css'
import './placehub-motion.css'

const navigation = [
  ['#plataforma', 'Plataforma'], ['#diferenciais', 'Diferenciais'], ['#como-funciona', 'Como funciona'], ['#planos', 'Planos'],
] as const

const features = [
  { icon: PanelsTopLeft, title: 'Vitrine imobiliária', text: 'Organize os anúncios e apresente a carteira da imobiliária em um portal com identidade própria.' },
  { icon: MessageSquare, title: 'Relacionamento', text: 'Centralize os contatos de interessados e acompanhe as oportunidades da equipe.' },
  { icon: LayoutDashboard, title: 'Gestão comercial', text: 'Acompanhe negociações, propostas, reservas e vendas em um ambiente integrado.' },
  { icon: BarChart3, title: 'Visão do negócio', text: 'Consulte indicadores e relatórios para acompanhar a operação imobiliária.' },
]

const plans = [
  { name: 'Essencial', price: '99,90', slots: 30, text: 'Para começar a presença digital da imobiliária.' },
  { name: 'Profissional', price: '199,90', slots: 100, text: 'Para carteiras em crescimento.' },
  { name: 'Avançado', price: '399,90', slots: 300, text: 'Para operações com uma carteira maior.' },
  { name: 'Premium', price: '699,90', slots: 700, text: 'Para grandes operações imobiliárias.' },
]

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
        <a className="ph-logo" href="#inicio" aria-label="PlaceHub, início">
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
            <h1>Imobiliárias conectadas.<br /><em>Negócios em movimento.</em></h1>
            <p className="ph-hero-description">O PlaceHub reúne vitrine de imóveis, relacionamento e gestão comercial em uma central digital para imobiliárias.</p>
            <div className="ph-hero-actions">
              <a className="ph-primary" href="#plataforma">Conhecer a plataforma <ArrowRight size={18} /></a>
              <a className="ph-text-link" href="#planos">Explorar planos <ArrowDown size={16} /></a>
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
        <div className="ph-container">
          <p className="ph-kicker">A plataforma</p>
          <div className="ph-section-intro">
            <h2>Uma central para a operação imobiliária.</h2>
            <p>Da publicação dos imóveis ao acompanhamento das oportunidades, cada área trabalha em conjunto para apoiar a imobiliária.</p>
          </div>
          <div className="ph-feature-grid">
            {features.map(({ icon: Icon, title, text }, index) => <article className="ph-feature" key={title}>
              <div className="ph-feature-top"><span className="ph-feature-icon"><Icon size={24} /></span><span className="ph-number">0{index + 1}</span></div>
              <h3>{title}</h3><p>{text}</p>
            </article>)}
          </div>
          <SectionNext number="01" href="#diferenciais" label="Diferenciais" />
        </div>
      </section>

      <section className="ph-section ph-differentials" id="diferenciais">
        <div className="ph-container">
          <p className="ph-kicker">Diferenciais</p>
          <div className="ph-section-intro">
            <h2>Uma operação com identidade e controle.</h2>
            <p>O PlaceHub reúne as áreas da imobiliária em uma experiência organizada para sua equipe.</p>
          </div>
          <div className="ph-diff-grid">
            {[
              { icon: Building2, title: 'Identidade da imobiliária', text: 'Personalize a apresentação da sua imobiliária e mantenha sua vitrine reconhecível.' },
              { icon: Network, title: 'Ambiente dedicado', text: 'Cada imobiliária conta com seu próprio espaço para organizar equipe, imóveis e operação.' },
              { icon: LayoutDashboard, title: 'Continuidade comercial', text: 'Acompanhe contatos, negociações, propostas e vendas ao longo da jornada comercial.' },
            ].map(({ icon: Icon, title, text }, index) => <article className="ph-diff-card" key={title}>
              <div className="ph-diff-top"><Icon size={25} /><span>0{index + 1}</span></div>
              <h3>{title}</h3><p>{text}</p>
            </article>)}
          </div>
          <SectionNext number="02" href="#como-funciona" label="Como funciona" />
        </div>
      </section>
      <section className="ph-section ph-process" id="como-funciona">
        <div className="ph-container">
          <p className="ph-kicker">Como funciona</p>
          <h2>Da entrada à operação.</h2>
          <div className="ph-steps">
            {[
              ['01', 'Cadastre a imobiliária', 'A plataforma organiza o acesso e o ambiente da imobiliária.'],
              ['02', 'Publique a carteira', 'Cadastre os imóveis e apresente sua vitrine aos interessados.'],
              ['03', 'Acompanhe as oportunidades', 'Gerencie contatos e negociações com sua equipe.'],
            ].map(([number, title, text]) => <article className="ph-step" key={number}>
              <span>{number}</span><h3>{title}</h3><p>{text}</p>
            </article>)}
          </div>
          <SectionNext number="03" href="#planos" label="Planos" />
        </div>
      </section>

      <section className="ph-section ph-pricing" id="planos">
        <div className="ph-container">
          <p className="ph-kicker">Planos</p><h2>Uma opção para cada carteira.</h2>
          <p className="ph-pricing-intro">Conheça as mensalidades e as cotas comerciais previstas para cada plano.</p>
          <div className="ph-plan-grid">
            {plans.map((plan) => <article className={'ph-plan' + (plan.name === 'Profissional' ? ' is-recommended' : '')} key={plan.name}>
              {plan.name === 'Profissional' && <span className="ph-recommended">Recomendado</span>}
              <h3>{plan.name}</h3><p>{plan.text}</p>
              <div className="ph-price"><strong>R$ {plan.price}</strong><span>/ mês</span></div>
              <div className="ph-plan-quota"><Check size={16} /> Até {plan.slots} anúncios previstos</div>
            </article>)}
          </div>
          <p className="ph-pricing-note">As cotas e os recursos comerciais previstos dependem de habilitação operacional.</p>
          <SectionNext number="04" href="#acesso" label="Acessar plataforma" />
        </div>
      </section>

      <section className="ph-final" id="acesso">
        <div className="ph-container ph-final-inner">
          <div><p className="ph-kicker">PlaceHub</p><h2>Sua imobiliária em uma central conectada.</h2></div>
          <a className="ph-primary" href={login}>Acessar plataforma <ArrowUpRight size={18} /></a>
        </div>
      </section>
    </main>
    <footer className="ph-footer"><div className="ph-container ph-footer-inner">
      <a className="ph-logo" href="#inicio"><PlaceHubBrand variant="vertical" /></a>
      <span>© {new Date().getFullYear()} PlaceHub</span>
      <a href="#inicio">Voltar ao topo <ChevronRight size={15} /></a>
    </div></footer>
  </div>
}
