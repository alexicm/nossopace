# Segurança e privacidade (app do corredor)

- Autorização sempre no servidor (sessão por cookie httpOnly, token só como HMAC no banco). Dono checado em toda rota de foto/documento/carteirinha.
- CPF: normalizado no servidor, validado matematicamente (não comprova identidade), guardado como HMAC com segredo do servidor (`CPF_HMAC_SECRET`). Nunca em URL, log, analytics, carteirinha ou IA.
- Uploads: limite de tamanho, validação pelo **conteúdo** (assinatura do arquivo), não pela extensão; armazenamento privado; resposta com `nosniff` e CSP sandbox. Quarentena/antivírus: pendente (infra).
- Fotos recortadas no navegador via canvas (descarta EXIF/GPS).
- Rate limit persistido (OTP por e-mail/IP, CEP, foto, documentos, verificação, leads). Turnstile quando configurado.
- QR: token opaco de 24 bytes, revogável (rotação pelo atleta).
- Headers: nosniff, frame DENY, referrer strict, permissions-policy.
- Admin: allowlist `ADMIN_EMAILS` (RBAC inicial), acesso auditado, sem acesso a documentos privados.
- LGPD: consentimentos versionados, marketing separado e desmarcado, pedido de exclusão pela área pessoal, cadastro só ≥ 18 anos.
- Modo demonstração: código OTP na tela e Turnstile desligado **só fora de produção** (em produção o código lança erro sem as chaves).
- Pendente: Supabase Auth + Storage (substituem auth local e disco), rotação de segredos, revisão jurídica dos textos.
