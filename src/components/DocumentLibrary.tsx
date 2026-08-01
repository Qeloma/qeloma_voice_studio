import { useEffect, useRef, useState } from 'react';
import { useDoc, useNav } from '@/state/store';
import { DocumentRow, deleteDocument, listDocuments, loadDocumentText, saveDocument } from '@/lib/persistence';

// The user's stored documents; pick one to make active — UI spec §3, "Document library".
export default function DocumentLibrary() {
  const [docs, setDocs] = useState<DocumentRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { setDoc, clearResults } = useDoc();
  const { setView } = useNav();

  function refresh() {
    listDocuments()
      .then(setDocs)
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load documents.'));
  }
  useEffect(refresh, []);

  async function handleFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      await saveDocument(file.name, text);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  async function useDocument(doc: DocumentRow) {
    setBusy(true);
    setError(null);
    try {
      const text = await loadDocumentText(doc);
      setDoc({ id: doc.id, label: doc.label, text });
      clearResults();
      setView('talk');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load that document.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(doc: DocumentRow) {
    setBusy(true);
    try {
      await deleteDocument(doc.id, doc.storage_path);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete that document.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen">
      <h2 className="screen-title">Document library</h2>

      <div
        className="drop"
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
      >
        Drop a .txt / .md document here, or click to browse — it's stored privately, just for you.
      </div>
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

      {error && <div className="auth-error" style={{ marginTop: 12 }}>{error}</div>}
      {docs?.length === 0 && <div className="empty">No documents saved yet.</div>}

      <div className="doc-list">
        {docs?.map((d) => (
          <div className="card doc-row" key={d.id}>
            <div className="doc-chip">
              <span className="dot" />
              <span>{d.label}</span>
            </div>
            <div className="doc-actions">
              <button className="btn" disabled={busy} onClick={() => useDocument(d)}>
                Use
              </button>
              <button className="btn danger" disabled={busy} onClick={() => remove(d)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
