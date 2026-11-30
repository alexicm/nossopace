import type { Metadata } from "next";
import { BRAND, POLICY_VERSIONS } from "@/config/brand";

export const metadata: Metadata = { title: "Termos de uso", alternates: { canonical: "/termos" } };

export default function Termos() {
  return (
    <article className="grid-ed pb-24 pt-[calc(var(--header-h)+56px)]">
      <div className="col-span-full space-y-6 font-serif text-lg leading-relaxed lg:col-span-7 lg:col-start-3">
        <p className="t-label font-sans text-mute">versão {POLICY_VERSIONS.terms} · rascunho para revisão jurídica</p>
        <h1 className="t-h1 font-sans">termos de uso.</h1>
        <p>A plataforma {BRAND.name} oferece gratuitamente uma identidade esportiva digital, uma área pessoal e um arquivo esportivo privado.</p>
        <p><strong>Natureza da credencial.</strong> {BRAND.credentialDisclaimer} Ela não substitui RG, CPF ou documento oficial, e não comprova participação em provas.</p>
        <p><strong>Conta.</strong> Uma identidade por pessoa (o CPF impede duplicidades). Você é responsável pelas informações que fornece. Contas com dados falsos podem ser suspensas.</p>
        <p><strong>Resultados.</strong> Resultados importados de fontes oficiais só são vinculados à sua identidade após validação. Nada é associado automaticamente por nome.</p>
        <p><strong>Membros fundadores.</strong> O selo é simbólico, atribuído às 10 mil primeiras identidades concluídas, e não dá vantagem em rankings, patrocínios ou benefícios.</p>
        <p><strong>Programa de apoio.</strong> Ainda em estruturação. Não há arrecadação nem promessa de patrocínio.</p>
        <p><strong>Arquivos.</strong> Não envie conteúdo de terceiros sem autorização nem arquivos ilegais. Podemos remover conteúdo que viole estes termos.</p>
      </div>
    </article>
  );
}
