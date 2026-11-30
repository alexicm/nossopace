# Segurança e privacidade (app do corredor)

- Autorização sempre no servidor (sessão por cookie httpOnly, token só como HMAC no banco). Dono checado em toda rota de foto/documento/carteirinha.
- CPF: normalizado no servidor, validado matematicamente (não comprova identidade), guardado como HMAC com segredo do servidor (`CPF_HMAC_SECRET`). Nunca em URL, log, analytics, carteirinha ou IA.
- Uploads: limite de tamanho, validação pelo **conteúdo** (assinatura do arquivo), não pela extensão; armazenamento privado; resposta com `nosniff` e CSP sandbox. Quarentena/antivírus: pendente (infra).
- Fotos recortadas no navegador via canvas (descarta EXIF/GPS).
- Rate limit persistido (OTP por e-mail/IP, CEP, foto, documentos, verificação, leads). Turnstile quando configurado.
- QR: token opaco de 24 bytes, revogável (rotação pelo atleta).
- Headers: nosniff, frame DENY, referrer strict, permissions-policy.
- Painel (`/admin`): papéis por e-mail em `staff_members` — dono, administrador, operador de dados, atendimento, só leitura (`src/features/admin/roles.ts`, matriz única `can()`). `ADMIN_EMAILS` = dono fixo (nunca fica sem acesso).
- Toda ação do painel confere o papel no SERVIDOR (`requireCan`) e grava em `audit_logs` (`features/admin/audit.ts`). Sem acesso = 404.
- Painel de exemplo (`/admin/demo`): cookie assinado, papel `demo`, nunca grava. Só existe com `DEMO_PROFILE=1` ou fora de produção.
- A equipe não vê CPF (só os 2 últimos dígitos) nem documentos privados. Exclusão LGPD (`anonymizeAccount`) apaga dados pessoais e arquivos; o resultado oficial fica sem ligação com a pessoa.
- CNPJ (assessorias/empresas): só dados públicos úteis da BrasilAPI; quadro de sócios nunca é guardado.
- LGPD: consentimentos versionados, marketing separado e desmarcado, pedido de exclusão pela área pessoal, cadastro só ≥ 18 anos.
- Modo demonstração: código OTP na tela e Turnstile desligado **só fora de produção** (em produção o código lança erro sem as chaves).
- Pendente: Supabase Auth + Storage (substituem auth local e disco), rotação de segredos, revisão jurídica dos textos.
