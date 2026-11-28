export const stemRate = 44100;
export type Stereo = [Float32Array, Float32Array];

export function wav([left, right]: Stereo): Blob {
  const bytes = new ArrayBuffer(44 + left.length * 4);
  const view = new DataView(bytes);
  const tag = (offset: number, text: string) => [...text].forEach((letter, i) => view.setUint8(offset + i, letter.charCodeAt(0)));
  tag(0, 'RIFF'); view.setUint32(4, bytes.byteLength - 8, true); tag(8, 'WAVE');
  tag(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 2, true); view.setUint32(24, stemRate, true); view.setUint32(28, stemRate * 4, true);
  view.setUint16(32, 4, true); view.setUint16(34, 16, true); tag(36, 'data'); view.setUint32(40, left.length * 4, true);
  let peak = 1;
  for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + 4 * i, Math.round(left[i] / peak * 32767), true);
    view.setInt16(46 + 4 * i, Math.round(right[i] / peak * 32767), true);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

export function envelope([left, right]: Stereo, bins = 128) {
  return Array.from({ length: bins }, (_, i) => {
    let peak = 0;
    const start = Math.floor(i * left.length / bins);
    const end = Math.floor((i + 1) * left.length / bins);
    for (let n = start; n < end; n++) peak = Math.max(peak, Math.abs(left[n]), Math.abs(right[n]));
    return Math.min(1, peak);
  });
}

export function clock(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}
