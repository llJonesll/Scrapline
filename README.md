# Scrapline

Jogo web 2D top-down de **Automação Industrial e Sobrevivência** rodando 100% no navegador com zero dependências de runtime (`TypeScript` + `Canvas 2D` + `Web Audio` + Pixel Art gerada com **SpriteForge**).

- **Jogar no GitHub Pages:** [https://lljonesll.github.io/Scrapline/](https://lljonesll.github.io/Scrapline/)
- **Catálogo Visual de Sprites & Entidades:** `?scene=figures`

## Como Rodar Localmente

```bash
npm ci
npm run dev      # Servidor de desenvolvimento Vite
npm test         # Suíte de testes determinísticos (Vitest)
npm run build    # Typecheck + bundle estático em dist/
npm run preview  # Servidor local sobre o build de produção
```

## Arquitetura Principal
- `data/*.json` — Definições orientadas a dados de itens, receitas, estruturas, tecnologias, inimigos e calibração.
- `src/core/` — Tipos canônicos, registro imutável de dados e PRNG determinístico (`mulberry32`).
- `src/game/` — Simulação fixa a 20 Hz (logística em 2 fases, rede elétrica, avatar top-down, inventário progressivo e defesa contra ondas).
- `src/render/` — Carregador assíncrono de sprites pixel art (`public/sprites/`) com fallback geométrico limpo, iluminação dia/noite e partículas zero-GC.
- `src/ui/` — HUD responsivo (`pt-BR` / `EN`) e acessibilidade completa.
- `src/audio/` — Sintetizador industrial/combate procedural em Web Audio API.
