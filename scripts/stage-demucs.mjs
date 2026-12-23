import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Converted HTDemucs four-source weights for demucs.cpp, pinned by revision and digest.
const url = 'https://huggingface.co/datasets/Retrobear/demucs.cpp/resolve/8f58ac0491bbea657275bcd3e38af1ab3a27bfc9/ggml-model-htdemucs-4s-f16.bin?download=true';
const digest = '72b17c42d308982ddb5069bc3bf48b81a5aac4cb6516e4366c0fa7cef6df0064';
const matches = bytes => bytes && createHash('sha256').update(bytes).digest('hex') === digest;
const cache = resolve('.cache/models');
const file = resolve(cache, 'htdemucs.bin');
let bytes = await readFile(file).catch(error => { if (error.code !== 'ENOENT') throw error; });
if (!matches(bytes)) {
  const download = async location => {
    const response = await fetch(location, { signal: AbortSignal.timeout(180_000) });
    if (!response.ok) throw new Error(`Could not fetch HTDemucs weights: ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  };
  try { bytes = await download(url); }
  catch (error) {
    // Same site, same four model parts as the last working deployment. This is
    // a build-time fallback only. Never run an unverified download on a device.
    console.warn('Model origin unavailable; checking the deployed weights mirror.');
    const mirror = 'https://shipsite-site-prj-c8818edf-3e0-stemsplitter-preview.zifanwang96.workers.dev/runtime/htdemucs/';
    bytes = Buffer.concat(await Promise.all([0, 1, 2, 3].map(i => download(`${mirror}weights-${i}.bin`))));
  }
  if (!matches(bytes)) throw new Error('HTDemucs weights failed SHA-256 verification');
  await mkdir(cache, { recursive: true });
  await writeFile(`${file}.${process.pid}`, bytes);
  await rename(`${file}.${process.pid}`, file);
}
const out = resolve('dist/runtime/htdemucs');
await mkdir(out, { recursive: true });
const partSize = 22 * 1024 * 1024;
let count = 0;
const hashes = [];
for (let offset = 0; offset < bytes.length; offset += partSize) {
  const part = bytes.subarray(offset, offset + partSize);
  hashes.push(createHash('sha256').update(part).digest('hex'));
  await writeFile(resolve(out, `weights-${count++}.bin`), part);
}
await writeFile(resolve(out, 'weights.json'), JSON.stringify({ count, bytes: bytes.length, hashes }));
