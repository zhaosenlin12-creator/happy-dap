// Optional online build step. Only the fixed story script goes to Edge TTS.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pages, skyPage, storyCue } from '../src/systems/StoryClock.js';

const run = promisify(execFile);
const dir = fileURLToPath(new URL('../public/story-voice/', import.meta.url));
await mkdir(dir, {recursive:true});
const cues = new Map();
for (const page of [...pages, skyPage]) {
  for (const option of ['star','heart']) {
    const cue = storyCue(page, option, option === 'star');
    cues.set(cue.id, cue.line);
  }
}
async function render([id, line]) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) return;
  const slow = ['wish','home'].includes(id);
  const path = dir + id + '.mp3';
  await run('edge-tts', ['--voice','zh-CN-XiaoyiNeural',slow ? '--rate=-5%' : '--rate=+3%',
    slow ? '--pitch=+4Hz' : '--pitch=+8Hz','--text',line,'--write-media',path+'.tmp']);
  await rename(path+'.tmp', path);
  console.log(id, line);
}
const jobs = Array.from(cues);
while (jobs.length) await Promise.all(jobs.splice(0,2).map(render));
