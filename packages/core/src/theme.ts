/** The mat uses exactly two colours: background and foreground. */
export interface Theme {
  background: string;
  foreground: string;
}

export const DEFAULT_THEME: Theme = { background: '#C9540F', foreground: '#F6CDB0' };
