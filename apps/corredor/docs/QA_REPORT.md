# Relatório de QA (29/11/2026)

## Automatizado (Playwright 1.64 + axe)
| Teste | Resultado |
|---|---|
| Jornada completa: e-mail+código, termos, CPF inválido recusado, CPF válido, CEP inválido, CEP real (Brasília), foto com recorte, perfil, emissão, PNG e PDF, verificação do QR, upload de PDF, arquivo disfarçado recusado, rotação do QR revoga o anterior | ✅ |
| CPF duplicado em outra conta | ✅ recusado |
| Menor de 18 anos | ✅ bloqueado |
| Acesso indevido (área pessoal, foto, documento, admin, carteirinha) | ✅ 401/404/redirect |
| Overflow horizontal 320/375/390/430/768/1024/1440/1920 | ✅ (corrigido: moldura do selo e campo de CEP em 320 px) |
| Hero legível e CTA visível sem esperar animação | ✅ |
| prefers-reduced-motion | ✅ conteúdo completo e estático |
| axe WCAG 2.2 AA (/, /cadastro, /entrar, /apoie, /privacidade) | ✅ sem violações sérias (corrigidos: contraste de textos 25–40% sobre preto, cinza sobre off-white, texto branco sobre pink, aria-label em div) |
| Mobile (Pixel 7) | ✅ testes aplicáveis |
| Reivindicação: busca de candidatos → "é meu" + peito → em análise → admin aprova → histórico validado, carimbos (21k, 1ª prova, fundador) e melhor marca com pace; "sub 2h" corretamente NÃO concedido para 2:03:17 | ✅ (dados reais da base) |
| Regras do passaporte (Vitest) | ✅ 5 testes |
| Rate limit de código por e-mail (5/h) | ✅ observado ao repetir testes |

## Visual (screenshots em data/qa/v2)
Corrigido após revisão: título da hero grande demais (CTA abaixo da dobra), faixa "milhões de histórias" presa em scaleX 0 (conflito de animações), letras do mapa desalinhadas, título do arquivo estourando a coluna, moldura de selo preenchendo a caixa, "os primeiros" invadindo o selo.

## Não verificado ainda
Safari iOS e Chrome Android em aparelho real; Lighthouse (performance) com build de produção; teclado virtual aberto em iOS; testes de carga.

## Passaporte e perfil (29/11, noite)
Corrigido: teste fotografava os carimbos durante a animação de "carimbada" (não era bug do produto). Filtro de tinta removido dos carimbos pequenos (mais nítidos).
Banco local: contas de teste apagadas com `npx tsx tests/cleanup-fixtures.mts --reset-rate-limits --purge` (só demonstração).

## Ranking nacional (/ranking e /ranking/provas/[slug]/[ano])
| Teste | Resultado |
|---|---|
| Filtros na URL (distância, sexo, faixa, UF, equipe, temporada, classe) e hash de saída idêntico ao recarregar | ✅ |
| Classe paralímpica em ranking separado | ✅ |
| Compare seu tempo (percentil e posição determinísticos, população declarada) | ✅ |
| Página da prova: modalidades F/M, filtro, número de peito NÃO exibido | ✅ |
| Sem rolagem lateral (320/390/1440) e axe sem violações sérias | ✅ (corrigidos: botões sem quebra de linha, `sr-only` absoluto escapando da tabela, contraste 15K/30K, estrutura de `<dl>`) |

## Programa de apoio (/apoie, /apoie/atletas/[slug], /minha-conta/apoio)
| Teste | Resultado |
|---|---|
| Ficha oculta não aparece; publicar exige foto de perfil; prévia ao vivo; Instagram validado | ✅ |
| Galeria: upload (conteúdo checado), lightbox com teclado; fotos 404 para visitantes quando a ficha é ocultada | ✅ |
| Diretório com filtros (nome/assessoria, UF, distância, necessidade) | ✅ |
| "Apoiar este atleta" → formulário com o atleta vinculado (sponsor_leads.athlete_id, só se a ficha for pública) | ✅ |
| Sem rolagem lateral 320/390/1440 e axe sem violações sérias | ✅ |
| Bug real corrigido: formulário de empresas falhava em silêncio sem "porte" selecionado | ✅ |
