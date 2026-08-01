import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useResolvedTheme } from '@/lib/use-resolved-theme';

// Sign-in / sign-up screen — UI spec §3.1. OAuth first, email/password as
// fallback; errors inline and calm, never alarming.
export default function AuthScreen() {
  const theme = useResolvedTheme();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const animatedSrc = theme === 'dark' ? '/qeloma-mark-animated-dark.svg' : '/qeloma-mark-animated.svg';
  const staticSrc = theme === 'dark' ? '/qeloma-mark-dark.svg' : '/qeloma-mark.svg';

  async function oauth(provider: 'google' | 'github') {
    if (!supabase) return;
    setError(null);
    await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } });
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setNotice('Account created. Check your email if confirmation is required, or sign in now.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-stage">
      <div className="auth-card">
        <img className="auth-mark auth-mark-animated" src={animatedSrc} alt="" width={64} height={64} />
        <img className="auth-mark auth-mark-static" src={staticSrc} alt="" width={64} height={64} />
        <div className="auth-title">
          Qeloma<span className="v">Lens</span> Voice
        </div>
        <div className="auth-tagline">Talk to your documents. Hear the proof.</div>

        <div className="auth-oauth">
          <button className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={() => oauth('google')}>
            Continue with Google
          </button>
          <button className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={() => oauth('github')}>
            Continue with GitHub
          </button>
        </div>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <form className="auth-form" onSubmit={submitPassword}>
          <label>
            Email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            />
          </label>

          {error && <div className="auth-error" role="alert">{error}</div>}
          {notice && <div className="auth-notice" role="status">{notice}</div>}

          <div className="auth-actions">
            <button className="btn primary" type="submit" disabled={busy}>
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
            <button
              type="button"
              className="auth-switch"
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setError(null);
                setNotice(null);
              }}
            >
              {mode === 'signin' ? 'Create account →' : '← Sign in instead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
