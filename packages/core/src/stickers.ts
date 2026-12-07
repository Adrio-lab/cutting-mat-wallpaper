import { type Layer } from './layer';
import type { CellRect, Layout } from './layout';
import { cellsToPx, type Rect } from './zones';

/**
 * Stickers sit on fixed slots: squares of 5x5 cells between major lines, clear of the title,
 * the caption and the label. They are the one exception to the two-colour rule.
 */
export const SLOT_CELLS = 5;

/** A place, in cells, plus a small fixed tilt so the stickers look stuck on by hand. */
export interface Slot extends CellRect { tilt: number }

const overlaps = (a: CellRect, b: CellRect) =>
  a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + b.h && b.row < a.row + a.h;

const centre = (r: CellRect) => ({ x: r.col + r.w / 2, y: r.row + r.h / 2 });
const dist = (a: CellRect, b: CellRect) => {
  const p = centre(a);
  const q = centre(b);
  return Math.hypot(p.x - q.x, p.y - q.y);
};

const TILTS = [-6, 4, -3, 7, -5, 3];

/** A small fixed tilt for each place, so neighbours never lean the same way. */
const tiltAt = (col: number, row: number) => TILTS[(Math.floor(col / 5) * 2 + Math.floor(row / 5) * 3) % TILTS.length];

/** A place's name, the same on every layout: where it starts, in cells. */
export const slotKey = (s: CellRect) => `${s.col},${s.row}`;

/**
 * Every place a sticker can snap to: the 5x5 squares between major lines that stay clear of the title,
 * the caption and the label. They never overlap. Reading order: top to bottom, left to right.
 */
export function freeSlots(l: Layout): Slot[] {
  const s = SLOT_CELLS;
  const boxes = [l.boxes.title, l.boxes.caption, l.boxes.label];
  const free: Slot[] = [];
  // edges on major lines: columns majorCol + 5k, rows 5k from the bottom
  for (let col = l.majorCol; col + s <= l.cols; col += 5) {
    for (let row = 0; row + s <= l.rows; row += 5) {
      const r = { col, row, w: s, h: s };
      if (!boxes.some((b) => overlaps(r, b))) free.push({ ...r, tilt: tiltAt(col, row) });
    }
  }
  return free.sort((a, b) => b.row - a.row || a.col - b.col);
}

/**
 * The suggested places, where "stick it on" puts a sticker: 6 on a landscape mat, 4 on a portrait one
 * (fewer if they do not fit). Chosen far from each other, so the stickers spread over the mat.
 */
export function stickerSlots(l: Layout): Slot[] {
  const n = l.cols >= l.rows ? 6 : 4;
  const boxes = [l.boxes.title, l.boxes.caption, l.boxes.label];
  const free = freeSlots(l);
  if (!free.length) return [];
  // start from the top-right corner, then always take the free slot farthest from the chosen ones and the boxes
  const corner = { col: l.cols, row: l.rows, w: 0, h: 0 };
  const chosen: Slot[] = [free.reduce((a, b) => (dist(b, corner) < dist(a, corner) ? b : a))];
  while (chosen.length < n) {
    let best: Slot | null = null;
    let bestD = -1;
    for (const r of free) {
      if (chosen.includes(r)) continue;
      const d = Math.min(...chosen.map((c) => dist(r, c)), ...boxes.map((b) => dist(r, b)));
      if (d > bestD) {
        bestD = d;
        best = r;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen.sort((a, b) => b.row - a.row || a.col - b.col);
}

/** A slot in pixels. */
export const slotPx = (l: Layout, s: Slot): Rect => cellsToPx(l, s);

/** A sticker ready to draw: any image the canvas accepts, with its size. */
export interface StickerImage {
  source: CanvasImageSource;
  width: number;
  height: number;
}

export interface PlacedSticker {
  /** the place, as slotKey() names it; a place this layout does not have is skipped */
  slot: string;
  image: StickerImage;
}

/** Draws each sticker inside its slot: as large as fits, centred, slightly tilted. Drawn last, on top of everything. */
export function stickersLayer(placed: PlacedSticker[]): Layer {
  return {
    id: 'stickers',
    render(ctx, l) {
      const slots = new Map(freeSlots(l).map((s) => [slotKey(s), s]));
      for (const p of placed) {
        const s = slots.get(p.slot);
        if (!s || !p.image.width || !p.image.height) continue;
        const r = slotPx(l, s);
        // a little room inside the slot, so the white border never touches the major lines
        const room = Math.min(r.w, r.h) * 0.86; // tilted by up to 7°, it still stays inside
        const k = room / Math.max(p.image.width, p.image.height);
        const w = Math.round(p.image.width * k);
        const h = Math.round(p.image.height * k);
        ctx.save();
        ctx.translate(Math.round(r.x + r.w / 2), Math.round(r.y + r.h / 2));
        ctx.rotate((s.tilt * Math.PI) / 180);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(p.image.source, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
    },
  };
}
