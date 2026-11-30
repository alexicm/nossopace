# Arquitetura do produto

```
apps/corredor/src
  app/(site)/…          páginas públicas com header/footer (/, ranking, eventos, movimento, apoie, privacidade, termos, atleta/[slug])
  app/cadastro, entrar, minha-conta/*, verificar/[token], admin
  app/api/*             cep, municípios, foto, documentos, carteirinha (png/pdf), sponsors, analytics
  config/               brand.ts (marca + feature flags), media.ts (matriz de fotos), tokens.ts
  features/             onboarding (service/actions/UI), identity (card, postmark, imagem), profile, documents, territory, sponsors, auth
  components/           layout, ui, motion, paper, sections
  lib/                  motion/*, server/* (db, auth, crypto, rate-limit, email, turnstile, storage, cep, analytics), cpf, territory
```
Separação: apresentação (components/sections) · lógica de negócio (features/*/service.ts, server-only) · acesso a dados (lib/server/db).
Feature flags em `FEATURES` ("live", "preview", "soon"); o que é "soon" aparece com etiqueta.

Preparação para a Running Data Platform: mesmo Postgres; `athletes` é o Athlete ID; `result_claims` pronto para reivindicação com evidência;
resultados importados nunca são associados por nome. A IA não decide propriedade de resultado.
