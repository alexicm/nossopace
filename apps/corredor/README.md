# runz · identidade esportiva (app do corredor)

Experiência de apresentação, cadastro e emissão da **identidade esportiva** gratuita para corredores brasileiros.
Nome de trabalho e marca centralizados em `src/config/brand.ts` (identidade visual RUNZ, pasta "ID VISUAL RUNZ").
Faz parte do monorepo TOP-RESULTS-BR e usa o **mesmo banco** da Running Data Platform (o Athlete ID é `public.athletes`).

## Rodar
```bash
pnpm install                      # na raiz do monorepo
pnpm --filter @trb/corredor dev   # http://localhost:3800
pnpm --filter @trb/corredor exec playwright test   # E2E + QA visual + axe
```
Sem variáveis de ambiente o app roda em **modo demonstração**: banco PGlite local (`data/pglite-corredor`),
código de verificação exibido na tela (sem serviço de e-mail), Turnstile desligado e arquivos em `data/uploads-corredor`.
Tudo isso é sinalizado na interface. Em produção, cada recurso exige a credencial correspondente (ver `.env.example` e `docs/DEPLOYMENT.md`).

## O que funciona de verdade
- Landing completa (11 seções) com GSAP: Race Line, Hero cinematográfica, Identity Assembly, Living Archive, mapa territorial (malha IBGE) com CEP real (ViaCEP).
- Cadastro em 6 etapas com progresso salvo no servidor: e-mail + código (OTP), termos e consentimentos versionados, CPF (validação matemática + deduplicação por HMAC), maioridade, CEP/cidade (ViaCEP + IBGE), foto com recorte, perfil esportivo, emissão atômica (registro único + selo fundador por ordem).
- Identity Issuance animada; carteirinha em PNG/PDF; imagem social; QR com token opaco e revogável; página de verificação.
- Área pessoal: identidade (frente/verso), perfil e privacidade, arquivo privado (upload com checagem de conteúdo, prévia, renomear, mover, excluir), resultados (estado vazio honesto).
- Perfil público opcional, admin com RBAC simples e auditoria, formulário comercial, sitemap/robots.

## Documentos
[CREATIVE_DIRECTION](docs/CREATIVE_DIRECTION.md) · [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) · [MOTION_SYSTEM](docs/MOTION_SYSTEM.md) ·
[PRODUCT_ARCHITECTURE](docs/PRODUCT_ARCHITECTURE.md) · [DATABASE_SCHEMA](docs/DATABASE_SCHEMA.md) · [SECURITY](docs/SECURITY.md) ·
[ANALYTICS_EVENTS](docs/ANALYTICS_EVENTS.md) · [DEPLOYMENT](docs/DEPLOYMENT.md) · [QA_REPORT](docs/QA_REPORT.md) · [ROADMAP](docs/ROADMAP.md) · [CLAUDE.md](CLAUDE.md)
