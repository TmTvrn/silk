/**
 * Drops whatever fails the test, in place and in order. The world is filtered
 * 120 times a second and is almost always unchanged, so this makes no garbage.
 */
export function retain<T>(items: T[], keep: (item: T) => boolean): void {
  let kept = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as T;
    if (!keep(item)) continue;
    if (kept !== i) items[kept] = item;
    kept++;
  }
  if (items.length !== kept) items.length = kept;
}

export function remove<T>(items: T[], item: T): void {
  const i = items.indexOf(item);
  if (i >= 0) items.splice(i, 1);
}
