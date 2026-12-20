import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { initials } from '../lib/format';

/* ---------- Toast ---------- */

type ToastOptions = { action?: { label: string; run: () => void }; error?: boolean };
type ToastFn = (message: string, options?: ToastOptions) => void;
const ToastContext = createContext<ToastFn>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<({ message: string } & ToastOptions) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback<ToastFn>((message, options) => {
    setToast({ message, ...options });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), options?.error ? 8000 : 6000);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        <div className={`toast${toast.error ? ' err' : ''}`} role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.action ? (
            <button
              onClick={() => {
                toast.action?.run();
                setToast(null);
              }}
            >
              {toast.action.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

/* ---------- Overlays ---------- */

function useEscape(onClose: () => void) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
}

export function Modal({ children, onClose, label, top }: { children: ReactNode; onClose: () => void; label: string; top?: boolean }) {
  useEscape(onClose);
  return (
    <div className={`modal${top ? ' top' : ''}`} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={`dlg${top ? ' pal' : ''}`} role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

export function Drawer({ children, onClose, label }: { children: ReactNode; onClose: () => void; label: string }) {
  useEscape(onClose);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="drawer" aria-label={label}>
        {children}
      </aside>
    </>
  );
}

/**
 * A confirmation that cannot be clicked through by accident. With `word`, the
 * button stays disabled until that word is typed (bans, deletions).
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  danger,
  word,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  word?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState('');
  const ready = !word || typed.trim().toLowerCase() === word.toLowerCase();
  return (
    <Modal label={title} onClose={onCancel}>
      <h3>{title}</h3>
      <div className="muted">{body}</div>
      {word ? (
        <label className="f">
          <span>
            Type <b style={{ color: 'var(--text)' }}>{word}</b> to confirm
          </span>
          <input className="in" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoFocus />
        </label>
      ) : null}
      <div className="acts" style={{ justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button className={`btn ${danger ? 'd' : 'p'}`} disabled={!ready || busy} onClick={onConfirm}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/* ---------- Dropdown (custom, not the browser's select) ---------- */

export function Dropdown<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onDown(event: MouseEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const current = options.find((option) => option.value === value);
  return (
    <div className="dd" ref={box}>
      <button className="pill" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {label}: <span style={{ color: 'var(--text)' }}>{current?.label ?? ''}</span> ▾
      </button>
      {open ? (
        <div className="dd-list" role="listbox">
          {options.map((option) => (
            <button
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ---------- Small pieces ---------- */

export function Chip({ tone, children }: { tone?: 'd' | 'w' | 'o' | 'p'; children: ReactNode }) {
  return <span className={`chip${tone ? ` ${tone}` : ''}`}>{children}</span>;
}

export function Avatar({ name, large }: { name: string; large?: boolean }) {
  return <span className={`avatar${large ? ' lg' : ''}`}>{initials(name)}</span>;
}

export function Cover({ url, large }: { url: string | null; large?: boolean }) {
  const [broken, setBroken] = useState(false);
  const cls = `cov${large ? ' lg' : ''}`;
  if (!url || broken) return <div className={cls} aria-hidden="true" />;
  return <img className={cls} src={url} alt="" loading="lazy" onError={() => setBroken(true)} />;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children}
    </div>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="pad" style={{ display: 'grid', gap: 14 }} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="sk" style={{ width: `${90 - ((i * 13) % 40)}%` }} />
      ))}
    </div>
  );
}

export function PageNote({ children }: { children: ReactNode }) {
  return <p className="sub">{children}</p>;
}
