# Resolução de identidade (Athlete ID) — Fase 6

Estado: **não implementado**. Preparado: `athletes` (UUID permanente + `public_id`), `athlete_aliases`, índices trigram, `athlete_name_key` em cada resultado.

Princípios já aplicados:
- Nenhuma fusão por similaridade de nome. Enquanto não houver Athlete ID, cada resultado é um competidor no ranking.
- Busca pública avisa que nomes parecidos podem ser pessoas diferentes.

Plano: geração de candidatos (pg_trgm + bloqueio por faixa etária/ano de nascimento/cidade/equipe/peito recorrente) → pontuação de confiança → revisão manual → fusões reversíveis (`identity_merge_history`). Reivindicação: conta (Supabase Auth) + e-mail + verificação + evidências; CPF em `private_identities` cifrado, nunca em URL, nunca enviado à IA. Confirmação de e-mail não prova posse de resultados.
