// Fractional ordering: new position = midpoint of neighbours.
export function between(prev, next) {
  if (prev == null && next == null) return 1000;
  if (prev == null) return next / 2;
  if (next == null) return prev + 1000;
  return (prev + next) / 2;
}
export const byPosition = (a, b) => a.position - b.position;
