# Versionamento e publicação

O projeto usa `vMAJOR.MINOR.PATCH`. MINOR e PATCH variam de 0 a 9. Ao incrementar PATCH 9, ele volta a 0 e MINOR avança. Ao incrementar MINOR 9, ele volta a 0 e MAJOR avança. MAJOR aceita qualquer quantidade de dígitos.

Exemplos de incremento PATCH

- `v0.0.8` → `v0.0.9` → `v0.1.0`
- `v0.9.9` → `v1.0.0`
- `v12.9.9` → `v13.0.0`

`VERSION.md` é a fonte da versão local e publicada. O Vite acompanha alterações nesse arquivo durante o desenvolvimento. O release sincroniza `package.json` e `package-lock.json` antes do build e do deploy.

## Produção

Com o branch de entrega limpo e vinculado ao projeto Vercel `placehub`, execute `npm run release:production`. O padrão incrementa PATCH. Para outro incremento, acrescente `-- --minor` ou `-- --major`.

O comando consulta a versão publicada, incrementa a versão local, valida o build, cria um commit de release, publica pela Vercel e confirma que a versão pública corresponde à local. A credencial da Vercel deve estar disponível no CLI. O comando não envia commits ao GitHub.

O build de produção exige os dados de release fornecidos pelo comando e recusa uma versão igual ou anterior à publicada. Evite publicar ou promover deployments diretamente pelo painel. Após falha de publicação, confira o commit e o estado remoto antes de executar novamente.

Em outra máquina, atualize o branch de entrega para obter o código e a versão correspondentes à produção.
