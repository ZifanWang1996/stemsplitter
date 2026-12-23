/* Four-source HTDemucs inference. Native sample rate: 44.1 kHz. */
const send = self.postMessage.bind(self);
const asset = name => new URL(name, self.location.href).href;
const report = (stage, value, windows) => {
  if (Number.isFinite(value)) send({ type: 'progress', stage, value, windows });
};
let inferenceProgress;
self.postMessage = (message, ...args) => {
  if (message.msg === 'PROGRESS_UPDATE') inferenceProgress?.(message.data);
  else if (message.msg !== 'WASM_LOG') send(message, ...args);
};
async function get(name) {
  const controller = new AbortController();
  let timer;
  const renew = () => { clearTimeout(timer); timer = setTimeout(() => controller.abort(), 90_000); };
  renew();
  try {
    const response = await fetch(asset(name), { signal: controller.signal });
    if (!response.ok) throw new Error(`Could not load ${name}: ${response.status}`);
    const reader = response.body.getReader();
    const chunks = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      renew();
      send({ type: 'heartbeat' });
      chunks.push(value);
    }
    return new Blob(chunks).arrayBuffer();
  } finally { clearTimeout(timer); }
}
async function shard(index, hash, cache) {
  const name = `weights-${index}.bin`;
  const key = asset(name) + '?sha256=' + hash;
  const valid = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('') === hash;
  const cached = await cache?.match(key).catch(() => undefined);
  if (cached) {
    const bytes = await cached.arrayBuffer();
    if (await valid(bytes)) return bytes;
    await cache.delete(key).catch(() => {});
  }
  const bytes = await get(name);
  if (!await valid(bytes)) throw new Error(`Model integrity failure: ${name}`);
  await cache?.put(key, new Response(bytes)).catch(() => {});
  return bytes;
}
self.onmessage = async ({ data: { left, right } }) => {
  self.onmessage = null;
  let stage = 'loading';
  try {
    if (!(left instanceof Float32Array) || !(right instanceof Float32Array) || !left.length || left.length !== right.length) throw new Error('Invalid PCM');
    report('loading', 0.05);
    importScripts(asset('demucs.js'));
    const [model, manifest] = await Promise.all([libdemucs({ locateFile: asset }), get('weights.json').then(r => JSON.parse(new TextDecoder().decode(r)))]);
    if (!Number.isSafeInteger(manifest.count) || manifest.count < 1 || manifest.count > 16 || !Number.isSafeInteger(manifest.bytes) || manifest.bytes <= 0 || manifest.bytes > 200_000_000 || manifest.hashes?.length !== manifest.count || !manifest.hashes.every(h => /^[a-f0-9]{64}$/.test(h))) throw new Error('Invalid model manifest');
    const cache = await self.caches?.open('stemsplitter-model-v1').catch(() => undefined);
    const weights = model._malloc(manifest.bytes);
    if (!weights) throw new Error('Not enough memory for the model');
    try {
      let offset = 0;
      for (let i = 0; i < manifest.count; i++) {
        const bytes = new Uint8Array(await shard(i, manifest.hashes[i], cache));
        if (offset + bytes.length > manifest.bytes) throw new Error('Invalid model size');
        model.HEAPU8.set(bytes, weights + offset);
        offset += bytes.length;
        report('loading', 0.05 + 0.15 * offset / manifest.bytes);
      }
      if (offset !== manifest.bytes) throw new Error('Incomplete model');
      model._modelInit(weights, manifest.bytes);
    } finally { model._free(weights); }

    // Overlap adjacent windows to bound WASM memory without hard seams.
    stage = 'separating';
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
      const total = 1 + Math.max(0, Math.ceil((length - windowSize) / stride));
      const started = performance.now();
      let completed = 0;
      report('separating', last, { completed, total });
      for (let start = 0; start < length; start += stride) {
        const n = Math.min(windowSize, length - start);
        const frames = model.HEAPF32;
        frames.set(left.subarray(start, start + n), pointers[0] / 4);
        frames.set(right.subarray(start, start + n), pointers[1] / 4);
        inferenceProgress = fraction => {
          send({ type: 'heartbeat' });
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
        // A window is only committed once both stems have been crossfaded.
        // Report that boundary separately from the engine's internal progress,
        // whose last callback can precede postprocessing by a significant time.
        const complete = start + n === length ? length : start + stride;
        last = Math.max(last, 0.2 + 0.75 * complete / length);
        completed++;
        const secondsLeft = (performance.now() - started) / 1000 / completed * (total - completed);
        report('separating', last, { completed, total, secondsLeft });
        if (complete === length) break;
      }
    } finally { for (const ptr of pointers) model._free(ptr); }
    inferenceProgress = undefined;
    if (![...vocals, ...backing].every(channel => channel.every(Number.isFinite))) throw new Error('Invalid model output');
    stage = 'finishing';
    report('finishing', 0.98);
    send({ type: 'done', vocals, backing }, [...vocals, ...backing].map(ch => ch.buffer));
  } catch (error) {
    send({ type: 'error', stage, detail: error instanceof Error ? error.message : String(error) });
  }
};
