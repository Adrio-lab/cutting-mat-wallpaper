import type { Layout } from './layout';
import type { Theme } from './theme';

/** Anything drawn on the mat is a Layer: new features add layers, they never edit old ones. */
export interface Layer {
  id: string;
  render(ctx: CanvasRenderingContext2D, layout: Layout, theme: Theme): void;
}

/** Plain background colour. */
export const backgroundLayer: Layer = {
  id: 'background',
  render(ctx, l, t) {
    ctx.fillStyle = t.background;
    ctx.fillRect(0, 0, l.width, l.height);
  },
};

/** Sub-grid, dots, major lines and frame. Every line is drawn with fillRect on whole pixels. */
export const gridLayer: Layer = {
  id: 'grid',
  render(ctx, l, t) {
    const { left, top, cell, cols, rows } = l;
    const w = cols * cell;
    const h = rows * cell;
    const bottomY = top + h;
    ctx.fillStyle = t.foreground;

    // sub-grid: 1px lines every half cell
    for (let k = 1; k < cols * 2; k++) ctx.fillRect(left + (k * cell) / 2, top, 1, h);
    for (let k = 1; k < rows * 2; k++) ctx.fillRect(left, bottomY - (k * cell) / 2, w, 1);

    // dots at whole-cell crossings
    const dot = cell >= 60 ? 4 : 3;
    const off = Math.floor(dot / 2);
    for (let i = 1; i < cols; i++)
      for (let j = 1; j < rows; j++)
        ctx.fillRect(left + i * cell - off, bottomY - j * cell - off, dot, dot);

    // major lines: 4px, every 5 cells
    for (let x = 2; x < cols; x += 5) ctx.fillRect(left + x * cell - 2, top, 4, h);
    for (let y = 5; y < rows; y += 5) ctx.fillRect(left, bottomY - y * cell - 2, w, 4);

    // frame: 6px centred on the edge
    ctx.fillRect(left - 3, top - 3, w + 6, 6);
    ctx.fillRect(left - 3, bottomY - 3, w + 6, 6);
    ctx.fillRect(left - 3, top - 3, 6, h + 6);
    ctx.fillRect(left + w - 3, top - 3, 6, h + 6);
  },
};

export const DEFAULT_LAYERS: Layer[] = [backgroundLayer, gridLayer];
