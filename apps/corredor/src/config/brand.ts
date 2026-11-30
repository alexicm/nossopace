/**
 * Configuração CENTRAL da marca. O nome definitivo ainda está em definição:
 * troque aqui e todo o produto acompanha (textos, metadados, carteirinha, e-mails).
 * Identidade visual: RUNZ (pasta "ID VISUAL RUNZ", do próprio Alex).
 */
export const BRAND = {
  name: "Nosso Pace",
  wordmark: "nossopace.",
  poweredBy: "RUNZ",
  legalName: "Nosso Pace · powered by RUNZ",
  tagline: "o pace é seu. o movimento é nosso.",
  motto: ["o pace é seu.", "o movimento é nosso."],
  purpose: "Transformar o futuro da corrida brasileira.",
  hashtag: "#OMovimentoÉNosso",
  cta: "Crie sua identidade.",
  credentialName: "meu pace id",
  credentialDisclaimer: "Credencial esportiva privada. Não é documento civil oficial.",
  domain: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3800",
  logos: {
    light: "/brand/runz/logos/runz-preto.png", // para fundo claro
    dark: "/brand/runz/logos/runz-offwhite.png", // para fundo escuro
    color: "/brand/runz/logos/runz-colorido.png",
    clubDark: "/brand/runz/logos/runz-club-offwhite.png",
    icon: "/brand/runz/icons/icone-1.png",
  },
  mascot: { name: "MILES", poses: "/brand/runz/miles/miles-poses.png" },
  launch: "janeiro de 2027",
  founders: { campaign: "os primeiros 10 mil", cap: 10_000 },
  launchCampaign: "um país em movimento.",
  contact: { privacy: "privacidade@runz.club" },
} as const;

/** Disponibilidade de módulos (feature flags). "soon" = apresentado como futuro, nunca como real. */
export const FEATURES = {
  identity: "live",
  archive: "live",
  territory: "live",
  ranking: "preview", // dados reais em processamento; prévia ilustrativa identificada
  events: "soon",
  sponsorship: "soon", // só captação de interesse; sem arrecadação
  wallet: "soon", // Apple/Google Wallet
  resultClaims: "soon",
  publicProfiles: "live",
} as const satisfies Record<string, "live" | "preview" | "soon">;

export const POLICY_VERSIONS = { terms: "2026-11-29", privacy: "2026-11-29" } as const;

/**
 * Universo verbal (campanha "Nosso Pace"): o possessivo é a assinatura de cada produto.
 * Use SEMPRE estes nomes na interface.
 */
export const PRODUCTS = {
  identity: "Meu Pace ID",
  ranking: "Nosso Ranking",
  calendar: "Nosso Circuito",
  archive: "Minha História",
  profile: "Meu Corre",
  marks: "Minhas Marcas",
  passport: "Meu Percurso",
  achievements: "Minhas Conquistas",
  talents: "Nossos Talentos",
  benefits: "Nosso Apoio",
  award: "Além do Pace",
  numbers: "Brasil em Números",
} as const;

/** Campanhas dentro do movimento. */
export const CAMPAIGNS = {
  identity: "meu primeiro registro.",
  founders: "os primeiros 10 mil.",
  territory: "todo cep tem talento.",
  ranking: "seu tempo tem valor.",
  funding: "além da linha de chegada.",
  stories: "quem faz o brasil correr.",
  elite: "o próximo pódio é nosso.",
  calendar: "um país em movimento.",
} as const;
