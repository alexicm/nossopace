# Testes

`pnpm test` — 80 testes (Vitest), banco real via PGlite em memória, rede desativada/injetada.
Fixtures são fictícias e marcadas com `FIXTURE`.

| Área | Arquivo |
|---|---|
| Tempos, distâncias, nomes (acentos/unicode/abreviações), categorias, status | packages/shared/src/normalization.test.ts |
| Migrations, unaccent/pg_trgm, CHECKs, RLS (anon) | packages/database/src/migrations.test.ts |
| Pipeline: import, retomada, reexecução sem duplicar, correção na fonte → versão, página repetida, schema, volume (paginação incompleta), pausa, fonte bloqueada, amostra | tests/pipeline.test.ts |
| SSRF, robots, retry, falhas de rede, breaker, integridade (WR/ACD, DNF, DSQ, bruto×líquido, peito duplicado), ranking (reprodutível, empates, classes, percurso, reconstrução), adapters | tests/engines.test.ts |
| IA: sem chave, coluna inventada, resposta inválida, cache, orçamento, prompt injection, PII, allowlist | tests/ai.test.ts |

Pendentes: homônimos/fusões reversíveis/reivindicações (Fase 6), infinite scroll e Playwright, testes de carga, permissões administrativas na UI, e2e Playwright do site.
