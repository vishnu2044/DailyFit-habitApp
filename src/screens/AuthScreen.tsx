import { useState } from 'react';
import { Activity, Lock, LogIn, UserPlus } from 'lucide-react';
import type { PublicUser } from '../services/auth';

interface Props {
  onLogin: (username: string, password: string) => Promise<PublicUser>;
  onSignup: (input: {
    username: string;
    displayName: string;
    email?: string;
    password: string;
  }) => Promise<PublicUser>;
}

export function AuthScreen({ onLogin, onSignup }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'signup') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onLogin(username, password);
      } else {
        await onSignup({
          username,
          displayName,
          email,
          password
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-shell">
      <div className="scroll-area">
        <div className="page" style={{ paddingTop: 32 }}>
          <div className="row" style={{ justifyContent: 'center', marginBottom: 8 }}>
            <div className="brand-badge" style={{ width: 46, height: 46, borderRadius: 14 }}>
              <Activity size={24} />
            </div>
          </div>
          <div style={{ textAlign: 'center', marginBottom: 12 }}>
            <h1>DailyFit</h1>
            <p className="muted">Private, offline-first health &amp; habit tracker</p>
          </div>

          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              <LogIn size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Log In
            </button>
            <button
              type="button"
              className={`segmented-btn ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => {
                setMode('signup');
                setError('');
              }}
            >
              <UserPlus size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Sign Up
            </button>
          </div>

          <form className="card" onSubmit={handleSubmit}>
            <div className="row">
              <Lock size={18} color="var(--primary)" />
              <h2>{mode === 'login' ? 'Sign in to your account' : 'Create a new account'}</h2>
            </div>

            <div className="field">
              <label className="field-label">Username</label>
              <input
                className="input"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="e.g. vishnu2044"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            {mode === 'signup' && (
              <>
                <div className="field">
                  <label className="field-label">Display Name</label>
                  <input
                    className="input"
                    placeholder="Your name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label className="field-label">Email (optional)</label>
                  <input
                    className="input"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="field">
              <label className="field-label">Password</label>
              <input
                className="input"
                type="password"
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {mode === 'signup' && (
              <div className="field">
                <label className="field-label">Confirm Password</label>
                <input
                  className="input"
                  type="password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            )}

            {error && (
              <div
                className="soft-tile"
                style={{ background: 'var(--danger-soft)', border: '1px solid #5c2626', color: 'var(--danger)', fontSize: 13 }}
              >
                {error}
              </div>
            )}

            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Log In'
                  : 'Create Account'}
            </button>

            <p className="muted" style={{ fontSize: 12, textAlign: 'center', margin: 0 }}>
              Each account keeps its own separate habits, meals, workouts, weight, sleep, and step data on this device.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
