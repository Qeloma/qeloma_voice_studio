// Service-role Supabase client, server-only. Used to verify a user's JWT
// (auth.getUser) before minting a Live token or proxying to the Lens engine —
// see Architecture §5. Never import this from client code.
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Request } from 'express';
import { config } from './config.js';

let admin: SupabaseClient | null = null;
if (config.supabaseConfigured) {
  admin = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export const supabaseAdmin = admin;

export interface AuthedUser {
  id: string;
  email?: string;
}

// Verifies the Bearer JWT on a request against Supabase Auth.
// Returns null if Supabase isn't configured (demo/local mode) or no token
// was sent — callers decide whether that's acceptable for the given route.
export async function verifyRequestUser(req: Request): Promise<AuthedUser | null> {
  if (!admin) return null;
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email };
}
