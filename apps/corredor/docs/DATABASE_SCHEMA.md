# Esquema do banco (produto do corredor)

Migration: `supabase/migrations/20261129000700_runner_identity.sql` (mesmo diretório da plataforma de dados).

| Tabela | Conteúdo | Acesso do cliente (RLS) |
|---|---|---|
| profiles | conta (e-mail, nome, etapa, status, convite, aquisição) | só o dono |
| auth_otp_codes, auth_sessions | auth local (HMAC de código e sessão) | nenhum |
| private_identities | CPF como HMAC + 2 últimos dígitos, nascimento | **nenhum** |
| athletes (+sport_name, slug) | Athlete ID (compartilhado com a plataforma) | público só se indexável |
| athlete_identities | registro público (sequência + DV), fundador, token opaco | só o dono |
| athlete_locations | cidade, UF, região, IBGE, 5 dígitos do CEP | só o dono |
| athlete_sports_profiles, athlete_photos, privacy_preferences | perfil, foto, preferências | só o dono |
| consent_records | aceites versionados (termos, privacidade, 18+, marketing) | nenhum |
| document_folders, athlete_documents | arquivo privado (soft delete) | só o dono |
| result_claims | reivindicações futuras | — |
| sponsor_leads | interesse comercial | insert público |
| analytics_events | eventos sem PII | nenhum |
| founder_counter + issue_athlete_identity() | emissão atômica (trava de linha) | leitura do contador |

Unicidade: e-mail (lower), CPF HMAC, registro, sequência, fundador, token. Corridas resolvidas por constraints e pelo `update … where issued < cap returning`.
Retenção: documentos excluídos ficam 30 dias (recuperação) antes da remoção física (rotina pendente).

## Programa de apoio (migration 0008)
| Tabela | Conteúdo | Acesso |
|---|---|---|
| athlete_support_profiles | ficha opt-in (título, meta, história, necessidades, prova favorita, ritual, onde começou, trilha, Instagram), visível/oculta | público só se `visible` |
| athlete_gallery | até 12 fotos privadas, legenda, ordem | públicas só com a ficha visível |
| sponsor_leads.athlete_id | interesse de empresa em um atleta específico | servidor |
