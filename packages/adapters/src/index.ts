import { AdapterRegistry } from "@trb/extraction-engine";
import { FileTableAdapter } from "./file-table";
import { RunKingBlockedAdapter } from "./runking";
import { SportTimerPdfAdapter } from "./sporttimer";

export * from "./file-table";
export * from "./pdf-text";
export * from "./runking";
export * from "./sporttimer";

/** Registro padrão. Adicionar uma fonte = registrar um adapter aqui (o motor não muda). */
export function createDefaultRegistry(): AdapterRegistry {
  return new AdapterRegistry().register(new RunKingBlockedAdapter()).register(new SportTimerPdfAdapter()).register(new FileTableAdapter());
}
