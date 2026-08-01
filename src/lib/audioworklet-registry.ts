// Builds an object-URL module for an AudioWorklet from an inline source string.
export const createWorkletFromSrc = (name: string, src: string): string => {
  const blob = new Blob([`registerProcessor("${name}", ${src})`], {
    type: 'application/javascript',
  });
  return URL.createObjectURL(blob);
};
