# CLAUDE.md · app do corredor (runz)

## Marca (29/11/2026)
- **Nosso Pace**, powered by RUNZ. Logotipo tipográfico "nossopace." (`components/ui/Logo.tsx`); RUNZ só como assinatura "powered by".
- Mote: "o pace é seu. o movimento é nosso." · CTA: "Crie sua identidade." · Hashtag: #OMovimentoÉNosso.
- Nomes de produto e campanhas SEMPRE de `PRODUCTS` e `CAMPAIGNS` em `src/config/brand.ts` (Meu Pace ID, Nosso Ranking, Nosso Circuito, Minha História, Meu Corre, Minhas Marcas, Meu Percurso, Nossos Talentos, Nosso Apoio, Brasil em Números…).
- A campanha vende pertencimento, não velocidade: o possessivo (seu/nosso) é a assinatura.

## Painel de gestão (/admin, 30/11/2026)
- Módulos: visão geral, corredores, pedidos "é meu", LGPD, assessorias, empresas, corridas (importar CSV/XLSX, publicar), ranking e qualidade, equipe, atividades.
- Toda ação nova: `requireCan(acao)` + `audit(...)`; botões desabilitados com `can(role, acao)`; papel `demo` só lê. Nova ação = acrescentar em `Action` e na matriz de `roles.ts` (+ teste em roles.test.ts).
- Dados simulados do painel: `seedPanel` em `lib/server/simulation.ts` (e-mails @simulacao.invalid). Testes usam `admin.fixture*@exemplo.test` (ADMIN_EMAILS do .env.local).

## Regras permanentes
- Português, textos curtos. Marca SEMPRE via `src/config/brand.ts` (nome ainda não definitivo).
- Nada falso: sem números, parceiros, patrocínios, resultados ou datas inventados. Demonstrações têm rótulo "ilustrativo". Futuro usa `<Soon/>` e `FEATURES`.
- Credencial esportiva privada: nunca parecer documento civil; nunca brasão/lema oficial; disclaimer na carteirinha.
- Dados privados (CPF, nascimento, e-mail, documentos) nunca em URL, log, analytics, imagem pública, IA ou localStorage.
- Autorização sempre no servidor. Arquivos validados pelo conteúdo.
- Nenhum resultado é associado a atleta só por nome.

## GSAP
- Importar só de `@/lib/motion/gsap` (registro único). `useGSAP({ scope })`, `contextSafe` em handlers, `gsap.matchMedia` com `MQ` (desktop/mobile/reduce).
- ScrollTrigger na timeline de topo; pin só no desktop; `ScrollTrigger.refresh()` após layout/fontes.
- Uma propriedade, um dono: animações de entrada no elemento interno, de scroll no externo.
- Só transform/opacity/clip-path; nada de animar width/top/left; sem setState por frame.
- SplitText com `mask` e `autoSplit`, animação retornada no `onSplit`; texto corrido não é animado.
- Sem movimento reduzido nunca bloqueia conteúdo; CTA visível desde o primeiro frame.

## Design
- Base preto/branco/papel; verde ácido = ação; pink = destaque (texto preto sobre pink); cobalto/sol/verde-bandeira nas seções Brasil.
- Títulos Be Vietnam Pro black itálico minúsculo com ponto final; editorial em Gambetta; fitas em Permanent Marker; fichas em Courier Prime.
- Papel recortado (`.paper-cut`), granulado (`.grain`), selos (`.stamp-frame`), carimbo (`Postmark`). Sem glassmorphism, sem gradiente decorativo, poucos cantos arredondados.
- Contraste AA: texto sobre preto ≥ 60% de opacidade. Rodar `playwright test` (inclui axe e overflow) antes de entregar.

## Perfil e conquistas
- Carimbos e melhores marcas vêm SÓ de `result_claims` aprovadas (`features/results/badges.ts`, regras puras e testadas). Nunca autodeclaração.
- Reivindicação: candidatos por similaridade só sugerem; evidência = peito (comparado no servidor, sem revelar) + comprovante opcional; aprovação humana no /admin.
- Testes E2E usam contas @exemplo.test; limpar o banco local depois (`tests/cleanup-fixtures.mts --reset-rate-limits --purge`, servidor parado).
