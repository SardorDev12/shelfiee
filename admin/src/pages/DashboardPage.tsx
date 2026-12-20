import type { Section } from '../components/CommandPalette';
import { Chip, Skeleton } from '../components/ui';
import { adminApi, type AdminStats } from '../lib/adminApi';
import { actionTone, describeAction } from '../lib/audit';
import { timeAgo } from '../lib/format';
import { useAsync } from '../lib/useAsync';

const DAY = 86_400_000;

export function DashboardPage({ stats, go }: { stats: AdminStats | null; go: (section: Section) => void }) {
  const reports = useAsync(() => adminApi.listReports(), []);
  const reported = useAsync(() => adminApi.listListings('', 'reported', 'newest', 100), []);
  const recent = useAsync(() => adminApi.listAuditLog(null, 'newest', 5), []);

  const open = (reports.data ?? []).filter((report) => !report.resolved_at);
  const now = Date.now();
  const age = (report: { created_at: string }) => now - new Date(report.created_at).getTime();
  const buckets = [
    { label: 'Today', count: open.filter((r) => age(r) < DAY).length },
    { label: '1–2 days', count: open.filter((r) => age(r) >= DAY && age(r) < 3 * DAY).length },
    { label: '3+ days', count: open.filter((r) => age(r) >= 3 * DAY).length, late: true },
  ];
  const biggest = Math.max(1, ...buckets.map((b) => b.count));
  const oldest = open.length ? Math.max(...open.map(age)) : 0;
  const oldestDays = Math.floor(oldest / DAY);
  const reportedCount = reported.data?.length ?? 0;

  if (!stats) return <Skeleton rows={5} />;

  return (
    <>
      <p className="sub">What needs you today, then the numbers.</p>
      <div className="attn">
        <button className={`a${stats.open_reports === 0 ? ' o' : ''}`} onClick={() => go('reports')}>
          <b>{stats.open_reports}</b>
          <span>
            open reports{open.length ? ` · oldest is ${oldestDays < 1 ? 'from today' : `${oldestDays} day${oldestDays === 1 ? '' : 's'} old`}` : ''}
          </span>
          <em>{stats.open_reports ? 'Review the queue →' : 'All caught up'}</em>
        </button>
        <button className={`a ${reportedCount ? 'w' : 'o'}`} onClick={() => go('listings')}>
          <b>{reportedCount >= 100 ? '100+' : reportedCount}</b>
          <span>listings that have reports</span>
          <em>See listings →</em>
        </button>
        <button className="a o" onClick={() => go('users')}>
          <b>{stats.new_users_7d}</b>
          <span>new users this week</span>
          <em>See users →</em>
        </button>
      </div>

      <h2 className="h">Growth</h2>
      <div className="kpis">
        <div className="card k">
          <small>Users</small>
          <b>{stats.total_users.toLocaleString()}</b>
          <i>+{stats.new_users_7d} this week</i>
        </div>
        <div className="card k">
          <small>Books in catalog</small>
          <b>{stats.total_books.toLocaleString()}</b>
        </div>
        <div className="card k">
          <small>Active listings</small>
          <b>{stats.total_listings.toLocaleString()}</b>
          <i>+{stats.new_listings_7d} this week</i>
        </div>
        <div className="card k">
          <small>Resolved reports</small>
          <b>{stats.resolved_reports.toLocaleString()}</b>
        </div>
      </div>

      <h2 className="h">Open reports by age</h2>
      <div className="card ages">
        {buckets.map((bucket) => (
          <div key={bucket.label} className="age">
            <span>{bucket.label}</span>
            <div className="bar">
              <i className={bucket.late && bucket.count ? 'l' : ''} style={{ width: `${(bucket.count / biggest) * 100}%` }} />
            </div>
            <b>{bucket.count}</b>
          </div>
        ))}
      </div>

      <h2 className="h">Recent admin actions</h2>
      <div className="card">
        {!recent.data ? (
          <Skeleton rows={3} />
        ) : recent.data.length === 0 ? (
          <div className="empty">No admin actions yet.</div>
        ) : (
          recent.data.map((row) => (
            <div key={row.id} className="row">
              <Chip tone={actionTone(row.action)}>{describeAction(row)}</Chip>
              <span className="muted" style={{ fontFamily: 'monospace', fontSize: 12 }}>
                {row.target_id ? row.target_id.slice(0, 8) : ''}
              </span>
              <span className="muted" style={{ marginLeft: 'auto' }}>
                {row.admin_name || 'admin'} · {timeAgo(row.created_at)}
              </span>
            </div>
          ))
        )}
      </div>
    </>
  );
}
