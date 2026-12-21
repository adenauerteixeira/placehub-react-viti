# Cobranças de imobiliárias

O projeto ativo é `C:\Desenv\VSCode\ProjetosReact\placehub`, com React e Supabase.

## Operação

1. Entre no console da plataforma e abra **Cobranças**.
2. Em **Planos**, crie a mensalidade em reais.
3. Em **Contratos**, selecione a imobiliária, o plano e o primeiro vencimento.
4. Em **Pagamento**, informe a chave Pix cadastrada, o beneficiário, a cidade e, se necessário, instruções bancárias.
5. Em **Cobranças**, gere os períodos previstos manualmente ou aguarde o agendamento diário do PostgreSQL.
6. O administrador da imobiliária consulta seus próprios vencimentos em **Cobranças PlaceHub** e pode copiar o código Pix.
7. Após conferir o crédito no extrato, registre a baixa integral no console. Cancelamento e estorno exigem motivo e aparecem em **Atividade**.

A geração inclui vencimentos dos próximos 7 dias e períodos pendentes, até 120 por contrato em cada execução. O dia contratado é preservado em meses curtos. Alterações de plano afetam cobranças ainda não geradas. Pausar interrompe a geração e retomar ignora vencimentos passados durante a pausa. Cobranças existentes permanecem registradas.

O código Pix estático é gerado no navegador com valor e identificador da cobrança, conforme o [manual do Banco Central](https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf). Confira a chave e o beneficiário no aplicativo bancário antes de receber pagamentos reais.

## Banco e ambiente local

A migration `supabase/migrations/20261220130000_tenant_billing.sql` cria tabelas, políticas RLS, funções administrativas e o job `placehub-tenant-billing` do pg_cron. A geração usa o calendário de São Paulo. As funções de escrita exigem superadministrador ativo.

Antes de usar a tela, aplique a migration em um Supabase **local isolado** e confira o destino das variáveis de ambiente. O arquivo `.env.local` pode apontar para produção. A aplicação da migration em produção exige autorização explícita e plano de reversão.

Para iniciar o frontend, execute `Iniciar-PlaceHub.bat`. O console local fica em http://app.localhost:5174/cobrancas com HTTP, ou em HTTPS quando o certificado local estiver configurado.

## Validação

- `npm run test:unit` valida os utilitários e os testes unitários.
- `npm run build` valida TypeScript e Vite.
- `scripts/test-billing-local.ps1` executa a migration e os testes SQL em um PostgreSQL descartável, sem rede, usando a imagem local `postgres:16-alpine`. O teste simula autenticação e agendamento do Supabase. Para validar a integração completa, execute também `supabase/tests/tenant_billing.sql` em um Supabase local com todas as migrations.
- A migration 20261220130000 foi aplicada ao Supabase remoto de produção em 2026-12-20. O plano de reversão está em `supabase/.temp/rollback-billing-20261220/restore.sql` e exige backup e autorização antes de qualquer execução.

## Limites

A baixa é manual e integral. O módulo não emite boleto bancário ou documento fiscal, não concilia extratos automaticamente e não bloqueia o portal por inadimplência. A exclusão permanente de uma imobiliária também remove suas cobranças e eventos vinculados, seguindo o ciclo de exclusão do tenant. Avalie a retenção necessária antes de usar a exclusão com dados financeiros reais.
