-- 0006 · Fontes conhecidas e sua política de coleta (levantamento de 29/11/2026)
-- Evidências e citações em docs/EXTRACTION_STRATEGY.md e docs/SOURCES.md.

insert into public.data_sources (id, name, kind, base_url, collection_policy, policy_reason, policy_evidence_url, policy_reviewed_at, is_official, min_request_interval_ms) values
('manual_upload', 'Arquivo enviado (CSV/XLSX/JSON autorizado)', 'manual_upload', null, 'LICENSED',
  'Arquivo entregue pelo organizador/cronometradora ou obtido com autorização. Exige registrar a autorização.', null, now(), false, 250),
('runking', 'RunKing / Go RunKing (Chronomax)', 'timing_company', 'https://resultados.runking.com.br', 'BLOCKED',
  'Termos de uso proíbem acesso automatizado e extração para replicação; tabela de resultados é entregue criptografada (AES) no payload. Caminho: pedir licença à Chronomax (chronomax@chronomax.com.br).',
  'https://resultados.runking.com.br/termos-de-uso', now(), true, 10000),
('chiptiming', 'ChipTiming', 'timing_company', 'https://resultado.chiptiming.com.br', 'BLOCKED',
  'www devolve 403 para robôs já no robots.txt; app com API interna não documentada. Caminho: parceria/licença.',
  'https://www.chiptiming.com.br', now(), true, 10000),
('worldathletics', 'World Athletics', 'federation', 'https://worldathletics.org', 'BLOCKED',
  'Termos 4.1 proíbem robôs/scrapers e 3.1.1 proíbe criar base com material baixado sem autorização escrita.',
  'https://worldathletics.org/about-iaaf/terms-and-conditions', now(), true, 10000),
('ticketsports', 'Ticket Sports', 'registration_platform', 'https://www.ticketsports.com.br', 'BLOCKED',
  'Termos (item 15) vedam reprodução de conteúdo sem autorização escrita. Não hospeda resultados.',
  'https://www.ticketsports.com.br/TermosCompra', now(), false, 10000),
('chipvale', 'ChipVale', 'timing_company', 'https://chipvale.com.br', 'MANUAL_UPLOAD_ONLY',
  'Sem robots/termos restritivos, mas a lista completa usa formulário com reCAPTCHA: não automatizar. Usar arquivo autorizado.',
  'https://chipvale.com.br/resultados', now(), true, 10000),
('sporttimer', 'Sport Timer', 'timing_company', 'https://sporttimer.com.br', 'ALLOWED',
  'PDFs públicos de resultados; sem robots.txt nem termos restritivos encontrados (29/11/2026). Condições: ritmo baixo, User-Agent identificado, citar fonte, não publicar sem revisão; solicitar autorização formal antes de produção.',
  'https://sporttimer.com.br/site/resultados_st.php', now(), true, 5000),
('openresults', 'Open Results (RunnerHub)', 'aggregator', 'https://openresults.run', 'UNREVIEWED',
  'Agregador secundário: usar só como referência de comparação, nunca como fonte primária. Sem termos publicados.',
  'https://openresults.run', now(), false, 10000),
('cbat', 'CBAt', 'federation', 'https://cbat.org.br', 'UNREVIEWED',
  'robots.txt proíbe /api/ e /download-dados. Caminho: pedido formal de dados.', 'https://cbat.org.br/robots.txt', now(), true, 10000);
