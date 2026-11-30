# Infraestrutura

- **Web:** Vercel (apps/web). `DATABASE_URL` aponta para o Supabase (pooler, `prepare: false`).
- **Worker:** Railway/VPS/Docker (`docker-compose.yml`). Jobs longos, PDFs e Playwright ficam fora da Vercel.
- **Banco:** Supabase Postgres + Storage (bucket `raw-documents` para PDFs/arquivos do Bronze; hoje local em `data/raw`).
- **Fila:** tabela `extraction_jobs` (status + checkpoints). Redis/BullMQ só quando houver concorrência real entre workers.
- **CI:** GitHub Actions rodando `pnpm test` e typecheck (pendente criar o workflow).
- **Deploy das migrations:** `supabase link` + `supabase db push`.
- **Ambientes:** dev (PGlite), staging e produção (projetos Supabase separados).
