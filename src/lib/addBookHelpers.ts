import { foldForSearch } from '@/lib/format';

/**
 * The book in the library that this title looks like, if any: the same words, or one title inside the
 * other. Needs three letters so a first keystroke does not match half the shelf.
 */
export function similarBook<T extends { title: string }>(entries: T[] | undefined, typed: string): T | null {
  const needle = foldForSearch(typed.trim());
  if (needle.length < 3 || !entries) return null;
  return (
    entries.find((entry) => {
      const title = foldForSearch(entry.title);
      return title === needle || title.includes(needle) || (title.length >= 5 && needle.includes(title));
    }) ?? null
  );
}
