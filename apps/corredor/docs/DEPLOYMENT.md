# Deploy

1. Supabase (projeto novo): `supabase link` e `supabase db push` (aplica as migrations 0001–0007 do monorepo). Buckets privados `avatars` e `documents`.
2. Vercel: projeto apontando para `apps/corredor` (root do monorepo como workspace). Variáveis do `.env.example`.
3. Obrigatórias em produção: `DATABASE_URL`, `AUTH_SECRET`, `CPF_HMAC_SECRET` (≥ 32 caracteres, gerados aleatoriamente), `RESEND_API_KEY` + `EMAIL_FROM` (domínio verificado), `TURNSTILE_SECRET_KEY` + `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_SITE_URL`, `ADMIN_EMAILS`.
4. Antes do lançamento: trocar auth local por Supabase Auth (mesma interface) e disco por Storage; revisar textos jurídicos; validar a licença da Gambetta; ativar Lighthouse CI.
Ambiente demonstrativo (sem chaves) × conectado: o próprio app sinaliza o modo demonstração.
