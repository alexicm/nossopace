# TOP RESULTS BR · Running Data Platform

Infraestrutura de aquisição, integridade e ranking de resultados de corrida de rua no Brasil.
O ranking é a porta de entrada; o ativo é a base de dados com origem rastreável.

## Estado atual (29/11/2026) — Fase 1 (Foundation) + início da Fase 2 (Extraction)

**Funcionando com dados reais:** 1.600 resultados da *12ª Maratona Em Movimento – Goiânia (31/08/2025)*,
5K/10K/21K/42K, extraídos dos PDFs públicos da Sport Timer, normalizados, validados, importados,
exportados (CSV/JSON) e ranqueados de forma reproduzível.

> A prova de conceito pedida (Maratona do Rio 2025) está **bloqueada**: a fonte oficial (RunKing/Chronomax)
> proíbe extração automatizada nos termos de uso e entrega a tabela criptografada. Não contornamos.
> Ver [docs/EXTRACTION_STRATEGY.md](docs/EXTRACTION_STRATEGY.md).

## Rodar localmente (sem Docker)

```bash
pnpm install
pnpm test                         # 80 testes (Postgres real via PGlite em memória)
pnpm worker extract --url https://sporttimer.com.br/site/arquivos/resultados/Movimento42Km.pdf
pnpm worker rank                  # snapshots de ranking
pnpm worker export all            # CSV + JSON em data/exports/
pnpm dev:web                      # http://localhost:3700  (público + /os)
```

O banco local é um Postgres embutido (PGlite) em `data/pglite`, com as mesmas migrations do Supabase.
PGlite aceita **um processo por vez**: pare o `dev:web` antes de rodar o worker.
Com `DATABASE_URL` definido, tudo usa o Supabase/Postgres.

### Comandos do worker
| Comando | O que faz |
|---|---|
| `extract --url <url> [--sample 100]` | detecta o adapter, cria job, extrai com checkpoints e importa |
| `extract --file <arq> --config <cfg.json>` | importa CSV/XLSX/JSON autorizado (Extractor Studio) |
| `resume <jobId>` | retoma do último checkpoint |
| `pause <jobId>` / `cancel <jobId>` | interrompe entre páginas |
| `jobs` | lista jobs |
| `rank [--publish]` | recalcula rankings (idempotente por hash) |
| `export <jobId\|all>` | CSV/JSON com origem e hash |
| `publish <editionId> --by <nome>` | publica uma edição após revisão (auditado) |

## Estrutura
```
apps/web        Next.js 16: site público + Running Data OS (/os)
apps/worker     CLI/worker: extração, ranking, exportação
packages/shared             modelo canônico, enums, normalização (tempo, distância, nome, categoria)
packages/extraction-engine  contrato de adapters, pipeline com checkpoints, cliente HTTP (SSRF/robots/retry/breaker)
packages/adapters           Sport Timer (PDF), arquivo declarativo (CSV/XLSX/JSON), RunKing (bloqueado)
packages/integrity-engine   normalização de registros, validações, elegibilidade, Data Quality Score
packages/ranking-engine     rankings determinísticos com snapshot e hash
packages/ai-engine          camada OpenAI: orçamento, cache, PII, prompt injection, Schema Mapping Agent
packages/database           Db (Postgres/PGlite), migrator, PipelineStore
supabase/migrations         schema versionado + RLS
docs/                       documentação
```

## Documentação
[ARCHITECTURE](docs/ARCHITECTURE.md) · [DATA_MODEL](docs/DATA_MODEL.md) · [EXTRACTION_STRATEGY](docs/EXTRACTION_STRATEGY.md) ·
[ADAPTER_DEVELOPMENT](docs/ADAPTER_DEVELOPMENT.md) · [DISCOVERY_ENGINE](docs/DISCOVERY_ENGINE.md) · [DATA_INTEGRITY](docs/DATA_INTEGRITY.md) ·
[IDENTITY_RESOLUTION](docs/IDENTITY_RESOLUTION.md) · [RANKING_METHODOLOGY](docs/RANKING_METHODOLOGY.md) · [COVERAGE_METHODOLOGY](docs/COVERAGE_METHODOLOGY.md) ·
[AI_ARCHITECTURE](docs/AI_ARCHITECTURE.md) · [SECURITY](docs/SECURITY.md) · [PRIVACY](docs/PRIVACY.md) · [PRODUCT_ROADMAP](docs/PRODUCT_ROADMAP.md) ·
[INFRASTRUCTURE](docs/INFRASTRUCTURE.md) · [GROWTH_STRATEGY](docs/GROWTH_STRATEGY.md) · [TESTING](docs/TESTING.md)
