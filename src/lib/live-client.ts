// Thin wrapper over @google/genai Live API. Emits audio + tool-call events.
import {
  GoogleGenAI,
  LiveConnectConfig,
  LiveServerMessage,
  LiveServerToolCall,
  Session,
  Modality,
} from '@google/genai';
import EventEmitter from 'eventemitter3';
import { base64ToArrayBuffer } from './utils';

const MODEL = 'gemini-2.5-flash-preview-native-audio-dialog';

export interface LiveClientEvents {
  open: () => void;
  close: (e: CloseEvent) => void;
  error: (e: unknown) => void;
  audio: (data: ArrayBuffer) => void;
  interrupted: () => void;
  turncomplete: () => void;
  toolcall: (call: LiveServerToolCall) => void;
  setupcomplete: () => void;
  inputtranscript: (text: string) => void;
  outputtranscript: (text: string) => void;
}

export class LiveClient extends EventEmitter<LiveClientEvents> {
  private ai: GoogleGenAI;
  private session?: Session;
  private config: LiveConnectConfig = {
    responseModalities: [Modality.AUDIO],
    inputAudioTranscription: {},
    outputAudioTranscription: {},
  };
  public connected = false;

  // apiKey is either a raw dev key (local-only, see .env.local.example) or a
  // short-lived ephemeral token minted by the backend (Architecture §4.4) —
  // ephemeral tokens require the v1alpha API surface.
  constructor(apiKey: string, opts?: { apiVersion?: string }) {
    super();
    this.ai = new GoogleGenAI({
      apiKey,
      ...(opts?.apiVersion ? { httpOptions: { apiVersion: opts.apiVersion } } : {}),
    });
  }

  setConfig(config: LiveConnectConfig) {
    this.config = {
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      ...config,
    };
  }

  async connect() {
    if (this.connected) return;
    this.session = await this.ai.live.connect({
      model: MODEL,
      config: this.config,
      callbacks: {
        onopen: () => {
          this.connected = true;
          this.emit('open');
        },
        onmessage: (msg: LiveServerMessage) => this.route(msg),
        onerror: (e: unknown) => this.emit('error', e),
        onclose: (e: CloseEvent) => {
          this.connected = false;
          this.emit('close', e);
        },
      },
    });
  }

  private route(message: LiveServerMessage) {
    if (message.setupComplete) this.emit('setupcomplete');

    if (message.toolCall) {
      this.emit('toolcall', message.toolCall);
      return;
    }

    const content = message.serverContent;
    if (content) {
      if (content.inputTranscription?.text) {
        this.emit('inputtranscript', content.inputTranscription.text);
      }
      if (content.outputTranscription?.text) {
        this.emit('outputtranscript', content.outputTranscription.text);
      }
      if ('interrupted' in content && content.interrupted) {
        this.emit('interrupted');
        return;
      }
      if ('turnComplete' in content && content.turnComplete) {
        this.emit('turncomplete');
      }
      const parts = content.modelTurn?.parts || [];
      for (const part of parts) {
        const inline = part.inlineData;
        if (inline?.data && inline.mimeType?.startsWith('audio/pcm')) {
          this.emit('audio', base64ToArrayBuffer(inline.data));
        }
      }
    }
  }

  // Stream mic PCM up to the model.
  sendAudio(base64: string) {
    if (!this.session || !this.connected) return;
    this.session.sendRealtimeInput({
      media: { data: base64, mimeType: 'audio/pcm;rate=16000' },
    });
  }

  // Send a text turn (used to kick off the session greeting).
  sendText(text: string) {
    if (!this.session || !this.connected) return;
    this.session.sendClientContent({ turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true });
  }

  // Return a tool result to the model so it can speak a grounded answer.
  sendToolResponse(id: string, name: string, response: Record<string, unknown>) {
    if (!this.session || !this.connected) return;
    this.session.sendToolResponse({
      functionResponses: [{ id, name, response }],
    });
  }

  disconnect() {
    this.session?.close();
    this.session = undefined;
    this.connected = false;
  }
}
