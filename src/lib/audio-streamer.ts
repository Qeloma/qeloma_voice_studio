// Queues + schedules 24kHz PCM chunks from the model for gapless playback.
export class AudioStreamer {
  private sampleRate = 24000;
  private queue: Float32Array[] = [];
  private isPlaying = false;
  private scheduledTime = 0;
  private initialBufferTime = 0.1;
  public gainNode: GainNode;
  private source?: AudioBufferSourceNode;
  private checkInterval: number | null = null;
  public onComplete: () => void = () => {};
  // Fires with a 0..1-ish RMS amplitude per incoming chunk, so the UI can
  // make the VoiceOrb react to the assistant's own speech (UI spec §4,
  // "Speaking: core swells with output audio") — separate from mic volume.
  public onLevel: (v: number) => void = () => {};

  constructor(public ctx: AudioContext) {
    this.gainNode = this.ctx.createGain();
    this.gainNode.connect(this.ctx.destination);
  }

  // Accepts raw PCM16 bytes, converts to Float32, enqueues.
  addPCM16(chunk: Uint8Array) {
    const float32 = new Float32Array(chunk.length / 2);
    const dv = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    let sumSquares = 0;
    for (let i = 0; i < float32.length; i++) {
      const sample = dv.getInt16(i * 2, true) / 32768;
      float32[i] = sample;
      sumSquares += sample * sample;
    }
    this.onLevel(float32.length ? Math.sqrt(sumSquares / float32.length) : 0);
    this.queue.push(float32);
    if (!this.isPlaying) {
      this.isPlaying = true;
      this.scheduledTime = this.ctx.currentTime + this.initialBufferTime;
      this.scheduleNext();
    }
  }

  private scheduleNext() {
    while (this.queue.length && this.scheduledTime < this.ctx.currentTime + 0.2) {
      const data = this.queue.shift()!;
      const buffer = this.ctx.createBuffer(1, data.length, this.sampleRate);
      buffer.getChannelData(0).set(data);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.gainNode);
      const startAt = Math.max(this.scheduledTime, this.ctx.currentTime);
      src.start(startAt);
      this.scheduledTime = startAt + buffer.duration;
      this.source = src;
    }
    if (this.queue.length || this.isPlaying) {
      this.checkInterval = window.setTimeout(() => this.scheduleNext(), 60);
    }
    if (!this.queue.length && this.scheduledTime <= this.ctx.currentTime) {
      this.isPlaying = false;
      if (this.checkInterval) clearTimeout(this.checkInterval);
      this.onLevel(0);
      this.onComplete();
    }
  }

  stop() {
    this.queue = [];
    this.isPlaying = false;
    if (this.checkInterval) clearTimeout(this.checkInterval);
    try {
      this.source?.stop();
    } catch {}
    this.scheduledTime = 0;
    this.onLevel(0);
  }

  async resume() {
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }
}
