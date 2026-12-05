# Cutting Mat Wallpaper

Web app gratuita e open source per creare sfondi desktop a tappetino da taglio.

## Sviluppo

```
npm install
npm run dev      # avvia l'app in locale
npm test         # test del motore di layout
npm run build    # build di produzione in apps/web/dist
```

## Struttura

- `packages/core`: logica pura (layout, colori, livelli di disegno su canvas)
- `apps/web`: interfaccia (Svelte + Vite)

Licenza MIT.
