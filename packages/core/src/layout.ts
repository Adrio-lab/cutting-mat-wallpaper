/**
 * Layout solver: given a pixel size, returns an integer-pixel grid.
 * Rules (learned from the prototype, do not change lightly):
 *  - the cell size is an EVEN integer, so half-cell lines fall on whole pixels;
 *  - columns/rows are ODD, so the centre box stays centred;
 *  - every margin is a whole number of pixels, so lines never blur.
 */
export const COLS = 49;
export const ROWS = 25;

export interface Layout {
  width: number;
  height: number;
  cell: number;
  cols: number;
  rows: number;
  /** pixel position of the grid frame */
  left: number;
  top: number;
  /** free space below the frame (room for the OS taskbar) */
  bottom: number;
}

/** Cell sizes already validated by hand for 16:9. */
const PRESETS: Record<string, number> = {
  '1920x1080': 36,
  '2560x1440': 50,
  '3840x2160': 76,
};

export function solveLayout(width: number, height: number): Layout {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width % 2 || height % 2) {
    throw new Error('width and height must be even integers');
  }
  let cell = PRESETS[`${width}x${height}`];
  if (cell === undefined) {
    const minMargin = 0.0215 * width;
    const minBottom = 0.09375 * height;
    const fit = Math.min((width - 2 * minMargin) / COLS, (height - minMargin - minBottom) / ROWS);
    cell = Math.floor(fit) - (Math.floor(fit) % 2);
  }
  if (cell < 8) throw new Error('display too small');
  const gridW = COLS * cell;
  const gridH = ROWS * cell;
  const left = (width - gridW) / 2;
  const top = left;
  const bottom = height - top - gridH;
  if (bottom < 0) throw new Error('grid does not fit');
  return { width, height, cell, cols: COLS, rows: ROWS, left, top, bottom };
}
