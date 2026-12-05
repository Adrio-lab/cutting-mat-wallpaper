import { anglesLayer } from './angles';
import { captionLayer } from './caption';
import { backgroundLayer, gridLayer } from './grid';
import { labelLayer } from './label';
import type { Layer } from './layer';
import { rulersLayer } from './rulers';
import { titleLayer } from './title';

export interface Content {
  title: string[];
  caption: string[];
  label: string[];
  showLogo: boolean;
  unit: 'cm' | 'in';
}

export const DEFAULT_CONTENT: Content = {
  title: ['It’s time', 'to show up.'],
  caption: [
    'Don’t wait until you feel ready.',
    'Start before the plan is perfect,',
    'show up when it’s inconvenient,',
    'and let momentum do the rest.',
    'Progress beats polish, every time.',
  ],
  label: ['CUTTING MAT WALLPAPER PACK V2', '16 X 9 ASPECT RATIO - 2026'],
  showLogo: true,
  unit: 'cm',
};

/** Order matters: later layers draw on top of earlier ones. */
export function createLayers(c: Content = DEFAULT_CONTENT): Layer[] {
  return [
    backgroundLayer,
    rulersLayer({ unit: c.unit }),
    gridLayer,
    anglesLayer,
    titleLayer({ lines: c.title, showLogo: c.showLogo }),
    captionLayer({ lines: c.caption }),
    labelLayer({ lines: c.label }),
  ];
}
