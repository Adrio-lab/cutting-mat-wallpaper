/**
 * The visitor's stickers and where they sit on the mat. Kept in this browser (IndexedDB), never in the
 * settings: the share link is made from the settings and must stay small and free of personal images.
 */
import { resolveSettings, type Settings, solveLayout, stickerSlots } from '@cmw/core';
import { run } from './idb';
import type { StickerOnMat } from './renderer';
import { loadStickers, makeStickers, saveStickers, type Sticker, StickerError } from './stickers';

const PLACED_KEY = 'sticker-slots';

class StickerState {
  /** the stickers cut from the last sheet */
  list = $state.raw<Sticker[]>([]);
  /** slot index → sticker id (null = empty) */
  placed = $state.raw<(string | null)[]>([]);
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
  dragging = $state<{ id: string; from: number | null } | null>(null);
  /** the drop target under the finger: a slot index, 'tray', or null */
  over = $state<number | 'tray' | null>(null);

  /** the stickers to draw, for this many slots; the one being dragged off the mat is left out */
  onMat(slots: number): StickerOnMat[] {
    const out: StickerOnMat[] = [];
    this.placed.slice(0, slots).forEach((id, slot) => {
      if (!id || (this.dragging?.from === slot)) return;
      const s = this.list.find((x) => x.id === id);
      if (s) out.push({ slot, png: s.png, width: s.width, height: s.height });
    });
    return out;
  }

  slotOf = (id: string) => this.placed.indexOf(id);

  private urls = new Map<string, string>();
  /** an address the page can show the sticker with */
  url(s: Sticker): string {
    let u = this.urls.get(s.id);
    if (!u) this.urls.set(s.id, (u = URL.createObjectURL(s.png)));
    return u;
  }

  /** a slot that just got a sticker, for the little "stuck on" bounce */
  landed = $state<number | null>(null);

  /** Puts a sticker on a slot. Moved from another slot, it swaps with whatever was there. */
  place(id: string, slot: number) {
    const next = [...this.placed];
    while (next.length <= slot) next.push(null);
    const from = next.indexOf(id);
    if (from === slot) return;
    if (from >= 0) next[from] = next[slot];
    next[slot] = id;
    this.placed = next;
    this.landed = slot;
    this.persist();
  }

  remove(id: string) {
    this.placed = this.placed.map((x) => (x === id ? null : x));
    this.persist();
  }

  /** a new sheet replaces the old one, and the mat is cleared */
  async replace(list: Sticker[]) {
    for (const u of this.urls.values()) URL.revokeObjectURL(u);
    this.urls.clear();
    this.list = list;
    this.placed = [];
    await saveStickers(list).catch(() => {});
    this.persist();
  }

  async load() {
    const [list, placed] = await Promise.all([
      loadStickers(),
      run<(string | null)[] | undefined>('readonly', (s) => s.get(PLACED_KEY)).catch(() => undefined),
    ]);
    if (!list?.length) return;
    this.list = list;
    const ids = new Set(list.map((s) => s.id));
    this.placed = (placed ?? []).map((id) => (id && ids.has(id) ? id : null));
  }

  private persist() {
    run('readwrite', (s) => s.put([...this.placed], PLACED_KEY)).catch(() => {});
  }
}

export const stickers = new StickerState();

/** How many slots the mat of these settings has. */
export function slotCount(settings: Settings): number {
  const { width, height, reserve } = resolveSettings(settings).screen;
  try {
    return stickerSlots(solveLayout(width, height, reserve)).length;
  } catch {
    return 0;
  }
}
