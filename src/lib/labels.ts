// ─── Rótulos HTML por cima do mapa ───────────────────────────────────
// O mapa 2D grava aqui, a cada quadro, onde cada rótulo deve ficar na tela
// (nome e vida dos tokens, nome dos portais, distância da régua).
// Uma camada HTML única (ui/LabelsLayer) lê e posiciona.

export const screen2D = new Map<string, { x: number; y: number }>()
