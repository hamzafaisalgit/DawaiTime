import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import { useAuth } from '../auth/context';
import { CredentialsCard } from '../components/Credentials';
import { site } from '../lib/siteConfig';
import { supabase } from '../lib/supabase';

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

  return (
    <main className="centered">
      <div className="login-stack">
        <Link className="text-link small" to="/">
          ← Get the app
        </Link>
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
        {site.adminLogin ? <CredentialsCard login={site.adminLogin} compact /> : null}
      </div>
    </main>
  );
}
