// An AudioContext for Node that takes every call and is silent. The game does the same as in Chrome with sound, so a recorded flight comes out alike.
const none = () => {};
const param = () => new Proxy({ value: 0 }, { get: (t, k) => (k in t ? t[k] : () => param()) });
const node = (c) => {
  const o = {};
  return new Proxy(o, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'context') return c;
      if (k === 'connect') return (d) => d;
      if (/^(disconnect|start|stop|setPeriodicWave|addEventListener|removeEventListener|setPosition|setOrientation|getFloatTimeDomainData|getByteFrequencyData)$/.test(k)) return none;
      if (/^on|^buffer$|^curve$|^then$/.test(k) || typeof k === 'symbol') return undefined;
      return (t[k] = param());
    },
  });
};
class Buffer {
  constructor(ch, length, sampleRate) {
    Object.assign(this, { numberOfChannels: ch, length, sampleRate, duration: length / sampleRate, d: [] });
  }
  getChannelData(i) {
    return (this.d[i] ||= new Float32Array(this.length));
  }
}
class Context {
  sampleRate = 48000;
  state = 'running';
  destination = node(this);
  listener = node(this);
  get currentTime() {
    return globalThis.simClock.now / 1000;
  }
  createBuffer(c, n, r) {
    return new Buffer(c, n, r);
  }
  // never done: what is heard after it is not of interest
  decodeAudioData() {
    return new Promise(none);
  }
  async resume() {}
  async suspend() {}
  async close() {}
}
for (const k of 'Gain Oscillator BufferSource BiquadFilter DynamicsCompressor WaveShaper Delay StereoPanner Panner Convolver Analyser ConstantSource ChannelMerger ChannelSplitter MediaStreamDestination'.split(' '))
  Context.prototype['create' + k] = function () {
    return node(this);
  };
Context.prototype.createPeriodicWave = () => ({});
export const sound = () => {
  globalThis.AudioContext = globalThis.webkitAudioContext = Context;
};
