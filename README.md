# Cutting Mat Wallpaper

Web app gratuita e open source per creare sfondi desktop a tappetino da taglio.

- Colori con controllo del contrasto, testi, unità in cm o pollici
- Formati 16:9, 16:10, 21:9, 32:9, 3:2, iPad e misure personalizzate, con lo spazio per barre e dock di Windows, macOS e iPad
- Il tuo logo (SVG, PNG o JPG), convertito e salvato solo nel tuo browser
- Link di condivisione con tutte le impostazioni
- PNG alla risoluzione esatta del tuo schermo, linee nitide al pixel

## Sviluppo

```
npm install
npm run dev          # avvia l'app in locale
npm test             # test del core
npm run check        # controllo dei tipi
npm run build        # build di produzione in apps/web/dist
npm run test:visual  # test visivi sui PNG scaricati
```

## Struttura

- `packages/core`: logica pura (layout, colori, livelli di disegno su canvas)
- `apps/web`: interfaccia (Svelte + Vite)

Vuoi contribuire? Leggi [CONTRIBUTING.md](CONTRIBUTING.md).

Licenza MIT.
