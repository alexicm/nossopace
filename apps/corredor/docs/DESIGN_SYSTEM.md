# Design system

## Cores (src/styles/globals.css · @theme)
| Token | Hex | Uso |
|---|---|---|
| black / graphite | #000 / #1D1D1D | base escura, carteirinha |
| white / paper / offwhite | #FFF / #F4EEE2 / #EFE8DA | base clara, papel |
| acid | #B8F705 | ação, progresso, conquistas (nunca texto pequeno sobre branco) |
| pink | #FF025A | etiquetas, destaques (texto preto sobre pink) |
| cobalt / cobalt-deep | #1D3FD8 / #142A8F | céu dos cartazes, seções Brasil |
| sun | #FFC629 | papel amarelo, fundadores |
| flag | #0A9A4A | mapa |
| kraft / kraft-deep | #CDB594 / #B89C76 | pasta do arquivo |

Contraste: textos sobre preto usam ≥ 60% de opacidade; axe (WCAG 2.2 AA) sem violações sérias nas páginas testadas.

## Tipografia
- Be Vietnam Pro (OFL, local) — títulos black itálico minúsculo (`.t-mega/.t-display/.t-h1/.t-h2`), UI e formulários regulares.
- Gambetta (Fontshare, ITF Free Font License — conferir termos antes do lançamento) — `.t-lead`, manifestos.
- Permanent Marker (Apache 2.0) — faixas de papel. Caveat (OFL) — campos manuscritos. Courier Prime (OFL) — ficha datilografada, carimbo.
Escala com `clamp()`; números tabulares `.t-num`.

## Grid e espaço
12/8/4 colunas (`.grid-ed`), margens e gutters fluidos (`--margin`, `--gutter`). Poucos arredondamentos; sombras só como "papel colado" (offset duro).

## Componentes
Header adaptativo, menu mobile imersivo, ButtonLink/Button (rolagem mascarada), Magnetic, TextReveal, RaceLine, AnimatedNumber,
Strip (fita), PaperSun, Calcadao, RunzStars, Postmark (carimbo), IdentityCard (frente/verso), CardViewer, PhotoCropper, ArchiveManager, Tag/Soon (o que é futuro).
Filtros SVG globais: `#paper-edge`, `#paper-torn`, `#ink` (PaperDefs). Utilitários: `.grain`, `.paper-cut`, `.stamp-frame`, `.serrated`.
