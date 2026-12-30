# Agent Center by Lyriq

Plataforma para criar e operar agentes de IA em workspaces. Inclui chat, agentes especializados, documentos e memória, automações, integrações, métricas, permissões e planos.

## Desenvolvimento

Requer Node.js e npm.

```bash
npm ci
npm run dev
```

O frontend usa React, TypeScript e Vite. O backend está em `server.js` e usa Supabase. Configure as variáveis de ambiente necessárias ao seu ambiente antes de conectar os serviços.

## Verificação

```bash
npm run typecheck
npm test
npm run build
```

Os planos para automações e Lyriq Code estão em `docs/`. Eles descrevem objetivos do produto e não garantem que cada recurso esteja disponível na aplicação atual.

## Piloto com Lyriq Core

O backend expõe `/api/core/organizations` e rotas permitidas para autorização e BYOK do Core. Configure `CORE_API_URL` com a URL completa da função `lyriq-core-api`. Cada chamada exige `Authorization: Bearer <token do Supabase Auth do Core>`; o backend encaminha esse token e o Core verifica usuário, organização e papel. A ponte não usa a chave de serviço do Supabase e falha com 503 se a URL do Core não estiver configurada.

As rotas disponíveis são listagem/criação de organizações, verificação de entitlement e, por organização, leitura/alteração da política BYOK, listagem/gravação/exclusão de credenciais e geração de texto. O ID da organização deve ser um UUID do Core. A UI e o fluxo antigo de credenciais do Agent Center ainda não usam essa ponte. Antes de ativar um piloto de produção, alinhe o projeto de Auth, mapeie workspaces para organizações do Core e migre o armazenamento de chaves existente. Não envie chaves reais pelas rotas antigas.
