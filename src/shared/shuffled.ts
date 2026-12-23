/** Deals from a list in a shuffled order that never gives the same one twice running. */
export function shuffled(items: readonly string[]): () => string {
  let left: string[] = [];
  let last = "";
  return () => {
    if (left.length === 0) left = items.filter((s) => s !== last);
    last = left.splice(Math.floor(Math.random() * left.length), 1)[0] ?? "";
    return last;
  };
}
