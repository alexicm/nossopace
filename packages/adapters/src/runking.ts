import type { MappedRecord } from "@trb/integrity-engine";
import { SourceBlockedError, type DiscoveryResult, type ExtractionPage, type RaceSourceAdapter, type SourceInput } from "@trb/extraction-engine";

/**
 * RunKing / Go RunKing (Chronomax) — fonte oficial da Maratona do Rio 2025.
 *
 * NÃO coleta. Existe apenas para reconhecer a URL e devolver o bloqueio documentado:
 *  - Termos de uso: proíbem "acesso ou pesquisas no site por quaisquer meios automatizados"
 *    e "automação, script ou software para extrair dados do site para replicação".
 *  - A tabela de resultados é entregue criptografada (AES/CryptoJS) no payload da página.
 * Caminho legítimo: licença de dados com a Chronomax, ou arquivo autorizado via FileTableAdapter.
 */
export class RunKingBlockedAdapter implements RaceSourceAdapter {
  readonly id = "runking";
  readonly version = "0.0.1-blocked";
  readonly sourceId = "runking";
  readonly strategy = "http_json" as const;

  detect(input: SourceInput): boolean {
    return !!input.url && /^https?:\/\/([a-z0-9-]+\.)*runking\.com\.br\//i.test(input.url);
  }
  async discover(): Promise<DiscoveryResult> {
    throw new SourceBlockedError(this.sourceId, "termos de uso proíbem extração automatizada; solicitar licença à Chronomax");
  }
  async extractPage(): Promise<ExtractionPage> {
    throw new SourceBlockedError(this.sourceId, "bloqueado");
  }
  mapRecord(): MappedRecord {
    throw new SourceBlockedError(this.sourceId, "bloqueado");
  }
}
