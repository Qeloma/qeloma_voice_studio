import { useUI, useAuth, useNav, useHealth, ThemeMode, NavView } from '@/state/store';
import { SUPABASE_CONFIGURED, supabase } from '@/lib/supabase';
import { useResolvedTheme } from '@/lib/use-resolved-theme';

export default function Header() {
  const { theme, setTheme } = useUI();
  const { session } = useAuth();
  const { view, setView } = useNav();
  const { lensMode } = useHealth();
  const resolved = useResolvedTheme();
  const modes: ThemeMode[] = ['system', 'light', 'dark'];
  const logoSrc = resolved === 'dark' ? '/qeloma-mark-dark.svg' : '/qeloma-mark.svg';

  const tabs: { id: NavView; label: string }[] = [{ id: 'talk', label: 'Talk' }];
  if (SUPABASE_CONFIGURED && session) {
    tabs.push({ id: 'library', label: 'Documents' }, { id: 'history', label: 'History' });
  }

  return (
    <header className="hdr">
      <img className="logo" src={logoSrc} alt="Qeloma" />
      <div className="title">
        Qeloma<span className="v">Lens</span> Voice
      </div>

      {tabs.length > 1 && (
        <nav className="seg" role="tablist" aria-label="Screens">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={view === t.id} className={view === t.id ? 'on' : ''} onClick={() => setView(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      )}

      <div className="spacer" />
      {lensMode && (
        <span className="mode-pill" title="Lens engine mode">
          engine: {lensMode}
        </span>
      )}
      <div className="seg" role="group" aria-label="Theme">
        {modes.map((m) => (
          <button key={m} className={theme === m ? 'on' : ''} onClick={() => setTheme(m)}>
            {m === 'system' ? 'Auto' : m[0].toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>
      {SUPABASE_CONFIGURED && session && (
        <button className="btn" onClick={() => supabase?.auth.signOut()} title={session.user.email || ''}>
          Sign out
        </button>
      )}
    </header>
  );
}
