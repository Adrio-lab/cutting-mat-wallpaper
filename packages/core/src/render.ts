import { createLayers } from './defaults';
import type { Layer } from './layer';
import { solveLayout } from './layout';
import type { Reserve } from './screens';
import { DEFAULT_THEME, type Theme } from './theme';

export interface RenderOptions {
  width: number;
  height: number;
  theme?: Theme;
  layers?: Layer[];
  /** space covered by the system; default: Windows taskbar */
  reserve?: Reserve;
}

/**
 * Draws the whole mat at exactly the requested pixel size (no scaling).
 * Fonts (Inter, Newsreader) must already be loaded by the caller.
 */
export function renderMat(canvas: HTMLCanvasElement | OffscreenCanvas, opts: RenderOptions): void {
  const layout = solveLayout(opts.width, opts.height, opts.reserve);
  canvas.width = layout.width;
  canvas.height = layout.height;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  const layers = opts.layers ?? createLayers();
  const zones = layers.flatMap((layer) => layer.zones?.(layout) ?? []);
  const theme = opts.theme ?? DEFAULT_THEME;
  for (const layer of layers) layer.render(ctx, layout, theme, zones);
}
