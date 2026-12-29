import { StoryClock, pages, storyCue } from './StoryClock.js';
import { StoryVoice } from './StoryVoice.js';
import { StoryStage } from './StoryStage.js';

const actions = { open: '推开城门', star: '★ 星星', heart: '♥ 爱心', blow: '吹蜡烛' };
const patterns = { star: '★ 星星', heart: '♥ 爱心', flower: '✿ 花朵' };
const cuts = new Set(['letter', 'path', 'stamp', 'photo', 'rise', 'sky']);

export class Story {
  constructor(ctx) {
    this.c = ctx;
    this.clock = new StoryClock();
    this.root = document.createElement('section');
    this.root.id = 'storybook';
    this.root.hidden = true;
    this.root.setAttribute('aria-label', '月兔的星光信');
    this.root.innerHTML = `
      <div class="turn-page"></div>
      <button class="tap-sky" aria-label="在天空中放烟花" data-story="launch" hidden></button>
      <header><div><b></b><div class="book-track"><i></i></div></div>
        <nav aria-label="故事控制">
          <button data-story="voice" hidden>朗读</button>
          <button data-story="pause">暂停</button>
          <button data-story="exit">退出</button>
        </nav>
      </header>
      <div class="book-bottom">
        <div class="book-line" aria-live="polite"><strong></strong><p></p></div>
        <div class="book-actions"></div>
      </div>`;
    document.body.append(this.root);
    this.find = sel => this.root.querySelector(sel);
    this.buttons = this.find('.book-actions');
    this.tapSky = this.find('.tap-sky');
    this.curtain = this.find('.turn-page');
    this.progress = this.find('.book-track i');
    this.root.onclick = e => {
      const key = e.target.closest('button')?.dataset.story;
      if (!key || !this.active) return;
      if (key === 'exit') this.exit();
      else if (key === 'play') {
        this.clock.openSky();
        this.enter();
        this.tapSky.focus({ preventScroll: true });
      } else if (key === 'launch') {
        const x = e.detail ? e.clientX / innerWidth : .5;
        const y = e.detail ? e.clientY / innerHeight : .38;
        this.stage.launch(this.clock, x, y);
      } else if (this.clock.playingSky && Object.hasOwn(patterns, key)) {
        this.clock.pattern = key;
        this.markPattern();
        this.c.audio.sfx('click');
      } else if (key === 'pause') this.pause(!this.clock.paused);
      else if (key === 'replay') { this.stage.restart(); this.reset(); }
      else if (key === 'voice') {
        this.readAloud = !this.readAloud;
        this.updateVoice();
        this.speak();
      } else if (this.clock.choose(key)) this.enter();
    };
    window.addEventListener('keydown', e => {
      if (!this.active || this.c.app.contextLost) return;
      e.stopImmediatePropagation();
      if (e.code === 'Escape') this.exit();
      if (e.code === 'Space' && !e.target.closest('button')) {
        e.preventDefault();
        if (!e.repeat) this.pause(!this.clock.paused);
      }
    }, true);
    ctx.bus.on('resize', () => { this.redraw = true; });
    document.addEventListener('visibilitychange', () => {
      if (this.active && document.hidden) this.pause(true);
    });
    this.voice = new StoryVoice(ctx.audio);
    this.readAloud = true;
  }

  updateVoice() {
    const button = this.find('[data-story=voice]');
    button.hidden = !this.c.audio.ready || this.c.audio.vol.muted || !this.c.audio.vol.voice;
    button.textContent = this.readAloud ? '关朗读' : '朗读';
    button.setAttribute('aria-pressed', !!this.readAloud);
  }

  speak() {
    if (this.clock.paused) this.voice.offset = this.readAloud ? 0 : null;
    else if (this.readAloud) this.voice.play(this.cue.id);
    else this.voice.stop();
  }

  start(skyOnly = false) {
    const { app, ceremony, player, games, play, secrets, audio, director, ui } = this.c;
    if (this.active || ceremony.running || app.introRunning || director.busy || games.active ||
        play.game || secrets.inRealm || player.flying || ['ride','seat'].includes(player.mode)) {
      ui.toast('先结束当前活动，再来找月兔吧。');
      return;
    }
    this.fromWelcome = player.mode === 'locked';
    this.stage ??= new StoryStage(this.c);
    this.stage.begin();
    this.active = app.introRunning = true;
    player.lock(true);
    player.keys.clear();
    this.c.interact.markers.visible = false;
    this.c.interact.halo.visible = false;
    this.savedAudio = { lock: audio.ceremonyLock, mode: audio.switchTimer ? audio.pendingMode : audio.musicMode };
    audio.ceremonyLock = true;
    document.body.classList.add('reading');
    this.root.hidden = false;
    this.updateVoice();
    this.reset(skyOnly);
  }

  reset(skyOnly = false) {
    this.clock.reset();
    if (skyOnly) this.clock.openSky();
    this.find('[data-story=pause]').textContent = '暂停';
    this.mix();
    this.enter();
    this.root.tabIndex = -1;
    this.root.focus({ preventScroll: true });
  }

  mix() {
    const { audio } = this.c;
    if (!audio.ready) return;
    const gain = this.clock.paused || audio.vol.muted ? 0 : audio.vol.master * .64;
    audio.master.gain.setTargetAtTime(gain, audio.ac.currentTime, .08);
  }

  pause(on) {
    if (this.clock.paused === on) return;
    this.clock.paused = on;
    this.find('[data-story=pause]').textContent = on ? '继续' : '暂停';
    this.buttons.inert = on;
    this.tapSky.disabled = on;
    this.mix();
    if (on) this.voice.pause();
    else if (this.readAloud && this.voice.offset != null) this.voice.play(this.cue.id, this.voice.offset);
  }

  enter() {
    const { page } = this.clock;
    this.stage.enter(page.id);
    const home = page.id === 'home';
    this.tapSky.hidden = !this.clock.playingSky;
    this.find('nav [data-story=exit]').textContent = this.clock.playingSky && this.clock.index > 0 ? '返回' : '退出';
    this.find('header b').textContent = page.title;
    this.find('.book-line strong').textContent = home ? this.c.config.data.name : '';
    const hasPhoto = this.c.gallery.items?.some(it => it.photo?.id === 'builtin-brightest-smile');
    this.cue = storyCue(page, this.clock.shape, hasPhoto);
    const sentences = this.cue.line.split(/(?<=[。！？])/u);
    this.find('.book-line p').replaceChildren(...sentences.map(text => {
      const span = document.createElement('span');
      span.textContent = text;
      return span;
    }));
    this.speak();
    const next = !this.clock.playingSky && pages[this.clock.index + 1];
    if (this.c.audio.ready && this.readAloud && next) {
      for (const shape of next.id === 'stamp' ? ['star', 'heart'] : ['star']) {
        this.voice.load(storyCue(next, shape, hasPhoto).id);
      }
    }
    this.buttons.replaceChildren();
    if (home) {
      this.addButton('play', '放烟花');
      this.addButton('replay', '再看一次');
      this.addButton('exit', '自由探索');
    } else if (this.clock.playingSky) {
      for (const [key, label] of Object.entries(patterns)) this.addButton(key, label);
      this.markPattern();
    }
    this.root.dataset.page = page.id;
  }

  markPattern() {
    for (const b of this.buttons.children) {
      b.setAttribute('aria-pressed', b.dataset.story === this.clock.pattern);
    }
  }

  addButton(key, label) {
    const b = document.createElement('button');
    b.dataset.story = key;
    b.textContent = label;
    this.buttons.append(b);
  }

  update(dt) {
    const s = this.clock;
    if (s.paused) return;
    const last = s.index;
    s.tick(dt);
    if (s.index !== last) this.enter();
    if (!this.buttons.childElementCount) {
      for (const key of s.choices) this.addButton(key, actions[key]);
    }
    const fadeIn = s.playingSky || cuts.has(pages[s.index - 1]?.id) ? 1 - s.time/.52 : 0;
    const fadeOut = cuts.has(s.page.id) ? 1 - (s.page.seconds - s.time)/.48 : 0;
    this.curtain.style.opacity = Math.max(0, fadeIn, fadeOut);
    this.progress.style.transform = 'scaleX(' + ((s.index + s.time/s.page.seconds)/(pages.length - 1)) + ')';
    this.stage.frame(s, dt);
  }

  exit() {
    const { app, player, audio } = this.c;
    this.voice.stop();
    this.buttons.inert = false;
    this.tapSky.disabled = false;
    if (this.clock.playingSky && this.clock.index > 0) {
      this.clock.closeSky();
      this.clock.paused = false;
      this.find('[data-story=pause]').textContent = '暂停';
      this.mix();
      this.enter();
      this.root.focus({ preventScroll: true });
      return;
    }
    this.active = app.introRunning = false;
    this.stage.restore();
    this.root.hidden = true;
    document.body.classList.remove('reading');
    this.c.interact.markers.visible = true;
    audio._applyVol();
    audio.ceremonyLock = this.savedAudio.lock;
    if (this.fromWelcome) app.finishIntro();
    else {
      player.lock(false);
      audio.setMusic(this.savedAudio.mode);
    }
  }
}
