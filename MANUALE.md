# Manuale di progetto e design system

Questo file raccoglie tutto ciò che serve per **portare via** Cutting Mat Wallpaper (un altro repository,
un altro account, un altro sviluppatore) e per **costruire una seconda web app coerente** con questa,
nell'aspetto e nel modo di usarla. È scritto per essere letto da una persona o dato come contesto a un'AI.

Indice

1. [Il prodotto in breve](#1-il-prodotto-in-breve)
2. [Regole che non si discutono](#2-regole-che-non-si-discutono)
3. [Architettura e stack](#3-architettura-e-stack)
4. [Esportare il progetto](#4-esportare-il-progetto)
5. [Design system: fondamenta](#5-design-system-fondamenta)
6. [Design system: componenti](#6-design-system-componenti)
7. [Movimento (animazioni kinetic)](#7-movimento-animazioni-kinetic)
8. [Principi UX](#8-principi-ux)
9. [Tono dei testi](#9-tono-dei-testi)
10. [Accessibilità](#10-accessibilità)
11. [Ricetta per una seconda app](#11-ricetta-per-una-seconda-app)

---

## 1. Il prodotto in breve

Web app gratuita e open source (MIT) che crea sfondi a "tappetino da taglio" alla risoluzione esatta dello schermo.

- **Percorso in 6 passi**, preceduto da una schermata d'ingresso:
  dispositivo → schermo → logo → colore → adesivi → download.
- **Anteprima sempre visibile** in alto, che si aggiorna a ogni scelta.
- Riconosce il dispositivo e lo schermo in uso e li propone già selezionati (badge "questo").
- Logo dell'utente (SVG, PNG, JPG) convertito in una forma a un colore, salvato solo nel browser.
- Adesivi facoltativi: fino a 5 foto → OpenAI crea un foglio di 9 adesivi → si ritagliano nel browser
  → si trascinano "a scatto" sui quadrati liberi della griglia.
- Link di condivisione con le impostazioni (mai logo e adesivi).
- PNG alla risoluzione esatta, linee nitide al pixel; su iPhone/iPad "Salva nelle Foto".
- Donazioni discrete in fondo all'ultima schermata (Bitcoin con copia dell'indirizzo, PayPal).

Produzione: Cloudflare Workers (`cutting-mat-wallpaper.<account>.workers.dev`), deploy automatico a ogni push su `main`.

---

## 2. Regole che non si discutono

Valgono per questo progetto e, dove ha senso, per ogni app sorella.

**Disegno del tappetino**
- Esattamente **due colori** (sfondo e secondario): niente opacità, ombre, gradienti. Unica eccezione: gli adesivi.
- Linee dritte con `fillRect` su coordinate **intere**; righe sottili 1 px, maggiori 4 px, cornice 6 px.
- Si disegna **direttamente** alla risoluzione finale, mai ridimensionando un'immagine.
- I tre 16:9 Windows (1920×1080, 2560×1440, 3840×2160) sono approvati: non devono cambiare.

**Privacy**
- I dati dell'utente restano nel suo browser (localStorage per le impostazioni, IndexedDB per i file).
- Unica eccezione dichiarata: le foto per gli adesivi vanno a OpenAI, solo quando l'utente le invia, e la UI lo dice.
- Font **self-hosted** (`@fontsource`), mai da CDN. Nessun tracker, nessun analytics.

**Costi**
- Tutto deve stare nei piani gratuiti di GitHub e Cloudflare. L'unico costo è OpenAI, limitato da tetti giornalieri
  (3 fogli per visitatore, 20 per tutto il sito) e dal tetto di spesa sull'account OpenAI.

**Compatibilità**
- Mai rompere i salvataggi: ogni nuovo campo delle impostazioni ha un default; i campi sconosciuti si scartano.

**Segreti**
- Nessuna chiave nel codice o in chat. Si impostano con `npx wrangler secret put NOME`.
  In locale stanno in `.dev.vars` (ignorato da git).

**Lavoro**
- Codice, nomi e commenti in inglese; interfaccia e documentazione in italiano.
- Un push su `main` è un deploy in produzione: si fa solo dopo un sì esplicito.
- Le modifiche al disegno si verificano misurando i pixel del PNG vero (test visivi), non a occhio.

---

## 3. Architettura e stack

```
packages/core/   TypeScript puro, senza interfaccia: layout, livelli di disegno, colori, impostazioni,
                 dispositivi, link di condivisione, posti e ritaglio degli adesivi. Test: Vitest.
apps/web/        Svelte 5 (runes) + Vite. Rendering in un Web Worker con OffscreenCanvas.
                 Test visivi: Playwright scarica i PNG veri e ne misura i pixel.
apps/api/        Cloudflare Worker: solo POST /api/stickers (OpenAI + quote in un Durable Object).
wrangler.jsonc   un solo Worker: file statici di apps/web/dist + il Worker per /api/stickers.
```

Concetti chiave:

| Pezzo | Dove | Idea |
|---|---|---|
| Solver | `core/layout.ts` | da larghezza × altezza: cella (intero pari), colonne e righe dispari, margini interi, posizione dei riquadri |
| Livelli | `core/layer.ts` | tutto ciò che si vede è un `Layer`; una funzione nuova è un livello nuovo |
| Zone | `core/zones.ts` | aree riservate: griglia e angoli ci girano intorno |
| Impostazioni | `core/settings.ts` | JSON nel browser; `loadSettings` scarta campi sconosciuti o sbagliati |
| Schermi | `core/devices.ts`, `core/screens.ts` | modelli, risoluzioni e spazio libero per barre, dock, notch |
| Condivisione | `core/share.ts` | solo le impostazioni diverse dal default, dopo `#s=` |
| Adesivi | `core/stickers.ts`, `core/sheet.ts` | quadrati 5×5 sulle linee maggiori; ritaglio del foglio per isole di pixel |
| Rendering | `web/renderer.ts`, `web/render.worker.ts` | worker se possibile, altrimenti pagina; sempre a misura finale |
| Stato | `web/wizard.svelte.ts`, `web/sticker-state.svelte.ts` | stato globale con `$state`; file in IndexedDB (`web/idb.ts`) |

Comandi:

```
npm install
npm run dev          # http://localhost:5173
npm test             # core + server (Vitest)
npm run check        # tipi (svelte-check + tsc)
npm run build        # apps/web/dist
npm run test:visual  # Playwright sui PNG veri (in locale usa Microsoft Edge)
npx wrangler dev     # sito + Worker in locale (serve .dev.vars con una chiave finta o vera)
npx wrangler tail cutting-mat-wallpaper   # log di produzione
```

Requisiti: Node.js 24+. Dipendenze di runtime solo con licenze compatibili con MIT.

---

## 4. Esportare il progetto

Checklist per spostarlo su un altro account o repository.

1. **Codice**: `git clone` (o "Use this template"); tutto è nel repository, niente file esterni.
   Tenere `LICENSE` (MIT) e citare l'origine se il progetto viene rinominato.
2. **GitHub**: nuovo repository, `git remote set-url origin …`, push di `main`.
   La CI (`.github/workflows/ci.yml`) parte da sola a ogni push e pull request: test, tipi, build e test visivi
   con Chromium; se falliscono, il report di Playwright resta scaricabile per 7 giorni.
3. **Cloudflare**
   - Account gratuito → Workers & Pages → collegare il repository (Workers Builds) con
     comando di build `npm run build` e deploy `npx wrangler deploy`.
   - Cambiare `name` in `wrangler.jsonc` se serve un altro indirizzo.
   - Il Durable Object `StickerQuota` si crea da solo alla prima pubblicazione (migrazione `v1`).
4. **Segreti** (mai nel codice):
   ```
   npx wrangler secret put OPENAI_API_KEY
   npx wrangler secret put TURNSTILE_SECRET   # facoltativo, anti-bot
   ```
   Senza `OPENAI_API_KEY` il sito funziona e la schermata adesivi risponde che non sono attivi.
5. **OpenAI**: chiave di progetto con credito e **tetto di spesa** impostato. Modello e qualità in `vars`
   (`OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY`); tetti giornalieri `DAILY_LIMIT_PER_VISITOR`, `DAILY_LIMIT_TOTAL`
   (`0` = nessun tetto). Costo misurato: circa 0,02–0,03 $ per foglio a qualità media.
6. **Dati personali da cambiare**: indirizzo BTC e link PayPal in `apps/web/src/steps/Done.svelte`
   (`BTC_ADDRESS`, `PAYPAL`); nome e icone in `apps/web/public/` e `index.html`.
7. **Verifica**: `npm test`, `npm run check`, `npm run build`, `npm run test:visual`, poi una generazione di adesivi
   vera dal sito pubblicato.

---

## 5. Design system: fondamenta

Stile: **cornice editoriale in bianco e nero con blocchi pastello** (ispirazione: interfacce tipo Figma e WeTransfer).
L'interfaccia è neutra perché il protagonista è il contenuto colorato (qui il tappetino).
Il design system vale solo per l'interfaccia, mai per il prodotto disegnato.

### 5.1 Token (CSS pronto da copiare)

```css
:root {
  color-scheme: light;
  /* base */
  --ink: #000000;          /* testo, pulsanti principali, stato "scelto" */
  --canvas: #ffffff;       /* card, campi */
  --hairline: #e6e6e6;     /* bordi, tracce, tratteggi */
  --hairline-soft: #f1f1f1;
  --surface-soft: #f7f7f5; /* sfondo pagina, tasselli, pulsanti secondari */
  /* blocchi pastello: uno per significato, mai decorativi */
  --block-lime: #dceeb1;   /* badge "questo", conferma positiva */
  --block-lilac: #c5b0f4;  /* domanda da confermare (riquadro cliccabile) */
  --block-cream: #f4ecd6;  /* avvisi e messaggi */
  --block-mint: #c8e6cd;   /* informazione buona (contrasto ok) */
  --block-coral: #f3c9b6;  /* attenzione (contrasto basso, zona di rilascio) */
  /* testo secondario e successo */
  --muted: #6b6b67;        /* note, contatori, icone discrete */
  --success: #2e9e5b;      /* toast di conferma, testo bianco */
  /* caratteri */
  --sans: 'Inter Variable', 'SF Pro Display', system-ui, helvetica, sans-serif;
  --mono: 'JetBrains Mono', 'SF Mono', menlo, monospace;
  font-family: var(--sans);
  font-feature-settings: 'kern';
}
body { margin: 0; background: var(--surface-soft); color: var(--ink); min-height: 100vh; }
```

(`--muted` e `--success` nel codice attuale sono scritti come valori diretti: in una nuova app conviene usarli come token.)

### 5.2 Tipografia

Font: **Inter Variable** per tutta l'interfaccia (pesi intermedi grazie al variabile),
**JetBrains Mono** per numeri tecnici e badge. Tutto self-hosted con `@fontsource`.

| Uso | Dimensione | Peso | Note |
|---|---|---|---|
| Titolo di schermata (`h1`) | 28 px (24 px sotto 480 px) | 540 | interlinea 1.2, spaziatura −0.4 px; spesso è una domanda |
| Parola "kinetic" finale | 56 px | 340 | spaziatura −1.5 px, lettere animate |
| Valore in evidenza | 24 px | 540 | spaziatura −0.26 px (es. "3456 × 2234") |
| Pulsante "avanti" | 18 px | 540 | |
| Testo, pulsanti, scelte | 16 px | 480 | |
| Testo descrittivo | 16 px | 330 | interlinea 1.45 |
| Etichette dei campi, avvisi | 15 px | 480 / 330 | |
| Note e contatori | 13–14 px | 330 | colore `--muted` |
| Badge e misure tecniche | 11–14 px mono | 400 | maiuscolo, spaziatura 0.6 px |

Regole: pesi leggeri (330) per leggere, medi (480) per toccare, forti (540) per titoli e azioni.
Mai grassetto 700. Numeri con `font-variant-numeric: tabular-nums` quando cambiano.

### 5.3 Forme, spazi, ombre

- **Raggi**: pillola `50px`/`9999px` per pulsanti, chip, segmenti, badge, toast; `24px` card e finestre;
  `16px` tasselli, riquadri di caricamento, blocchi colorati; `12–14px` campi, miniature, avvisi; `10px` anteprima.
- **Spazi**: griglia di 4 px. Valori ricorrenti: 4, 6, 8, 10, 12, 16, 20, 24, 28.
  Dentro la card `gap: 16px`; padding card `clamp(20px, 5vw, 28px)`.
- **Larghezze**: card `min(100%, 460px)`; contenuto largo (intestazione, anteprima) fino a `880px`.
- **Ombre**: una sola, leggerissima, per ciò che "sta sopra": `0 4px 16px rgba(0,0,0,.06)` (card, anteprima).
  Finestre modali: `0 20px 60px rgba(0,0,0,.2)` con fondo `rgba(0,0,0,.35)`.
- **Altezze minime dei tocchi**: 44 px (pulsante indietro), 52 px (pulsanti), 60 px (pulsante avanti).

### 5.4 Icone

Icone a linea disegnate nel codice (`Icon.svelte`), niente font di icone né file esterni:
`viewBox="0 0 48 48"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="2.2"`, estremi e giunti arrotondati,
dimensioni 14–30 px, `aria-hidden="true"`. Prendono il colore del testo.

---

## 6. Design system: componenti

Struttura di ogni schermata del percorso:

```
header:   [ ← ]  [ ▬ ▬ ▬ ▬ ▭ ▭ ]  [   ]      indietro, avanzamento, spazio simmetrico
anteprima del risultato (sempre visibile, si aggiorna dal vivo)
card bianca (max 460 px):
  h1 = la domanda
  testo breve (facoltativo)
  il controllo principale (tasselli, scelte, caricamento…)
  scelte secondarie
  [        Continua        ]                    sempre lo stesso pulsante, sempre in fondo
  link testuali (Salta, Modifica…)
```

### Pulsanti

```css
button { font: inherit; font-size: 16px; font-weight: 480; line-height: 1.4; border-radius: 50px; border: none; cursor: pointer; color: inherit; }
button:active:not(:disabled) { transform: scale(0.98); }
button:disabled { opacity: .4; cursor: not-allowed; }
/* avanti: identico in ogni schermata, largo quanto la card */
.next { display: block; width: 100%; min-height: 60px; padding: 16px 24px; background: var(--ink); color: var(--canvas);
  font-size: 18px; font-weight: 540; letter-spacing: -0.1px; transition: transform .2s cubic-bezier(.2,.8,.2,1); }
.next:hover { transform: translateY(-1px); }
.primary { background: var(--ink); color: var(--canvas); padding: 14px 22px; min-height: 52px; font-size: 17px; }
.ghost { background: var(--surface-soft); padding: 14px 22px; min-height: 52px; }
.text { background: none; padding: 6px 0; font-size: 15px; text-decoration: underline; text-underline-offset: 3px; }
```

- **Uno solo** `.next` o `.primary` nero per schermata: è l'azione che fa avanzare.
- Le alternative sono `.ghost` (grigio chiaro) o `.text` (link sottolineato). "Salta" è sempre un `.text`.
- Il pulsante d'ingresso "Crea" ha la stessa larghezza di "Continua": ogni pulsante avanti è lo stesso pulsante.
- **Indietro**: cerchio da 44 px su `--surface-soft`, icona freccia; al passaggio scivola di 2 px a sinistra.

### Tasselli di scelta (es. dispositivi)

Griglia 2 colonne, `gap: 12px`, righe minime 140 px. Tassello `--surface-soft`, raggio 16, icona grande + nome
(18 px / 480). Al passaggio sale di 3 px; scelto: fondo nero, testo bianco. Entrano a cascata (60 ms l'uno).
Una scelta che apre sotto-scelte **trasforma la griglia** (due celle alte al posto di quattro) invece di aprire menu.

### Chip e segmenti

- **Chip** (scelte rapide, es. risoluzioni): pillola `padding 10px 16px`, `--surface-soft`; scelta = nera.
- **Segmento** (2–3 opzioni esclusive): contenitore pillola `--surface-soft` con padding 4 px; l'opzione attiva è
  una pillola nera. Input radio nascosto ma raggiungibile da tastiera (`:has(input:focus-visible)` disegna il contorno).

### Badge "questo"

Pillola mono maiuscola 11 px, fondo `--block-lime`, in alto a destra del tassello o accanto alla chip:
indica ciò che l'app ha **riconosciuto** (il tuo dispositivo, il tuo schermo).

### Riquadro-domanda (lilla)

Un blocco `--block-lilac` raggio 16 che mostra un valore grande (24/540) e una domanda sottolineata
("Sono corrette?"). **Tutto il riquadro è un pulsante** e porta direttamente a correggere il valore.
Regola: se si fa una domanda, la risposta deve essere a un tocco.

### Campi

Bianchi, bordo `--hairline` 1 px, raggio 12, `padding 13px 14px`, 16 px / 330 (16 px evita lo zoom su iPhone).
Etichetta sopra (15/480, `gap 6px`). Select con freccia disegnata in SVG inline. Colore: quadrato 52 px raggio 12.

### Avvisi e blocchi informativi

- **Avviso** `.notice`: `--block-cream`, raggio 12, 15/330, `padding 12px 14px`. Per errori e spiegazioni.
- **Blocco stato** (es. contrasto): pillola larga raggio 16, `--block-mint` se va bene, `--block-coral` se no.

### Zona di caricamento (stile WeTransfer)

Grande area `--surface-soft`, bordo tratteggiato 2 px `--hairline`, raggio 16, cerchio nero da 56 px con "+",
testo 18/480 e formati in 14/330. Al passaggio o trascinandoci un file il bordo diventa nero e l'area cresce dell'1%.
Dopo il caricamento: miniature quadrate (raggio 14) con una piccola × bianca rotonda, più un tassello tratteggiato "+".

### Attesa con progresso

Cerchio da 148 px: traccia `--hairline`, riempimento nero con estremi arrotondati, percentuale al centro 40/540
con "%" piccolo. Se il tempo reale non è noto, l'avanzamento è `1 − e^(−t/11)` fermo al 97%: rallenta ma non mente
sul finire. Sotto: titolo, una frase che cambia ogni 6 s (entra dal basso) e la durata attesa ("circa 20 secondi").

### Vassoio e trascinamento

Vassoio `--surface-soft` raggio 16 con griglia `auto-fill, minmax(62px, 1fr)`. Gli elementi si prendono con
Pointer Events (mouse e dito), soglia 6 px per distinguere tocco da trascinamento; una copia segue il dito con
ombra e leggera rotazione. I bersagli si illuminano solo durante il trascinamento; quello sotto il dito cresce del 12%;
un rilascio entro 28 px dal bersaglio vale comunque. Rilascio riuscito = rimbalzo "attaccato"; fallito = la copia torna indietro.
Il tocco senza movimento apre la vista grande.

### Finestra (vista grande)

`<dialog>` nativo (`showModal`): raggio 24, padding 20, larghezza `min(92vw, 420px)`, entra con uno zoom elastico.
Si chiude con Esc, con la × o toccando fuori. Contiene un'immagine grande e al massimo un'azione principale.

### Toast di conferma

Pillola fissa in basso al centro, `--success` con testo bianco 16/540 e icona, appesa al `body`
(così nessuna trasformazione dei genitori la sposta). Sale con una molla, le parole entrano una dopo l'altra,
sparisce da sola dopo 2,6 s. `role="status"`.

### Barra di avanzamento

Tante tacche quanti sono i passi (`repeat(var(--n), 1fr)`), alte 4 px, `gap 6px`, fondo `--hairline`;
le tacche fatte si riempiono di nero da sinistra in 0,5 s.

### Azioni discrete

Pulsanti rotondi da 40 px, trasparenti con bordo `--hairline` e icona `--muted`; al passaggio diventano neri
su `--surface-soft`. Per ciò che non deve distrarre (donazioni, extra).

---

## 7. Movimento (animazioni kinetic)

Il movimento **spiega**, non decora: si anima ciò che aiuta a capire cosa è successo o cosa si può fare.

### Curve e durate

| Nome | Curva | Uso |
|---|---|---|
| morbida | `cubic-bezier(0.2, 0.8, 0.2, 1)` | entrate, passaggi del mouse, avanzamento |
| molla | `cubic-bezier(0.2, 0.9, 0.25, 1.2)` | lettere e parole che saltano su |
| rimbalzo | `cubic-bezier(0.3, 1.4, 0.5, 1)` / `(0.3, 1.5, 0.5, 1)` | oggetti che si "attaccano", che spuntano |

| Durata | Uso |
|---|---|
| 0,2 s | hover, colori, piccoli spostamenti |
| 0,25–0,3 s | rilascio di un oggetto trascinato |
| 0,35–0,55 s | entrata di card ed elementi |
| 0,7–0,9 s | momenti di arrivo (parola finale, anteprima che "atterra") |
| 40–90 ms | sfasamento tra elementi in cascata |

### Repertorio

- **Card che entra**: da 16 px sotto e trasparente, 0,45 s morbida. Ogni cambio di schermata.
- **Cascata**: tasselli, miniature e azioni entrano uno dopo l'altro (`calc(var(--i) * 60ms)`).
- **Testo kinetic**: ogni lettera sale da sotto la linea di base con una leggera rotazione (45 ms l'una),
  poi un cerchio lime con la spunta ruota in posizione e la spunta si disegna (`stroke-dashoffset`).
- **Atterraggio**: l'anteprima finale scende, rimbalza appena e una linea chiara la attraversa una volta.
- **Spunta/peel**: un oggetto nuovo entra da `scale(.3) rotate(-25deg)`; il primo "dondola" due volte per dire "prendimi".
- **Suggerimento**: i bersagli pulsano due volte all'arrivo, poi spariscono.
- **Attaccato**: il bersaglio fa `1.25 → 0.94 → 1` in 0,5 s.
- **Ingresso**: tre oggetti fluttuano lentamente (6 s) con un alone del proprio colore che respira.

### Regole

- Solo `transform` e `opacity` (più `clip-path` per le crescite): niente animazioni di dimensioni o layout.
- Sempre `@media (prefers-reduced-motion: reduce)` che spegne le animazioni e lascia lo stato finale visibile.
- Nessuna animazione infinita dentro i contenuti di lavoro; quelle infinite solo nella schermata d'ingresso.

---

## 8. Principi UX

1. **Una domanda per schermata.** Il titolo è la domanda ("Per quale dispositivo?", "Vuoi aggiungere adesivi?").
2. **Il risultato sempre davanti.** L'anteprima vera (non un'illustrazione) resta in alto e cambia dal vivo.
3. **Indovina, poi chiedi conferma.** L'app riconosce dispositivo e schermo, li preseleziona e lo dice con "questo".
   Ogni domanda di conferma porta a un tocco dalla correzione.
4. **Il percorso è lineare e si può saltare.** Barra con i passi, indietro sempre a sinistra, "Salta" per i passi
   facoltativi; tornare indietro non perde nulla.
5. **Lo stesso pulsante per andare avanti**, nello stesso posto, in ogni schermata.
6. **Scelte che si trasformano invece di menu.** Una scelta che ne apre altre cambia la griglia sul posto.
7. **Caricare come su WeTransfer.** Grande zona con "+", trascina o tocca, miniature subito, un pulsante per partire,
   attesa con cerchio e percentuale, durata dichiarata.
8. **Posizioni predisposte, non libere.** Dove l'utente sistema oggetti, i posti sono pochi, evidenti e a scatto;
   un'alternativa senza trascinamento (pulsante "Attacca") c'è sempre.
9. **Niente si perde.** Tutto si salva da solo nel browser; un errore non cancella ciò che c'era.
10. **Privacy dichiarata dove serve.** Una riga piccola nel punto in cui un dato esce dal browser, non un muro di testo.
11. **La fine è un momento.** Ultima schermata con parola animata, download in primo piano, condivisione accanto,
    donazioni discrete in fondo.
12. **Mobile prima.** Tocchi grandi, campi a 16 px, "Salva nelle Foto" su iPhone/iPad, aggancio tollerante per il dito.

---

## 9. Tono dei testi

- Italiano parlato, seconda persona singolare, frasi brevi. L'app parla in prima persona quando lavora:
  "Lo preparo…", "Creo i tuoi adesivi", "Non riesco ad aprire…".
- Titoli come domande o come possesso: "Il tuo logo", "Il colore", "I tuoi adesivi".
- Pulsanti con verbi semplici: "Continua", "Crea", "Salta", "Scarica PNG", "Copia link", "Va bene", "Stacca".
- Errori: cosa è successo + cosa fare, senza codici. "Connessione non riuscita: controlla la rete e riprova."
- Conferme brevi e concrete: "Link copiato", "Indirizzo BTC copiato correttamente".
- Niente punti esclamativi, niente gergo tecnico se non serve (le misure sì: "3456 × 2234", con il segno ×).
- Puntini di sospensione veri (…) e apostrofi tipografici (’).

---

## 10. Accessibilità

- `lang="it"` sulla pagina; ogni pulsante solo-icona ha `aria-label`; icone `aria-hidden`.
- Contorno di focus visibile: `:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }`.
- Radio e checkbox veri dentro chip e segmenti: si usano da tastiera.
- Barra di avanzamento con `role="progressbar"` e `aria-valuenow`; attese e conferme con `role="status"`.
- Contrasto: testo nero su bianco o su pastelli chiari; testo bianco solo su nero o sul verde `--success`.
- `prefers-reduced-motion` rispettato ovunque.
- Le finestre usano `<dialog>` nativo (focus intrappolato, Esc per chiudere).

---

## 11. Ricetta per una seconda app

Per partire con la stessa faccia e lo stesso modo di usarla:

1. **Stack**: Svelte 5 + Vite + TypeScript; logica pura in un pacchetto `core` testato con Vitest;
   se serve un server, un Cloudflare Worker con file statici (piano gratuito).
2. **Font**: `npm i @fontsource-variable/inter @fontsource/jetbrains-mono`, importati in `main.ts`.
3. **Stile**: copia i token della [sezione 5.1](#51-token-css-pronto-da-copiare) e le classi della
   [sezione 6](#6-design-system-componenti) in `app.css` (pulsanti, campi, segmenti, avvisi).
4. **Guscio**: intestazione con indietro + barra a tacche, anteprima del risultato, card da 460 px con un `{#key step}`
   che fa rientrare la card a ogni passo; stato globale in un modulo `.svelte.ts` con `$state`.
5. **Schermate**: una domanda per schermata; riconosci e preseleziona; un solo pulsante nero "Continua";
   "Salta" come link per ciò che è facoltativo.
6. **Movimento**: usa solo le tre curve e le durate della [sezione 7](#7-movimento-animazioni-kinetic);
   aggiungi sempre il blocco `prefers-reduced-motion`.
7. **Icone**: componente `Icon.svelte` con SVG a linea 48×48, tratto 2.2.
8. **Dati**: impostazioni in localStorage con default per ogni campo; file in IndexedDB; niente server per ciò che
   può restare nel browser.
9. **Colori del prodotto**: l'interfaccia resta in bianco, nero e pastelli; il colore forte appartiene solo
   al contenuto che l'app produce.
10. **Prima di pubblicare**: test, controllo dei tipi, build, prova su un telefono vero; push solo con un sì esplicito.
