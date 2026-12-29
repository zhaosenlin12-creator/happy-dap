import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pages, skyPage, storyCue } from '../src/systems/StoryClock.js';
import { StoryVoice } from '../src/systems/StoryVoice.js';

test('exiting or pausing during decoding cancels late narration', async () => {
  const voice = new StoryVoice({ ready: true, vol: { voice: 1 } });
  let finish;
  voice.load = () => new Promise(resolve => { finish = resolve; });
  const pending = voice.play('letter');
  voice.pause();
  assert.equal(voice.offset, 0);
  finish({ duration: 4 });
  await pending;
  assert.ok(!voice.source);
  const resumed = voice.play('letter');
  voice.stop();
  finish({ duration: 4 });
  await resumed;
  assert.ok(!voice.source);
});

test('every story line and alternate response has a matching local Edge recording', () => {
  const cues = new Set();
  for (const page of [...pages, skyPage]) {
    for (const shape of ['star', 'heart']) {
      for (const hasPhoto of [false, true]) {
        const { id, line } = storyCue(page, shape, hasPhoto);
        assert.ok(line);
        const data = readFileSync(new URL('../public/story-voice/' + id + '.mp3', import.meta.url));
        assert.ok(data.length > 5000);
        cues.add(id);
      }
    }
  }
  assert.equal(cues.size, pages.length + 3);
});
