// Supabase client for the browser. The anon key is safe to expose — Postgres
// RLS is the real access boundary (Architecture §5.3). Every backend call
// attaches the resulting session JWT as a Bearer token.
import { createClient, Session } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const SUPABASE_CONFIGURED = Boolean(url && anonKey);

export const supabase = SUPABASE_CONFIGURED ? createClient(url!, anonKey!) : null;

export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}

export type { Session };
