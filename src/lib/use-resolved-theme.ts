import { useEffect, useState } from 'react';
import { useUI } from '@/state/store';

// Resolves 'system' down to the browser's actual preference, so components
// (e.g. which logo variant to render) can react to the effective theme
// rather than the stored preference (Brand spec §2.2 dark variant).
export function useResolvedTheme(): 'light' | 'dark' {
  const { theme } = useUI();
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (theme === 'system') return systemDark ? 'dark' : 'light';
  return theme;
}
