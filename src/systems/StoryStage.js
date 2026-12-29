import * as THREE from 'three';
import { easeInOutCubic } from '../utils/util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ramp = t => THREE.MathUtils.smoothstep(t, 0, 1);

function seal(kind) {
  const shape = new THREE.Shape();
  if (kind === 'star') {
    shape.moveTo(0,1);
    for (let i = 1; i < 10; i++) {
      const angle = Math.PI * (.5 + i/5), r = i%2 ? .51 : 1;
      shape.lineTo(r*Math.cos(angle), r*Math.sin(angle));
    }
  } else {
    shape.moveTo(0,-.93);
    shape.bezierCurveTo(-1.9,.26,-.68,1.45,0,.49);
    shape.bezierCurveTo(.68,1.45,1.9,.26,0,-.93);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: .08, bevelThickness: .06, bevelSize: .05, bevelSegments: 3 });
  const color = kind === 'star' ? 0xffb224 : 0xf22063;
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color, metalness: .24, roughness: .28, emissive: color, emissiveIntensity: .5,
  }));
  mesh.position.set(0,.428,.35);
  mesh.scale.setScalar(.113);
  return mesh;
}

// Reuse the porcelain postmistress, without collecting a letter in the open world.
export class StoryStage {
  constructor(c) {
    this.c = c;
    this.rabbit = c.postOffice.stacks[0].hare.clone();
    this.rabbit.scale.setScalar(1.35);
    this.rabbit.visible = false;
    this.rabbit.name = '星光信 · 月兔';
    this.seals = { star: seal('star'), heart: seal('heart') };
    this.rabbit.add(this.seals.star, this.seals.heart);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(.63, 40), new THREE.MeshBasicMaterial({
      color: 0x260e34, transparent: true, opacity: .37, depthWrite: false,
    }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.y = .69;
    this.shadow.visible = false;
    this.trail = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 12, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.7, 1.56, .32) }), 24 * 4);
    this.trail.visible = false;
    this.trail.frustumCulled = false;
    const dot = new THREE.Object3D();
    for (let i = 0; i < 24; i++) {
      for (let j = 0; j < 4; j++) {
        const toe = j - 2;
        dot.position.set((i % 2 ? .34 : -.34) + (j ? toe * .14 : 0), .12, 126 - i * 1.5 - (j ? .27 - Math.abs(toe)*.05 : 0));
        dot.scale.set(j ? .06 : .16, .028, j ? .084 : .17);
        dot.updateMatrix();
        this.trail.setMatrixAt(i * 4 + j, dot.matrix);
      }
    }
    c.scene.add(this.rabbit, this.trail, this.shadow);
  }

  begin() {
    const { cake, sky, camera, entrance, gallery } = this.c;
    this.saved = { lit: cake.litArr.slice(), preview: cake.previewEnded, sky: sky.mode,
      fov: camera.fov, float: gallery.floatGroup.visible, door: entrance.doorTarget,
      celestial: this.c.celestial.deco.visible };
    this.calm = this.c.reduceMotion || this.c.atmo.get('reduceMotion');
    this.restart();
  }

  restart() {
    const { cake, entrance, sky } = this.c;
    this.abort?.abort();
    this.abort = new AbortController();
    this.lit = 0;
    cake.candles.forEach((_, i) => cake.setLit(i, 0));
    entrance.doorTarget = 0;
    entrance.setLampsLevel(.22);
    sky.setMode('celebration', 2);
  }

  restore() {
    const { cake, entrance, sky, camera, gallery } = this.c;
    this.abort.abort();
    this.rabbit.visible = this.trail.visible = this.shadow.visible = false;
    this.saved.lit.forEach((v,i) => cake.setLit(i,v));
    cake.previewEnded = this.saved.preview;
    entrance.doorTarget = this.saved.door;
    entrance.setLampsLevel(1);
    sky.setMode(this.saved.sky, 2);
    gallery.floatGroup.visible = this.saved.float;
    this.c.celestial.deco.visible = this.saved.celestial;
    camera.fov = this.saved.fov;
    camera.updateProjectionMatrix();
  }

  enter(id) {
    const { audio, sky, entrance, lanterns, config, camera, fireworks, gallery } = this.c;
    this.rabbit.visible = this.shadow.visible = id === 'letter' || id === 'home';
    this.trail.visible = id === 'gate' || id === 'path';
    gallery.floatGroup.visible = id !== 'photo' && this.saved.float;
    this.c.celestial.deco.visible = !['sky','play-sky'].includes(id) && this.saved.celestial;
    if (id === 'play-sky') {
      this.abort = new AbortController();
      sky.setMode('galaxy', 2);
    }
    if (id === 'letter') audio.setMusic('wish');
    if (id === 'path') entrance.toggleDoors(1);
    if (id === 'wheel') sky.setMode('dreamaurora', 4);
    if (id === 'stamp') audio.sfx('star');
    if (id === 'cake') audio.sfx('magic');
    if (id === 'rise') {
      audio.sfx('blow');
      sky.setMode('galaxy', 3);
      lanterns.release(V(0, 12, 9), this.calm ? 6 : 24, 16, { stagger: 2 });
    }
    if (id === 'sky') {
      audio.sfx('lantern');
      const width = Math.min(116, 171 * camera.aspect);
      fireworks.skyText(config.data.name, {
        center: V(0, 98, -80), width, hold: 5.6, from: V(0, 30, -25),
        signal: this.abort.signal, quiet: true,
      }).catch(e => console.warn('星光字', e));
    }
    if (id === 'home') {
      this.abort.abort();
      audio.sfx('gift');
      sky.setMode('celebration', 4);
    }
  }

  launch(clock, x, y) {
    if (!clock.tryLaunch()) return;
    const { camera, fireworks } = this.c;
    const { clamp } = THREE.MathUtils;
    // Project taps onto a plane parallel to the screen, leaving room for the petals.
    const distance = 92;
    const h = 2 * distance * Math.tan(camera.fov * Math.PI / 360);
    const w = h * camera.aspect;
    const radius = Math.min(w * .16, h * .135);
    const at = V(clamp((x - .5)*w, radius - w/2, w/2 - radius),
      (.5 - clamp(y, .20, .61))*h, -distance);
    const from = V(at.x * .64, -.42*h, -distance);
    const opts = { signal: this.abort.signal, scale: radius / 19, flash: 0, vol: .12, fuse: .66 };
    camera.localToWorld(at);
    if (this.calm) fireworks.explode(clock.pattern, at, { ...opts, scale: opts.scale * .7 });
    else fireworks.launch(clock.pattern, camera.localToWorld(from), at, opts);
  }

  frame(clock, dt) {
    const { camera: cam, cake, gallery, fireworks, entrance } = this.c;
    const { time: t, page: { id, seconds } } = clock;
    const portrait = Math.max(0, Math.min(1, (1 - cam.aspect) * 2));
    const fov = 50 + 17 * portrait;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const k = this.calm ? .5 : easeInOutCubic(t / seconds);
    switch (id) {
      case 'letter':
      case 'home': {
        const z = id === 'letter' ? 126 : 58;
        this.shadow.position.set(0, .096, z);
        this.seals.star.visible = id === 'home' && clock.shape === 'star';
        this.seals.heart.visible = id === 'home' && clock.shape === 'heart';
        this.rabbit.position.set(0, .10 + (this.calm ? 0 : .065 * Math.abs(Math.sin(t*2.5))), z);
        this.rabbit.rotation.set(0, this.calm ? 0 : .13*Math.sin(t*1.9), this.calm ? 0 : .05*Math.cos(t*2));
        cam.position.set(0, 1.55, z + 4.9 - .48*k - .78*portrait);
        cam.lookAt(0, .95, z);
        break;
      }
      case 'gate':
      case 'path': {
        const s = id === 'gate' ? 0 : this.calm ? 0 : ramp((t - 1) / 7);
        cam.position.set(0, 3.65 - s, 140 - 45*s);
        cam.lookAt(0, 4.6 + 2*s, 120 - 95*s);
        this.trail.count = 4 * (id === 'gate' ? Math.min(4, Math.floor(t*1.7)) : Math.min(24, 4+Math.floor(t*4)));
        if (id === 'path') entrance.setLampsLevel(.22 + .78*ramp(t/4));
        break;
      }
      case 'wheel':
      case 'stamp': {
        cam.position.set(78 - 20*portrait, 32, 26 - 12*(this.calm ? .5 : id === 'wheel' ? k : 1));
        cam.lookAt(156, 29, 6);
        if (id === 'stamp' && t >= .18 && t - dt < .18) {
          fireworks.explode(clock.shape, V(124,35,9), { scale: this.calm ? .4 : .78, flash: 0, vol: .08 });
        }
        break;
      }
      case 'photo': {
        const index = gallery.items?.findIndex(it => it.photo?.id === 'builtin-brightest-smile') ?? 0;
        const frame = gallery.photoMeshes[Math.max(0, index)];
        const target = frame ? frame.getWorldPosition(V(0,0,0)) : gallery.group.position.clone().setY(3.6);
        const front = frame ? frame.getWorldDirection(V(0,0,0)) : V(0,0,1);
        cam.position.copy(target).addScaledVector(front, 8.5 - .75*k);
        cam.lookAt(target.add(V(0,-.64,0)));
        break;
      }
      case 'cake':
      case 'wish':
      case 'rise': {
        const dolly = this.calm ? .5 : id === 'cake' ? k : 1;
        const up = id === 'rise' && !this.calm ? ramp(t/5) : 0;
        cam.position.set(0, 16 - 4*dolly + 12*up, 49 - 10*dolly + 17*portrait + 24*up);
        cam.lookAt(0, 10 + 14*up, 0);
        const fraction = id === 'cake' ? ramp(t/4) : id === 'wish' ? 1 : 1 - ramp(t/1.15);
        const n = Math.round(cake.candles.length * fraction);
        while (this.lit < n) cake.setLit(this.lit++, 1);
        while (this.lit > n) cake.setLit(--this.lit, 0);
        break;
      }
      case 'play-sky': {
        cam.position.set(0, 38, 90);
        cam.lookAt(0, 114, -80);
        if (t >= 3.1 && !clock.nextLaunch) this.launch(clock, .5, .36);
        break;
      }
      case 'sky': {
        cam.position.set(0, 28, 81);
        cam.lookAt(0, 67, -80);
        if (t >= 3.5 && t - dt < 3.5) {
          fireworks.explode(clock.shape, V(36 - 16*portrait, 53, -12), { scale: this.calm ? .3 : .5, vol: .08, flash: 0 });
        }
        break;
      }
    }
  }
}
