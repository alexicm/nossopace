# Arquitetura de IA

“A IA interpreta e planeja; o código executa em escala.” Nenhum resultado é processado individualmente por IA.

`packages/ai-engine`:
- `AiGateway`: orçamento por job/dia/mês checado antes da chamada; cache por hash; registro de tokens/custo por agente, fonte e job (`ai_executions`); saída validada com Zod; inválida = descartada.
- Segurança: `redactPii` (CPF, e-mail, telefone) e `wrapUntrusted` (conteúdo externo delimitado como dado, instrução no system prompt para ignorar ordens dentro dele). Allowlist de ferramentas por agente (`AGENT_TOOLS`). Nenhum agente executa SQL, código ou ação administrativa.
- Modelos configuráveis: `OPENAI_MODEL_SIMPLE` / `OPENAI_MODEL_COMPLEX`; preços em `AiConfig.prices` (preencher antes de produção — sem preço, o custo registrado é 0 e só tokens são guardados).
- Sem `OPENAI_API_KEY`: tudo continua; agentes usam fallback determinístico (ex.: `heuristicMapping`).

Agentes: **Schema Mapping** implementado. Demais (Source Intelligence, Extraction Planning, Integrity, Identity, Document Intelligence, Self Healing, Analytics, Performance, Market Intelligence, Discovery, Adapter Generator): contratos de ferramenta definidos, implementação pendente (Fase 3).
Integração com o OS (consumo no Overview) lê `ai_executions`; persistência do `UsageStore` em Postgres: pendente.
