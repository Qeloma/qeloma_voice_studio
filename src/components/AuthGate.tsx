import { useEffect } from 'react';
import { supabase, SUPABASE_CONFIGURED } from '@/lib/supabase';
import { useAuth } from '@/state/store';
import AuthScreen from './AuthScreen';

// Wraps the app; routes unauthenticated users to sign-in (UI spec §6.1).
// With no Supabase project configured, the app degrades to demo mode —
// letting the request through with a banner, never a broken screen.
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, initializing, setSession, setInitializing } = useAuth();

  useEffect(() => {
    if (!supabase) {
      setInitializing(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitializing(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [setSession, setInitializing]);

  if (!SUPABASE_CONFIGURED) {
    return (
      <>
        <div className="demo-banner" role="status">
          Demo mode — sign-in isn't configured, so history and the document library are off. Everything
          else (voice, grounding, theming) works.
        </div>
        {children}
      </>
    );
  }

  if (initializing) {
    return (
      <div className="auth-loading" role="status" aria-live="polite">
        <img src="/qeloma-mark.svg" alt="" width={40} height={40} />
      </div>
    );
  }

  if (!session) return <AuthScreen />;

  return <>{children}</>;
}
