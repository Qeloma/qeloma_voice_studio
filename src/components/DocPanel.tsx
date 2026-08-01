import { useRef, useState } from 'react';
import { useDoc, useAuth } from '@/state/store';
import { CAPABILITY_LABELS } from '@/lib/lens-capabilities';
import { SUPABASE_CONFIGURED } from '@/lib/supabase';
import { saveDocument } from '@/lib/persistence';

const SAMPLE = `Vendor Master Services Agreement. Effective 1 August 2026.
The Vendor shall maintain 99.9% monthly uptime, measured per calendar month.
Upon termination, the Vendor shall delete all customer data within 30 days.
The Customer shall pay each invoice within 15 days of receipt.
Either party may terminate with 60 days written notice.`;

export default function DocPanel() {
  const { doc, setDoc, results, activeCapability, clearResults } = useDoc();
  const { session } = useAuth();
  const [over, setOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    const text = await file.text();
    setDoc({ label: file.name, text });
    clearResults();
    setSaved(false);
  }

  async function saveToLibrary() {
    if (!doc) return;
    setSaving(true);
    try {
      const row = await saveDocument(doc.label, doc.text);
      setDoc({ ...doc, id: row.id });
      setSaved(true);
    } catch {
      // Non-critical: the doc stays usable in this session either way.
    } finally {
      setSaving(false);
    }
  }

  return (
    <aside className="side">
      <div className="card">
        <h3>Document</h3>
        {doc ? (
          <div className="doc-chip">
            <span className="dot" />
            <span>{doc.label}</span>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
              {SUPABASE_CONFIGURED && session && !doc.id && (
                <button className="btn" style={{ padding: '4px 10px', fontSize: 12 }} disabled={saving} onClick={saveToLibrary}>
                  {saving ? 'Saving…' : saved ? 'Saved' : 'Save to library'}
                </button>
              )}
              <button
                className="btn"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => {
                  setDoc(null);
                  clearResults();
                  setSaved(false);
                }}
              >
                Clear
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              className={`drop ${over ? 'over' : ''}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFile(f);
              }}
            >
              Drop a .txt / .md document here, or click to browse.
            </div>
            <button
              className="btn"
              style={{ marginTop: 10, width: '100%', justifyContent: 'center' }}
              onClick={() => {
                setDoc({ label: 'Sample Vendor MSA.txt', text: SAMPLE });
                clearResults();
              }}
            >
              Load sample document
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,text/plain"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
          </>
        )}
      </div>

      <div className="card" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <h3>Grounding trail</h3>
        {activeCapability && (
          <div className="badge" style={{ color: 'var(--ql-accent)', marginBottom: 8 }}>
            ● {CAPABILITY_LABELS[activeCapability] || activeCapability}…
          </div>
        )}
        <div className="trail">
          {results.length === 0 && !activeCapability && (
            <div className="empty">
              Ask about the document out loud. Every grounded answer the analyst gives will show its
              capability + source here.
            </div>
          )}
          {results.map((r, i) => (
            <div className="result" key={i}>
              <div className="cap">{r.capability}</div>
              <div className="ans">{r.answer}</div>
              {r.evidence?.slice(0, 2).map((e, j) => (
                <div className="ev" key={j}>
                  ↳ {e.ref || 'source'}: “{e.text.slice(0, 90)}
                  {e.text.length > 90 ? '…' : ''}”
                </div>
              ))}
              <div className="badge">{r.source_method}</div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
