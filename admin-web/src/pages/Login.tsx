import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import { useAuth } from '../auth/context';
import { CopyField } from '../components/Credentials';
import { supabase } from '../lib/supabase';

const DEMO_EMAIL = (import.meta.env.VITE_DEMO_ADMIN_EMAIL ?? '').trim() || 'admin@gmail.com';
const DEMO_PASSWORD = (import.meta.env.VITE_DEMO_ADMIN_PASSWORD ?? '').trim() || 'admin.123';

function friendlyError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Wrong email or password.';
  if (/failed to fetch|network/i.test(message)) return 'Cannot reach the server. Check your connection.';
  if (/email not confirmed/i.test(message)) return 'Confirm your email address first.';
  return message;
}

export default function Login() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (auth.status === 'signed-in' && auth.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setLoading(false);
    if (signInError) {
      setError(friendlyError(signInError.message));
      return;
    }
    navigate('/admin', { replace: true });
  };

  const fillDemo = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  return (
    <main className="centered">
      <div className="login-stack">
        <Link className="text-link small" to="/">
          ← Get the app
        </Link>
        <div className="login-grid">
          <form className="card narrow form" onSubmit={handleSubmit} noValidate>
            <div className="brand-mark" aria-hidden="true">
              D
            </div>
            <h1>Admin sign in</h1>
            <p className="muted">Review pharmacy applications for DawaiTime.</p>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            {error ? (
              <p className="error" role="alert">
                {error}
              </p>
            ) : null}
            <button className="btn primary" type="submit" disabled={loading || !email || !password}>
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <aside className="card judge-card" aria-labelledby="judge-card-title">
            <span className="judge-badge">For judges</span>
            <h2 id="judge-card-title">Demo login for judges</h2>
            <CopyField label="Email" value={DEMO_EMAIL} />
            <CopyField label="Password" value={DEMO_PASSWORD} />
            <button className="btn secondary" type="button" onClick={fillDemo}>
              Fill in for me
            </button>
            <p className="muted small">Demo account. Approve or reject test pharmacies freely.</p>
          </aside>
        </div>
      </div>
    </main>
  );
}
