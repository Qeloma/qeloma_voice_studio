// Session/turn/document persistence against Supabase (Architecture §5.3).
// Every call runs as the signed-in user via the anon-key client — RLS is the
// access boundary, not this file. All functions are no-ops when Supabase
// isn't configured; callers only reach them from screens gated on sign-in.
import { supabase } from './supabase';
import type { LensResult } from './lens-client';

const BUCKET = 'documents';

export interface DocumentRow {
  id: string;
  label: string;
  storage_path: string;
  sha256: string;
  created_at: string;
}

export interface SessionRow {
  id: string;
  started_at: string;
  ended_at: string | null;
  document_id: string | null;
  document_label?: string | null;
  turn_count?: number;
}

export interface TurnRow {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  capability: string | null;
  source_method: string | null;
  evidence: unknown;
  created_at: string;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function listDocuments(): Promise<DocumentRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('documents')
    .select('id, label, storage_path, sha256, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function saveDocument(label: string, text: string): Promise<DocumentRow> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error('Sign in required.');

  const sha256 = await sha256Hex(text);
  const path = `${userId}/${crypto.randomUUID()}.txt`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, new Blob([text], { type: 'text/plain' }));
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from('documents')
    .insert({ label, storage_path: path, sha256 })
    .select('id, label, storage_path, sha256, created_at')
    .single();
  if (error) throw error;
  return data;
}

export async function loadDocumentText(doc: DocumentRow): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.storage.from(BUCKET).download(doc.storage_path);
  if (error) throw error;
  return data.text();
}

export async function deleteDocument(id: string, storagePath: string): Promise<void> {
  if (!supabase) return;
  await supabase.storage.from(BUCKET).remove([storagePath]);
  const { error } = await supabase.from('documents').delete().eq('id', id);
  if (error) throw error;
}

export async function startSession(documentId: string | null): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('sessions')
    .insert({ document_id: documentId })
    .select('id')
    .single();
  if (error) {
    console.warn('startSession failed', error);
    return null;
  }
  return data.id;
}

export async function endSession(sessionId: string | null): Promise<void> {
  if (!supabase || !sessionId) return;
  await supabase.from('sessions').update({ ended_at: new Date().toISOString() }).eq('id', sessionId);
}

export async function appendTurn(
  sessionId: string | null,
  turn: { role: 'user' | 'assistant'; text: string; result?: LensResult }
): Promise<void> {
  if (!supabase || !sessionId || !turn.text.trim()) return;
  await supabase.from('turns').insert({
    session_id: sessionId,
    role: turn.role,
    text: turn.text,
    capability: turn.result?.capability || null,
    source_method: turn.result?.source_method || null,
    evidence: turn.result?.evidence || null,
  });
}

export async function listSessions(): Promise<SessionRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('sessions')
    .select('id, started_at, ended_at, document_id, documents(label), turns(count)')
    .order('started_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((s: any) => ({
    id: s.id,
    started_at: s.started_at,
    ended_at: s.ended_at,
    document_id: s.document_id,
    document_label: s.documents?.label,
    turn_count: s.turns?.[0]?.count ?? 0,
  }));
}

export async function listSessionTurns(sessionId: string): Promise<TurnRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('turns')
    .select('id, role, text, capability, source_method, evidence, created_at')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data || [];
}
