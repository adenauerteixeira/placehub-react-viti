# Roadmap

## Atualização técnica (2026-09-12)

- Domínios próprios são vinculados por `tenants.custom_domain`, configurados no console da
  plataforma e resolvidos pelo hostname completo. A Edge Function `manage-tenant-domain` os
  registra na Vercel, fornece os registros DNS necessários e consulta o estado de verificação.
- O avatar é privado no bucket `user-avatars`: o usuário só lê e altera sua própria foto por URLs
  assinadas. A interface de gestão de superadministradores está pronta; a publicação da Edge
  Function `create-platform-user` ainda é necessária antes de convidar outra pessoa em produção.
- O teste de integração `funnel-expirations.test.ts` cria uma reserva vencida e confirma que o
  pg_cron a expira e republica o anúncio.

Mapa de fases, não cronograma — sem datas. Cada fase deixa o app utilizável em algum grau;
não avançamos para a próxima até a atual estar de pé. Ao concluir um item relevante, registre
em [CHANGELOG.md](./CHANGELOG.md) e atualize [CONTINUITY.md](./CONTINUITY.md).

## Fase 0 — Fundação

- [x] Scaffold Vite + React + TypeScript.
- [x] Tailwind CSS v4 + shadcn/ui, tema claro/escuro (`ThemeProvider` próprio).
- [x] Cliente Supabase (`src/lib/supabase.ts`) com sessão em cookie de domínio raiz.
- [x] Schema inicial: `tenants`, `profiles`, `permissions`, RLS básica (migration
      `20260822004432_init_platform_schema.sql`).
- [x] Documentação de continuidade (README, ROADMAP, CONTINUITY, CHANGELOG, ARCHITECTURE).
- [x] Projeto Supabase real criado (nuvem) e credenciais em `.env.local`.
- [x] Migration inicial aplicada no projeto Supabase real (via SQL Editor).
- [x] Projeto Vercel conectado ao repositório (`place-hub1/placehub`), deploy automático a cada
      push em `trunk` (2026-08-28/29) — sem preview deployments configurados ainda (só produção).
- [x] Domínio raiz da plataforma com wildcard apontando para a Vercel — **não é `placehub.app`**
      (já estava registrado por terceiros): é **`placehubapp.com.br`**, apex + `*.placehubapp.com.br`
      (2026-08-29). Ver ARCHITECTURE.md — "Deploy" pros detalhes de DNS/certificado.
- [x] CI (GitHub Actions): auditoria de dependências de produção, lint e build em cada push/PR
      para `trunk` (`.github/workflows/ci.yml`). Testes de integração continuam fora do CI porque
      escrevem no Supabase real.
- [x] Conta Resend criada e domínio de envio verificado (`casah.imb.br`, ver Fase 5 abaixo).

## Fase 1 — Plataforma, autenticação e tenants

- [x] Tela de login única (mesmo formulário em qualquer subdomínio), com redirecionamento
      pós-login por role/tenant do `profile`. Testado ponta a ponta em `app.localhost`.
- [x] Resolução de tenant/plataforma por subdomínio (`src/lib/subdomain.ts`) no client.
- [x] Console da plataforma (`app.placehub.app`): listagem de tenants (somente leitura).
- [x] Home do tenant pública (placeholder "anúncios em breve"), login como rota própria
      (`/login`) em vez de gate global — mesmo comportamento do sistema anterior.
- [x] CRUD de tenants (criar/editar/ativar-desativar) no console da plataforma — direto no
      client, protegido por RLS (`tenants_insert`/`tenants_update`, super_admin only).
- [x] Criação do primeiro `tenant_admin` de cada tenant via Edge Function (`create-tenant-admin`)
      chamando a Admin API — substituiu o fluxo manual de SQL. Aplicada e testada ponta a ponta.
- [x] Perfil do superadministrador — nome editável e avatar privado, gerenciado pelo menu do
      usuário. A foto fica no bucket privado `user-avatars` e é exibida por URL assinada.
- [x] Gestão de superadministradores — a tela de usuários da plataforma permite listar
      administradores, editar o próprio nome e convidar outro superadministrador pela Edge Function
      `create-platform-user`, publicada no Supabase em 2026-09-12.
- [ ] Dashboard do tenant (vazio/placeholder até a Fase 4 trazer indicadores reais) — feito um
      placeholder mínimo; falta revisar quando a Fase 2+ trouxer conteúdo real.
- [x] Gestão de usuários do tenant (convite, papéis, permissões por módulo) — restrita a
      `tenant_admin`. Convite via Edge Function (`invite-tenant-user`); editar/ativar-desativar
      direto no client via RLS. Testado ponta a ponta.
- [x] Identidade visual do tenant — paridade completa com o sistema anterior: 15 cores (tema
      claro/escuro, aplicadas de fato em todo o app via `tenantThemeVars()`), fundo do logo com
      transparência, 5 imagens (logo claro/escuro, plano de fundo, favicon — funcional na aba do
      navegador, anúncio sem foto), restaurar padrão, preview por tema em card com xadrez de
      transparência. Bucket `tenant-branding`, upload restrito ao próprio tenant via policy no
      path. Testado ponta a ponta.
- [x] Cabeçalho/rodapé fixos com opacidade real (`AppShell`, `position: fixed`), conteúdo
      centralizado, replicando o padrão do sistema anterior.

Fase 1 completa (encerrada em 2026-08-23), exceto o conteúdo real do dashboard (item acima), que
é conteúdo da Fase 4 por design — o placeholder atual já cumpre o papel desta fase (provar que
auth/tenant/permissões funcionam).

## Fase 2 — Catálogo

- [x] Empreendimentos (`developments`) — CRUD completo (`/developments`, permissão `developments`
      via `has_permission()`), slug escopado por tenant. Testado ponta a ponta.
- [x] Parceiros (`partners`) — CRUD completo (`/partners`, permissão `partners`), PF/PJ com
      validação real de CPF/CNPJ (dígitos verificadores, `src/lib/cpf-cnpj.ts`),
      `unique(tenant_id, document)`. Testado ponta a ponta.
- [x] Corretores (`brokers`) — CRUD completo (`/brokers`, permissão `brokers`): foto (bucket
      `catalog-media`), CPF, CRECI/UF (`unique(tenant_id, creci, creci_state)`), comissão %,
      vínculo opcional com um profile (role `broker`, único por corretor). RLS já libera leitura
      pública de corretores ativos — a página pública em si (`/corretores`) vem na etapa de
      Anúncios. Testado ponta a ponta, incluindo upload de foto.
- [x] Proprietários (`owners`) — CRUD completo (`/owners`, permissão `owners`), construída do
      zero (no sistema anterior era um scaffold morto, sem tenant_id, sem rotas). Testado ponta
      a ponta.
- [x] Anúncios/imóveis (`announcements` + `announcement_images` + `announcement_amenities`) —
      CRUD completo em abas (`/announcements`, permissão `announcements`): dados básicos,
      endereço, características, amenidades, galeria com capa unificada (`is_cover`). Publicação
      validada por trigger no banco (descrição/cidade/UF/preço/capa obrigatórios pra
      `status = 'published'`). RLS restringe corretores sem papel admin/manager a só ver os
      próprios anúncios. Portal público (`/`, `/anuncios/:slug`, `/corretores`,
      `/corretores/:slug`) — listagem agrupada por tipo de imóvel, detalhe com galeria/vídeo/
      amenidades/contato via WhatsApp, perfil público de corretor com os anúncios dele. Testado
      ponta a ponta com um visitante genuinamente anônimo (sem sessão).

Fase 2 completa — as 5 entidades do catálogo (Empreendimentos, Parceiros, Corretores,
Proprietários, Anúncios) e o portal público estão no ar.

- [x] Rodada de polimento pós-Fase 2 (2026-08-23), a pedido do usuário: página de detalhe do
      anúncio redesenhada com layout do sistema anterior (galeria com lightbox de verdade — foto
      cheia, setas, teclado, contador), hero de "publicidade da imobiliária" na home pública
      usando `background_image_path` (nunca tinha sido aplicado em lugar nenhum), CEP com
      autopreenchimento (ViaCEP), máscara monetária "R$ 0,00" nos campos de preço, tooltip de
      ajuda em campo de formulário como padrão do sistema (`FieldLabel`), logo+nome do tenant
      juntos em todo header (antes só um ou outro), coluna de ações na listagem de anúncios,
      link "Anúncios" na tela de login, e correção do botão Salvar não voltando pra listagem.
      Testado ponta a ponta. Ver CHANGELOG.md.
- [x] 2ª rodada de polimento pós-Fase 2 (2026-08-23), a pedido do usuário: máscara de telefone
      `(XX) X XXXX-XXXX` e de CPF/CNPJ, capitalização automática de campos "Nome" (com exceção
      das preposições de ligação), diálogos só fecham por Cancelar/Salvar/X (não mais clicando
      fora ou Esc), colunas de ação padronizadas como ícones em todas as listagens (sem texto
      "Editar"/"Excluir"), badges de Destaque/Promoção visíveis pro visitante, linha da listagem
      não abre mais edição sozinha (só o ícone), link "Voltar" simplificado. Testado ponta a
      ponta. Ver CHANGELOG.md.

## Fase 3 — Funil comercial

- [x] Leads + agenda de contato (`leads`, `lead_follow_ups`) — CRUD (`/leads`), detalhe do lead
      (`/leads/:id`) com follow-ups (agendar/concluir/reagendar), aba "Agenda" (worklist do
      tenant inteiro, filtros em aberto/atrasados/concluídos/todos). Status do lead sincroniza
      automaticamente (trigger no banco): concluir um follow-up avança `new` → `contacted`.
      Testado ponta a ponta.
- [x] Negociações (`negotiations`) — CRUD (`/negotiations`), página de detalhe/hub
      (`/negotiations/:id`) com troca de status, anúncio/corretor/próximo contato editáveis.
      Status sincroniza com o lead automaticamente (trigger). Ainda sem Propostas dentro do hub
      (próximo passo). Testado ponta a ponta.
- [x] Propostas (`proposals`) — CRUD dentro do hub de Negociação (sem rota/página própria, por
      design: no sistema antigo nunca tinha uma tela de detalhe real). Status sincroniza com a
      negociação automaticamente (trigger). Testado ponta a ponta, incluindo o fluxo completo
      proposta aceita → negociação sincronizada.
- [x] Reservas de imóveis (`reservations`) — funções SQL transacionais
      (`reserve_announcement`/`cancel_reservation`, sem INSERT/UPDATE direto pelo client),
      `/reservations`, ação "Reservar" em Anúncios e no hub de Negociação. Expiração automática
      via `pg_cron` chamando função SQL direto (mais simples que o Edge Function especulado
      originalmente — sem salto HTTP a mais). Testado ponta a ponta (reservar → status do
      anúncio muda → cancelar → reverte). Conversão pra venda vem junto do próximo item.
- [x] Vendas (`sales`, `sale_entry_installments`, `sale_payment_assets`) — função SQL
      transacional `create_sale_from_proposal` (a partir de uma proposta aceita, no hub de
      Negociação): calcula financiamento no servidor, valida soma das parcelas de entrada contra
      o valor da entrada, converte a reserva ativa em `converted` quando houver. `cancel_sale`
      (só `tenant_admin`) reverte negociação/anúncio. `receive_installment` marca parcela como
      recebida com upload de comprovante (bucket `sale-documents`, privado, leitura via signed
      URL). Trava de campos financeiros de venda concluída via trigger (`sales_guard_financial_lock`,
      criado na migration de fundação). `/sales`, `/sales/:id`. Testado ponta a ponta, incluindo
      cálculo de financiamento, recebimento de parcela e cancelamento com reversão.

Fase 3 completa — funil comercial (leads → negociação → proposta → reserva → venda) funcionando
de ponta a ponta contra o Supabase real, com dois bugs reais de sintaxe SQL encontrados e
corrigidos durante os testes (cast de enum em `CASE`, alias de coluna ambíguo em `plpgsql`).

## Fase 4 — Comissões, relatórios e dashboard

- [x] Comissões e repasses (`commissions`, `commission_installments`) — comissão nasce junto com
      a venda (`create_sale_from_proposal` estendida com `p_commission_percentage`, corte do
      corretor via `min(brokers.commission_percentage, percentual total)`), distribuída pro-rata
      nas parcelas de entrada. Ciclo de repasse com confirmação do corretor:
      `register_broker_commission_payment` (só `tenant_admin`, exige entrada já recebida do
      cliente) → `confirm_broker_commission_receipt` (só o próprio corretor). `/commissions`,
      `/commissions/:id`, upload de comprovante (bucket `sale-documents` reaproveitado). Testado
      ponta a ponta com valores conferidos em cada etapa (venda de R$1.000.000, comissão 10%,
      corte do corretor 5%).
- [x] Auditoria (`audit_logs`) visível na tela de detalhes da venda — `write_audit_log()`
      chamado por `create_sale_from_proposal`/`cancel_sale`/`receive_installment`/repasse/
      confirmação, seção "Atividades" em `/sales/:id`. Testado ponta a ponta.
- [x] Dashboard com filtro de período (mês atual/anterior/ano/personalizado) e indicadores
      (leads, negociações ativas, propostas, vendas, comissão — corretor vê só os próprios
      números via RLS, sem filtro manual no client), próximos contatos, atividades recentes,
      ranking de corretores (Recharts). Substitui o placeholder da Fase 1. Testado ponta a ponta
      como `tenant_admin`.
- [x] Relatórios (vendas, comissões, recebimentos, corretores, leads) com filtro de
      período/corretor/status, cards de resumo, impressão via `window.print()` + CSS
      `@media print` (sem rota separada). Testado ponta a ponta nos 5 tipos, dados conferidos
      contra os mesmos registros de QA usados no dashboard e nas comissões.

Fase 4 completa — comissões (com confirmação do corretor), auditoria, dashboard real e
relatórios com impressão funcionando ponta a ponta contra o Supabase real.

## Fase 5 — E-mail e notificações

- [x] Edge Function `send-notification-email` (Resend) para: boas-vindas (disparada de dentro de
      `create-tenant-admin`/`invite-tenant-user` via service role), nova reserva (disparada do
      client após `reserve_announcement`), comissão liberada (após
      `register_broker_commission_payment`) e recibo de pagamento (após `receive_installment`).
      Envio best-effort — falha no e-mail nunca derruba a ação principal. Testado ponta a ponta
      contra o Resend real (domínio verificado `casah.imb.br`) nos 4 tipos — e-mails confirmados
      recebidos pelo usuário.
- [x] Templates de e-mail com a identidade visual do tenant — envelope HTML único
      (`emailShell()`) usando `primary_color`/`logo_light_path` do tenant, reaproveitado pelos 4
      tipos.

Fase 5 completa — os 4 e-mails transacionais funcionando ponta a ponta contra o Resend real.

## Fase 6 — Polimento e observabilidade

- [x] Testes Vitest para as regras de negócio críticas (conversão reserva→venda, trava de
      venda concluída, cálculo de comissão) — testes de integração (`tests/integration/`) contra
      o Supabase real, autenticados como tenant_admin/corretor de teste do tenant Casah, chamando
      as mesmas funções SQL/RPC que o app usa (`reserve_announcement`, `create_sale_from_proposal`,
      `cancel_sale`). 10 testes, `npm run test`. Achado e corrigido um bug real no processo: duas
      versões sobrecarregadas de `create_sale_from_proposal` coexistiam no banco (a da Fase 3 nunca
      foi removida quando a Fase 4 acrescentou `p_commission_percentage`), deixando qualquer
      chamada que confiasse no valor padrão desse parâmetro ambígua pro PostgREST. Dados de teste
      gerados (vendas/reservas/comissões, marcados "QA Vitest") não são apagados depois — não há
      função de exclusão pra essas tabelas (RLS só dá select) — ficam pra limpeza manual periódica,
      mesmo padrão já usado nas Fases 2-5.
- [x] Playwright para os fluxos principais (login, criar lead até venda) — `tests/e2e/`, dirigido
      pela UI de verdade contra o dev server local (`http://casah.localhost:5173`), mesmas
      credenciais de teste do Vitest. `login.spec.ts` (credenciais válidas/inválidas) e
      `lead-to-sale.spec.ts` (login → criar lead → nova negociação → nova proposta → editar pra
      "Aceita" → "Fechar venda", confirmando o negociação vira "Ganha" e o botão some). `npm run
      test:e2e`. Dados criados ficam marcados "QA Playwright" — mesma decisão de não limpar já
      tomada pro Vitest.
- [x] Changelog dentro do sistema — página `/changelog` (`ChangelogPage`, `src/features/changelog/`)
      no console da plataforma (super_admin) e no painel de cada tenant (tenant_admin, item novo
      no dropdown "Administração"), renderizando o próprio CHANGELOG.md do repositório via
      `?raw` import + `react-markdown` — decisão do usuário: reaproveitar o arquivo técnico
      existente em vez de manter um changelog separado curado pra usuário final.
- [x] Monitoramento de erros no front com GlitchTip (`@sentry/react`) — inicialização opt-in por
      `VITE_GLITCHTIP_DSN`, sem PII e sem carregar o SDK quando a DSN está ausente. DSN configurada
      na Vercel para production/preview/development (2026-09-11).
- [x] Acessibilidade prioritária: `ErrorBoundary`, diálogo de manutenção com foco preso/semântica
      modal, tabela com caption/ARIA e paginação navegável por teclado. Revisão visual completa de
      contraste em todos os temas continua uma melhoria futura.
- [x] Domínio próprio por tenant (`custom_domain → tenant_id`) — configurado no console da
      plataforma, resolvido pelo hostname completo e integrado à Vercel pela Edge Function
      `manage-tenant-domain`. O operador recebe os registros DNS, configura-os no provedor do
      domínio e usa o console para acompanhar a verificação/certificado.
- [x] Identidade Visual da plataforma (favicon, logo claro/escuro, imagem de fundo) — configurável
      pelo super_admin, aplicada no login/console (2026-08-31). Ver bloco próprio no CHANGELOG.
- [x] Manual do Corretor — PDF (34 páginas, testado ponta a ponta no fluxo real) + página de
      treinamento web equivalente dentro do app, habilitável por tenant (2026-09-01). Ver bloco
      próprio no CHANGELOG.
- [x] "Resetar dados" (Administração, só tenant_admin, senha reconferida no servidor) — limpa o
      funil comercial gerado em treinamento, com opção de incluir Anúncios (2026-09-01). Ver bloco
      próprio no CHANGELOG.
- [ ] Testar de verdade o job de expiração automática (`funnel-expirations`, Fase 3) — nunca foi
      observado expirando uma reserva/proposta de verdade, só revisado no código.
- [x] Aba "Banner" em Identidade Visual (2026-09-03) — edição completa do carrossel da Vitrine:
      Banner Próprio fixo na mesma tabela dos patrocinadores, diálogos com preview ao vivo (foto,
      ajuste/alinhamento de imagem, cor de fundo, duração por slide), opacidade do selo
      "Publicidade" por tenant, scrollbar fina no sistema. Bug real de produção corrigido: fotos de
      patrocinador bloqueadas por ad blockers (caminho de storage renomeado). Ver bloco completo no
      CHANGELOG.md.

## Backlog (não priorizado, registrado para não perder a ideia)

- [x] Captação de interesses no portal, registro de cliques no WhatsApp e campanhas UTM.
      Formulários reutilizam o lead aberto do mesmo contato e anúncio. A campanha mais recente
      da sessão acompanha cada interesse. O painel de Leads inclui gerador e resultados de links.

- [Concluído em v0.0.8] Vínculos administrativos em várias imobiliárias com tenant_admin_memberships. Os demais papéis continuam vinculados ao tenant principal.

- Migração de dados do sistema Laravel antigo, se algum tenant precisar entrar com histórico.
