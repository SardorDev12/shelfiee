import { useMemo, useState } from 'react';

import { Empty, Skeleton } from '../components/ui';
import { adminApi } from '../lib/adminApi';
import { useAsync } from '../lib/useAsync';

type Period = '7' | '30' | 'all';
const PERIODS: { id: Period; label: string }[] = [
  { id: '7', label: 'Last 7 days' },
  { id: '30', label: 'Last 30 days' },
  { id: 'all', label: 'All time' },
];
const APP = 'https://app.shelfiee.uz/';

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const cleanTag = (value: string) => value.toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40);

export function SourcesPage() {
  const [period, setPeriod] = useState<Period>('30');
  const [tag, setTag] = useState('');
  const [copied, setCopied] = useState(false);

  const result = useAsync(() => {
    const since = period === 'all' ? null : new Date(Date.now() - Number(period) * 86_400_000).toISOString();
    return adminApi.listSignupSources(since);
  }, [period]);

  const { tagged, untagged, total } = useMemo(() => {
    const rows = result.data ?? [];
    const withTag = rows.filter((row) => row.ref !== null);
    const none = rows.find((row) => row.ref === null)?.signups ?? 0;
    const taggedCount = withTag.reduce((sum, row) => sum + Number(row.signups), 0);
    return { tagged: withTag, untagged: none, total: taggedCount + Number(none) };
  }, [result.data]);

  const taggedCount = total - untagged;
  const share = (count: number) => (total ? Math.round((Number(count) / total) * 100) : 0);
  const link = `${APP}${tag ? `?ref=${tag}` : ''}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The link stays selectable on screen.
    }
  };

  return (
    <>
      <p className="sub">
        Which campaign links brought new accounts. A link like <b>app.shelfiee.uz/?ref=yt-anna</b> counts as the tag <b>yt-anna</b>. The first link a
        person used is the one that counts.
      </p>

      <div className="toolbar" role="group" aria-label="Period">
        {PERIODS.map((item) => (
          <button key={item.id} className="pill" aria-pressed={period === item.id} onClick={() => setPeriod(item.id)}>
            {item.label}
          </button>
        ))}
        <button className="btn right" onClick={() => result.reload()}>
          Refresh
        </button>
      </div>

      {result.error ? <p className="err">{result.error}</p> : null}

      {!result.data ? (
        <Skeleton rows={4} />
      ) : tagged.length === 0 ? (
        <div className="card">
          <Empty title="No tagged sign-ups yet">
            Share a link ending in <span className="tag">?ref=your-tag</span>. New accounts that open it will show up here.
          </Empty>
        </div>
      ) : (
        <>
          <div className="kpis">
            <div className="card k">
              <small>Sign-ups with a tag</small>
              <b>{taggedCount.toLocaleString()}</b>
              <i>of {total.toLocaleString()} new users</i>
            </div>
            <div className="card k">
              <small>Top source</small>
              <b>{tagged[0].ref}</b>
              <i>{Number(tagged[0].signups).toLocaleString()} sign-ups</i>
            </div>
            <div className="card k">
              <small>Without a tag</small>
              <b>{untagged.toLocaleString()}</b>
              <i>{share(untagged)}%: search, friends, direct</i>
            </div>
          </div>

          <h2 className="h">By source</h2>
          <div className="card tw">
            <table>
              <thead>
                <tr>
                  <th>Tag</th>
                  <th className="r">Sign-ups</th>
                  <th>Share of new users</th>
                  <th>First</th>
                  <th>Latest</th>
                </tr>
              </thead>
              <tbody>
                {tagged.map((row) => (
                  <tr key={row.ref} className="plain">
                    <td>
                      <span className="tag">{row.ref}</span>
                    </td>
                    <td className="r">
                      <b>{Number(row.signups).toLocaleString()}</b>
                    </td>
                    <td>
                      <div className="share">
                        <div className="bar">
                          <i style={{ width: `${share(row.signups)}%` }} />
                        </div>
                        <span className="muted">{share(row.signups)}%</span>
                      </div>
                    </td>
                    <td className="muted">{day(row.first_at)}</td>
                    <td className="muted">{day(row.last_at)}</td>
                  </tr>
                ))}
                <tr className="plain none">
                  <td>No tag</td>
                  <td className="r">
                    <b>{untagged.toLocaleString()}</b>
                  </td>
                  <td>
                    <div className="share">
                      <div className="bar">
                        <i style={{ width: `${share(untagged)}%` }} />
                      </div>
                      <span className="muted">{share(untagged)}%</span>
                    </div>
                  </td>
                  <td className="muted">–</td>
                  <td className="muted">–</td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2 className="h">Make a tracked link</h2>
      <div className="card" style={{ padding: 16, display: 'grid', gap: 10 }}>
        <div className="acts" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input
            className="in"
            style={{ maxWidth: 240 }}
            value={tag}
            placeholder="yt-anna"
            maxLength={40}
            aria-label="Tag"
            onChange={(event) => setTag(cleanTag(event.target.value))}
          />
          <span className="muted" style={{ alignSelf: 'center', fontSize: 12 }}>
            Lower case letters, digits, “-”, “_” and “.”, up to 40.
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <div className="urlbox">{link}</div>
          <button className="btn p" onClick={copy}>
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 12, marginTop: 14 }}>
        Counts only people who signed up on the web link in the same browser. Accounts made before this was added have no tag.
      </p>
    </>
  );
}
