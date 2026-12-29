import test from 'node:test';
import assert from 'node:assert/strict';
import { StoryClock, pages } from '../src/systems/StoryClock.js';
import { smartPreset } from '../src/core/SmartPreset.js';

test('the optional sky remembers the seal and limits rapid taps without touching story progress', () => {
  const s = new StoryClock();
  s.shape = 'heart';
  s.index = pages.length - 1;
  s.openSky();
  assert.equal(s.page.id, 'play-sky');
  assert.equal(s.pattern, 'heart');
  assert.equal(s.tryLaunch(), true);
  assert.equal(s.tryLaunch(), false);
  s.tick(.8);
  s.paused = true;
  assert.equal(s.tryLaunch(), false);
  s.paused = false;
  assert.equal(s.tryLaunch(), true);
  s.pattern = 'flower';
  s.closeSky();
  assert.equal(s.page.id, 'home');
  assert.equal(s.shape, 'heart');
  assert.equal(s.tryLaunch(), false);
  s.openSky();
  s.reset();
  assert.equal(s.page.id, 'letter');
});

test('phones and low-memory devices start within a smaller GPU budget', () => {
  const base = { shadowSize: 2048, msaa: 4, pr: 2, reflect: 1 };
  const desktop = smartPreset(base, { coarse: false, memory: 8 });
  assert.equal(desktop.shadowSize, 3072);
  for (const device of [{coarse: true}, {memory: 4}]) {
    const q = smartPreset(base, device);
    assert.ok(q.pixBudget < desktop.pixBudget && q.msaa < desktop.msaa);
    assert.ok(q.shadowSize < desktop.shadowSize);
  }
  assert.equal(base.msaa, 4);
});

test('a child can watch the whole story without reading or tapping', () => {
  const story = new StoryClock();
  const visited = new Set();
  for (let i = 0; i < 90 * 10; i++) {
    visited.add(story.page.id);
    story.tick(.1);
  }
  assert.equal(visited.size, pages.length);
  assert.equal(story.page.id, 'home');
  assert.equal(story.shape, 'star');
  assert.equal(story.choices.length, 0);
});

test('only accept visible choices once, keep the shape for the finale and reset on replay', () => {
  const story = new StoryClock();
  assert.equal(story.choose('heart'), false);
  for (let i = 0; i < 500 && !story.choices.includes('heart'); i++) story.tick(.1);
  assert.ok(story.choose('heart'));
  assert.equal(story.choose('star'), false);
  for (let i = 0; i < 900; i++) story.tick(.1);
  assert.equal(story.shape, 'heart');
  story.reset();
  assert.equal(story.shape, 'star');
  assert.equal(story.page.id, 'letter');
});

test('stopping on an action freezes both auto advance and choices', () => {
  const story = new StoryClock();
  for (let i = 0; i < 200 && !story.choices.length; i++) story.tick(.1);
  assert.deepEqual(story.choices, ['open']);
  const time = story.time;
  story.paused = true;
  story.tick(50);
  assert.equal(story.time, time);
  assert.equal(story.choose('open'), false);
  story.paused = false;
  assert.ok(story.choose('open'));
  assert.equal(story.page.id, 'path');
});
