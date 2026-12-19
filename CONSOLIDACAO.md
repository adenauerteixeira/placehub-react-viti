# Consolidação do PlaceHub

## Projeto oficial

O aplicativo ativo fica em `C:\Desenv\VSCode\ProjetosReact\placehub`. React/Vite fornece a interface, Supabase fornece Postgres, autenticação, armazenamento e funções de servidor, e Vercel hospeda o aplicativo.

O repositório Laravel em `C:\Desenv\VSCode\ProjetosLaravel\placehub` permanece como referência histórica. Seu inicializador encaminha para o projeto React. Código, banco, credenciais e arquivos de armazenamento legados foram preservados.

## Mapa funcional

A comparação identifica correspondentes no código. A equivalência completa de regras e dados exige testes dos fluxos.

| Área Laravel | Correspondente no React/Supabase |
| --- | --- |
| Plataforma e imobiliárias | `src/features/platform`, `tenants`, `platform-users` |
| Portal, anúncios e empreendimentos | `src/features/tenant`, `announcements`, `developments` |
| Corretores, proprietários e parceiros | `src/features/brokers`, `owners`, `partners` |
| Leads e agenda comercial | `src/features/leads`, incluindo agenda e retornos |
| Negociações e propostas | `src/features/negotiations`, `proposals` |
| Reservas e vendas | `src/features/reservations`, `sales` |
| Comissões e comprovantes | `src/features/commissions` |
| Painel e relatórios | `src/features/tenant`, `reports` |
| Usuários e identidade visual | `src/features/tenant-users`, `tenant-branding` |
| Backup e restauração | `src/features/tenant`, `tenant-backup-schedules`, `supabase/functions` |

## Validação antes de desativar o legado

- [ ] Comparar regras de negócio e permissões nos fluxos de maior risco, especialmente comissões, cancelamentos e isolamento por tenant.
- [ ] Verificar integrações externas que ainda consumam rotas Laravel.
- [ ] Inventariar dados e anexos que existam somente no banco ou armazenamento legado.
- [ ] Planejar exportação, transformação, reconciliação e reversão se houver dados exclusivos a transferir.
- [ ] Validar os fluxos em ambiente isolado antes de desativar serviços antigos.

A centralização do desenvolvimento não executa migração de dados. Migrations Laravel e Supabase pertencem a esquemas diferentes e não devem ser copiadas entre si sem análise.
