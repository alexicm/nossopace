# Estratégia de extração

## Ordem de preferência
1. API/integração autorizada · 2. Arquivos CSV/XLSX/JSON · 3. HTTP público permitido · 4. HTML estático · 5. Playwright · 6. PDF · 7. Configuração assistida por IA.

Toda requisição passa pelo `PoliteFetcher`: política da fonte → circuit breaker → SSRF → robots.txt → intervalo mínimo por host → retry com backoff (429/5xx/rede).

## Política das fontes (levantamento de 29/11/2026)
| Fonte | Política | Evidência |
|---|---|---|
| RunKing (Chronomax) — Maratona do Rio 2025 | **BLOCKED** | Termos: proíbem “acesso … por quaisquer meios automatizados” e “automação … para extrair dados … para replicação”. Tabela vem criptografada (AES) no payload. |
| ChipTiming (Rio 2023/2024, Maratona SP) | **BLOCKED** | 403 a robôs já no robots.txt; subdomínio antigo fora do ar. |
| World Athletics | **BLOCKED** | Termos 4.1 e 3.1.1 proíbem scrapers e criar base com o material. |
| Ticket Sports | **BLOCKED** | Termos item 15: reprodução só com autorização escrita. |
| ChipVale | **MANUAL_UPLOAD_ONLY** | Lista completa via formulário com reCAPTCHA: não automatizar. |
| Sport Timer | **ALLOWED** (com condições) | PDFs públicos; sem robots e sem termos restritivos. Ritmo 5 s, UA identificado, sem publicar antes de revisão; pedir autorização formal antes de produção. |
| Open Results | UNREVIEWED | Agregador: só referência secundária de comparação. |
| CBAt | UNREVIEWED | robots proíbe /api/ e /download-dados: pedir dados oficialmente. |

## Maratona do Rio 2025 — bloqueio e alternativas
- Fonte oficial: `resultados.runking.com.br/maratona-do-rio/maratona-do-rio-2025` (link a partir de maratonadorio.com.br/resultados).
- Observado sem extrair dados pessoais: modalidades 5K, 10K, 21K, 42K, ACD 21K, ACD 42K, DESAFIO; filtro 42K anuncia 4.502 inscritos e 3.776 com resultado.
- **Alternativas autorizadas:** (a) licença de dados com a Chronomax (chronomax@chronomax.com.br); (b) arquivo oficial do organizador → `extract --file` com o adapter `file-table`; (c) resultados da elite publicados em PDF pelo organizador, se houver.
- O adapter `runking` existe só para reconhecer a URL e bloquear com a explicação (testado: zero requisições).

## Prova de conceito executada
12ª Maratona Em Movimento – Goiânia (31/08/2025), Sport Timer, 4 PDFs (um por distância), descobertos automaticamente a partir de um único link.
| Distância | Extraídos | Maior posição geral na fonte |
|---|---|---|
| 5K | 481 | 481 |
| 10K | 375 | 375 |
| 21K | 493 | 493 |
| 42K | 251 | 251 |
Atletas que aparecem no “GERAL” e na faixa etária foram fundidos pelo número de peito. 40 resultados com categoria “PEM” (código desconhecido) ficaram fora do ranking até revisão. 18 PCD vão para classe paralímpica.
Limitação: o PDF não diz se “Tempo” é bruto ou líquido → `reported_time_ms`.
