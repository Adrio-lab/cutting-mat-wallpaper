# Contribuire

Grazie dell'interesse! Questa guida spiega come è fatto il progetto e quali regole lo tengono in piedi.
Il codice, i nomi e i commenti sono in inglese; issue e pull request possono essere in italiano o in inglese.

## Preparare l'ambiente

Serve Node.js 24 o più recente.

```
npm install
npm run dev          # app in locale su http://localhost:5173
npm test             # test del core e del server (Vitest)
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
apps/api/        Cloudflare Worker: solo POST /api/stickers (generazione degli adesivi con OpenAI)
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
- **Adesivi** (`stickers.ts`): si attaccano "a scatto" sui quadrati di 5×5 caselle sulle linee maggiori, fuori dai riquadri,
  che non si sovrappongono mai; "Attacca" sceglie prima 6 posti sparsi (4 in verticale). Gli adesivi sono l'unica eccezione alla regola dei due colori.
  Adesivi e posti occupati restano nel browser (IndexedDB), mai nelle impostazioni né nel link di condivisione.
- **Server** (`apps/api`): il sito è fatto di file statici; il Worker risponde solo a `/api/stickers`.
  Aggiunge la chiave segreta, chiede a OpenAI un foglio di adesivi dalle immagini dell'utente e restituisce
  la risposta così com'è. Un Durable Object conta le generazioni del giorno (per visitatore, con l'indirizzo
  ridotto a un hash, e per tutto il sito).
- **Rendering** (`apps/web/src/renderer.ts`): disegna in un Web Worker con `OffscreenCanvas` quando il browser
  lo permette, altrimenti sulla pagina. Il risultato è sempre alla risoluzione finale.

## Regole del disegno

Il tappetino è disegnato con cura al pixel. Una pull request che le rompe non può entrare:

- esattamente **due colori**: sfondo e secondario. Niente opacità, ombre, gradienti. Unica eccezione: gli adesivi;
- le linee dritte sono `fillRect` su coordinate **intere**, mai `stroke` o mezzi pixel;
- si disegna **direttamente** alla risoluzione richiesta, mai ridimensionando un'immagine;
- righe sottili da 1 px, linee maggiori da 4 px, cornice da 6 px. I test visivi lo controllano;
- gli adesivi stanno solo nei loro posti: un test visivo confronta il PNG con e senza adesivi e il resto
  del tappetino deve restare identico pixel per pixel;
- i tre formati 16:9 con il profilo Windows (1920×1080, 2560×1440, 3840×2160) sono approvati: non devono cambiare.

## Privacy e costi

- Logo e testi dell'utente restano nel suo browser: niente server, niente servizi esterni.
  Unica eccezione: le immagini caricate per gli adesivi, che vanno a OpenAI solo quando l'utente le invia.
- Font self-hosted (`@fontsource`), mai da CDN.
- Il progetto deve restare nei piani gratuiti di GitHub e Cloudflare. L'unico costo è OpenAI per gli adesivi,
  limitato dai tetti giornalieri in `wrangler.jsonc` e dal tetto di spesa sull'account OpenAI.
- Le dipendenze devono avere una licenza compatibile con MIT (per esempio niente GPL nel codice dell'app).

## Attivare gli adesivi

Le chiavi non vanno mai nel codice: si danno a Cloudflare come segreti.

```
npx wrangler secret put OPENAI_API_KEY
npx wrangler secret put TURNSTILE_SECRET   # facoltativo: verifica anti-bot Cloudflare Turnstile
```

Senza `OPENAI_API_KEY` il server risponde che gli adesivi non sono attivi. Modello, qualità e tetti giornalieri
(3 fogli per visitatore, 20 per tutto il sito) si cambiano in `vars` dentro `wrangler.jsonc`.

## Prima di aprire una pull request

1. `npm test`, `npm run check`, `npm run build` e `npm run test:visual` passano.
2. Se cambi il disegno, allega un PNG a 2560×1440 prima e dopo.
3. Una pull request, un argomento.
