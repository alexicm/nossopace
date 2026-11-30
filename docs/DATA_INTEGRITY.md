# Integridade de dados

Quatro dimensões independentes por resultado: fonte, percurso, resultado e identidade (`*_verification_status`).

## Regras automáticas (`validation_rules`)
Campos obrigatórios, tempo ausente/implausível, **mais rápido que a melhor marca mundial pedestre** (BLOCKER: captura cadeirante mal classificado — erro visto no benchmark), líquido > bruto, pace incompatível, classificação fora da ordem, posição repetida, peito duplicado, registro duplicado, categoria não reconhecida, conflito sexo × categoria, modalidade não pedestre, outlier estatístico (IQR em log-tempo, só sinaliza), DSQ, percurso não certificado, fonte não oficial, mudança na fonte, divergência de volume, página repetida, página vazia, schema mudou.

Atípico **sinaliza**, nunca altera. Classe esportiva nunca é deduzida pelo tempo; sexo nunca pelo nome.

## Elegibilidade (regra obrigatória, independe do score)
Concluinte + tempo + classe conhecida + sexo conhecido + distância conhecida + sem ERROR/BLOCKER.

## Data Quality Score (0–100)
Completude 20%, validade 20%, unicidade 10%, consistência 15%, atualidade 5%, rastreabilidade 10%, cobertura 10%, confiabilidade da fonte 10%. Componentes e critérios exibidos no OS (página do job).

## Versionamento
Mesma chave natural + conteúdo diferente ⇒ nova linha em `result_versions` (`SOURCE_CHANGED`) + `result_conflicts`. Nada é sobrescrito em silêncio.
