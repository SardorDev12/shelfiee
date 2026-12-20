import { useState, type FormEvent } from 'react';

import { PasswordInput } from './components/PasswordInput';
import { supabase } from './lib/supabaseClient';

/**
 * Email + password only, deliberately. No sign-up link, no OAuth buttons —
 * an admin account can only be created by another admin, from inside the
 * panel itself (see UsersPage), or bootstrapped once by hand (see
 * admin-users' README for that one-time step).
 */
export function LoginScreen({ notice }: { notice?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) setError(signInError.message);
    setSubmitting(false);
  }

  return (
    <div className="login">
      <form onSubmit={handleSubmit} className="card pad">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img className="logo" src="/logo.png" alt="" />
          <div>
          <h1 style={{ fontSize: 20, margin: 0 }}>Shelfiee admin</h1>
          <p className="text-muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
            Sign in with an admin account.
          </p>
          </div>
        </div>

        {notice ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--warn)' }}>{notice}</p>
        ) : null}

        <label className="f">
          Email
          <input
            className="in"
            type="email"
            autoComplete="username"
            autoFocus
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <label className="f">
          Password
          <PasswordInput
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        {error ? <p style={{ margin: 0, fontSize: 13, color: 'var(--danger)' }}>{error}</p> : null}

        <button type="submit" className="btn p" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
