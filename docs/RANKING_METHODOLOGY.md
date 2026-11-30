# Metodologia de ranking (v1, provisória)

Três produtos: resultado oficial da prova · ranking competitivo · ranking de marcas pessoais (este depende do Athlete ID).

Regras v1 (`DEFAULT_RULES`, 4 distâncias × 2 sexos, classe OPEN):
- Elegibilidade: ver DATA_INTEGRITY.
- Classes não se misturam; UNKNOWN fica fora.
- Base de tempo por preferência: oficial → bruto → líquido → publicado sem base (marcado “pub”). CBAt 3.11.4: bruto é oficial para elite/top 20; normas devem ser aplicadas conforme a data da prova (pendente: tabela de normas por período).
- Percurso certificado não exigido na v1 (exibido por marca). Rankings oficiais exigirão.
- Desempate: tempo → data → id. Empate exato divide posição (1, 2, 2, 4).
- Snapshot: regra+versão, escopo, fontes, edições, exclusões com motivo, cobertura, `dataset_hash`, `output_hash`. Recalcular com os mesmos dados reproduz o mesmo hash (testado).
