# Cutting Mat Wallpaper

Web app gratuita e open source per creare sfondi desktop a tappetino da taglio.

- Colori con controllo del contrasto, testi, unità in cm o pollici
- Percorso guidato in 6 passi: dispositivo (Mac, Windows, iPad, iPhone, Android), schermo, logo, colore, adesivi, download
- Riconosce lo schermo che stai usando e propone modello e risoluzione; lascia libere barre, dock e orologio
- Il tuo logo (SVG, PNG o JPG), convertito e salvato solo nel tuo browser
- Adesivi facoltativi: carichi fino a 5 foto, un'AI (OpenAI) ne fa un foglio di 9 adesivi buffi
  che trascini sui posti del tappetino; restano nel tuo browser
- Link di condivisione con tutte le impostazioni (logo e adesivi esclusi)
- PNG alla risoluzione esatta del tuo schermo, linee nitide al pixel

## Sviluppo

```
npm install
npm run dev          # avvia l'app in locale
npm test             # test del core e del server
npm run check        # controllo dei tipi
npm run build        # build di produzione in apps/web/dist
npm run test:visual  # test visivi sui PNG scaricati
```

## Struttura

- `packages/core`: logica pura (layout, colori, livelli di disegno su canvas)
- `apps/web`: interfaccia (Svelte + Vite)
- `apps/api`: Cloudflare Worker per generare gli adesivi

Vuoi contribuire? Leggi [CONTRIBUTING.md](CONTRIBUTING.md).
Per esportare il progetto o costruire un’app sorella con lo stesso design: [MANUALE.md](MANUALE.md).

Licenza MIT.
