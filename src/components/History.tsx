import { useEffect, useState } from 'react';
import { listSessions, listSessionTurns, SessionRow, TurnRow } from '@/lib/persistence';

// Past sessions and their grounded turns, replayable — UI spec §3.3.
// RLS scopes this to the signed-in user; no explicit filtering needed here.
export default function History() {
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [turns, setTurns] = useState<TurnRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listSessions()
      .then(setSessions)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load history.'));
  }, []);

  async function toggle(id: string) {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setTurns(await listSessionTurns(id));
  }

  function fmt(iso: string) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  }

  return (
    <div className="screen">
      <h2 className="screen-title">History</h2>
      {error && <div className="auth-error">{error}</div>}
      {sessions?.length === 0 && <div className="empty">No sessions yet. Start a conversation to build history.</div>}
      <div className="session-list">
        {sessions?.map((s) => (
          <div className="card session-card" key={s.id}>
            <button className="session-row" onClick={() => toggle(s.id)}>
              <div>
                <div className="session-doc">{s.document_label || 'No document'}</div>
                <div className="session-meta">
                  {fmt(s.started_at)} · {s.turn_count ?? 0} turns{!s.ended_at ? ' · in progress' : ''}
                </div>
              </div>
              <span className="chev">{openId === s.id ? '▾' : '▸'}</span>
            </button>
            {openId === s.id && (
              <div className="trail" style={{ marginTop: 10 }}>
                {turns.map((t) => (
                  <div className="result" key={t.id} style={{ borderLeftColor: t.role === 'user' ? 'var(--ql-border)' : 'var(--ql-accent)' }}>
                    <div className="cap">{t.role === 'user' ? 'You said' : t.capability || 'Assistant'}</div>
                    <div className="ans">{t.text}</div>
                    {t.source_method && <div className="badge">{t.source_method}</div>}
                  </div>
                ))}
                {turns.length === 0 && <div className="empty">No turns recorded for this session.</div>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
