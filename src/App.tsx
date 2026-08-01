import { useEffect, useState } from 'react';
import Header from './components/Header';
import DocPanel from './components/DocPanel';
import VoiceOrb from './components/VoiceOrb';
import AuthGate from './components/AuthGate';
import History from './components/History';
import DocumentLibrary from './components/DocumentLibrary';
import { useVoiceSession } from './lib/use-voice-session';
import { useUser, useNav, useHealth } from './state/store';

function TalkScreen() {
  const { connect, disconnect, connected, voiceState, level, statusText } = useVoiceSession();
  const { name, setName } = useUser();
  const [editingName, setEditingName] = useState(!name);

  return (
    <div className="main">
      <div className="stage">
        <div className="orb-wrap">
          <VoiceOrb state={voiceState} level={level} />
        </div>
        <div className={`status-line${voiceState === 'error' ? ' is-error' : ''}`} aria-live="polite">
          {statusText}
        </div>

        {editingName ? (
          <div style={{ display: 'flex', gap: 8, width: 280 }}>
            <input
              type="text"
              placeholder="Your name (optional)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && setEditingName(false)}
            />
            <button className="btn" onClick={() => setEditingName(false)}>
              OK
            </button>
          </div>
        ) : (
          <div className="tray">
            {!connected ? (
              <button className="btn primary" onClick={connect}>
                ● Start conversation
              </button>
            ) : (
              <button className="btn danger" onClick={disconnect}>
                ■ End
              </button>
            )}
            {!connected && name && (
              <button className="btn" onClick={() => setEditingName(true)}>
                {name}
              </button>
            )}
          </div>
        )}
      </div>

      <DocPanel />
    </div>
  );
}

export default function App() {
  const { view } = useNav();
  const { setHealth } = useHealth();

  useEffect(() => {
    fetch('/health')
      .then((r) => r.json())
      .then((h) => setHealth({ lensMode: h.lensMode, hasGeminiKey: h.hasGeminiKey, supabaseConfigured: h.supabaseConfigured }))
      .catch(() => {});
  }, [setHealth]);

  return (
    <AuthGate>
      <div className="app">
        <Header />
        {view === 'talk' && <TalkScreen />}
        {view === 'history' && <History />}
        {view === 'library' && <DocumentLibrary />}
      </div>
    </AuthGate>
  );
}
