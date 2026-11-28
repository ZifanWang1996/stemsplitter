/* Four-source HTDemucs inference. Native sample rate: 44.1 kHz. */
const send = self.postMessage.bind(self);
const asset = name => new URL(name, self.location.href).href;
const report = (stage, value) => {
  if (Number.isFinite(value)) send({ type: 'progress', stage, value });
};
let inferenceProgress;
self.postMessage = (message, ...args) => {
  if (message.msg === 'PROGRESS_UPDATE') inferenceProgress?.(message.data);
  else if (message.msg !== 'WASM_LOG') send(message, ...args);
};
async function get(name) {
  const response = await fetch(asset(name));
  if (!response.ok) throw new Error(`Could not load ${name}: ${response.status}`);
  return response;
}
self.onmessage = async ({ data: { left, right } }) => {
  self.onmessage = null;
  try {
    if (!(left instanceof Float32Array) || !(right instanceof Float32Array) || !left.length || left.length !== right.length) throw new Error('Invalid PCM');
    report('loading', 0.05);
    importScripts(asset('demucs.js'));
    const [model, manifest] = await Promise.all([libdemucs({ locateFile: asset }), get('weights.json').then(r => r.json())]);
    const weights = model._malloc(manifest.bytes);
    if (!weights) throw new Error('Not enough memory for the model');
    try {
      let offset = 0;
      for (let i = 0; i < manifest.count; i++) {
        const part = new Uint8Array(await (await get(`weights-${i}.bin`)).arrayBuffer());
        if (offset + part.length > manifest.bytes) throw new Error('Invalid model size');
        model.HEAPU8.set(part, weights + offset);
        offset += part.length;
        report('loading', 0.05 + 0.15 * offset / manifest.bytes);
      }
      if (offset !== manifest.bytes) throw new Error('Incomplete model');
      model._modelInit(weights, manifest.bytes);
    } finally { model._free(weights); }

    // Overlap adjacent windows to bound WASM memory without hard seams.
    const windowSize = 7 * 44100;
    const overlap = 44100;
    const stride = windowSize - overlap;
    const length = left.length;
    const vocals = [new Float32Array(length), new Float32Array(length)];
    const backing = [new Float32Array(length), new Float32Array(length)];
    const pointers = [];
    try {
      // Stereo input, then seven stereo slots (only the first four are used).
      for (let i = 0; i < 16; i++) {
        const pointer = model._malloc(windowSize * 4);
        if (!pointer) throw new Error('Not enough memory for the audio');
        pointers.push(pointer);
      }
      let last = 0.2;
      report('separating', last);
      for (let start = 0; start < length; start += stride) {
        const n = Math.min(windowSize, length - start);
        const frames = model.HEAPF32;
        frames.set(left.subarray(start, start + n), pointers[0] / 4);
        frames.set(right.subarray(start, start + n), pointers[1] / 4);
        inferenceProgress = fraction => {
          const value = Math.min(0.95, 0.2 + 0.75 * (start + n * Math.max(0, Math.min(1, fraction))) / length);
          if (value - last >= 0.002) { last = value; report('separating', value); }
        };
        model._modelDemixSegment(pointers[0], pointers[1], n, ...pointers.slice(2), 0);
        const heap = model.HEAPF32;
        for (let ch = 0; ch < 2; ch++) {
          const [drum, bass, other, voice] = [2, 4, 6, 8].map(i => pointers[i + ch] / 4);
          for (let i = 0; i < n; i++) {
            const j = start + i;
            const mix = start && i < overlap ? (i + 1) / (overlap + 1) : 1;
            vocals[ch][j] = vocals[ch][j] * (1 - mix) + heap[voice + i] * mix;
            backing[ch][j] = backing[ch][j] * (1 - mix) + (heap[drum + i] + heap[bass + i] + heap[other + i]) * mix;
          }
        }
        if (start + n === length) break;
      }
    } finally { for (const ptr of pointers) model._free(ptr); }
    inferenceProgress = undefined;
    if (![...vocals, ...backing].every(channel => channel.every(Number.isFinite))) throw new Error('Invalid model output');
    report('finishing', 0.98);
    send({ type: 'done', vocals, backing }, [...vocals, ...backing].map(ch => ch.buffer));
  } catch (error) {
    send({ type: 'error', detail: error instanceof Error ? error.message : String(error) });
  }
};
