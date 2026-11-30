# Segurança

- **Extração:** SSRF (só http/https, portas 80/443, sem credenciais, bloqueio de IPs privados/loopback/link-local/CGNAT/metadata, revalidação a cada redirect), limite de tamanho de resposta, timeout, robots.txt, política por fonte, circuit breaker. Limitação: janela de DNS rebinding → workers em rede sem acesso a serviços internos.
- **Arquivos:** limite 50 MB; parsing sem execução; PDFs via pdf.js.
- **Banco:** RLS em todas as tabelas; anon lê só edições publicadas e rankings publicados; Bronze, jobs, logs e IA nunca são públicos; papéis em `admin_permissions` via `is_admin()`.
- **Segredos:** `.env` ignorado no git; `OPENAI_API_KEY` e service role só no backend/worker.
- **IA:** allowlist de ferramentas, validação de saída, aprovação humana para ações críticas, PII removida.
- **Pendente:** autenticação no /os (hoje aberto apenas localmente), rate limiting das rotas públicas, auditoria de ações do OS pela UI.
