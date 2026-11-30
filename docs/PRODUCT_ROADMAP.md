# Roadmap

| Fase | Estado |
|---|---|
| 01 Foundation | ✅ monorepo, migrations, RLS, worker, banco local; ⏳ Supabase remoto e Auth |
| 02 Extraction | ✅ 1ª fonte real, adapter PDF, checkpoints, exportação, 2º adapter (arquivo); ⏳ varredura da lista Sport Timer, Playwright |
| 03 AI Intelligence | ✅ gateway, custos, Schema Mapping; ⏳ chave OpenAI, Extractor Studio (UI), Source Intelligence |
| 04 Data Integrity | ✅ validação, dedup, versões, score; ⏳ revisão manual na UI, certificação de percursos |
| 05 Public Ranking | ✅ busca, provas, ranking, metodologia, cobertura (prévia local); ⏳ SEO, publicação |
| 06 Identity | ⏳ |
| 07 Growth/Analytics | ⏳ |
| 08 Teams | ⏳ |
| 09 Sponsorships | ⏳ |
| 10 Running Intelligence | ⏳ |

## Critérios de aceite do MVP (seção 53)
| # | Critério | Estado |
|---|---|---|
| 1–7 | URL real → fonte → extração real → amostra → normalização → validação → origem | ✅ (CLI; UI de nova extração pendente) |
| 8 | Importar no Supabase | ⏳ importa em Postgres local (mesmas migrations); falta projeto Supabase |
| 9 | Exportar CSV/JSON | ✅ |
| 10 | Reexecutar sem duplicidade | ✅ (testado e real) |
| 11 | Retomar job interrompido | ✅ (testado e real) |
| 12 | Identificar inconsistências | ✅ |
| 13 | Consultar resultados | ✅ |
| 14 | Ranking reproduzível | ✅ |
| 15 | Separar categorias incompatíveis | ✅ |
| 16 | Exibir cobertura | ✅ |
| 17 | Monitorar custos OpenAI | ⚠️ registro e orçamento prontos; persistência + chave pendentes |
| 18 | 2º adapter sem reescrever o motor | ✅ (`file-table`) |
