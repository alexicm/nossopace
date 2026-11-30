/**
 * Linguagem de movimento:
 *  race   — curva proprietária: arrancada contida e chegada longa (transições editoriais 500–900 ms)
 *  sprint — saída explosiva (revelações curtas, números)
 *  stride — passada regular (componentes 250–500 ms)
 * Microinterações (120–250 ms) usam "power2.out".
 */
export const EASE = { race: "race", sprint: "sprint", stride: "stride", micro: "power2.out", scrub: "none" } as const;
export const DUR = { micro: 0.18, component: 0.4, editorial: 0.8, hero: 1.1 } as const;
