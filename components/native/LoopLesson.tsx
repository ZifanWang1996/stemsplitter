import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import type { NativeRouteProps } from './registry';
export function LoopLesson({config}: NativeRouteProps){
  return <><SiteHeader config={config}/><Lesson/><SiteFooter config={config}/></>;
}
import styles from './PracticeLoop.module.css';
import PracticeLoop from './PracticeLoop';
export function Lesson(){
 return <main id="main" className={styles.practice}>
   <a href="/">← Stemsplitter</a>
   <h1>Loop a section of a song</h1>
   <p>Open a recording, set the start and end points, then play the passage on repeat. Use a backing track to sing along or a vocal take to check a phrase. Your recording stays on this device.</p>
   <PracticeLoop/>
   <h2>Try a two-second phrase</h2>
   <p>Choose the example and press Play loop. A starts at one second and B ends at three. Count the beat, then try 0.75× and sing the phrase again. The recording still covers two seconds of music, but each pass takes about 2.7 seconds. Return to 1× to test the original tempo.</p>
   <h2>Which file should I open?</h2>
   <p>For karaoke, choose the instrumental backing. Backing vocals are the other singers, so a backing track may be missing the harmony you want to learn. For the melody, open the vocal file instead. A two-track split can keep lead and supporting voices together.</p>
   <p>Only have the full mix? <a href="/">Separate the vocals and backing</a>, save the WAV you need, then open it here. To practise the original mix, load it directly. You can skip separation entirely.</p>
   <h2>Make the repeat feel natural</h2>
   <p>Start just before the first consonant or drum hit. Place B just before the next downbeat. If the first note feels clipped, move A a tenth of a second earlier. Arrow keys adjust a focused slider in tenths. For long recordings, start by setting B near your phrase, then narrow the range with A.</p>
   <p>Keep the tab visible. This player seeks using your browser, so a small pause at the join is possible. Pitch correction depends on the browser and can add artifacts. The controls change playback only. They never edit the file, export a new recording or save your markers when you close the page.</p>
 </main>;
}
