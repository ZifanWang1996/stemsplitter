"use client";

import { useEffect, useRef, useState } from 'react';
import { track } from '../../lib/shipsite-events';
import type { UiStrings } from '../../lib/ui-strings';
import { clock, envelope, stemRate, wav, type Stereo } from './stem-audio';

type Track = 'original' | 'vocals' | 'backing';
type Result = { exports: Record<'vocals' | 'backing', Blob>; urls: Record<Track, string>; vocals: number[]; backing: number[] };
type Job = { worker?: Worker; watchdog?: number; loading: boolean };
const tool = { tool_id: 'separate-song' } as const;
type Stage = 'decode' | 'loading' | 'separating' | 'finishing';
type Windows = { completed: number; total: number; secondsLeft?: number };
type WorkMessage = { type: 'progress'; stage: Exclude<Stage, 'decode'>; value: number; windows?: Windows } | { type: 'done'; vocals: Stereo; backing: Stereo } | { type: 'heartbeat' } | { type: 'error'; stage: Stage; detail: string };

function Wave({ levels, fraction }: { levels: number[]; fraction: number }) {
  return <svg className="stem-wave" viewBox="0 0 512 40" preserveAspectRatio="none" aria-hidden="true">
    {levels.map((level, index) => {
      const height = 2 + 36 * Math.sqrt(level);
      return <rect key={index} x={index * 4} y={20 - height / 2} width="2.7" height={height} />;
    })}
    <line x1={512 * fraction} x2={512 * fraction} y1="0" y2="40" />
  </svg>;
}

export function SeparateSong({ t }: { t: UiStrings }) {
  const picker = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const job = useRef<Job | null>(null);
  const selection = useRef(0);
  const sample = useRef(false);
  const decoded = useRef<AudioBuffer | null>(null);
  const urls = useRef<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [stage, setStage] = useState<Stage>('decode');
  const [progress, setProgress] = useState(0);
  const [windows, setWindows] = useState<Windows>();
  const [result, setResult] = useState<Result | null>(null);
  const [audition, setTrack] = useState<Track>('vocals');
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => () => {
    selection.current++;
    window.clearTimeout(job.current?.watchdog);
    job.current?.worker?.terminate();
    job.current = null;
    urls.current.forEach(url => URL.revokeObjectURL(url));
  }, []);

  const stop = () => {
    window.clearTimeout(job.current?.watchdog);
    job.current?.worker?.terminate();
    job.current = null;
    setWorking(false);
  };

  async function choose(song?: File, isSample = false) {
    if (!song) return;
    const selected = ++selection.current;
    stop();
    setError(''); setReading(true);
    let context: AudioContext | undefined;
    try {
      if (!/\.(?:mp3|wav)$/i.test(song.name)) throw new Error();
      context = new AudioContext({ sampleRate: stemRate });
      const buffer = await context.decodeAudioData(await song.arrayBuffer());
      if (!buffer.length || buffer.numberOfChannels > 2 || buffer.sampleRate !== stemRate) throw new Error();
      if (selection.current !== selected) return;
      audio.current?.pause();
      urls.current.forEach(url => URL.revokeObjectURL(url));
      urls.current = [];
      setResult(null); setPosition(0); setPlaying(false);
      sample.current = isSample;
      decoded.current = buffer;
      if (!isSample) track('file_ready', tool);
      setFile(song); setDuration(buffer.duration);
    } catch {
      if (selection.current === selected) setError(t.invalid);
    } finally {
      if (context) void context.close().catch(() => {});
      if (selection.current === selected) setReading(false);
    }
  }

  async function loadExample() {
    const selected = ++selection.current;
    setReading(true); setError('');
    try {
      const response = await fetch('/examples/lets-go-fishin.wav');
      if (!response.ok) throw new Error();
      const recording = new File([await response.blob()], 'Lets-Go-Fishin-excerpt.wav', { type: 'audio/wav' });
      if (selection.current === selected) await choose(recording, true);
    } catch {
      if (selection.current === selected) { setReading(false); setError(t.exampleFailed); }
    }
  }

  function start() {
    if (job.current || reading || result) return;
    const buffer = decoded.current;
    if (!file || !buffer) { picker.current?.focus(); return; }
    const current: Job = { loading: true };
    job.current = current;
    setError(''); setProgress(0); setWindows(undefined); setStage('loading'); setWorking(true);
    const failed = (loading = false) => {
      if (job.current !== current) return;
      stop(); setError(loading ? 'The audio separation engine could not load. Check your connection and try again.' : t.failed);
    };
    // A killed worker does not always dispatch error. Bound silence, not total
    // song length: healthy jobs renew the timer on actual worker messages.
    const watch = () => {
      window.clearTimeout(current.watchdog);
      current.watchdog = window.setTimeout(() => failed(current.loading), 180_000);
    };
    try {
      watch();
      const worker = new Worker('/runtime/htdemucs/separate.js');
      current.worker = worker;
      worker.onerror = () => failed(current.loading);
      worker.onmessageerror = () => failed();
      worker.onmessage = ({ data }: MessageEvent<WorkMessage>) => {
        if (job.current !== current) return;
        if (data.type === 'heartbeat') { watch(); return; }
        if (data.type === 'error') { console.warn('Separation failed during', data.stage, data.detail); failed(data.stage === 'loading'); return; }
        if (data.type === 'progress') {
          watch();
          setProgress(previous => Math.max(previous, Math.round(data.value * 100)));
          current.loading = data.stage === 'loading';
          setStage(data.stage);
          if (data.windows) setWindows(data.windows);
          return;
        }
        if (data.type !== 'done') return;
        try {
          const objectUrl = (blob: Blob) => {
            const url = URL.createObjectURL(blob);
            urls.current.push(url);
            return url;
          };
          const exports = { vocals: wav(data.vocals), backing: wav(data.backing) };
          const next = {
            exports, urls: { original: objectUrl(file), vocals: objectUrl(exports.vocals), backing: objectUrl(exports.backing) },
            vocals: envelope(data.vocals), backing: envelope(data.backing),
          };
          setTrack('vocals'); setPosition(0); setResult(next); stop();
          if (!sample.current) track('task_complete', tool);
        } catch {
          urls.current.forEach(url => URL.revokeObjectURL(url));
          urls.current = [];
          failed();
        }
      };
      const left = buffer.getChannelData(0).slice();
      const right = buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0).slice();
      worker.postMessage({ left, right }, [left.buffer, right.buffer]);
      if (!sample.current) track('task_start', tool);
    } catch { failed(!current.worker); }
  }

  async function download(lane: 'vocals' | 'backing') {
    if (!result || !file) return;
    const selected = selection.current;
    setError('');
    try {
      // WAV encoding already succeeded when the result was committed. Check the
      // prepared artifact before handing it to the browser's download manager.
      const blob = result.exports[lane];
      const header = new DataView(await blob.slice(0, 44).arrayBuffer());
      if (header.byteLength !== 44 || header.getUint32(40, true) === 0) throw new Error('Empty WAV');
      if (selection.current !== selected) return;
      const link = document.createElement('a');
      link.href = result.urls[lane];
      link.download = `${file.name.replace(/\.[^.]+$/, '')}-${lane}.wav`;
      link.click();
      if (!sample.current) track('export', { ...tool, format: 'wav', track: lane, variant: lane });
    } catch {
      if (selection.current === selected) setError('The WAV download could not start. Try exporting this track again.');
    }
  }

  function resume(player: HTMLAudioElement) {
    void player.play().catch((failure: DOMException) => {
      if (failure.name !== 'AbortError' && audio.current === player) setError(t.playFailed);
    });
  }

  function selectTrack(next: Track) {
    const player = audio.current;
    if (!player || !result || audition === next) return;
    const offset = player.readyState ? player.currentTime : position;
    const keepPlaying = !player.paused;
    player.pause();
    setPlaying(false);
    player.src = result.urls[next];
    player.currentTime = offset;
    setTrack(next);
    if (keepPlaying) resume(player);
  }

  function syncPlayback() {
    const player = audio.current;
    setPlaying(!!player && !player.paused && !player.ended);
  }

  function seek(next: number) {
    if (!audio.current) return;
    audio.current.currentTime = next;
    setPosition(next);
  }

  return <section className="stem-card" data-capability="separate-song" data-shipsite-manual-tasks data-operation="tool-spec" data-state={working ? 'working' : result ? 'success' : error ? 'error' : 'idle'} aria-labelledby="stem-title">
    <h2 id="stem-title">{t.toolTitle}</h2>
    {!file && <p className="stem-hint">{t.toolHint}</p>}
    <form onSubmit={event => { event.preventDefault(); start(); }}>
      <div className={file ? 'stem-file' : `stem-drop${dragging ? ' drag-over' : ''}`}
        onDragOver={event => { event.preventDefault(); if (!working) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); if (!working) void choose(event.dataTransfer.files[0]); }}>
        {file ? <div><strong>{file.name}</strong><p>{clock(duration)} <span>{t.free}</span></p></div> : <div className="stem-drop-guide"><strong>{t.drop}</strong><span>{t.formats}</span></div>}
        <label className={file ? 'stem-picker quiet' : 'stem-picker button'}>
          {file ? t.change : t.choose}
          <input id="song" type="file" ref={picker} accept=".mp3,.wav,audio/mpeg,audio/wav" data-tool-input="song" disabled={working}
            onChange={event => { const song = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void choose(song); }} />
        </label>
      </div>
      {!file && <p className="stem-model-note"><button type="button" className="quiet" data-shipsite-example disabled={reading} onClick={() => void loadExample()}>{t.loadExample}</button>{' · '}<a href="https://freemusicarchive.org/music/Karissa_Hobbs/Age_of_Flowers/09_Lets_Go_Fishin">{t.exampleCredit}</a>{' · '}<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a></p>}
      {reading && <p role="status">{t.decode}</p>}
      {error && <p className="stem-error" role="status">{error}</p>}
      {!working && !result && <div className="capability-actions">
        <button type="submit" className="button primary" data-tool-primary data-jtbd-action="run" aria-disabled={!file || reading}>{file ? error ? t.retry : t.toolTitle : t.missing}</button>
      </div>}
      {!file && <p className="stem-model-note">{t.modelSize}</p>}
      {working && <div className="stem-work">
        <strong role="status">{t[stage]}</strong>
        <progress value={progress} max="100" aria-valuenow={progress} aria-label={t.progress} />
        {stage === 'separating' && windows && <p className="stem-model-note">
          {windows.completed} / {windows.total} {t.segmentsDone}
          {windows.secondsLeft ? ` · ${clock(Math.ceil(windows.secondsLeft))} ${t.estimatedLeft}` : ''}
        </p>}
        <ol className="stem-steps">
          <li>{stage !== 'loading' && <span aria-hidden="true">✓ </span>}{t.modelStep}</li>
          <li>{stage === 'finishing' && <span aria-hidden="true">✓ </span>}{t.splitStep}</li>
          <li>{t.exportStep}</li>
        </ol>
        <button type="button" className="quiet" onClick={() => { stop(); setError(t.cancelled); }}>{t.cancel}</button>
      </div>}
    </form>
    <div data-tool-output="" data-state={result ? 'ready' : working ? 'working' : error ? 'error' : 'idle'} aria-busy={working} className={result ? 'stem-result' : undefined}>
      {result && <>
        <h3>{t.ready}</h3>
        {(['vocals', 'backing'] as const).map(lane => <div key={lane} className="stem-lane" data-audition={audition === lane}>
          <div className="stem-lane-label"><strong>{t[lane]}</strong><button type="button" className="quiet" onClick={() => void download(lane)}>{lane === 'vocals' ? t.exportVocals : t.exportBacking}</button></div>
          <Wave levels={result[lane]} fraction={Math.min(1, position / duration)} />
        </div>)}
        <label className="stem-position"><span>{t.position}</span><output>{clock(position)} / {clock(duration)}</output>
          <input type="range" min="0" max={duration} step="0.01" value={position} onChange={event => seek(event.currentTarget.valueAsNumber)} />
        </label>
        <div className="stem-player">
          <label htmlFor="listen-track" className="stem-listen"><span>{t.listen}</span>
            <select id="listen-track" value={audition} onChange={event => selectTrack(event.currentTarget.value as Track)}>
              <option value="vocals">{t.vocals}</option><option value="backing">{t.backing}</option><option value="original">{t.original}</option>
            </select>
          </label>
          <button type="button" className="button stem-play" aria-label={playing ? t.pause : t.play} data-playing={playing} onClick={() => {
            const player = audio.current;
            if (player) { if (player.paused) resume(player); else player.pause(); }
          }}><span aria-hidden="true">{playing ? 'Ⅱ' : '▶'}</span> {playing ? t.pause : t.play}</button>
        </div>
        <audio ref={audio} src={result.urls.vocals} preload="metadata"
          onTimeUpdate={event => { if (event.currentTarget.readyState) setPosition(event.currentTarget.currentTime); }}
          onPlay={syncPlayback} onPause={syncPlayback} onPlaying={() => { syncPlayback(); if (!sample.current) track('listen', { ...tool, track: audition }); }} onEmptied={syncPlayback} onEnded={syncPlayback} />
      </>}
    </div>
  </section>;
}
