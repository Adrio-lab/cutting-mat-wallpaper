import { type Reserve, reserveFor } from './screens';

/**
 * Layout solver: given a pixel size, returns an integer-pixel grid.
 * Rules (learned from the prototype, do not change lightly):
 *  - the cell size is an EVEN integer, so half-cell lines fall on whole pixels;
 *  - columns/rows are ODD, so the centre box stays centred;
 *  - every margin is a whole number of pixels, so lines never blur;
 *  - left, right and top margins are equal (plus whatever the system covers at the top).
 */

/** A box measured in cells. `row` counts from the bottom (row 0 = bottom edge of the grid). */
export interface CellRect { col: number; row: number; w: number; h: number }

export interface Boxes { title: CellRect; caption: CellRect; label: CellRect }

export interface Layout {
  width: number;
  height: number;
  cell: number;
  cols: number;
  rows: number;
  /** pixel position of the grid frame */
  left: number;
  top: number;
  /** free space below the frame (room for rulers and the OS taskbar) */
  bottom: number;
  /** the first column with a major line; then every 5 columns (rows: every 5 from the bottom) */
  majorCol: number;
  boxes: Boxes;
  reserve: Reserve;
}

/** 16:9 cell sizes validated by hand with the Windows profile: always 49x25. */
const PRESETS: Record<string, number> = {
  '1920x1080': 36,
  '2560x1440': 50,
  '3840x2160': 76,
};

const oddFloor = (v: number) => {
  const n = Math.floor(v);
  return n % 2 ? n : n - 1;
};

/** The only multiple of 5 in five consecutive integers [lo, lo+4] that is ≡ r (mod 5). */
const inWindow = (lo: number, r: number) => lo + ((((r - lo) % 5) + 5) % 5);

/**
 * Places the three boxes from the grid size. Box edges sit on major lines, as in the approved 2K mat:
 * title centred 15x5, caption 12x5 (±2) in the bottom-right corner, label 2x10 (±2) top-left.
 * When the grid is narrow the title goes above the caption. Returns null if they cannot fit.
 */
export function planBoxes(cols: number, rows: number): { boxes: Boxes; majorCol: number } | null {
  if (cols < 21 || rows < 13) return null;
  const tw = 15;
  const th = 5;
  const tx = (cols - tw) / 2;
  const majorCol = tx % 5;
  const cx = inWindow(cols - 14, majorCol); // caption width between 10 and 14
  const caption = { col: cx, row: 0, w: cols - cx, h: 5 };
  const ly = inWindow(rows - 12, 0); // label height between 8 and 12
  const label = { col: 0, row: ly, w: 2, h: rows - ly };
  const besideCaption = tx + tw <= cx;
  const lo = besideCaption ? 1 : caption.h + 1;
  const hi = rows - th - 1;
  if (lo > hi) return null;
  const centre = (rows - th) / 2;
  let ty = Math.min(hi, Math.max(lo, Math.round(centre)));
  for (let m = Math.ceil(lo / 5) * 5, best = Infinity; m <= hi; m += 5) {
    if (Math.abs(m - centre) < best) {
      best = Math.abs(m - centre);
      ty = m;
    }
  }
  return { boxes: { title: { col: tx, row: ty, w: tw, h: th }, caption, label }, majorCol };
}

function fit(width: number, height: number, cell: number, reserve: Reserve): Layout | null {
  const side = Math.ceil((11 * cell) / 10); // room for the ruler numbers
  const cols = oddFloor((width - 2 * side) / cell);
  // odd widths (some iPhones) leave the extra pixel on the right
  const left = Math.floor((width - cols * cell) / 2);
  const top = left + reserve.top;
  const needBottom = Math.ceil((14 * cell) / 10) + reserve.bottom; // ticks and numbers below, then the taskbar
  const rows = oddFloor((height - top - needBottom) / cell);
  const plan = planBoxes(cols, rows);
  if (!plan) return null;
  const bottom = height - top - rows * cell;
  return { width, height, cell, cols, rows, left, top, bottom, ...plan, reserve };
}

/** Unused space beyond the minimum margins, in cells: lower is better. */
const waste = (l: Layout) => {
  const side = Math.ceil((11 * l.cell) / 10);
  const needBottom = Math.ceil((14 * l.cell) / 10) + l.reserve.bottom;
  return (l.left - side + l.bottom - needBottom) / l.cell;
};

export function solveLayout(width: number, height: number, reserve?: Reserve): Layout {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('width and height must be whole pixels');
  }
  const r = reserve ?? reserveFor('windows', width, height);
  const preset = r.id === 'windows' ? PRESETS[`${width}x${height}`] : undefined;
  if (preset) {
    const cols = 49;
    const rows = 25;
    const left = (width - cols * preset) / 2;
    return {
      width, height, cell: preset, cols, rows, left, top: left,
      bottom: height - left - rows * preset, ...planBoxes(cols, rows)!, reserve: r,
    };
  }
  // same density as the 2K mat: about 28.8 cells' worth of pixels on the short side
  const t = Math.floor(Math.min(width, height) / 28.8);
  const target = t - (t % 2);
  let best: Layout | null = null;
  for (let c = target - 4; c <= target + 4; c += 2) {
    if (c < 8) continue;
    const l = fit(width, height, c, r);
    if (!l) continue;
    const d = waste(l) - (best ? waste(best) : Infinity);
    if (d < -1e-9 || (Math.abs(d) <= 1e-9 && Math.abs(c - target) < Math.abs(best!.cell - target))) best = l;
  }
  if (!best) throw new Error('display too small');
  return best;
}
