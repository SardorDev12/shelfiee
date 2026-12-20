import { useEffect, useState, type FormEvent } from 'react';

import { PasswordInput } from '../components/PasswordInput';
import { Avatar, Chip, ConfirmDialog, Drawer, Dropdown, Empty, Modal, Skeleton, useToast } from '../components/ui';
import { adminApi, type AdminUser, type UserFilter, type UserSort } from '../lib/adminApi';
import { countLine, displayEmail, errorMessage } from '../lib/format';
import { useAsync, useDebounced } from '../lib/useAsync';

const FILTERS: { value: UserFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'banned', label: 'Banned' },
  { value: 'admins', label: 'Admins' },
  { value: 'regular', label: 'Regular' },
];

const SORTS: { value: UserSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'books', label: 'Most books' },
  { value: 'listings', label: 'Most listings' },
];

const PAGE = 50;

type Pending =
  | { kind: 'ban'; users: AdminUser[] }
  | { kind: 'unban'; user: AdminUser }
  | { kind: 'delete'; users: AdminUser[] }
  | { kind: 'admin'; user: AdminUser };

export function UsersPage({
  currentUserId,
  onViewBooks,
  seed,
  total,
}: {
  currentUserId: string;
  onViewBooks: (user: AdminUser) => void;
  seed: { query: string; n: number } | null;
  total: number | null;
}) {
  const toast = useToast();
  const [search, setSearch] = useState(seed?.query ?? '');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [sort, setSort] = useState<UserSort>('newest');
  const [limit, setLimit] = useState(PAGE);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<AdminUser | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const query = useDebounced(search.trim());

  useEffect(() => {
    if (seed) setSearch(seed.query);
  }, [seed]);
  useEffect(() => {
    setLimit(PAGE);
    setPicked(new Set());
  }, [query, filter, sort]);

  const users = useAsync(() => adminApi.listUsers(query, filter, sort, limit, 0), [query, filter, sort, limit]);
  const rows = users.data;
  const canAct = (user: AdminUser) => user.user_id !== currentUserId && !user.is_admin;
  const selectable = (rows ?? []).filter(canAct);
  const allPicked = selectable.length > 0 && selectable.every((u) => picked.has(u.user_id));

  function toggle(id: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function run(work: () => Promise<unknown>, done: string, undo?: () => Promise<unknown>) {
    setBusy(true);
    try {
      await work();
      toast(
        done,
        undo
          ? {
              action: {
                label: 'Undo',
                run: () =>
                  void undo()
                    .then(() => {
                      toast('Undone');
                      users.reload();
                    })
                    .catch((cause: unknown) => toast(errorMessage(cause), { error: true })),
              },
            }
          : undefined
      );
      setPending(null);
      setOpen(null);
      setPicked(new Set());
      users.reload();
    } catch (cause) {
      toast(errorMessage(cause), { error: true });
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    if (!pending) return;
    if (pending.kind === 'ban') {
      const targets = pending.users;
      void run(
        async () => {
          for (const user of targets) await adminApi.setBan(user.user_id, true);
        },
        targets.length === 1 ? `${targets[0].display_name || targets[0].email} banned` : `${targets.length} users banned`,
        async () => {
          for (const user of targets) await adminApi.setBan(user.user_id, false);
        }
      );
    } else if (pending.kind === 'unban') {
      const user = pending.user;
      void run(() => adminApi.setBan(user.user_id, false), 'User unbanned');
    } else if (pending.kind === 'delete') {
      const targets = pending.users;
      void run(async () => {
        // One at a time, so a failure part-way says how many were already removed.
        let removed = 0;
        try {
          for (const user of targets) {
            await adminApi.deleteUser(user.user_id);
            removed += 1;
          }
        } catch (cause) {
          users.reload();
          throw new Error(`${removed} of ${targets.length} deleted. ${errorMessage(cause)}`);
        }
      }, targets.length === 1 ? 'Account deleted' : `${targets.length} accounts deleted`);
    } else {
      const user = pending.user;
      void run(() => adminApi.setAdmin(user.user_id, !user.is_admin), user.is_admin ? 'Admin access removed' : 'Admin access granted');
    }
  }

  const bulkUsers = selectable.filter((u) => picked.has(u.user_id));

  return (
    <>
      <p className="sub">
        Find a person, see their activity, act on the account.{' '}
        <b>{countLine('users', total, rows ? rows.length : null, Boolean(rows && rows.length >= limit))}</b>
      </p>
      <div className={`bulk${picked.size ? ' on' : ''}`}>
        <b>{picked.size} selected</b>
        <span style={{ flex: 1 }} />
        <button className="btn" onClick={() => setPending({ kind: 'ban', users: bulkUsers })}>
          Ban selected…
        </button>
        <button className="btn" onClick={() => setPending({ kind: 'delete', users: bulkUsers })}>
          Delete selected…
        </button>
        <button className="btn g" onClick={() => setPicked(new Set())}>
          Clear
        </button>
      </div>
      <div className="toolbar">
        <input className="in" placeholder="Search name or email" aria-label="Search users" value={search} onChange={(e) => setSearch(e.target.value)} />
        {FILTERS.map((item) => (
          <button key={item.value} className="pill" aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>
            {item.label}
          </button>
        ))}
        <span className="right">
          <Dropdown label="Sort" value={sort} options={SORTS} onChange={setSort} />
          <button className="btn p" onClick={() => setCreating(true)}>
            + New admin
          </button>
        </span>
      </div>
      {users.error ? <p className="err">{users.error}</p> : null}
      <div className="card tw">
        {!rows ? (
          <Skeleton rows={6} />
        ) : rows.length === 0 ? (
          <Empty title="No users match">Try another search or filter.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th className="c">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allPicked}
                    onChange={() => setPicked(allPicked ? new Set() : new Set(selectable.map((u) => u.user_id)))}
                  />
                </th>
                <th>User</th>
                <th>Status</th>
                <th>Books</th>
                <th>Listings</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => (
                <tr key={user.user_id} onClick={() => setOpen(user)}>
                  <td className="c" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${user.display_name || user.email}`}
                      disabled={!canAct(user)}
                      checked={picked.has(user.user_id)}
                      onChange={() => toggle(user.user_id)}
                    />
                  </td>
                  <td>
                    <div className="u">
                      <Avatar name={user.display_name || displayEmail(user.email)} />
                      <div>
                        <b>{user.display_name || '—'}</b>
                        <div className="muted">{displayEmail(user.email)}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    {user.is_admin ? <Chip tone="p">Admin</Chip> : null} {user.is_banned ? <Chip tone="d">Banned</Chip> : null}
                    {!user.is_admin && !user.is_banned ? <Chip tone="o">Active</Chip> : null}
                  </td>
                  <td>{user.book_count}</td>
                  <td>{user.listing_count}</td>
                  <td>{new Date(user.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {rows && rows.length >= limit ? (
          <div className="more">
            <button className="btn" onClick={() => setLimit(limit + PAGE)} disabled={users.loading}>
              {users.loading ? 'Loading…' : 'Load more'}
            </button>
          </div>
        ) : null}
      </div>

      {open ? (
        <Drawer label="User details" onClose={() => setOpen(null)}>
          <div className="u">
            <Avatar name={open.display_name || displayEmail(open.email)} large />
            <div>
              <b style={{ fontSize: 16 }}>{open.display_name || '—'}</b>
              <div className="muted">{displayEmail(open.email)}</div>
            </div>
          </div>
          <div>
            {open.is_admin ? <Chip tone="p">Admin</Chip> : null} {open.is_banned ? <Chip tone="d">Banned</Chip> : null}
            {!open.is_admin && !open.is_banned ? <Chip tone="o">Active</Chip> : null}
          </div>
          <div className="kpis">
            <div className="card k">
              <small>Books</small>
              <b>{open.book_count}</b>
            </div>
            <div className="card k">
              <small>Listings</small>
              <b>{open.listing_count}</b>
            </div>
          </div>
          <div className="muted">Joined {new Date(open.created_at).toLocaleDateString()}</div>
          <div className="acts">
            <button className="btn" disabled={open.book_count === 0} onClick={() => onViewBooks(open)}>
              View their books
            </button>
            <button className="btn" disabled={open.user_id === currentUserId && open.is_admin} onClick={() => setPending({ kind: 'admin', user: open })}>
              {open.is_admin ? 'Remove admin access…' : 'Make admin…'}
            </button>
          </div>
          <div>
            <div className="label">Danger zone</div>
            <div className="acts">
              {open.is_banned ? (
                <button className="btn" disabled={!canAct(open)} onClick={() => setPending({ kind: 'unban', user: open })}>
                  Unban…
                </button>
              ) : (
                <button className="btn d" disabled={!canAct(open)} onClick={() => setPending({ kind: 'ban', users: [open] })}>
                  Ban user…
                </button>
              )}
              <button className="btn" disabled={!canAct(open)} onClick={() => setPending({ kind: 'delete', users: [open] })}>
                Delete account…
              </button>
            </div>
            {!canAct(open) ? <div className="muted" style={{ marginTop: 6, fontSize: 12 }}>Admins and your own account cannot be banned or deleted here.</div> : null}
          </div>
        </Drawer>
      ) : null}

      {pending?.kind === 'ban' ? (
        <ConfirmDialog
          title={pending.users.length === 1 ? `Ban ${pending.users[0].display_name || displayEmail(pending.users[0].email)}?` : `Ban ${pending.users.length} users?`}
          body="They cannot sign in until you unban them. This is recorded in the audit log, and you can undo it right after."
          confirmLabel={pending.users.length === 1 ? 'Ban user' : 'Ban users'}
          danger
          word={pending.users.length === 1 ? 'BAN' : `BAN ${pending.users.length}`}
          busy={busy}
          onCancel={() => setPending(null)}
          onConfirm={confirm}
        />
      ) : null}
      {pending?.kind === 'unban' ? (
        <ConfirmDialog title={`Unban ${pending.user.display_name || displayEmail(pending.user.email)}?`} body="They can sign in again." confirmLabel="Unban" busy={busy} onCancel={() => setPending(null)} onConfirm={confirm} />
      ) : null}
      {pending?.kind === 'delete' ? (
        <ConfirmDialog
          title={pending.users.length === 1 ? `Delete ${pending.users[0].display_name || displayEmail(pending.users[0].email)}?` : `Delete ${pending.users.length} accounts?`}
          body={
            pending.users.length === 1
              ? 'This permanently deletes the account and everything in it. It cannot be undone.'
              : `This permanently deletes ${pending.users.length} accounts and everything in them (${pending.users.reduce((sum, u) => sum + u.book_count, 0)} books in total). It cannot be undone.`
          }
          confirmLabel={pending.users.length === 1 ? 'Delete account' : 'Delete accounts'}
          danger
          word={pending.users.length === 1 ? 'DELETE' : `DELETE ${pending.users.length}`}
          busy={busy}
          onCancel={() => setPending(null)}
          onConfirm={confirm}
        />
      ) : null}
      {pending?.kind === 'admin' ? (
        <ConfirmDialog
          title={pending.user.is_admin ? `Remove admin access from ${pending.user.email}?` : `Make ${pending.user.email} an admin?`}
          body={pending.user.is_admin ? 'They keep their account but lose access to this panel.' : 'They get full access to this panel, including bans and deletions.'}
          confirmLabel={pending.user.is_admin ? 'Remove access' : 'Make admin'}
          danger={!pending.user.is_admin}
          busy={busy}
          onCancel={() => setPending(null)}
          onConfirm={confirm}
        />
      ) : null}
      {creating ? (
        <CreateAdminDialog
          onDone={() => {
            setCreating(false);
            toast('Admin account created');
            users.reload();
          }}
          onCancel={() => setCreating(false)}
        />
      ) : null}
    </>
  );
}

function CreateAdminDialog({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await adminApi.createAdmin(email.trim(), password, displayName.trim());
      onDone();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal label="New admin" onClose={onCancel}>
      <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
        <h3>New admin</h3>
        <label className="f">
          Email
          <input className="in" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="f">
          Display name
          <input className="in" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </label>
        <label className="f">
          Password (12+ characters)
          <PasswordInput minLength={12} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error ? <p className="err" style={{ padding: 0 }}>{error}</p> : null}
        <div className="acts" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn p" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create admin'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
