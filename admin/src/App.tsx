import { useCallback, useEffect, useState } from 'react';

import { CommandPalette, SECTION_LABELS, type Section } from './components/CommandPalette';
import { Avatar } from './components/ui';
import { LoginScreen } from './LoginScreen';
import { adminApi } from './lib/adminApi';
import { useAsync } from './lib/useAsync';
import { useAdminAuth } from './lib/useAdminAuth';
import { useIdleSignOut } from './lib/useIdleSignOut';
import { AuditLogPage } from './pages/AuditLogPage';
import { BooksPage, type BookOwner } from './pages/BooksPage';
import { DashboardPage } from './pages/DashboardPage';
import { SourcesPage } from './pages/SourcesPage';
import { ListingsPage } from './pages/ListingsPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';

const IDLE_MINUTES = 20;
const PRODUCTION_PROJECT = 'zsrhzjujoahresqfhpks';

const NAV: { group: string | null; items: { id: Section; icon: string }[] }[] = [
  { group: null, items: [{ id: 'overview', icon: '◧' }] },
  { group: 'MODERATION', items: [{ id: 'reports', icon: '⚑' }, { id: 'listings', icon: '▤' }] },
  { group: 'CATALOG', items: [{ id: 'books', icon: '❏' }] },
  { group: 'PEOPLE', items: [{ id: 'users', icon: '☺' }] },
  { group: 'GROWTH', items: [{ id: 'sources', icon: '↗' }] },
  { group: 'SYSTEM', items: [{ id: 'audit', icon: '☰' }] },
];

function sectionFromHash(): Section {
  const id = window.location.hash.replace(/^#\/?/, '') as Section;
  return id in SECTION_LABELS ? id : 'overview';
}

function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark' | null>(() => {
    try {
      const stored = localStorage.getItem('admin-theme');
      return stored === 'light' || stored === 'dark' ? stored : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (theme) document.documentElement.setAttribute('data-theme', theme);
    else document.documentElement.removeAttribute('data-theme');
  }, [theme]);
  function toggle() {
    const dark = theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('admin-theme', next);
    } catch {
      // Not remembered; it still applies for this visit.
    }
  }
  return toggle;
}

export function App() {
  const auth = useAdminAuth();
  const toggleTheme = useTheme();
  const [section, setSection] = useState<Section>(sectionFromHash);
  // A search carried over from the palette or another page, or a user's books.
  const [seed, setSeed] = useState<{ section: Section; query: string; n: number } | null>(null);
  const [booksOwner, setBooksOwner] = useState<BookOwner | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const authorized = auth.status === 'authorized';

  useIdleSignOut(authorized, auth.signOut, IDLE_MINUTES);

  useEffect(() => {
    const onHash = () => setSection(sectionFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen(true);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = useCallback((next: Section, query?: string) => {
    if (query) setSeed({ section: next, query, n: Date.now() });
    window.location.hash = `/${next}`;
    setSection(next);
    window.scrollTo(0, 0);
  }, []);

  const stats = useAsync(() => (authorized ? adminApi.stats() : Promise.resolve(null)), [authorized]);

  if (auth.status === 'loading') return null;
  if (auth.status === 'signed-out') return <LoginScreen notice={auth.notice} />;

  const openReports = stats.data?.open_reports ?? 0;
  const counts: Partial<Record<Section, number>> = {
    users: stats.data?.total_users,
    books: stats.data?.total_books,
    listings: stats.data?.total_listings,
  };
  const isProduction = String(import.meta.env.VITE_SUPABASE_URL ?? '').includes(PRODUCTION_PROJECT);
  const seedFor = (id: Section) => (seed && seed.section === id ? seed : null);

  return (
    <div className="app">
      <nav className="side" aria-label="Sections">
        <div className="brand">
          <img className="logo" src="/logo.png" alt="" />
          Shelfiee
          <span className={`env${isProduction ? '' : ' warn'}`}>{isProduction ? 'PRODUCTION' : 'STAGING'}</span>
        </div>
        {NAV.map((block) => (
          <div key={block.group ?? 'top'} style={{ display: 'contents' }}>
            {block.group ? <div className="grp">{block.group}</div> : null}
            {block.items.map((item) => (
              <button key={item.id} className="nav" aria-current={section === item.id} onClick={() => go(item.id)}>
                <span className="g" aria-hidden="true">
                  {item.icon}
                </span>
                {SECTION_LABELS[item.id]}
                {item.id === 'reports' && openReports > 0 ? <span className="n">{openReports}</span> : null}
                {counts[item.id] != null ? <span className="c">{counts[item.id]?.toLocaleString()}</span> : null}
              </button>
            ))}
          </div>
        ))}
        <div className="spacer" />
        <button className="nav" onClick={toggleTheme}>
          <span className="g" aria-hidden="true">
            ◐
          </span>
          Switch theme
        </button>
        <div className="small">Signs out after {IDLE_MINUTES} min idle</div>
        <div className="me">
          <Avatar name={auth.email} />
          <span>
            {auth.email}
            <br />
            Admin ·{' '}
            <button className="linkbtn" onClick={auth.signOut}>
              Sign out
            </button>
          </span>
        </div>
      </nav>

      <div>
        <div className="main">
          <div className="top">
            <div>
              <div className="crumb">{section === 'overview' ? 'Shelfiee admin' : `Shelfiee admin / ${SECTION_LABELS[section]}`}</div>
              <h1>{SECTION_LABELS[section]}</h1>
            </div>
            <button className="search" onClick={() => setPaletteOpen(true)}>
              Search users, books, listings
              <kbd>{navigator.platform.includes('Mac') ? '⌘K' : 'Ctrl K'}</kbd>
            </button>
          </div>

          {section === 'overview' ? <DashboardPage stats={stats.data} go={go} /> : null}
          {section === 'reports' ? <ReportsPage onChanged={stats.reload} /> : null}
          {section === 'listings' ? <ListingsPage seed={seedFor('listings')} total={stats.data?.total_listings ?? null} /> : null}
          {section === 'books' ? <BooksPage owner={booksOwner} onClearOwner={() => setBooksOwner(null)} seed={seedFor('books')} total={stats.data?.total_books ?? null} /> : null}
          {section === 'users' ? (
            <UsersPage
              currentUserId={auth.userId}
              seed={seedFor('users')}
              total={stats.data?.total_users ?? null}
              onViewBooks={(user) => {
                setBooksOwner({ id: user.user_id, name: user.display_name || user.email });
                go('books');
              }}
            />
          ) : null}
          {section === 'sources' ? <SourcesPage /> : null}
          {section === 'audit' ? <AuditLogPage /> : null}
        </div>
      </div>

      {paletteOpen ? <CommandPalette onClose={() => setPaletteOpen(false)} onGo={go} /> : null}
    </div>
  );
}
