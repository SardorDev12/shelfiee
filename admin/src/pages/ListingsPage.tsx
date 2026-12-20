import { useEffect, useState } from 'react';

import { Chip, ConfirmDialog, Cover, Dropdown, Empty, Skeleton, useToast } from '../components/ui';
import { adminApi, type AdminListing, type ListingFilter, type ListingSort } from '../lib/adminApi';
import { countLine, displayEmail, errorMessage, money } from '../lib/format';
import { useAsync, useDebounced } from '../lib/useAsync';

const FILTERS: { value: ListingFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'exchange', label: 'Exchange' },
  { value: 'sale', label: 'Sale' },
  { value: 'reported', label: 'Reported' },
];

const SORTS: { value: ListingSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'reports', label: 'Most reports' },
];

const PAGE = 50;

export function ListingsPage({ seed, total }: { seed: { query: string; n: number } | null; total: number | null }) {
  const toast = useToast();
  const [search, setSearch] = useState(seed?.query ?? '');
  const [filter, setFilter] = useState<ListingFilter>('all');
  const [sort, setSort] = useState<ListingSort>('newest');
  const [limit, setLimit] = useState(PAGE);
  const [removing, setRemoving] = useState<AdminListing | null>(null);
  const [busy, setBusy] = useState(false);
  const query = useDebounced(search.trim());

  useEffect(() => {
    if (seed) setSearch(seed.query);
  }, [seed]);
  useEffect(() => setLimit(PAGE), [query, filter, sort]);

  const listings = useAsync(() => adminApi.listListings(query, filter, sort, limit, 0), [query, filter, sort, limit]);
  const rows = listings.data;

  async function unlist(listing: AdminListing) {
    setBusy(true);
    try {
      await adminApi.unlist(listing.user_book_id);
      toast(`“${listing.title}” is off discovery`);
      setRemoving(null);
      listings.reload();
    } catch (cause) {
      toast(errorMessage(cause), { error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="sub">
        Everything people have put up for exchange or sale.{' '}
        <b>{countLine('listings', total, rows ? rows.length : null, Boolean(rows && rows.length >= limit))}</b>
      </p>
      <div className="toolbar">
        <input className="in" placeholder="Search by title or seller" aria-label="Search listings" value={search} onChange={(e) => setSearch(e.target.value)} />
        {FILTERS.map((item) => (
          <button key={item.value} className="pill" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>
            {item.label}
          </button>
        ))}
        <span className="right">
          <Dropdown label="Sort" value={sort} options={SORTS} onChange={setSort} />
        </span>
      </div>
      {listings.error ? <p className="err">{listings.error}</p> : null}
      <div className="card tw">
        {!rows ? (
          <Skeleton rows={6} />
        ) : rows.length === 0 ? (
          <Empty title="No listings match">Try another search or filter.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Book</th>
                <th>Type</th>
                <th>Seller</th>
                <th>Listed</th>
                <th>Reports</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((listing) => (
                <tr key={listing.user_book_id} style={{ cursor: 'default' }}>
                  <td>
                    <div className="u">
                      <Cover url={listing.cover_url} />
                      <div>
                        <b>{listing.title}</b>
                        <div className="muted">{listing.authors.join(', ') || '—'}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <Chip tone="p">{listing.availability_type}</Chip>
                    {listing.sale_price ? <div className="muted">{money(listing.sale_price)}</div> : null}
                  </td>
                  <td>
                    {listing.owner_name}
                    <div className="muted">{displayEmail(listing.owner_email)}</div>
                  </td>
                  <td>{listing.listed_at ? new Date(listing.listed_at).toLocaleDateString() : '—'}</td>
                  <td>{listing.open_report_count > 0 ? <Chip tone="d">{listing.open_report_count} open</Chip> : <span className="muted">—</span>}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn" onClick={() => setRemoving(listing)}>
                      Unlist
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {rows && rows.length >= limit ? (
          <div className="more">
            <button className="btn" onClick={() => setLimit(limit + PAGE)} disabled={listings.loading}>
              {listings.loading ? 'Loading…' : 'Load more'}
            </button>
          </div>
        ) : null}
      </div>

      {removing ? (
        <ConfirmDialog
          title={`Unlist “${removing.title}”?`}
          body={`It leaves discovery but stays in ${removing.owner_name}'s library. This is recorded in the audit log.`}
          confirmLabel="Unlist"
          danger
          busy={busy}
          onCancel={() => setRemoving(null)}
          onConfirm={() => void unlist(removing)}
        />
      ) : null}
    </>
  );
}
