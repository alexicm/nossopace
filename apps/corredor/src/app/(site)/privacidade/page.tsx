import type { Metadata } from "next";
import { BRAND, POLICY_VERSIONS } from "@/config/brand";

export const metadata: Metadata = { title: "Privacidade", alternates: { canonical: "/privacidade" } };

export default function Privacidade() {
  return (
    <article className="grid-ed pb-24 pt-[calc(var(--header-h)+56px)]">
      <div className="col-span-full space-y-6 font-serif text-lg leading-relaxed lg:col-span-7 lg:col-start-3">
        <p className="t-label font-sans text-mute">versão {POLICY_VERSIONS.privacy} · rascunho para revisão jurídica</p>
        <h1 className="t-h1 font-sans">privacidade.</h1>
        <p>Tratamos dados pessoais conforme a LGPD (Lei 13.709/2018). Este texto descreve o funcionamento técnico real da plataforma e precisa ser validado por assessoria jurídica antes do lançamento.</p>
        <h2 className="font-sans text-2xl font-black italic">o que coletamos e por quê</h2>
        <ul className="list-disc pl-6">
          <li><strong>E-mail</strong>: acesso à conta (código de verificação) e comunicações operacionais.</li>
          <li><strong>Nome completo e nome esportivo</strong>: emissão da identidade esportiva.</li>
          <li><strong>CPF</strong>: só para impedir identidades duplicadas. Guardamos uma assinatura criptográfica (HMAC) e os dois últimos dígitos, nunca o número em texto.</li>
          <li><strong>Data de nascimento</strong>: confirmar maioridade e, no futuro, faixa etária esportiva. Nunca é pública.</li>
          <li><strong>Cidade, estado e região</strong>: território esportivo. Não guardamos endereço; do CEP, só os cinco primeiros dígitos.</li>
          <li><strong>Fotografia</strong> (opcional): carteirinha e, se você autorizar, perfil público. Sem reconhecimento facial.</li>
          <li><strong>Arquivos</strong> que você enviar: armazenados de forma privada, acessíveis só a você.</li>
        </ul>
        <h2 className="font-sans text-2xl font-black italic">o que é público</h2>
        <p>Por padrão, nada além da página de verificação do QR, que mostra nome esportivo, número de registro, data de emissão e, se você permitir, cidade e foto. O perfil público e a indexação em buscadores só existem se você ativar.</p>
        <h2 className="font-sans text-2xl font-black italic">seus direitos</h2>
        <p>Acesso, correção, portabilidade, oposição e exclusão. Use a área pessoal (Meu perfil › pedir exclusão) ou escreva para {BRAND.contact.privacy}.</p>
        <h2 className="font-sans text-2xl font-black italic">analytics</h2>
        <p>Medimos o uso com um identificador anônimo, sem enviar CPF, e-mail, telefone ou documentos a ferramentas de análise ou pixels de anúncios.</p>
        <h2 className="font-sans text-2xl font-black italic">menores de idade</h2>
        <p>Nesta fase, o cadastro é restrito a maiores de 18 anos.</p>
      </div>
    </article>
  );
}
