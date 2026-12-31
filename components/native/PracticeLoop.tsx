'use client';
import styles from './PracticeLoop.module.css';
import { useEffect,useRef,useState } from 'react';
import { privacySignal, track } from '../../lib/shipsite-events';
import { SiteEvents } from '../SiteEvents';

export default function PracticeLoop(){
 const serial=useRef(0),player=useRef<HTMLAudioElement>(null), source=useRef(''), example=useRef(true), first=useRef(false), completed=useRef(false);
 const [ready,readyForInput]=useState(false);
 const [duration,dur]=useState(0), [a,start]=useState(0), [b,end]=useState(0), [tempo,speed]=useState(1), [playing,play]=useState(false), [reps,repeat]=useState(0), [status,say]=useState('Choose a song or try the example.'), [allow,consent]=useState(false), [supported,support]=useState(false);
 const range=useRef([0,0]);
 useEffect(()=>{
  readyForInput(true);
  support('preservesPitch' in document.createElement('audio'));
  try{consent(process.env.NEXT_PUBLIC_BUILD_ENV==='production' && !privacySignal() && localStorage.getItem('stem-analytics-choice')==='allow')}catch{}
  return ()=>{serial.current++;if(source.current.startsWith('blob:')) URL.revokeObjectURL(source.current)};
 },[]);
 function mark(name:string){
  if(!allow||example.current||privacySignal())return;
  try{if(localStorage.getItem('stem-analytics-choice')==='allow') track(name,{tool:'practice_loop'})}catch{}
 }
 async function load(f?:File){
  const el=player.current!;el.pause();
  const request=++serial.current;
  dur(0);say('Opening audio…');el.removeAttribute('src');el.load();
  let blob:Blob;
  try{
   if(f)blob=f;else{const response=await fetch('/examples/lets-go-fishin.wav');if(!response.ok)throw new Error();blob=await response.blob()}
  }catch{if(request===serial.current)say('The example is unavailable. Choose a local file.');return}
  if(request!==serial.current)return;
  const old=source.current;source.current=URL.createObjectURL(blob);
  if(old.startsWith('blob:')) URL.revokeObjectURL(old);
  example.current=!f;first.current=false;completed.current=false;dur(0);play(false);repeat(0);speed(1);
  el.src=source.current;el.load();say('Opening audio…');
 }
 function update(x:number,y:number){
  range.current=[x,y];start(x);end(y);repeat(0);
  const el=player.current!;
  if(el.currentTime<x || el.currentTime>=y || el.paused)el.currentTime=x;
 }
 function cycle(){
  const el=player.current!,[x,y]=range.current;
  if(!duration || el.seeking || !(el.ended||el.currentTime>=y))return;
  el.currentTime=x;
  repeat(n=>n+1);
  if(!completed.current){completed.current=true;mark('practice_loop_complete')}
  if(el.paused)void el.play().catch(()=>say('Press Play to resume.'));
 }
 useEffect(()=>{if(!playing)return;const tick=window.setInterval(cycle,25);return ()=>window.clearInterval(tick)},[playing,duration,allow]);
 function toggle(){
  const el=player.current!;
  if(!el.paused){el.pause();return}
  if(el.currentTime<a || el.currentTime>=b)el.currentTime=a;
  void el.play().catch(()=>say('Playback unavailable. Try a WAV or MP3.'));
 }
 const sec=(n:number)=>n.toFixed(1)+' s';
 return <section className={styles.box} aria-label="Practice player">
  {allow && <SiteEvents/>}
  <div className={styles.actions}><label className={styles.pick}>Choose audio<input disabled={!ready} type="file" accept="audio/*,.mp3,.wav" onChange={e=>{const f=e.target.files?.[0];if(f)load(f);e.target.value=''}}/></label>
  <button type="button" disabled={!ready} onClick={()=>load()}>Try 6-second example</button></div>
  <audio ref={player} onLoadedMetadata={e=>{
   const el=e.currentTarget,n=Math.floor(el.duration*10)/10;
   if(!Number.isFinite(n)||n<0.5){say('Choose a recording of at least half a second.');return}
   dur(n);el.playbackRate=1;if(supported)el.preservesPitch=true;
   update(example.current?1:0,example.current?3:Math.min(n,8));say((example.current?'Example':'Local recording')+' · '+sec(n));
  }} onPlaying={()=>{play(true);if(!first.current){first.current=true;mark('practice_loop_start')}}} onPause={()=>play(false)} onEnded={cycle} onError={()=>{play(false);dur(0);say('Unable to read the audio. Try a WAV or MP3.')}}/>
  <p role="status">{status}</p>
  {duration>0&&<>
   <div className={styles.markers}><label>A · Start <b>{sec(a)}</b><input type="range" min="0" max={(b-.5).toFixed(1)} step=".1" value={a} onChange={e=>update(+e.target.value,b)} /></label>
   <label>B · End <b>{sec(b)}</b><input type="range" min={(a+.5).toFixed(1)} max={duration} step=".1" value={b} onChange={e=>update(a,+e.target.value)}/></label></div>
   <div className={styles.actions}><button type="button" className={styles.toggle} onClick={toggle}>{playing?'Pause':'Play loop'}</button>
   {[.75,1].map(rate=><button type="button" key={rate} disabled={!supported&&rate!==1} aria-pressed={tempo===rate} onClick={()=>{player.current!.playbackRate=rate;speed(rate)}}>{rate}×</button>)}</div>
   <p>{sec(b-a)} selected · {reps} completed {reps===1?'loop':'loops'}</p>
   {!supported&&<p>Pitch correction is unavailable in this browser. Use normal speed.</p>}
  </>}
  <small>Example · <a href="https://freemusicarchive.org/music/Karissa_Hobbs/Age_of_Flowers/09_Lets_Go_Fishin">“Let’s Go Fishin’” by Karissa Hobbs</a> · <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a> · 6-second excerpt.</small>
 </section>
}
