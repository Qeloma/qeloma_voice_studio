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
import type { VoiceState } from '@/components/VoiceOrb';

// Local-dev convenience only: a raw key here is inlined into the client
// bundle by Vite's VITE_* convention. Never set this outside .env.local —
// see .env.local.example. Every other path goes through the backend broker
// (src/lib/session-token.ts), which never exposes GEMINI_API_KEY.
const DEV_KEY = import.meta.env.VITE_DEV_GEMINI_API_KEY as string | undefined;

const LEVEL_THRESHOLD = 0.02; // below this, mic/output audio counts as silence
const ERROR_RING_MS = 2500; // "brief danger ring" (UI spec §4)

// Orchestrates a live voice session: mic -> model -> (tool calls -> Lens) -> speech.
// Also derives the six-state voice model (UI spec §4: Idle / Listening /
// Thinking / Grounding / Speaking / Error) that drives the VoiceOrb + status
// line — the orb never hides Grounding, and the status line is always the
// accessible mirror of whatever the orb is showing (UI spec §6.2).
export function useVoiceSession() {
  const clientRef = useRef<LiveClient | null>(null);
  const recorderRef = useRef<AudioRecorder | null>(null);
  const streamerRef = useRef<AudioStreamer | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const inputBufRef = useRef('');
  const outputBufRef = useRef('');
  const errorTimerRef = useRef<number | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { setConnected, connected } = useUI();
  const { name } = useUser();
  const docRef = useRef(useDoc.getState().doc);
  const { activeCapability, setActiveCapability, pushResult } = useDoc();

  // keep a live ref to the current doc for tool calls
  useEffect(() => useDoc.subscribe((s) => (docRef.current = s.doc)), []);

  function flagError(message: string) {
    setErrorMessage(message);
    if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    errorTimerRef.current = window.setTimeout(() => setErrorMessage(null), ERROR_RING_MS);
  }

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
        flagError(e instanceof Error ? e.message : 'Could not start a voice session.');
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
    streamer.onLevel = setOutputLevel;
    streamerRef.current = streamer;

    client.on('open', async () => {
      setConnected(true);
      client.sendText('Greet the user briefly and say you can analyze a document they load.');
      sessionIdRef.current = await startSession(doc?.id || null);
    });
    client.on('close', () => setConnected(false));
    client.on('error', () => flagError('Connection error'));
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
        }
      }
    });

    await client.connect();

    // start mic
    const rec = new AudioRecorder(16000);
    recorderRef.current = rec;
    rec.on('data', (b64: string) => client.sendAudio(b64));
    rec.on('volume', (v: number) => setMicLevel(v));
    await rec.start();
  }, [name, setConnected, setActiveCapability, pushResult]);

  const disconnect = useCallback(() => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    streamerRef.current?.stop();
    streamerRef.current = null;
    clientRef.current?.disconnect();
    clientRef.current = null;
    setConnected(false);
    setMicLevel(0);
    setOutputLevel(0);
    endSession(sessionIdRef.current);
    sessionIdRef.current = null;
  }, [setConnected]);

  useEffect(() => () => disconnect(), [disconnect]);

  useEffect(
    () => () => {
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
    },
    []
  );

  // Priority mirrors the doc's own emphasis: an error is surfaced first,
  // grounding must never be hidden behind mic/output noise, then whichever
  // audio channel is actually active, else the model is composing.
  let voiceState: VoiceState = 'idle';
  let level = 0;
  let statusText = 'The Qeloma analyst is ready. Load a document, then start talking.';

  if (errorMessage) {
    voiceState = 'error';
    statusText = errorMessage;
  } else if (connected) {
    if (activeCapability) {
      voiceState = 'grounding';
      statusText = `Grounding: ${activeCapability}…`;
    } else if (outputLevel > LEVEL_THRESHOLD) {
      voiceState = 'speaking';
      level = outputLevel;
      statusText = 'Speaking…';
    } else if (micLevel > LEVEL_THRESHOLD) {
      voiceState = 'listening';
      level = micLevel;
      statusText = 'Listening…';
    } else {
      voiceState = 'thinking';
      statusText = 'Thinking…';
    }
  }

  return { connect, disconnect, connected, voiceState, level, statusText };
}
