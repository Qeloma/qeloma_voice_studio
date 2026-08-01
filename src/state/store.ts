import { create } from 'zustand';
import { LoadedDoc, LensResult } from '@/lib/lens-client';
import type { Session } from '@/lib/supabase';

export type ThemeMode = 'system' | 'light' | 'dark';

interface UIState {
  connected: boolean;
  setConnected: (v: boolean) => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  status: string; // small status line
  setStatus: (s: string) => void;
}

export const useUI = create<UIState>((set) => ({
  connected: false,
  setConnected: (v) => set({ connected: v }),
  theme: (localStorage.getItem('ql-theme') as ThemeMode) || 'system',
  setTheme: (t) => {
    const root = document.documentElement;
    if (t === 'system') {
      root.removeAttribute('data-theme');
      localStorage.removeItem('ql-theme');
    } else {
      root.setAttribute('data-theme', t);
      localStorage.setItem('ql-theme', t);
    }
    set({ theme: t });
  },
  status: 'Idle',
  setStatus: (s) => set({ status: s }),
}));

interface DocState {
  doc: LoadedDoc | null;
  setDoc: (d: LoadedDoc | null) => void;
  results: LensResult[]; // grounding trail shown on screen
  pushResult: (r: LensResult) => void;
  clearResults: () => void;
  activeCapability: string | null;
  setActiveCapability: (c: string | null) => void;
}

export const useDoc = create<DocState>((set) => ({
  doc: null,
  setDoc: (d) => set({ doc: d }),
  results: [],
  pushResult: (r) => set((s) => ({ results: [r, ...s.results].slice(0, 12) })),
  clearResults: () => set({ results: [] }),
  activeCapability: null,
  setActiveCapability: (c) => set({ activeCapability: c }),
}));

interface UserState {
  name: string;
  setName: (n: string) => void;
}
export const useUser = create<UserState>((set) => ({
  name: localStorage.getItem('ql-user') || '',
  setName: (n) => {
    localStorage.setItem('ql-user', n);
    set({ name: n });
  },
}));

// Supabase auth session. `initializing` is true only until the first
// getSession()/onAuthStateChange callback resolves (AuthGate uses this to
// avoid flashing the sign-in screen before we know the real state).
interface AuthState {
  session: Session | null;
  initializing: boolean;
  setSession: (s: Session | null) => void;
  setInitializing: (v: boolean) => void;
}
export const useAuth = create<AuthState>((set) => ({
  session: null,
  initializing: true,
  setSession: (s) => set({ session: s }),
  setInitializing: (v) => set({ initializing: v }),
}));

export type NavView = 'talk' | 'history' | 'library';
interface NavState {
  view: NavView;
  setView: (v: NavView) => void;
}
export const useNav = create<NavState>((set) => ({
  view: 'talk',
  setView: (v) => set({ view: v }),
}));

// Populated once from GET /health (src/server/app.ts) so the client can show
// engine/auth state without ever holding the underlying secrets itself.
interface HealthState {
  lensMode: 'live' | 'mock' | null;
  hasGeminiKey: boolean | null;
  supabaseConfigured: boolean | null;
  setHealth: (h: { lensMode: 'live' | 'mock'; hasGeminiKey: boolean; supabaseConfigured: boolean }) => void;
}
export const useHealth = create<HealthState>((set) => ({
  lensMode: null,
  hasGeminiKey: null,
  supabaseConfigured: null,
  setHealth: (h) => set(h),
}));
