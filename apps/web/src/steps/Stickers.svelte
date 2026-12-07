<script lang="ts">
  /**
   * Penultimate step: up to 5 photos → a sheet of stickers (made on our server with OpenAI) → drag them onto the mat.
   * Skippable. Three moments: pick the photos, wait, stick them on.
   */
  import { onDestroy } from 'svelte';
  import { app, go } from '../wizard.svelte';
  import Icon from '../Icon.svelte';
  import { MAX_IMAGES, type Sticker } from '../stickers';
  import { placesOf, stickers } from '../sticker-state.svelte';
  import { startDrag } from '../drag';

  let files = $state<{ file: File; url: string }[]>([]);
  /** "Nuove foto": back to picking while the old stickers wait */
  let fresh = $state(false);
  let dragging = $state(false);
  let input: HTMLInputElement;
  let dialog: HTMLDialogElement;
  let open = $state<Sticker | null>(null);

  const phase = $derived(stickers.making !== null ? 'making' : fresh || !stickers.list.length ? 'pick' : 'tray');
  const places = $derived(placesOf(app.settings));
  const used = $derived(stickers.onMat(places.all).length);

  // when the stickers arrive, the empty places on the mat show for a moment
  $effect(() => {
    if (phase !== 'tray') return;
    stickers.hint = true;
    const t = setTimeout(() => (stickers.hint = false), 2800);
    return () => {
      clearTimeout(t);
      stickers.hint = false;
    };
  });

  function add(list: FileList | undefined | null) {
    if (!list) return;
    stickers.error = '';
    for (const file of Array.from(list)) {
      if (!file.type.startsWith('image/')) continue;
      if (files.length >= MAX_IMAGES) {
        stickers.error = `Al massimo ${MAX_IMAGES} foto.`;
        break;
      }
      files.push({ file, url: URL.createObjectURL(file) });
    }
  }

  function drop(i: number) {
    URL.revokeObjectURL(files[i].url);
    files.splice(i, 1);
  }

  async function create() {
    fresh = false;
    await stickers.make(files.map((f) => f.file));
    if (stickers.error) fresh = true;
  }

  onDestroy(() => files.forEach((f) => URL.revokeObjectURL(f.url)));

  // ---- waiting: a ring that fills like an upload. The real time is unknown (~20 s), so it slows down near the end.
  let now = $state(performance.now());
  $effect(() => {
    if (phase !== 'making') return;
    let raf = 0;
    const tick = () => {
      now = performance.now();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });
  const elapsed = $derived(stickers.making === null ? 0 : (now - stickers.making) / 1000);
  const progress = $derived(Math.min(0.97, 1 - Math.exp(-elapsed / 11)));
  const STAGES = ['Invio le foto…', 'Disegno le facce buffe…', 'Aggiungo il bordo bianco…', 'Ritaglio gli adesivi…'];
  const stage = $derived(STAGES[Math.min(STAGES.length - 1, Math.floor(elapsed / 6))]);
  const R = 54;
  const C = 2 * Math.PI * R;

  // ---- big view
  function show(s: Sticker) {
    open = s;
    dialog.showModal();
  }
  function stick() {
    if (!open) return;
    const free = places.suggested.find((k) => !stickers.placed[k]);
    if (free) stickers.place(open.id, free);
    dialog.close();
  }
  function unstick() {
    if (open) stickers.remove(open.id);
    dialog.close();
  }
  const openSlot = $derived(open ? stickers.slotOf(open.id, places.all) : null);
  const full = $derived(used >= places.all.size);
</script>

<input bind:this={input} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,image/heic,image/*"
  onchange={(e) => { add(e.currentTarget.files); e.currentTarget.value = ''; }} />

{#if phase === 'pick'}
  <h1>Vuoi aggiungere adesivi?</h1>
  <p class="lead">Carica fino a {MAX_IMAGES} foto: ne faccio un foglio di adesivi buffi da attaccare sul tappetino.</p>

  {#if files.length}
    <div class="thumbs">
      {#each files as f, i (f.url)}
        <div class="thumb" style:--i={i}>
          <img src={f.url} alt="" />
          <button class="x" onclick={() => drop(i)} aria-label="Togli questa foto"><Icon name="close" size={14} /></button>
        </div>
      {/each}
      {#if files.length < MAX_IMAGES}
        <button class="thumb more" onclick={() => input.click()} aria-label="Aggiungi foto"><Icon name="plus" size={22} /></button>
      {/if}
    </div>
  {:else}
    <button class="drop" class:dragging onclick={() => input.click()}
      ondragover={(e) => { e.preventDefault(); dragging = true; }}
      ondragleave={() => (dragging = false)}
      ondrop={(e) => { e.preventDefault(); dragging = false; add(e.dataTransfer?.files); }}>
      <span class="plus"><Icon name="plus" size={28} /></span>
      <span>Aggiungi le tue foto</span>
      <small>Fino a {MAX_IMAGES} · PNG, JPG o WebP</small>
    </button>
  {/if}
  {#if stickers.error}<p class="notice">{stickers.error}</p>{/if}

  <button class="next" onclick={create} disabled={!files.length}>Crea gli adesivi</button>
  <div class="links">
    {#if stickers.list.length}
      <button class="text" onclick={() => (fresh = false)}>Torna ai tuoi adesivi</button>
    {/if}
    <button class="text" onclick={() => go(5)}>Salta</button>
  </div>
  <p class="small">Le foto vanno a OpenAI solo per creare gli adesivi; gli adesivi restano in questo browser.</p>

{:else if phase === 'making'}
  <div class="making" role="status" aria-live="polite">
    <div class="ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={R} class="track" />
        <circle cx="60" cy="60" r={R} class="fill" style:stroke-dasharray={C} style:stroke-dashoffset={C * (1 - progress)} />
      </svg>
      <span class="pct">{Math.round(progress * 100)}<small>%</small></span>
    </div>
    <h1>Creo i tuoi adesivi</h1>
    {#key stage}<p class="stage">{stage}</p>{/key}
    <p class="small">Ci vogliono circa 20 secondi.</p>
  </div>

{:else}
  <h1>I tuoi adesivi</h1>
  <p class="lead">Trascinali sui posti del tappetino. Toccane uno per vederlo in grande.</p>

  <div class="tray" data-tray class:drop={stickers.dragging?.from != null} class:over={stickers.over === 'tray'}>
    {#each stickers.list as s, i (s.id)}
      {@const at = stickers.slotOf(s.id, places.all)}
      {@const on = at !== null}
      <button class="sticker" class:on class:away={stickers.dragging?.id === s.id} data-tray-item={s.id} style:--i={i}
        aria-label={on ? 'Adesivo sul tappetino' : 'Adesivo'}
        onpointerdown={(e) => startDrag(e, s.id, stickers.url(s), at, () => show(s))}>
        <img src={stickers.url(s)} alt="" draggable="false" />
        {#if on}<span class="tick"><Icon name="check" size={12} /></span>{/if}
      </button>
    {/each}
    {#if stickers.dragging?.from != null}<span class="release">Rilascia qui per staccarlo</span>{/if}
  </div>
  <p class="count">{used === 0 ? 'Nessun adesivo sul tappetino' : used === 1 ? '1 adesivo sul tappetino' : `${used} adesivi sul tappetino`}</p>

  <button class="next" onclick={() => go(5)}>Continua</button>
  <div class="links">
    <button class="text" onclick={() => { fresh = true; stickers.error = ''; }}>Nuove foto</button>
  </div>
{/if}

<dialog bind:this={dialog} onclose={() => (open = null)} onclick={(e) => e.target === dialog && dialog.close()}>
  {#if open}
    <img src={stickers.url(open)} alt="Adesivo" />
    <div class="row">
      {#if openSlot !== null}
        <button class="ghost grow" onclick={unstick}>Stacca</button>
      {:else}
        <button class="primary grow" onclick={stick} disabled={full}>{full ? 'Posti tutti occupati' : 'Attacca sul tappetino'}</button>
      {/if}
      <button class="ghost" onclick={() => dialog.close()} aria-label="Chiudi"><Icon name="close" size={18} /></button>
    </div>
  {/if}
</dialog>

<style>
  .lead { margin: -6px 0 0; font-size: 16px; font-weight: 330; line-height: 1.45; }
  .small { margin: 0; font-size: 13px; font-weight: 330; line-height: 1.4; color: #6b6b67; }
  .links { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .links .text:last-child { margin-left: auto; }

  .drop {
    display: grid; justify-items: center; gap: 10px; padding: 32px 16px; border-radius: 16px;
    background: var(--surface-soft); border: 2px dashed var(--hairline); font-size: 18px; font-weight: 480;
    transition: border-color 0.2s, transform 0.2s;
  }
  .drop:hover, .drop.dragging { border-color: var(--ink); }
  .drop.dragging { transform: scale(1.01); }
  .drop small { font-size: 14px; font-weight: 330; }
  .plus { width: 56px; height: 56px; border-radius: 9999px; background: var(--ink); color: var(--canvas); display: grid; place-items: center; }

  .thumbs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .thumb {
    position: relative; aspect-ratio: 1; border-radius: 14px; overflow: hidden; background: var(--surface-soft);
    animation: pop 0.4s calc(var(--i, 0) * 60ms) cubic-bezier(0.3, 1.4, 0.5, 1) both;
  }
  .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .more { display: grid; place-items: center; border: 2px dashed var(--hairline); border-radius: 14px; padding: 0; animation: none; }
  .more:hover { border-color: var(--ink); }
  .x {
    position: absolute; top: 6px; right: 6px; width: 26px; height: 26px; padding: 0; display: grid; place-items: center;
    background: var(--canvas); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  }

  .making { display: grid; justify-items: center; gap: 10px; text-align: center; padding: 8px 0; }
  .ring { position: relative; width: 148px; height: 148px; margin-bottom: 6px; }
  .ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .ring circle { fill: none; stroke-width: 8; }
  .track { stroke: var(--hairline); }
  .fill { stroke: var(--ink); stroke-linecap: round; transition: stroke-dashoffset 0.3s linear; }
  .pct { position: absolute; inset: 0; display: grid; place-content: center; grid-auto-flow: column; align-items: baseline;
    font-size: 40px; font-weight: 540; letter-spacing: -1px; font-variant-numeric: tabular-nums; }
  .pct small { font-size: 18px; font-weight: 480; }
  .stage { margin: 0; font-size: 16px; font-weight: 330; animation: up 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both; }

  .tray {
    position: relative; display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); gap: 8px;
    padding: 10px; border-radius: 16px; background: var(--surface-soft); border: 2px dashed transparent;
    transition: border-color 0.2s, background 0.2s;
  }
  .tray.drop { border-color: var(--hairline); }
  .tray.over { border-color: var(--ink); background: var(--block-coral); }
  .release {
    position: absolute; inset: 0; display: grid; place-items: center; font-size: 16px; font-weight: 540;
    background: rgba(247, 247, 245, 0.82); border-radius: 14px; pointer-events: none; animation: up 0.25s both;
  }
  .sticker {
    position: relative; aspect-ratio: 1; padding: 6px; border-radius: 12px; background: none; touch-action: none;
    cursor: grab; transition: transform 0.2s cubic-bezier(0.3, 1.4, 0.5, 1), opacity 0.2s;
    animation: peel 0.55s calc(var(--i) * 70ms) cubic-bezier(0.3, 1.5, 0.5, 1) both;
  }
  .sticker:hover { transform: rotate(-4deg) scale(1.06); }
  .sticker img { width: 100%; height: 100%; object-fit: contain; display: block; pointer-events: none; user-select: none;
    -webkit-user-drag: none; filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.18)); }
  .sticker.on img { opacity: 0.35; filter: none; }
  .sticker.away { opacity: 0.2; }
  /* the first sticker nudges once, to say "you can move me" */
  .sticker:first-child:not(.on) { animation: peel 0.55s cubic-bezier(0.3, 1.5, 0.5, 1) both, nudge 0.9s 1.2s ease-in-out 2; }
  .tick {
    position: absolute; right: 4px; bottom: 4px; width: 20px; height: 20px; border-radius: 9999px; display: grid; place-items: center;
    background: var(--ink); color: var(--canvas);
  }
  .count { margin: -6px 0 0; font-size: 14px; font-weight: 330; color: #6b6b67; }

  dialog {
    border: none; border-radius: 24px; padding: 20px; width: min(92vw, 420px); box-sizing: border-box;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
  }
  dialog[open] { display: grid; gap: 16px; animation: zoom 0.35s cubic-bezier(0.3, 1.3, 0.5, 1) both; }
  dialog::backdrop { background: rgba(0, 0, 0, 0.35); }
  dialog img { width: 100%; aspect-ratio: 1; object-fit: contain; animation: wobble 0.6s 0.1s ease-out both; }
  .grow { flex: 1; }

  @keyframes pop { from { transform: scale(0.6); opacity: 0; } }
  @keyframes up { from { transform: translateY(6px); opacity: 0; } }
  @keyframes peel { from { transform: scale(0.3) rotate(-25deg); opacity: 0; } }
  @keyframes nudge { 25% { transform: rotate(-8deg) translateY(-4px); } 75% { transform: rotate(6deg) translateY(-2px); } }
  @keyframes zoom { from { transform: scale(0.85); opacity: 0; } }
  @keyframes wobble { from { transform: rotate(-8deg) scale(0.9); } 60% { transform: rotate(3deg) scale(1.02); } to { transform: none; } }
  @media (prefers-reduced-motion: reduce) {
    .thumb, .sticker, .sticker:first-child:not(.on), .stage, dialog[open], dialog img, .release { animation: none; }
  }
</style>
