import { useEffect, useMemo, useState } from 'react';

import { adminApi } from '../lib/adminApi';
import { displayEmail } from '../lib/format';
import { useDebounced } from '../lib/useAsync';
import { Modal } from './ui';

export type Section = 'overview' | 'reports' | 'listings' | 'books' | 'users' | 'sources' | 'audit';

export const SECTION_LABELS: Record<Section, string> = {
  overview: 'Overview',
  reports: 'Reports',
  listings: 'Listings',
  books: 'Books',
  users: 'Users',
  sources: 'Sign-up sources',
  audit: 'Audit log',
};

type Item = { kind: string; label: string; sub?: string; section: Section; query?: string };

const PAGES: Item[] = (Object.keys(SECTION_LABELS) as Section[]).map((section) => ({
  kind: 'Page',
  label: SECTION_LABELS[section],
  section,
}));

/** ⌘K / Ctrl+K: jump to a page, or search users, books and listings at once. */
export function CommandPalette({ onClose, onGo }: { onClose: () => void; onGo: (section: Section, query?: string) => void }) {
  const [text, setText] = useState('');
  const query = useDebounced(text.trim(), 250);
  const [found, setFound] = useState<Item[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (query.length < 2) {
      setFound([]);
      return;
    }
    let alive = true;
    Promise.allSettled([
      adminApi.listUsers(query, 'all', 'newest', 4),
      adminApi.listBooks(query, 'all', 'title', null, 4),
      adminApi.listListings(query, 'all', 'newest', 4),
    ]).then(([users, books, listings]) => {
      if (!alive) return;
      const items: Item[] = [];
      if (users.status === 'fulfilled')
        for (const user of users.value) items.push({ kind: 'User', label: user.display_name || displayEmail(user.email), sub: displayEmail(user.email), section: 'users', query: user.email });
      if (books.status === 'fulfilled')
        for (const book of books.value) items.push({ kind: 'Book', label: book.title, sub: book.authors.join(', '), section: 'books', query: book.title });
      if (listings.status === 'fulfilled')
        for (const listing of listings.value) items.push({ kind: 'Listing', label: listing.title, sub: listing.owner_name, section: 'listings', query: listing.title });
      setFound(items);
    });
    return () => {
      alive = false;
    };
  }, [query]);

  const items = useMemo(() => {
    const lower = text.trim().toLowerCase();
    const pages = PAGES.filter((page) => !lower || page.label.toLowerCase().includes(lower));
    return [...pages, ...found];
  }, [text, found]);

  useEffect(() => setActive(0), [items.length]);

  function choose(item: Item | undefined) {
    if (!item) return;
    onGo(item.section, item.query);
    onClose();
  }

  return (
    <Modal label="Search" onClose={onClose} top>
      <input
        className="in"
        autoFocus
        placeholder="Jump to a page, or search users, books and listings…"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((value) => Math.min(items.length - 1, value + 1));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((value) => Math.max(0, value - 1));
          } else if (event.key === 'Enter') {
            choose(items[active]);
          }
        }}
      />
      <div className="res" role="listbox">
        {items.length === 0 ? (
          <div className="empty">No matches</div>
        ) : (
          items.map((item, index) => (
            <button key={`${item.kind}-${item.label}-${index}`} role="option" aria-selected={index === active} onClick={() => choose(item)}>
              <span className="chip">{item.kind}</span>
              <span>{item.label}</span>
              {item.sub ? <small>{item.sub}</small> : <small>↵</small>}
            </button>
          ))
        )}
      </div>
    </Modal>
  );
}
