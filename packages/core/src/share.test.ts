import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './settings';
import { decodeShare, encodeShare } from './share';

describe('share links', () => {
  it('keeps only what differs from the defaults', () => {
    expect(encodeShare(DEFAULT_SETTINGS)).toBe('#s=e30'); // "{}"
  });

  it('round-trips the settings, accents and emoji included', () => {
    const s = { ...DEFAULT_SETTINGS, background: '#1D7A55', title: 'Perché no?\nÈ ora 🚀', format: '21:9', resolution: '3440x1440', profile: 'macos' };
    const hash = encodeShare(s);
    expect(hash).toMatch(/^#s=[A-Za-z0-9_-]+$/);
    expect(decodeShare(hash)).toEqual(s);
  });

  it('never carries the personal logo', () => {
    const hash = encodeShare({ ...DEFAULT_SETTINGS, logo: 'custom', logoSide: 'left' });
    const back = decodeShare(hash)!;
    expect(back.logo).toBe('boo');
    expect(back.logoSide).toBe('left');
  });

  it('ignores damaged or foreign links', () => {
    expect(decodeShare('')).toBeNull();
    expect(decodeShare('#other')).toBeNull();
    expect(decodeShare('#s=%%%')).toBeNull();
    expect(decodeShare('#s=WzFd')).toBeNull(); // "[1]"
  });

  it('drops fields of the wrong type', () => {
    const hash = '#s=' + btoa(JSON.stringify({ background: 42, unit: 'in' })).replace(/=+$/, '');
    const s = decodeShare(hash)!;
    expect(s.background).toBe(DEFAULT_SETTINGS.background);
    expect(s.unit).toBe('in');
  });
});
