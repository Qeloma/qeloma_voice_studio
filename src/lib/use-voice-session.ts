import { useCallback, useEffect, useRef, useState } from 'react';
import { Modality } from '@google/genai';
import { LiveClient } from './live-client';
import { AudioRecorder } from './audio-recorder';
import { AudioStreamer } from './audio-streamer';
import { audioContext } from './utils';
import { lensTools, CapabilityId } from './lens-capabilities';
import { runCapability } from './lens-client';
import { fetchLiveToken } from './session-token';
import { analystSystemPrompt } from './persona';
import { startSession, endSession, appendTurn } from './persistence';
import { useDoc, useUI, useUser } from '@/state/store';

// Local-dev convenience only: a raw key here is inlined into the client
// bundle by Vite's VITE_* convention. Never set this outside .env.local —
// see .env.local.example. Every other path goes through the backend broker
// (src/lib/session-token.ts), which never exposes GEMINI_API_KEY.
const DEV_KEY = import.meta.env.VITE_DEV_GEMINI_API_KEY as string | undefined;

// Orchestrates a live voice session: mic -> model -> (tool calls -> Lens) -> speech.
export function useVoiceSession() {
  const clientRef = useRef<LiveClient | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);
  const streamerRef = useRef<AudioStreamer | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const inputBufRef = useRef('');
  const outputBufRef = useRef('');
  const [volume, setVolume] = useState(0);

  const { setConnected, setStatus, connected } = useUI();
  const { name } = useUser();
  const docRef = useRef(useDoc.getState().doc);
  const { setActiveCapability, pushResult } = useDoc();

  // keep a live ref to the current doc for tool calls
  useEffect(() => useDoc.subscribe((s) => (docRef.current = s.doc)), []);

  const connect = useCallback(async () => {
    const doc = useDoc.getState().doc;

    let client: LiveClient;
    if (DEV_KEY) {
      client = new LiveClient(DEV_KEY);
    } else {
      try {
        const brokered = await fetchLiveToken();
        client = new LiveClient(brokered.token, { apiVersion: brokered.apiVersion });
      } catch (e) {
        setStatus(e instanceof Error ? e.message : 'Could not start a voice session.');
        return;
      }
    }
    clientRef.current = client;

    client.setConfig({
      responseModalities: [Modality.AUDIO],
      systemInstruction: { parts: [{ text: analystSystemPrompt(name, doc?.label) }] },
      tools: [{ functionDeclarations: lensTools }],
    });

    const ctx = await audioContext({ id: 'ql-out', sampleRate: 24000 });
    const streamer = new AudioStreamer(ctx);
    streamerRef.current = streamer;

    client.on('open', async () => {
      setConnected(true);
      setStatus('Connected — say hello');
      client.sendText('Greet the user briefly and say you can analyze a document they load.');
      sessionIdRef.current = await startSession(doc?.id || null);
    });
    client.on('close', () => {
      setConnected(false);
      setStatus('Disconnected');
    });
    client.on('error', () => setStatus('Connection error'));
    client.on('audio', (buf) => {
      streamer.resume();
      streamer.addPCM16(new Uint8Array(buf));
    });
    client.on('interrupted', () => streamer.stop());

    client.on('inputtranscript', (text) => (inputBufRef.current += text));
    client.on('outputtranscript', (text) => (outputBufRef.current += text));
    client.on('turncomplete', () => {
      const userText = inputBufRef.current.trim();
      const assistantText = outputBufRef.current.trim();
      inputBufRef.current = '';
      outputBufRef.current = '';
      if (userText) appendTurn(sessionIdRef.current, { role: 'user', text: userText });
      if (assistantText) appendTurn(sessionIdRef.current, { role: 'assistant', text: assistantText });
    });

    // THE BRIDGE: model asks to run a Lens capability -> we execute -> return grounded result.
    client.on('toolcall', async (call) => {
      for (const fc of call.functionCalls || []) {
        const cap = fc.name as CapabilityId;
        setActiveCapability(cap);
        setStatus(`Grounding: ${cap}`);
        try {
          const result = await runCapability(cap, fc.args || {}, docRef.current);
          pushResult(result);
          appendTurn(sessionIdRef.current, { role: 'assistant', text: result.answer, result });
          client.sendToolResponse(fc.id!, fc.name!, {
            answer: result.answer,
            evidence: result.evidence || [],
            source_method: result.source_method,
          });
        } catch (e) {
          client.sendToolResponse(fc.id!, fc.name!, {
            answer: 'The Lens engine could not be reached. Tell the user analysis is unavailable right now.',
            error: true,
          });
        } finally {
          setActiveCapability(null);
          setStatus('Connected');
        }
      }
    });

    await client.connect();

    // start mic
    const rec = new AudioRecorder(16000);
    recorderRef.current = rec;
    rec.on('data', (b64: string) => client.sendAudio(b64));
    rec.on('volume', (v: number) => setVolume(v));
    await rec.start();
  }, [name, setConnected, setStatus, setActiveCapability, pushResult]);

  const disconnect = useCallback(() => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    streamerRef.current?.stop();
    streamerRef.current = null;
    clientRef.current?.disconnect();
    clientRef.current = null;
    setConnected(false);
    setVolume(0);
    setStatus('Idle');
    endSession(sessionIdRef.current);
    sessionIdRef.current = null;
  }, [setConnected, setStatus]);

  useEffect(() => () => disconnect(), [disconnect]);

  return { connect, disconnect, connected, volume };
}
