# Versionamento e publicação

O projeto usa SemVer no formato `vMAJOR.MINOR.PATCH`, sem zeros à esquerda. `VERSION.md` é a fonte da versão exibida na interface. O processo de release sincroniza também `package.json` e `package-lock.json`.

- `PATCH` para correções compatíveis.
- `MINOR` para funcionalidades compatíveis.
- `MAJOR` para mudanças incompatíveis. Enquanto a versão for `0.x`, a API ainda está em desenvolvimento.

## Produção

Com o branch de entrega limpo e vinculado ao projeto Vercel `placehub`, execute `npm run release:production`. O padrão incrementa PATCH. Para outro incremento, acrescente `-- --minor` ou `-- --major`.

O comando consulta a versão publicada, incrementa a versão local, valida o build, cria um commit de release e publica pela Vercel. A primeira publicação com este processo usa `npm run release:production -- --bootstrap` se o endpoint de versão ainda não existir. A credencial da Vercel deve estar disponível no CLI.

O build de produção exige a versão incrementada e os dados fornecidos pelo comando de release. Deploys automáticos de produção sem esses dados serão recusados pelo build. Builds de produção exigem os dados de release fornecidos pelo comando. Evite publicar ou promover deployments diretamente pelo painel, pois isso contorna o incremento. Após falha de publicação, confira o commit e o estado remoto antes de executar novamente. O comando incrementará de novo.

A versão publicada fica disponível em `/version.json`. O comando não envia commits ao GitHub. Envie o branch de entrega pelo fluxo habitual autorizado.
