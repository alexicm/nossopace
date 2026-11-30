# Eventos de analytics

Tabela `analytics_events` (sem PII): `name`, `anon_id` (cookie aleatório), `props` (filtradas: nada com cara de e-mail, CPF ou CEP).
Cliente envia só a allowlist do endpoint `/api/analytics`; o servidor registra os eventos de jornada.

| Evento | Origem | Props |
|---|---|---|
| landing_viewed, ranking_viewed, events_viewed | cliente | — |
| hero_cta_clicked | cliente | — |
| cep_lookup_started / cep_lookup_completed | cliente / servidor | uf, region |
| registration_started | servidor | — |
| email_verified | servidor | — |
| registration_step_completed | servidor | step, uf, photo |
| registration_abandoned | cliente (beacon) | step |
| photo_uploaded | servidor | — |
| registration_completed, identity_issued | servidor | founder |
| identity_downloaded / identity_shared | servidor | format |
| sponsor_form_started / sponsor_lead_created | cliente / servidor | size |
| manifesto_viewed | reservado | — |

GA4: plugar em `components/layout/Analytics.tsx` com `NEXT_PUBLIC_GA_ID` e consentimento; nunca enviar PII a pixels.
Indicadores no /admin: conversão por etapa, eventos 30 dias, identidades por UF (agregado), leads.
