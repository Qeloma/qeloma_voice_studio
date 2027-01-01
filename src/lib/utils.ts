// Qeloma Voice Studio — audio context + base64 helpers
type GetAudioContextOptions = AudioContextOptions & { id?: string };

const ctxMap: Map<string, AudioContext> = new Map();

// Returns an AudioContext, unlocking it on first user interaction if needed.
export const audioContext: (
  options?: GetAudioContextOptions
) => Promise<AudioContext> = (() => {
  const didInteract = new Promise<void>((res) => {
    window.addEventListener('pointerdown', () => res(), { once: true });
    window.addEventListener('keydown', () => res(), { once: true });
  });

  return async (options?: GetAudioContextOptions) => {
    const getOrCreate = () => {
      if (options?.id && ctxMap.has(options.id)) return ctxMap.get(options.id)!;
      const ctx = new AudioContext(options);
      if (options?.id) ctxMap.set(options.id, ctx);
      return ctx;
    };
    try {
      const a = new Audio();
      a.src =
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      await a.play();
      return getOrCreate();
    } catch {
      await didInteract;
      return getOrCreate();
    }
  };
})();

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return window.btoa(binary);
}
