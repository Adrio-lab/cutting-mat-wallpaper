import type { Layout } from './layout';
import type { Theme } from './theme';
import type { Zone } from './zones';

/**
 * Everything on the mat is a Layer. A new feature = a new layer; old layers are never edited.
 * A layer may declare zones: areas other layers (grid, future stickers) must leave empty.
 */
export interface Layer {
  id: string;
  zones?(l: Layout): Zone[];
  render(ctx: CanvasRenderingContext2D, l: Layout, t: Theme, zones: Zone[]): void;
}

/** Scale factor for sizes that are not on the grid (text, ticks): 1 at the 2K preset. */
export const scaleOf = (l: Layout): number => l.cell / 50;
