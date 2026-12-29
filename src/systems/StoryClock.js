export const pages = [
  { id: 'letter', title: '月兔的星光信', seconds: 6, line: '我是月兔，来送信啦！咦，字去哪儿了？' },
  { id: 'gate', title: '会发光的脚印', seconds: 8, line: '瞧，金色的小脚印！我们推开门看看吧！', after: 4.7, choices: ['open'] },
  { id: 'path', title: '会发光的脚印', seconds: 8, line: '追上去看看。它们在红毯上跳舞呢！' },
  { id: 'wheel', title: '摩天轮的秘密', seconds: 10, line: '给信盖个章吧！你选星星，还是爱心？', after: 4.5, choices: ['star', 'heart'] },
  { id: 'stamp', title: '摩天轮的秘密', seconds: 4.6, line: '盖好啦！还差一声笑。' },
  { id: 'photo', title: '藏起来的笑声', seconds: 6.5, line: '哈哈，照片里笑得这么开心的是谁呀？' },
  { id: 'cake', title: '烛光里的字', seconds: 6, line: '找到了！每个字都变成了一朵小火苗。' },
  { id: 'wish', title: '烛光里的字', seconds: 10, line: '悄悄许个愿，再把它们吹回天上吧。', after: 4.5, choices: ['blow'] },
  { id: 'rise', title: '星光邮局', seconds: 5, line: '呼——小火苗坐上灯笼，飞起来啦！' },
  { id: 'sky', title: '星光邮局', seconds: 9, line: '快看，月亮把你的名字写出来了！' },
  { id: 'home', title: '月兔的星光信', seconds: Infinity, line: '生日快乐！下次见面，我还想听你笑。' },
];

export const skyPage = {
  id: 'play-sky', title: '月兔烟花夜', seconds: Infinity,
  line: '选个图案，点一点夜空。看，你的烟花开啦！',
};

export function storyCue(page, shape, hasPhoto) {
  if (page.id === 'stamp') {
    const heart = shape === 'heart';
    return { id: heart ? 'stamp-heart' : 'stamp-star', line: (heart ? '爱心' : '星星') + page.line };
  }
  if (page.id === 'photo' && !hasPhoto) {
    return { id: 'laugh', line: '来，一起笑一笑！让笑声飞到蛋糕上去。' };
  }
  return { id: page.id, line: page.line };
}

// Only advance on visible frames. No wall-clock callbacks survive a pause or replay.
export class StoryClock {
  constructor() { this.reset(); }
  reset() {
    this.index = 0;
    this.time = 0;
    this.shape = 'star';
    this.playingSky = false;
    this.paused = false;
  }
  get page() { return this.playingSky ? skyPage : pages[this.index]; }
  openSky() {
    this.playingSky = true;
    this.time = 0;
    this.pattern = this.shape;
    this.nextLaunch = 0;
  }
  tryLaunch() {
    if (!this.playingSky || this.paused || this.time < this.nextLaunch) return false;
    this.nextLaunch = this.time + .55;
    return true;
  }
  closeSky() {
    this.playingSky = false;
    this.time = 0;
  }
  get choices() {
    return this.time >= this.page.after ? this.page.choices : [];
  }
  choose(key) {
    if (this.paused || !this.choices.includes(key)) return false;
    if (key === 'star' || key === 'heart') this.shape = key;
    this.advance();
    return true;
  }
  advance() {
    this.index++;
    this.time = 0;
  }
  tick(dt) {
    if (this.paused) return;
    this.time += dt;
    if (this.time >= this.page.seconds) this.advance();
  }
}
