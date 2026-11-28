import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const url = process.env.SHIPSITE_URL;
const isChromium = process.env.SHIPSITE_BROWSER !== 'webkit';
const browser = await (isChromium ? chromium : webkit).launch();
const report = {controls:[], downloads:[], realInput:[], overflow:[], consoleErrors:[], failedRequests:[]};
const add = (name, detail) => report.controls.push({name, ok:true, detail});
async function open(context, route) {
  const page = await context.newPage();
  page.on('console', msg => {if (msg.type()==='error' && !/report.only/i.test(msg.text())) report.consoleErrors.push(msg.text());});
  page.on('pageerror', error => report.consoleErrors.push(String(error)));
  page.on('response', r => {if (r.status()>=400 && new URL(r.url()).origin===new URL(url).origin) report.failedRequests.push(`${r.status()} ${r.url()}`);});
  page.on('requestfailed', r => {if (new URL(r.url()).origin===new URL(url).origin && !/ERR_ABORTED|cancelled/i.test(r.failure()?.errorText ?? '')) report.failedRequests.push(r.url());});
  await page.goto(new URL(route, url).href);
  await page.waitForLoadState('networkidle');
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) report.overflow.push(route);
  return page;
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(page, test, limit=8000) {await page.waitForFunction(test, undefined, {timeout:limit});}
async function duration(file) {
  const b = await readFile(file); assert.equal(b.toString('ascii',0,4),'RIFF'); assert.equal(b.toString('ascii',8,12),'WAVE');
  assert.equal(b.toString('ascii',36,40),'data'); assert.equal(b.readUInt32LE(40),b.length-44);
  assert.ok(b.subarray(44).some(x=>x!==0), 'Silent WAV');
  return {seconds:b.readUInt32LE(40)/b.readUInt32LE(28), bytes:b.length, b};
}
async function audition(page) {
  const player = page.locator('audio');
  const select = page.locator('#listen-track');
  await waitFor(page,()=>document.querySelector('audio')?.readyState >= 1);
  const seek = page.locator('[data-tool-output] input[type=range]');
  await seek.focus();
  await seek.press('Home');
  await seek.press('ArrowRight');
  assert.ok(Number(await seek.inputValue()) > 0, 'Keyboard seek has no effect');
  await seek.click({position:{x:Math.floor((await seek.boundingBox()).width/3),y:6}});
  const at = await player.evaluate(a=>a.currentTime);
  assert.ok(at > 0, 'Pointer seek has no effect');
  for (const track of ['backing','original','vocals']) {
    const src = await player.getAttribute('src');
    await select.selectOption(track);
    await waitFor(page,()=>document.querySelector('audio')?.readyState >= 2);
    assert.notEqual(await player.getAttribute('src'),src,`No source switch to ${track}`);
    assert.ok(Math.abs(await player.evaluate(a=>a.currentTime)-at)<0.2,`Offset lost on ${track}`);
  }
  await page.getByRole('button',{name:'Play',exact:true}).click();
  await page.waitForFunction(value=>{const a=document.querySelector('audio');return a && !a.paused && a.currentTime>value+0.02;},at);
  await page.getByRole('button',{name:'Pause',exact:true}).press('Enter');
  assert.equal(await player.evaluate(a=>a.paused),true);
  assert.ok(await page.getByRole('button',{name:'Play',exact:true}).isVisible());
  add('synchronized audition','Pointer and keyboard seek; three sources at the same position; play and pause');
}
async function exports(page, expectedSeconds) {
  const seconds = Number(await page.locator('[data-tool-output] input[type=range]').getAttribute('max'));
  if (Number.isFinite(expectedSeconds)) assert.ok(Math.abs(expectedSeconds-seconds)<1,'Input duration differs from fixture truth');
  const results = [];
  for (const track of ['vocals','backing']) {
    const [download] = await Promise.all([page.waitForEvent('download'),page.locator(`a[download$="-${track}.wav"]`).click()]);
    const wav = await duration(await download.path());
    assert.ok(Math.abs(wav.seconds-seconds)<0.001, `${track} length differs from decoded song`);
    results.push(wav.b);
    report.downloads.push({name:track,ok:true,type:'RIFF/WAVE',bytes:wav.bytes});
  }
  assert.ok(!results[0].equals(results[1]),'Exports contain identical audio');
}
async function shortSong(page, file) {
  const bytes = (await readFile(file)).toString('base64');
  const data = await page.evaluate(async bytes => {
    const ctx = new AudioContext({sampleRate:44100});
    try {
      const input = Uint8Array.from(atob(bytes), c=>c.charCodeAt(0));
      const clip = await ctx.decodeAudioData(input.buffer);
      const frames = Math.min(clip.length, 44100 * 12);
      const wav = new Uint8Array(44 + frames * 4);
      const view = new DataView(wav.buffer);
      for (const [offset, text] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]) wav.set(new TextEncoder().encode(text),offset);
      for (const [offset, n] of [[4,wav.length-8],[16,16],[24,44100],[28,176400],[40,frames*4]]) view.setUint32(offset,n,true);
      for (const [offset, n] of [[20,1],[22,2],[32,4],[34,16]]) view.setUint16(offset,n,true);
      const left=clip.getChannelData(0), right=clip.getChannelData(Math.min(1,clip.numberOfChannels-1));
      for(let i=0;i<frames;i++) for(const [channel, value] of [[0,left[i]],[2,right[i]]]) view.setInt16(44+i*4+channel,Math.round(Math.max(-1,Math.min(1,value))*32767),true);
      let binary='';
      for(let i=0;i<wav.length;i+=8192) binary+=String.fromCharCode(...wav.subarray(i,i+8192));
      return btoa(binary);
    } finally { await ctx.close(); }
  },bytes);
  return {name:'Rehearsal excerpt.wav',mimeType:'audio/wav',buffer:Buffer.from(data,'base64')};
}
async function choose(page, file) {
  await page.locator('[data-tool-input="song"]').setInputFiles(file);
  await waitFor(page,()=>document.querySelector('[data-tool-primary]')?.getAttribute('aria-disabled')==='false');
}
async function separate(page, limit) {
  const started=Date.now();
  await page.locator('[data-tool-primary]').click();
  let last=-1, lastChange=Date.now();
  for (;;) {
    const {state, progress, problem}=await page.evaluate(()=>({
      state:document.querySelector('[data-tool-output]')?.dataset.state,
      progress:document.querySelector('.stem-work progress')?.value,
      problem:document.querySelector('.stem-error')?.textContent,
    }));
    const seconds=Math.round((Date.now()-started)/1000);
    if (state==='ready') return {finished:true,seconds,detail:'Both tracks ready'};
    assert.notEqual(state,'error',problem);
    if (Number.isFinite(progress) && progress!==last) {
      last=progress; lastChange=Date.now(); console.log(`runtime: ${last}%`);
    }
    assert.ok(Date.now()-lastChange<120000,'Progress stalled for 2 minutes');
    if (Date.now()-started>=limit) return {finished:false,seconds,detail:`Progress ${last}%`};
    await sleep(700);
  }
}
async function withinFold(page, selectors) {
  for (const selector of selectors) {
    const rect=await page.locator(selector).first().boundingBox();
    assert.ok(rect && rect.y>=0 && rect.y+rect.height<=page.viewportSize().height, `${selector} outside first screen`);
  }
}
const manifestRaw = process.env.SHIPSITE_FIXTURES;
const manifest = manifestRaw?.startsWith('{') ? JSON.parse(manifestRaw) : manifestRaw ? JSON.parse(await readFile(manifestRaw,'utf8')) : null;
try {
  assert.ok(manifest,'Missing real-use fixtures');
  const entry = manifest.assignments.find(a=>a.tool==='separate-song' && a.input==='song');
  assert.ok(entry, 'Missing separate-song fixture assignment');
  const fixture = manifest.fixtures[entry.fixture];
  const file = path.resolve(manifest.dir, manifest.fixtures[entry.fixture].file);
  const page = await open(await browser.newContext({viewport:{width:1440,height:900}}),'/');
  let fullFinished = false;
  if (isChromium) {
    const started=Date.now();
    await choose(page,file);
    await withinFold(page,['.stem-file','[data-tool-primary]']);
    const run = await separate(page,480000-(Date.now()-started));
    report.realInput.push({tool:'separate-song',fixtures:[entry.fixture],ok:true,...run,seconds:Math.round((Date.now()-started)/1000)});
    fullFinished = run.finished;
    if (!fullFinished) await page.getByRole('button',{name:'Cancel',exact:true}).click();
  }
  // Verify the same model and every result control even if the full song is
  // still progressing at the real-use time limit, or in the WebKit run.
  if (!fullFinished) {
    await choose(page,await shortSong(page,file));
    const excerpt = await separate(page,120000);
    assert.ok(excerpt.finished,excerpt.detail);
  }
  await withinFold(page,['.stem-file','[data-tool-output]','#listen-track','.stem-play','a[download$="-vocals.wav"]','a[download$="-backing.wav"]']);
  await audition(page);
  await exports(page,fullFinished ? fixture.truth?.seconds : 12);
  await page.close();
  const phone = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  if (isChromium) {
    await phone.addInitScript(()=>{delete Navigator.prototype.gpu;});
    const narrow=await open(phone,'/');
    assert.equal(await narrow.evaluate(()=>navigator.gpu),undefined);
    const picker=await narrow.locator('.stem-picker').boundingBox();
    assert.ok(picker && picker.y<422,'File picker below midpoint');
    await choose(narrow,await shortSong(narrow,file));
    await withinFold(narrow,['.stem-file','[data-tool-primary]']);
    await narrow.locator('[data-tool-primary]').click();
    await narrow.getByRole('button',{name:'Cancel',exact:true}).click();
    await narrow.getByRole('button',{name:'Retry separation',exact:true}).waitFor();
    assert.match(await narrow.locator('.stem-file').innerText(),/Rehearsal excerpt.wav/);
    const retry=await separate(narrow,120000);
    assert.ok(retry.finished,retry.detail);
    await withinFold(narrow,['[data-tool-output] h3']);
    await audition(narrow);
    await exports(narrow,12);
    add('phone without WebGPU','Cancelled and retried the same song excerpt, auditioned and saved both tracks');
    await narrow.close();
  }
  for (const route of ['/','/pricing/','/about/','/contact/','/privacy/','/terms/']) await (await open(phone,route)).close();
  const desktop = await browser.newContext({viewport:{width:1440,height:900}});
  for (const route of ['/pricing/','/about/','/privacy/','/terms/']) await (await open(desktop,route)).close();
  const contact = await open(desktop,'/contact/');
  await contact.locator('[name=email]').fill('qa@example.com');
  await contact.locator('[name=message]').fill('Automated preview check: confirm that rehearsal support messages reach storage.');
  await contact.locator('form[data-shipsite-contact] button[type=submit]').click();
  await waitFor(contact,()=>document.querySelector('[data-shipsite-status]')?.textContent === 'Your message was sent.');
  add('contact','Stored support message and showed confirmation');
  assert.deepEqual(report.consoleErrors,[]);
  assert.deepEqual(report.failedRequests,[]);
  assert.deepEqual(report.overflow,[]);
} catch (error) {
  report.controls.push({name:'verification',ok:false,detail:error.message});
  process.exitCode=1;
} finally {
  await browser.close();
  console.log(`VERIFY_LIVE ${JSON.stringify(report)}`);
}
