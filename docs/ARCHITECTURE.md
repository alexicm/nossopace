# Arquitetura

## Decisões
| # | Decisão | Motivo |
|---|---|---|
| A1 | Monorepo pnpm, pacotes por domínio, sem microsserviços | Os 8 motores são domínios de negócio, não deploys. Separar depois, se métricas pedirem. |
| A2 | Postgres como banco **e** busca (pg_trgm, unaccent) | Menos peças; trocar só com métrica. |
| A3 | PGlite (Postgres em WASM) para dev e testes | Sem Docker na máquina; roda as **mesmas** migrations e RLS do Supabase. |
| A4 | Fila = tabela `extraction_jobs` + checkpoints | Volume atual não justifica Redis/BullMQ. Ver INFRASTRUCTURE. |
| A5 | Bronze → Silver → Gold | Silver é reconstruído a partir do Bronze (`reprocessJob`); Gold (rankings) a partir do Silver. |
| A6 | Política de coleta por fonte no banco (`data_sources.collection_policy`) | Bloqueio aplicado no cliente HTTP, antes de qualquer requisição. |
| A7 | `reported_time_ms` separado de bruto/líquido/oficial | Fontes que publicam só “Tempo” não dizem a base; não inventamos. |
| A8 | ~~Admin em `apps/web/os`~~ → **revisado em 30/11/2026**: painel de gestão em `apps/corredor` `/admin` | Mesmo login por código e mesmo banco do produto; `/os` de apps/web fica só como leitura técnica local. Papéis em `staff_members` (por e-mail) espelhando `admin_permissions`. |
| A9 | UI com Tailwind + componentes próprios (sem shadcn por enquanto) | Velocidade da Fase 1; shadcn/TanStack Table entram com o Data Explorer. |

## Fluxo do pipeline
```
URL/arquivo → detect (registry) → política da fonte → discover (evento + partições)
→ extractPage por cursor (checkpoint persistente, detecção de página repetida/vazia/schema)
→ Bronze (raw_documents + raw_results, hash) → mapRecord → normalizeRecord (modelo canônico)
→ dedup (chave natural) → validações (registro + lote) → volume vs total da fonte
→ elegibilidade + Data Quality Score → importação versionada (Silver) → ranking (Gold)
```
Falha em qualquer página: job FAILED com checkpoint salvo; `resume` continua do cursor exato.
Erro de integridade de fonte (página repetida, schema mudou, volume divergente): importação retida, Bronze preservado.

## Os 8 domínios hoje
| Motor | Estado |
|---|---|
| Discovery | Descoberta de partições/edições a partir da lista pública da fonte (Sport Timer). Calendário: pendente. |
| Extraction | Pronto (pipeline, checkpoints, 3 adapters). |
| Integrity | Pronto (regras, elegibilidade, score, versões, conflitos). Revisão manual: fila em /os/qualidade (somente leitura). |
| Identity | Pendente (Fase 6). Tabelas mínimas criadas; nada é fundido por nome. |
| Ranking | Pronto (8 regras v1, snapshots, exclusões). |
| Analytics | Pendente. |
| Team | Pendente (tabela `teams` criada; nome original da equipe preservado). |
| Sponsorship | Pendente (Fase 9). |
| AI Layer | Gateway + Schema Mapping Agent prontos; sem chave, usa fallback determinístico. |
