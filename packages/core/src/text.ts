/**
 * Splits text into lines of similar length, about `perLine` characters each, at most `maxLines`.
 * Explicit line breaks always win.
 */
export function splitLines(text: string, maxLines: number, perLine = 34): string[] {
  if (text.includes('\n')) {
    return text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, maxLines);
  }
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const total = words.join(' ').length;
  const n = Math.max(1, Math.min(maxLines, words.length, Math.ceil(total / perLine)));
  const target = total / n;
  const len = (i: number, j: number) => words.slice(i, j).join(' ').length;
  const dp = Array.from({ length: n + 1 }, () => new Array<number>(words.length + 1).fill(Infinity));
  const cut = Array.from({ length: n + 1 }, () => new Array<number>(words.length + 1).fill(0));
  dp[0][0] = 0;
  for (let k = 1; k <= n; k++)
    for (let j = k; j <= words.length; j++)
      for (let i = k - 1; i < j; i++) {
        const c = dp[k - 1][i] + (len(i, j) - target) ** 2;
        if (c < dp[k][j]) { dp[k][j] = c; cut[k][j] = i; }
      }
  const lines: string[] = [];
  let j = words.length;
  for (let k = n; k >= 1; k--) {
    const i = cut[k][j];
    lines.unshift(words.slice(i, j).join(' '));
    j = i;
  }
  return lines;
}
