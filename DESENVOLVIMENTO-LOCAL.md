# Desenvolvimento local

A pasta React é a referência para desenvolvimento do PlaceHub. O backend do aplicativo moderno é o Supabase. O Laravel anterior permanece preservado em `C:\Desenv\VSCode\ProjetosLaravel\placehub`.

## Iniciar

No Windows, execute `Iniciar-PlaceHub.bat` nesta pasta. O inicializador verifica as dependências e a disponibilidade da porta 5174, depois executa

```powershell
npm run dev -- --host 0.0.0.0 --port 5174
```

Se a porta estiver ocupada, confira o servidor existente antes de iniciar outro. O inicializador antigo do Laravel encaminha para este arquivo.

- Console local — http://app.localhost:5174
- Portal local — http://casah.localhost:5174
- Dependências — execute `npm ci` quando necessário.
- Configure as variáveis do Supabase em `.env.local` a partir de `.env.example`. Não versione credenciais.

O Supabase pode ser local ou remoto conforme a configuração. Confira o ambiente antes de executar comandos que alterem dados. O inicializador não executa migrations nem inicia Laravel.

## Rede local

O Vite escuta em todas as interfaces. A regra Windows solicitada permite entrada somente em redes privadas e na sub-rede local. Em PowerShell administrativo, caso ainda não exista

```powershell
New-NetFirewallRule -DisplayName "Vite 5174" -Direction Inbound -LocalPort 5174 -Protocol TCP -Action Allow -Profile Private -RemoteAddress LocalSubnet
```

Confira a regra com `netsh advfirewall firewall show rule name="Vite 5174" verbose` e o perfil com `Get-NetConnectionProfile`.

Em redes públicas a regra privada não se aplica. A classificação da rede deve refletir sua confiança nela. Para acesso por outro dispositivo, também é necessário resolver o hostname usado pelo aplicativo para o IP deste computador. O endereço `*.localhost` aponta para o próprio dispositivo.

### Console pelo IP

Em desenvolvimento, um endereço IPv4 privado abre o console da plataforma, por exemplo `http://192.168.1.2:5174/login`. Use o IP atual do computador servidor. Subdomínios como `app.192.168.1.2` não são endereços válidos para esse acesso. Para acessar tenants por nome a partir de outro dispositivo, configure a resolução DNS local dos nomes correspondentes.

O teste no próprio computador não confirma a conectividade de outro dispositivo. Confira o perfil de rede, a regra de firewall e o isolamento entre clientes do Wi-Fi.

## HTTPS no celular

O inicializador usa HTTPS quando o certificado local existe. Use `Iniciar-PlaceHub.bat http` para iniciar somente em HTTP.

No Windows com OpenSSL instalado, gere os certificados locais com

```powershell
.\scripts\setup-local-https.ps1 -IpAddress 192.168.1.2
```

O certificado público da autoridade fica em `%LOCALAPPDATA%\PlaceHub\https\placehub-local-ca.crt`. Transfira apenas esse arquivo ao celular por um canal confiável e confira sua impressão digital SHA-256 antes de instalar. Nunca compartilhe arquivos `.key`. As chaves ficam fora do repositório.

Instale a autoridade como certificado de confiança no celular. No iPhone, habilite também a confiança total em Ajustes > Geral > Sobre > Ajustes de Confiança de Certificados. Remova a autoridade do celular após os testes. A instalação de uma autoridade amplia a confiança do dispositivo.

Acesse `https://192.168.1.2:5174/login`. O certificado do servidor é válido por 90 dias e inclui esse IP. Se o IP mudar, será necessário emitir outro certificado para o novo endereço. O script preserva certificados existentes e pede que sejam renomeados antes de nova emissão.

### Portal de anúncios pelo celular

Abra https://192.168.1.2:5174/?tenant=casah para selecionar a CASAH no ambiente local. A seleção permanece nesta aba. Para voltar ao console, abra https://192.168.1.2:5174/?tenant=platform. O IP deve corresponder ao servidor e ao certificado.


### Subdomínios de imobiliárias no HTTPS local

Abra o console em https://app.localhost:5174. Ao criar uma imobiliária, marque
“Incluir no certificado HTTPS local”. Para uma imobiliária existente, abra
Editar imobiliária e use “Incluir no certificado local”.

O Vite local usa o OpenSSL disponível no PATH e a autoridade existente em
%LOCALAPPDATA%\PlaceHub\https. A emissão preserva os nomes já incluídos e
recarrega o TLS do servidor. O identificador local deve ter até 63 caracteres.
Se a autoridade ou as chaves estiverem ausentes ou expiradas, verifique a
configuração HTTPS local antes de tentar novamente. A opção exige HTTPS e
acesso pelo próprio computador. Não está disponível em produção.
