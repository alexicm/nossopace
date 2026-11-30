# Discovery Engine

**Implementado:** descoberta de edição e partições dentro da fonte (ex.: a partir de um PDF da Sport Timer, encontra os outros PDFs do mesmo evento na lista pública, com data e nome).
Estados de evento suportados no banco: DISCOVERED … CANCELLED (`race_editions.status`).

**Pendente (Fase 2/3):**
- Varredura periódica das listas públicas permitidas (Sport Timer lista ~475 PDFs) → novas edições `DISCOVERED`.
- Monitoramento de publicação/correção (hash do documento muda → job de reprocessamento).
- Acquisition Score: volume, relevância, modalidades, cobertura geográfica, disponibilidade, qualidade esperada, complexidade, demanda, importância para ranking.
- Fontes com bloqueio entram no calendário como “conhecidas, não coletáveis” (contam para cobertura conhecida).
