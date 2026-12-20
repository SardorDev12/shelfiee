import { useEffect, useState } from 'react';

import { Chip, ConfirmDialog, Cover, Drawer, Dropdown, Empty, Skeleton, useToast } from '../components/ui';
import { adminApi, type AdminBook, type BookFilter, type BookSort, type BookUpdate } from '../lib/adminApi';
import { countLine, displayEmail, errorMessage } from '../lib/format';
import { useAsync, useDebounced } from '../lib/useAsync';

const FILTERS: { value: BookFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'no_cover', label: 'No cover' },
  { value: 'no_authors', label: 'No author' },
];

const SORTS: { value: BookSort; label: string }[] = [
  { value: 'title', label: 'Title A–Z' },
  { value: 'title_desc', label: 'Title Z–A' },
  { value: 'newest', label: 'Recently added' },
  { value: 'oldest', label: 'Oldest added' },
  { value: 'year_desc', label: 'Year: newest' },
  { value: 'year_asc', label: 'Year: oldest' },
];

const PAGE = 50;

export type BookOwner = { id: string; name: string };

export function BooksPage({
  owner,
  onClearOwner,
  seed,
  total,
}: {
  owner: BookOwner | null;
  onClearOwner: () => void;
  seed: { query: string; n: number } | null;
  total: number | null;
}) {
  const toast = useToast();
  const [search, setSearch] = useState(seed?.query ?? '');
  const [filter, setFilter] = useState<BookFilter>('all');
  const [sort, setSort] = useState<BookSort>('title');
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<AdminBook | null>(null);
  const [deleting, setDeleting] = useState<AdminBook | null>(null);
  const [busy, setBusy] = useState(false);
  const query = useDebounced(search.trim());

  useEffect(() => {
    if (seed) setSearch(seed.query);
  }, [seed]);
  useEffect(() => setLimit(PAGE), [query, filter, sort, owner?.id]);

  const books = useAsync(() => adminApi.listBooks(query, filter, sort, owner?.id ?? null, limit, 0), [query, filter, sort, owner?.id, limit]);
  const rows = books.data;

  async function save(book: AdminBook, update: BookUpdate) {
    setBusy(true);
    try {
      await adminApi.updateBook(book.id, update);
      toast('Book saved');
      setEditing(null);
      books.reload();
    } catch (cause) {
      toast(errorMessage(cause), { error: true });
    } finally {
      setBusy(false);
    }
  }

  async function remove(book: AdminBook) {
    setBusy(true);
    try {
      await adminApi.deleteBook(book.id);
      toast(`“${book.title}” deleted`);
      setDeleting(null);
      setEditing(null);
      books.reload();
    } catch (cause) {
      toast(errorMessage(cause), { error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="sub">
        Every copy of every book. Fix data here; edits open beside the list so you keep your place.{' '}
        <b>{countLine('books', owner ? null : total, rows ? rows.length : null, Boolean(rows && rows.length >= limit))}</b>
      </p>
      <div className="toolbar">
        <input className="in" placeholder="Search title, author or owner" aria-label="Search books" value={search} onChange={(e) => setSearch(e.target.value)} />
        {FILTERS.map((item) => (
          <button key={item.value} className="pill" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>
            {item.label}
          </button>
        ))}
        {owner ? (
          <button className="pill" aria-pressed="true" onClick={onClearOwner} aria-label="Show every user's books">
            Books of {owner.name} ×
          </button>
        ) : null}
        <span className="right">
          <Dropdown label="Sort" value={sort} options={SORTS} onChange={setSort} />
        </span>
      </div>
      {books.error ? <p className="err">{books.error}</p> : null}
      <div className="card tw">
        {!rows ? (
          <Skeleton rows={6} />
        ) : rows.length === 0 ? (
          <Empty title="No books match">Try another search or filter.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Book</th>
                <th>Owner</th>
                <th>Publisher</th>
                <th>Year</th>
                <th>Data</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((book) => (
                <tr key={book.id} onClick={() => setEditing(book)}>
                  <td>
                    <div className="u">
                      <Cover url={book.cover_url} />
                      <div>
                        <b>{book.title}</b>
                        <div className="muted">{book.authors.join(', ') || '—'}</div>
                      </div>
                    </div>
                  </td>
                  <td>{book.owner_name || displayEmail(book.owner_email)}</td>
                  <td>{book.publisher || '—'}</td>
                  <td>{book.publication_year ?? '—'}</td>
                  <td>
                    {!book.cover_url ? <Chip tone="w">No cover</Chip> : null} {book.authors.length === 0 ? <Chip tone="w">No author</Chip> : null}
                    {book.cover_url && book.authors.length > 0 ? <Chip tone="o">Complete</Chip> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {rows && rows.length >= limit ? (
          <div className="more">
            <button className="btn" onClick={() => setLimit(limit + PAGE)} disabled={books.loading}>
              {books.loading ? 'Loading…' : 'Load more'}
            </button>
          </div>
        ) : null}
      </div>

      {editing ? (
        <Drawer label="Edit book" onClose={() => setEditing(null)}>
          <BookForm key={editing.id} book={editing} busy={busy} onSave={(update) => void save(editing, update)} onCancel={() => setEditing(null)} onDelete={() => setDeleting(editing)} />
        </Drawer>
      ) : null}
      {deleting ? (
        <ConfirmDialog
          title={`Delete “${deleting.title}”?`}
          body="This removes the copy from the catalog entirely and cannot be undone."
          confirmLabel="Delete book"
          danger
          word="DELETE"
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => void remove(deleting)}
        />
      ) : null}
    </>
  );
}

function BookForm({ book, busy, onSave, onCancel, onDelete }: { book: AdminBook; busy: boolean; onSave: (update: BookUpdate) => void; onCancel: () => void; onDelete: () => void }) {
  const [title, setTitle] = useState(book.title);
  const [subtitle, setSubtitle] = useState(book.subtitle ?? '');
  const [authors, setAuthors] = useState(book.authors.join(', '));
  const [publisher, setPublisher] = useState(book.publisher ?? '');
  const [year, setYear] = useState(book.publication_year?.toString() ?? '');
  const [language, setLanguage] = useState(book.language ?? '');
  const [coverUrl, setCoverUrl] = useState(book.cover_url ?? '');
  const [description, setDescription] = useState(book.description ?? '');

  function submit() {
    const parsedYear = Number(year);
    onSave({
      title: title.trim(),
      subtitle: subtitle.trim() || null,
      authors: authors.split(',').map((a) => a.trim()).filter(Boolean),
      publisher: publisher.trim() || null,
      publication_year: Number.isFinite(parsedYear) && parsedYear > 0 ? parsedYear : null,
      language: language.trim() || null,
      cover_url: coverUrl.trim() || null,
      description: description.trim() || null,
    });
  }

  return (
    <>
      <div className="acts">
        <Cover url={coverUrl.trim() || null} large />
        <div>
          <b style={{ fontSize: 16 }}>Edit book</b>
          <div className="muted">Copy owned by {book.owner_name || displayEmail(book.owner_email)}</div>
        </div>
      </div>
      <Field label="Title" value={title} onChange={setTitle} />
      <Field label="Subtitle" value={subtitle} onChange={setSubtitle} />
      <Field label="Authors (comma separated)" value={authors} onChange={setAuthors} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <Field label="Publisher" value={publisher} onChange={setPublisher} />
        <Field label="Year" value={year} onChange={setYear} />
      </div>
      <Field label="Language (uz / ru / en…)" value={language} onChange={setLanguage} />
      <Field label="Cover URL" value={coverUrl} onChange={setCoverUrl} />
      <label className="f">
        Description
        <textarea className="in" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <div className="acts">
        <button className="btn p" disabled={busy || !title.trim()} onClick={submit}>
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn d" style={{ marginLeft: 'auto' }} onClick={onDelete}>
          Delete…
        </button>
      </div>
    </>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="f">
      {label}
      <input className="in" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
