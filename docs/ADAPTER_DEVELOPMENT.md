# Como criar um adapter

1. Verifique a política da fonte (robots, termos, proteção). Registre em `data_sources` (migration ou OS). **Sem permissão, não há adapter de coleta.**
2. Prefira o adapter declarativo `file-table` (CSV/XLSX/JSON) quando houver arquivo autorizado — não exige código.
3. Para uma nova plataforma, implemente `RaceSourceAdapter` (`packages/extraction-engine/src/adapter.ts`):
   - `detect(input)`: reconhece a URL/arquivo.
   - `discover(ctx)`: evento + partições (distâncias), sempre via `ctx.fetch` (nunca `fetch` direto).
   - `extractPage(ctx, partition, cursor)`: uma página; devolva `nextCursor`, `rawDocument`, `expectedTotal` e `schemaFingerprint`.
   - `mapRecord(record)`: só associa colunas a campos canônicos (texto). Normalização e validação são centrais.
   - `expectedSchemaFingerprint`: se a fonte mudar, o pipeline bloqueia a importação.
4. Registre em `packages/adapters/src/index.ts`. O motor não muda.
5. Testes obrigatórios com **fixtures fictícias** (prefixo `FIXTURE`): parsing, fusões, paginação.
6. Versão semântica; mudança de layout = nova versão + changelog em `source_adapters`. Rollback = registrar a versão anterior.

## Formato declarativo (Extractor Studio)
JSON validado por `fileTableConfigSchema` (JSON Schema exportado em `fileTableConfigJsonSchema`). Só mapeamento e transformações da allowlist (`trim`, `upper`, `lower`, `replace`, `map`, `split`). Sem execução de código. Campo `authorization` obrigatório.
