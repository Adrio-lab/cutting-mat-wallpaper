/**
 * The visitor's stickers and where they sit on the mat. Kept in this browser (IndexedDB), never in the
 * settings: the share link is made from the settings and must stay small and free of personal images.
 */
import { freeSlots, type Layout, resolveSettings, type Settings, slotKey, solveLayout, stickerSlots } from '@cmw/core';
import { run } from './idb';
import type { StickerOnMat } from './renderer';
import { loadStickers, makeStickers, saveStickers, type Sticker, StickerError } from './stickers';

/** place → sticker (the first version, 'sticker-slots', kept slot numbers: it is simply not read) */
const PLACED_KEY = 'sticker-places';

class StickerState {
  /** the stickers cut from the last sheet */
  list = $state.raw<Sticker[]>([]);
  /** place (slotKey) → sticker id */
  placed = $state.raw<Record<string, string>>({});
  /** right after the stickers appear, the empty places show for a moment */
  hint = $state(false);
  /** when the sheet being made was asked for (ms), null when nothing is being made */
  making = $state<number | null>(null);
  error = $state('');

  /** Sends the photos and waits for the sheet. Lives here, so leaving the screen does not lose it. */
  async make(files: File[]) {
    if (this.making !== null) return;
    this.making = performance.now();
    this.error = '';
    try {
      await this.replace(await makeStickers(files));
    } catch (err) {
      this.error = err instanceof StickerError ? err.message : 'La generazione non è riuscita: riprova tra poco.';
    } finally {
      this.making = null;
    }
  }

  /** a sticker being dragged: the slots light up */
  dragging = $state<{ id: string; from: string | null } | null>(null);
  /** the drop target under the finger: a place, 'tray', or null */
  over = $state<string | 'tray' | null>(null);

  /** the stickers to draw on a mat with these places; the one being dragged off the mat is left out */
  onMat(places: Set<string>): StickerOnMat[] {
    const out: StickerOnMat[] = [];
    for (const [slot, id] of Object.entries(this.placed)) {
      if (!places.has(slot) || this.dragging?.from === slot) continue;
      const s = this.list.find((x) => x.id === id);
      if (s) out.push({ slot, png: s.png, width: s.width, height: s.height });
    }
    return out;
  }

  /** where a sticker is, among these places */
  slotOf(id: string, places: Set<string>): string | null {
    for (const [slot, x] of Object.entries(this.placed)) if (x === id && places.has(slot)) return slot;
    return null;
  }

  private urls = new Map<string, string>();
  /** an address the page can show the sticker with */
  url(s: Sticker): string {
    let u = this.urls.get(s.id);
    if (!u) this.urls.set(s.id, (u = URL.createObjectURL(s.png)));
    return u;
  }

  /** a place that just got a sticker, for the little "stuck on" bounce */
  landed = $state<string | null>(null);

  /** Puts a sticker on a place (one place per sticker). Moved from another place, it swaps with whatever was there. */
  place(id: string, slot: string) {
    const next = { ...this.placed };
    const from = Object.keys(next).find((k) => next[k] === id);
    if (from === slot) return;
    if (from !== undefined) {
      if (next[slot]) next[from] = next[slot];
      else delete next[from];
    }
    next[slot] = id;
    this.placed = next;
    this.landed = slot;
    this.persist();
  }

  remove(id: string) {
    this.placed = Object.fromEntries(Object.entries(this.placed).filter(([, x]) => x !== id));
    this.persist();
  }

  /** a new sheet replaces the old one, and the mat is cleared */
  async replace(list: Sticker[]) {
    for (const u of this.urls.values()) URL.revokeObjectURL(u);
    this.urls.clear();
    this.list = list;
    this.placed = {};
    await saveStickers(list).catch(() => {});
    this.persist();
  }

  private loading: Promise<void> | null = null;
  /** Reads what this browser kept. Called once; later calls wait for the same reading. */
  load(): Promise<void> {
    return (this.loading ??= this.read());
  }

  private async read() {
    const [list, placed] = await Promise.all([
      loadStickers(),
      run<Record<string, string> | undefined>('readonly', (s) => s.get(PLACED_KEY)).catch(() => undefined),
    ]);
    if (!list?.length) return;
    this.list = list;
    const ids = new Set(list.map((s) => s.id));
    this.placed = Object.fromEntries(Object.entries(placed ?? {}).filter(([, id]) => ids.has(id)));
  }

  private persist() {
    run('readwrite', (s) => s.put({ ...this.placed }, PLACED_KEY)).catch(() => {});
  }
}

export const stickers = new StickerState();

/** The layout of the mat these settings make (null if it does not fit). */
export function layoutOf(settings: Settings): Layout | null {
  const { width, height, reserve } = resolveSettings(settings).screen;
  try {
    return solveLayout(width, height, reserve);
  } catch {
    return null;
  }
}

/** The places of a mat: all of them, and the suggested ones in the order "stick it on" fills them. */
export function placesOf(settings: Settings): { all: Set<string>; suggested: string[] } {
  const l = layoutOf(settings);
  if (!l) return { all: new Set(), suggested: [] };
  const all = freeSlots(l).map(slotKey);
  const suggested = stickerSlots(l).map(slotKey);
  return { all: new Set(all), suggested: [...suggested, ...all.filter((k) => !suggested.includes(k))] };
}
