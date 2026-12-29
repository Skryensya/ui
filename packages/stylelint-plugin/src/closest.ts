/** Edits between two names, counting a swap of neighbours (`raduis`) as one. */
function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      rows[i]![j] = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + (same ? 0 : 1));
      if (!same && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i]![j] = Math.min(rows[i]![j]!, rows[i - 2]![j - 2]! + 1);
    }
  }
  return rows[a.length]![b.length]!;
}

/** The name someone most likely meant, or undefined when nothing is close enough to be worth saying. */
export function closest(name: string, candidates: readonly string[], limit = 3): string | undefined {
  let best: string | undefined;
  let edits = limit + 1;
  for (const candidate of candidates) {
    if (Math.abs(candidate.length - name.length) >= edits) continue;
    const found = distance(name, candidate);
    if (found < edits) [best, edits] = [candidate, found];
  }
  return best;
}
