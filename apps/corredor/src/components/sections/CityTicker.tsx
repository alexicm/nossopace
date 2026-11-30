/** Faixa contínua de capitais: o "pelotão passando". CSS puro (pausa com reduced motion). */
const CITIES = ["Porto Alegre", "Florianópolis", "Curitiba", "São Paulo", "Rio de Janeiro", "Belo Horizonte", "Vitória", "Brasília", "Goiânia", "Cuiabá", "Campo Grande", "Salvador", "Aracaju", "Maceió", "Recife", "João Pessoa", "Natal", "Fortaleza", "Teresina", "São Luís", "Belém", "Macapá", "Manaus", "Boa Vista", "Porto Velho", "Rio Branco", "Palmas"];
export function CityTicker() {
  const row = CITIES.map((c) => (
    <span key={c} className="flex shrink-0 items-center gap-6 pr-6"><span>{c.toLowerCase()}</span><span className="size-2 bg-acid" /></span>
  ));
  return (
    <div aria-hidden className="overflow-hidden border-y border-black bg-white py-4 text-2xl font-black italic tracking-tight lg:text-4xl">
      <div className="flex w-max animate-[ticker_60s_linear_infinite] motion-reduce:animate-none">{row}{row}</div>
      <style>{`@keyframes ticker{to{transform:translateX(-50%)}}`}</style>
    </div>
  );
}
