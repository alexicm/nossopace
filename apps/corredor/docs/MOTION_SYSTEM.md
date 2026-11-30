# Motion system

Motor: GSAP 3.15 (gratuito, inclui SplitText/DrawSVG/MorphSVG/Flip) + @gsap/react. Registro único em `src/lib/motion/gsap.ts`.
Curvas próprias (CustomEase): `race` (arrancada contida, chegada longa), `sprint` (saída explosiva), `stride` (passada regular).
Durações: micro 120–250 ms · componentes 250–500 ms · editoriais 500–900 ms · scroll = scrub.

Regras: `useGSAP` com `scope`; `contextSafe` em handlers; `gsap.matchMedia` separando desktop/mobile/reduced motion;
ScrollTrigger só no nível da timeline; `ScrollTrigger.refresh()` após fontes; só transform/opacity/clip-path;
**uma propriedade = um dono** (abertura anima o elemento interno, scroll anima o externo — bug real corrigido na hero).

## Storyboard
| Momento | Gatilho | Inicial → final | Plugins | Desktop | Mobile | Reduced motion |
|---|---|---|---|---|---|---|
| Hero · abertura | load | linha 0→100%; ilustração clip inset 100%→0; palavras de papel caem (y −120, rotação); fitas recortadas (clip); Race Line desenhada | timeline, DrawSVG | 2,4 s, não bloqueia CTA | igual | estático final |
| Hero · scroll | pin +220%, scrub .8 | movimento (parallax) → palavras se soltam → "todo corredor tem uma história." → carimbo bate na carteirinha | ScrollTrigger, labels | pin | sem pin, parallax leve | sem efeitos |
| Manifesto | scroll | palavras 16%→100% de opacidade; sublinhados `--mark` 0→1; selo entra girando | SplitText, ScrollTrigger | scrub | scrub | estático |
| Mapa-letreiro | scroll | mapa escala .86→1; "bra/sil" caem recortados | ScrollTrigger | scrub | scrub | estático |
| Identity Assembly | pin +160% | 7 peças soltas → posição na carteirinha (Flip.fit) → Race Line do cartão | Flip, DrawSVG | pin + tilt 3D | sem pin | peças ocultas, cartão pronto |
| Território | CEP | Race Line tracejada até a UF; pino; resultado | DrawSVG | — | — | instantâneo |
| Ranking | clique | distância escolhida cresce, outras reordenam | Flip | — | — | sem animação |
| Calendário | pin | faixa horizontal (containerAnimation) | ScrollTrigger | pin | rolagem nativa | rolagem nativa |
| Living Archive | scroll/clique | pasta desliza; crachá desce e balança na presilha; ficha "escrita à mão" (clip); pastas espalham | timeline, Flip | — | — | estático |
| Como funciona | pin | 4 etapas trocam; barra scaleX | ScrollTrigger | pin | lista | lista |
| Fundadores | scroll | contador conta até o valor real | tween | — | — | valor direto |
| Chegada | clique | cortina circular verde → /cadastro | timeline | — | — | navegação direta |
| Identity Issuance | emissão | fichas → carteirinha (Flip.fit) → número "cronometrado" → Race Line → QR → frase (SplitText) | Flip, SplitText, DrawSVG | 3,2 s, pulável | igual | resultado final |
