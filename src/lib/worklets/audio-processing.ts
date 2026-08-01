// 16kHz PCM capture worklet: buffers Float32 -> Int16, posts ~8x/sec.
const AudioRecordingWorklet = `
class AudioProcessingWorklet extends AudioWorkletProcessor {
  buffer = new Int16Array(2048);
  bufferWriteIndex = 0;
  process(inputs) {
    if (inputs[0].length) this.processChunk(inputs[0][0]);
    return true;
  }
  sendAndClearBuffer(){
    this.port.postMessage({
      event: "chunk",
      data: { int16arrayBuffer: this.buffer.slice(0, this.bufferWriteIndex).buffer },
    });
    this.bufferWriteIndex = 0;
  }
  processChunk(float32Array) {
    for (let i = 0; i < float32Array.length; i++) {
      this.buffer[this.bufferWriteIndex++] = float32Array[i] * 32768;
      if (this.bufferWriteIndex >= this.buffer.length) this.sendAndClearBuffer();
    }
  }
}
`;
export default AudioRecordingWorklet;
