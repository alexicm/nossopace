export const metadata = { title: "Metodologia" };

const S = ({ t, children }: { t: string; children: React.ReactNode }) => (
  <section className="rounded-xl border border-line bg-panel p-5">
    <h2 className="font-medium">{t}</h2>
    <div className="text-sm text-mute mt-2 space-y-2 leading-relaxed">{children}</div>
  </section>
);

export default function Metodologia() {
  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-3xl font-semibold tracking-tight">Metodologia</h1>
      <p className="text-mute">Três produtos diferentes, que não se confundem:</p>
      <S t="1. Resultado oficial da prova">A classificação publicada pelo evento, exibida como a fonte publicou, com link e hash do registro original.</S>
      <S t="2. Ranking competitivo (versão 1, provisória)">
        <p>Só entram resultados <strong>elegíveis</strong>: concluinte, com tempo, sexo competitivo e classe esportiva conhecidos, e sem erro de integridade.</p>
        <p>Classes não se misturam: o ranking principal é OPEN (corrida a pé). Cadeirantes, handbike e classes paralímpicas terão rankings próprios. Categoria desconhecida bloqueia o resultado até revisão; nunca deduzimos classe pelo tempo.</p>
        <p>Base de tempo, em ordem: oficial (quando a fonte declara), bruto, líquido e, por último, tempo publicado sem base declarada (marcado como <span className="text-warn">pub</span>). A regra 3.11.4 da CBAt define o bruto como oficial para elite e primeiros colocados; quando a fonte não diz qual tempo publicou, mostramos isso.</p>
        <p>Desempate determinístico: tempo, data da prova (quem fez primeiro) e identificador do resultado. Empates exatos dividem a posição.</p>
        <p>Cada ranking é um <em>snapshot</em> versionado com data, versão da regra, provas e fontes usadas, exclusões e hash do conjunto de dados. Mudar a regra cria uma nova versão; a anterior continua reproduzível.</p>
      </S>
      <S t="3. Ranking de marcas pessoais">Disponível quando o Athlete ID estiver resolvido. Até lá, cada resultado conta como um competidor: não fundimos pessoas só pelo nome.</S>
      <S t="Percurso">Percurso certificado ainda não é exigido na versão 1; cada marca mostra o status do percurso (CERTIFIED, NOT_CERTIFIED, UNKNOWN, EXPIRED). Rankings oficiais exigirão certificação.</S>
      <S t="Cobertura">Mostramos quantas provas e resultados a base tem. Sem um denominador confiável do total nacional, não publicamos percentual de cobertura do Brasil.</S>
    </div>
  );
}
