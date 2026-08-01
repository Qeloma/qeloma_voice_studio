import EventEmitter from 'eventemitter3';
import { audioContext, arrayBufferToBase64 } from './utils';
import AudioRecordingWorklet from './worklets/audio-processing';
import VolMeterWorklet from './worklets/vol-meter';
import { createWorkletFromSrc } from './audioworklet-registry';

// Captures mic at 16kHz, emits base64 PCM 'data' chunks + 'volume' levels.
export class AudioRecorder extends EventEmitter {
  private stream?: MediaStream;
  private ctx?: AudioContext;
  private source?: MediaStreamAudioSourceNode;
  private recWorklet?: AudioWorkletNode;
  private vuWorklet?: AudioWorkletNode;
  private starting: Promise<void> | null = null;
  recording = false;

  constructor(public sampleRate = 16000) {
    super();
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone not available in this browser.');
    }
    this.starting = new Promise<void>(async (resolve) => {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.ctx = await audioContext({ sampleRate: this.sampleRate });
      this.source = this.ctx.createMediaStreamSource(this.stream);

      const recName = 'ql-audio-recorder';
      await this.ctx.audioWorklet.addModule(
        createWorkletFromSrc(recName, AudioRecordingWorklet)
      );
      this.recWorklet = new AudioWorkletNode(this.ctx, recName);
      this.recWorklet.port.onmessage = (ev: MessageEvent) => {
        const ab = ev.data?.data?.int16arrayBuffer;
        if (ab) this.emit('data', arrayBufferToBase64(ab));
      };
      this.source.connect(this.recWorklet);

      const vuName = 'ql-vu-meter';
      await this.ctx.audioWorklet.addModule(
        createWorkletFromSrc(vuName, VolMeterWorklet)
      );
      this.vuWorklet = new AudioWorkletNode(this.ctx, vuName);
      this.vuWorklet.port.onmessage = (ev: MessageEvent) =>
        this.emit('volume', ev.data.volume);
      this.source.connect(this.vuWorklet);

      this.recording = true;
      resolve();
      this.starting = null;
    });
    return this.starting;
  }

  stop() {
    const doStop = () => {
      this.source?.disconnect();
      this.stream?.getTracks().forEach((t) => t.stop());
      this.stream = undefined;
      this.recWorklet = undefined;
      this.vuWorklet = undefined;
      this.recording = false;
    };
    if (this.starting) this.starting.then(doStop);
    else doStop();
  }
}
