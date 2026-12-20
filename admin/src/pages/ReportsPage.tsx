import { useCallback, useEffect, useMemo, useState } from 'react';

import { Chip, ConfirmDialog, Empty, Skeleton, useToast } from '../components/ui';
import { adminApi, type AdminReport } from '../lib/adminApi';
import { errorMessage, humanize, timeAgo } from '../lib/format';
import { useAsync } from '../lib/useAsync';

type Filter = 'open' | 'resolved';

export function ReportsPage({ onChanged }: { onChanged: () => void }) {
  const toast = useToast();
  const reports = useAsync(() => adminApi.listReports(), []);
  const [filter, setFilter] = useState<Filter>('open');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [banning, setBanning] = useState<AdminReport | null>(null);

  const all = reports.data ?? [];
  const open = useMemo(() => all.filter((r) => !r.resolved_at).sort((a, b) => a.created_at.localeCompare(b.created_at)), [all]);
  const resolved = useMemo(() => all.filter((r) => r.resolved_at).sort((a, b) => b.created_at.localeCompare(a.created_at)), [all]);
  const list = filter === 'open' ? open : resolved;
  const selected = list.find((r) => r.report_id === selectedId) ?? list[0] ?? null;

  const finish = useCallback(() => {
    reports.reload();
    onChanged();
  }, [reports, onChanged]);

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
                      finish();
                    })
                    .catch((cause: unknown) => toast(errorMessage(cause), { error: true })),
              },
            }
          : undefined
      );
      finish();
    } catch (cause) {
      toast(errorMessage(cause), { error: true });
    } finally {
      setBusy(false);
    }
  }

  const resolve = useCallback(
    (report: AdminReport) => {
      if (busy || report.resolved_at) return;
      const index = open.findIndex((r) => r.report_id === report.report_id);
      const next = open[index + 1] ?? open[index - 1];
      void run(() => adminApi.resolveReport(report.report_id), 'Report resolved').then(() => setSelectedId(next?.report_id ?? null));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy, open]
  );

  // J / K move through the queue, R resolves the selected report.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(target.tagName) || event.metaKey || event.ctrlKey) return;
      const index = selected ? list.findIndex((r) => r.report_id === selected.report_id) : -1;
      if (event.key === 'j') setSelectedId(list[Math.min(list.length - 1, index + 1)]?.report_id ?? null);
      if (event.key === 'k') setSelectedId(list[Math.max(0, index - 1)]?.report_id ?? null);
      if (event.key === 'r' && selected && filter === 'open') resolve(selected);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [list, selected, filter, resolve]);

  const ownerHistory = selected ? all.filter((r) => r.owner_id === selected.owner_id && r.report_id !== selected.report_id) : [];

  return (
    <>
      <p className="sub">Work from the top. Each report shows what was reported, who reported it and the seller’s history.</p>
      <div className="toolbar">
        <button className="pill" aria-pressed={filter === 'open'} onClick={() => setFilter('open')}>
          Open {open.length}
        </button>
        <button className="pill" aria-pressed={filter === 'resolved'} onClick={() => setFilter('resolved')}>
          Resolved {resolved.length}
        </button>
        <span className="muted right">{filter === 'open' ? 'Oldest first' : 'Newest first'}</span>
      </div>
      {reports.error ? <p className="err">{reports.error}</p> : null}
      {!reports.data ? (
        <div className="card">
          <Skeleton rows={5} />
        </div>
      ) : (
        <div className="split">
          <div className="card" style={{ overflow: 'hidden' }} role="listbox" aria-label="Reports">
            {list.length === 0 ? (
              <Empty title={filter === 'open' ? 'All caught up' : 'Nothing resolved yet'}>
                {filter === 'open' ? 'New reports appear here and as a count in the sidebar.' : null}
              </Empty>
            ) : (
              list.map((report) => (
                <button
                  key={report.report_id}
                  className="qi"
                  role="option"
                  aria-selected={selected?.report_id === report.report_id}
                  onClick={() => setSelectedId(report.report_id)}
                >
                  <div className="t">
                    <Chip tone={report.resolved_at ? 'o' : 'w'}>{report.resolved_at ? 'Resolved' : humanize(report.reason)}</Chip>
                    <small>{timeAgo(report.created_at)}</small>
                  </div>
                  <b>{report.book_title}</b>
                  <small>
                    Listed by {report.owner_name} · reported by {report.reporter_name}
                  </small>
                </button>
              ))
            )}
          </div>

          <div className="card detail">
            {!selected ? (
              <Empty title="Select a report" />
            ) : (
              <>
                <div className="acts">
                  <h3 style={{ fontSize: 17 }}>{selected.book_title}</h3>
                  <Chip tone={selected.resolved_at ? 'o' : 'w'}>{selected.resolved_at ? 'Resolved' : humanize(selected.reason)}</Chip>
                </div>
                <div className="ctx" style={{ gridTemplateColumns: '1fr' }}>
                  <div>
                    <b>{selected.book_title}</b>
                    <div className="muted">Availability: {selected.availability_type}</div>
                    <div className="muted">Listed by {selected.owner_name}</div>
                  </div>
                </div>
                <div>
                  <div className="label">What the reporter said</div>
                  {selected.details ? <div className="quote">{selected.details}</div> : <div className="muted">No details were added.</div>}
                  <div className="muted" style={{ marginTop: 6, fontSize: 12 }}>
                    {selected.reporter_name} · {new Date(selected.created_at).toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="label">Seller history</div>
                  <div className="muted">
                    {ownerHistory.length === 0
                      ? 'No other reports on this seller.'
                      : `${ownerHistory.length} other report${ownerHistory.length === 1 ? '' : 's'} on ${selected.owner_name}: ${ownerHistory.filter((r) => !r.resolved_at).length} open, ${ownerHistory.filter((r) => r.resolved_at).length} resolved.`}
                  </div>
                </div>
                {!selected.resolved_at ? (
                  <div className="acts">
                    <button className="btn p" disabled={busy} onClick={() => resolve(selected)}>
                      Resolve · keep it listed
                    </button>
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => void run(async () => {
                        await adminApi.unlist(selected.user_book_id);
                        await adminApi.resolveReport(selected.report_id);
                      }, 'Taken off discovery and resolved')}
                    >
                      Unlist and resolve
                    </button>
                    <button className="btn d" disabled={busy} onClick={() => setBanning(selected)}>
                      Ban seller…
                    </button>
                    <span className="hint">
                      <kbd>R</kbd> resolve · <kbd>J</kbd> <kbd>K</kbd> move
                    </span>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      )}

      {banning ? (
        <ConfirmDialog
          title={`Ban ${banning.owner_name}?`}
          body="They are signed out and cannot sign in again until you unban them. This is recorded in the audit log."
          confirmLabel="Ban user"
          danger
          word="BAN"
          busy={busy}
          onCancel={() => setBanning(null)}
          onConfirm={() => {
            const report = banning;
            void run(async () => {
              await adminApi.setBan(report.owner_id, true);
              await adminApi.resolveReport(report.report_id);
            }, `${report.owner_name} banned and the report resolved`, () => adminApi.setBan(report.owner_id, false)).then(() => setBanning(null));
          }}
        />
      ) : null}
    </>
  );
}
