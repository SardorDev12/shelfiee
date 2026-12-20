import { useEffect, useMemo, useState } from 'react';

import { Dropdown, Empty, Skeleton } from '../components/ui';
import { adminApi, type AuditSort } from '../lib/adminApi';
import { ACTION_LABELS, actionTone, describeAction } from '../lib/audit';
import { dayLabel } from '../lib/format';
import { useAsync } from '../lib/useAsync';

const ACTION_OPTIONS = [{ value: '', label: 'All actions' }, ...Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label }))];
const SORTS: { value: AuditSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
];
const PAGE = 100;

export function AuditLogPage() {
  const [action, setAction] = useState('');
  const [sort, setSort] = useState<AuditSort>('newest');
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [action, sort]);

  const log = useAsync(() => adminApi.listAuditLog(action || null, sort, limit, 0), [action, sort, limit]);
  const rows = log.data;

  const groups = useMemo(() => {
    const out: { day: string; items: NonNullable<typeof rows> }[] = [];
    for (const row of rows ?? []) {
      const day = dayLabel(row.created_at);
      const last = out[out.length - 1];
      if (last && last.day === day) last.items.push(row);
      else out.push({ day, items: [row] });
    }
    return out;
  }, [rows]);

  return (
    <>
      <p className="sub">Every admin action, with who did it. Nothing here can be edited.</p>
      <div className="toolbar">
        <Dropdown label="Action" value={action} options={ACTION_OPTIONS} onChange={setAction} />
        <span className="right">
          <Dropdown label="Sort" value={sort} options={SORTS} onChange={setSort} />
        </span>
      </div>
      {log.error ? <p className="err">{log.error}</p> : null}
      <div className="card" style={{ paddingBottom: 8 }}>
        {!rows ? (
          <Skeleton rows={6} />
        ) : rows.length === 0 ? (
          <Empty title={action ? 'No actions of this kind' : 'No admin actions yet'} />
        ) : (
          groups.map((group) => (
            <div key={group.day}>
              <div className="day">{group.day.toUpperCase()}</div>
              {group.items.map((row) => (
                <div key={row.id} className="ev">
                  <span className={`dot ${actionTone(row.action) ?? ''}`} />
                  <div style={{ minWidth: 0 }}>
                    <b>{row.admin_name || 'An admin'}</b> · {describeAction(row)}
                    {row.target_id ? <code> {row.target_id.slice(0, 8)}</code> : null}
                    {row.details ? <div className="muted" style={{ overflowWrap: 'anywhere', fontSize: 12 }}>{JSON.stringify(row.details)}</div> : null}
                  </div>
                  <span className="muted">{new Date(row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              ))}
            </div>
          ))
        )}
        {rows && rows.length >= limit ? (
          <div className="more">
            <button className="btn" onClick={() => setLimit(limit + PAGE)} disabled={log.loading}>
              {log.loading ? 'Loading…' : 'Load more'}
            </button>
          </div>
        ) : null}
      </div>
    </>
  );
}
