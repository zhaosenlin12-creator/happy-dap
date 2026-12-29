// Edge recordings are bundled with the app. Only the current cue can own a source,
// even if the user pauses or exits while an earlier MP3 is still decoding.
export class StoryVoice {
  constructor(audio) {
    this.audio = audio;
    this.buffers = new Map();
    this.generation = 0;
  }

  load(id) {
    if (!this.buffers.has(id)) {
      const pending = fetch('./story-voice/' + id + '.mp3')
        .then(response => {
          if (!response.ok) throw new Error(response.statusText);
          return response.arrayBuffer();
        })
        .then(data => this.audio.ac.decodeAudioData(data))
        .catch(error => {
          this.buffers.delete(id);
          console.warn('月兔语音加载失败', id, error);
          return null;
        });
      this.buffers.set(id, pending);
    }
    return this.buffers.get(id);
  }

  duck(on) {
    const { ac, bus, vol } = this.audio;
    bus.music.gain.setTargetAtTime(vol.music * (on ? .28 : .9), ac.currentTime, on ? .08 : .35);
  }

  stop() {
    this.generation++;
    this.loading = false;
    if (!this.source) return;
    this.source.onended = null;
    this.source.stop();
    this.source.disconnect();
    this.source = null;
    this.duck(false);
  }

  async play(id, offset = 0) {
    this.stop();
    const { ac, master, vol, ready } = this.audio;
    if (!ready || vol.muted || !vol.voice) return;
    const token = this.generation;
    this.loading = true;
    const buffer = await this.load(id);
    if (token !== this.generation) return;
    this.loading = false;
    if (!buffer || offset >= buffer.duration) return;
    if (!this.gain) {
      this.gain = ac.createGain();
      this.gain.connect(master);
    }
    this.gain.gain.value = vol.voice;
    const source = this.source = ac.createBufferSource();
    source.buffer = buffer;
    source.connect(this.gain);
    source.onended = () => {
      source.disconnect();
      if (this.source === source) {
        this.source = null;
        this.duck(false);
      }
    };
    this.duck(true);
    this.startedAt = ac.currentTime - offset;
    source.start(0, offset);
  }

  pause() {
    this.offset = this.source ? this.audio.ac.currentTime - this.startedAt : this.loading ? 0 : null;
    this.stop();
  }
}
