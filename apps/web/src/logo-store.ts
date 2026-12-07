/** The user's logo stays in this browser (IndexedDB). It is never sent anywhere. */

import { run } from './idb';

const KEY = 'logo';

export interface SavedLogo { svg: string; name: string }

export const loadLogo = () => run<SavedLogo | undefined>('readonly', (s) => s.get(KEY)).catch(() => undefined);
export const saveLogo = (logo: SavedLogo) => run<IDBValidKey>('readwrite', (s) => s.put(logo, KEY));
export const deleteLogo = () => run<undefined>('readwrite', (s) => s.delete(KEY));
