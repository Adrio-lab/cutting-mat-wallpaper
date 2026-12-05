import { DEFAULT_LAYERS, type Layer } from './layers';
import { solveLayout } from './layout';
import type { Theme } from './theme';
import { DEFAULT_THEME } from './theme';

export interface RenderOptions {
  width: number;
  height: number;
  theme?: Theme;
  layers?: Layer[];
}

/** Draws the whole mat on a canvas at exactly the requested pixel size (no scaling). */
export function renderMat(canvas: HTMLCanvasElement | OffscreenCanvas, opts: RenderOptions): void {
  const layout = solveLayout(opts.width, opts.height);
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  for (const layer of opts.layers ?? DEFAULT_LAYERS) {
    layer.render(ctx, layout, opts.theme ?? DEFAULT_THEME);
  }
}
