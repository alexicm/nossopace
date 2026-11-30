import "server-only";

/**
 * Cliente mínimo da OpenAI (Chat Completions) com saída em JSON Schema e imagens.
 * Chave e modelo SÓ por variável de ambiente (OPENAI_API_KEY, OPENAI_MODEL; padrão gpt-5-mini).
 */
export const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-5-mini";
export const aiEnabled = () => !!process.env.OPENAI_API_KEY;

type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "auto" } };

export async function structuredCompletion<T>(args: { system: string; user: Part[]; schemaName: string; schema: object; maxTokens?: number }): Promise<{ data: T; tokensIn: number; tokensOut: number; model: string }> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("A IA não está configurada (falta OPENAI_API_KEY).");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(120_000),
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [{ role: "system", content: args.system }, { role: "user", content: args.user }],
      response_format: { type: "json_schema", json_schema: { name: args.schemaName, strict: true, schema: args.schema } },
      max_completion_tokens: args.maxTokens ?? 8000,
    }),
  });
  const j = (await res.json()) as { error?: { message?: string }; model?: string; usage?: { prompt_tokens?: number; completion_tokens?: number }; choices?: { message?: { content?: string; refusal?: string } }[] };
  if (!res.ok || j.error) throw new Error(`OpenAI: ${j.error?.message ?? res.status}`);
  const msg = j.choices?.[0]?.message;
  if (!msg?.content) throw new Error(msg?.refusal ? `A IA recusou: ${msg.refusal}` : "A IA não devolveu conteúdo.");
  return { data: JSON.parse(msg.content) as T, tokensIn: j.usage?.prompt_tokens ?? 0, tokensOut: j.usage?.completion_tokens ?? 0, model: j.model ?? OPENAI_MODEL };
}
