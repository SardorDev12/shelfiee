import { router } from 'expo-router';

/**
 * Adding a book is a page of its own (add/index → AddBookScreen), not a pop-up: one screen with the title and
 * author first, the reading status, and the rest under "More details". Only the title is required.
 * There is no catalogue search: books are typed in by hand.
 */

/** What the form starts with ("not found — add it", or "Sotib oldim" on the wishlist). */
export type AddParams = {
  title?: string;
  /** Comma-separated, as typed in the form. */
  authors?: string;
  /** The book came from the wishlist: it will be removed from there once added. */
  fromWishlist?: boolean;
};

let pending: AddParams = {};

/** The values set by the latest openAddBook() — read once by the page. */
export function takePendingAddParams(): AddParams {
  const params = pending;
  pending = {};
  return params;
}

/**
 * Starts adding a book: opens the page, with the title already filled in
 * if one is given (the "not found — add it" buttons on Library and Reading).
 */
export function openAddBook(query?: string, extra?: Omit<AddParams, 'title'>) {
  pending = { ...(extra ?? {}), ...(query ? { title: query } : {}) };
  router.push('/add');
}
