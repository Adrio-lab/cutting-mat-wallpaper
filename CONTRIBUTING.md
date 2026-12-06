# Contribuire

Grazie dell'interesse! Questa guida spiega come è fatto il progetto e quali regole lo tengono in piedi.
Il codice, i nomi e i commenti sono in inglese; issue e pull request possono essere in italiano o in inglese.

## Preparare l'ambiente

Serve Node.js 24 o più recente.

```
npm install
npm run dev          # app in locale su http://localhost:5173
npm test             # test del core (Vitest)
npm run check        # controllo dei tipi (Svelte + TypeScript)
npm run build        # build di produzione in apps/web/dist
npm run test:visual  # test visivi (Playwright): scaricano i PNG veri e ne misurano i pixel
```

I test visivi usano Chromium in CI. In locale, su Windows usano Microsoft Edge già installato; altrove
installa il browser una volta con `npx -w apps/web playwright install chromium` e lancia i test con `CI=1`.

## Com'è fatto

```
packages/core/   logica pura, senza interfaccia: layout, livelli di disegno, colori, impostazioni
apps/web/        interfaccia Svelte 5 + Vite, rendering in un Web Worker, caricamento del logo
```

- **Solver** (`layout.ts`): da larghezza × altezza calcola cella, colonne, righe, margini e la posizione dei
  tre riquadri. La cella è un intero pari, colonne e righe sono dispari, i margini sono pixel interi.
- **Livelli** (`layer.ts`): tutto ciò che si vede è un `Layer`. Una funzione nuova è un livello nuovo:
  non si modificano i livelli esistenti per farla stare.
- **Zone** (`zones.ts`): un livello può dichiarare aree riservate; griglia e angoli ci girano intorno.
- **Impostazioni** (`settings.ts`): JSON salvato nel browser. Si **aggiungono** campi, sempre con un valore
  di default; `loadSettings` scarta i campi sconosciuti o di tipo sbagliato, così i vecchi salvataggi funzionano.
- **Formati e profili** (`screens.ts`): risoluzioni proposte e spazio lasciato libero per barre e dock.
- **Link di condivisione** (`share.ts`): le impostazioni diverse dal default, dopo `#s=`. Il logo non c'è mai.
- **Rendering** (`apps/web/src/renderer.ts`): disegna in un Web Worker con `OffscreenCanvas` quando il browser
  lo permette, altrimenti sulla pagina. Il risultato è sempre alla risoluzione finale.

## Regole del disegno

Il tappetino è disegnato con cura al pixel. Una pull request che le rompe non può entrare:

- esattamente **due colori**: sfondo e secondario. Niente opacità, ombre, gradienti;
- le linee dritte sono `fillRect` su coordinate **intere**, mai `stroke` o mezzi pixel;
- si disegna **direttamente** alla risoluzione richiesta, mai ridimensionando un'immagine;
- righe sottili da 1 px, linee maggiori da 4 px, cornice da 6 px. I test visivi lo controllano;
- i tre formati 16:9 con il profilo Windows (1920×1080, 2560×1440, 3840×2160) sono approvati: non devono cambiare.

## Privacy e costi

- Logo e testi dell'utente restano nel suo browser: niente server, niente servizi esterni.
- Font self-hosted (`@fontsource`), mai da CDN.
- Il progetto deve restare nei piani gratuiti di GitHub e Cloudflare.
- Le dipendenze devono avere una licenza compatibile con MIT (per esempio niente GPL nel codice dell'app).

## Prima di aprire una pull request

1. `npm test`, `npm run check`, `npm run build` e `npm run test:visual` passano.
2. Se cambi il disegno, allega un PNG a 2560×1440 prima e dopo.
3. Una pull request, un argomento.
