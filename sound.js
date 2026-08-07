/* Sound effects, synthesised with WebAudio.
 *
 * Everything is generated from oscillators and gain envelopes rather than
 * loaded from files, so the single-file build stays self-contained. Tuned
 * dark to match the forest: low chimes and rune hums rather than arcade
 * blips, plus a sting when a boss takes over.
 *
 * Loads as a browser global (TetrisSound) or a CommonJS module. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TetrisSound = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STORAGE_KEY = 'tetris-muted';

  /* Each voice is [frequency, startOffset, duration, waveform, gain, sweepTo].
   * Offsets let a cue arpeggiate without scheduling logic at the call site.
   * Pitches lean on a minor scale, which is what makes it read as ominous
   * rather than cheerful. */
  var CUES = {
    move:     [[196, 0, 0.035, 'triangle', 0.28]],
    rotate:   [[262, 0, 0.045, 'triangle', 0.30]],
    hold:     [[233, 0, 0.07, 'sine', 0.34]],
    softdrop: [[147, 0, 0.03, 'triangle', 0.16]],
    lock:     [[110, 0, 0.09, 'sine', 0.5, 62]],
    harddrop: [[82, 0, 0.12, 'triangle', 0.46, 44]],
    clear: [
      [330, 0, 0.10, 'sine', 0.40],
      [392, 0.06, 0.10, 'sine', 0.40],
      [523, 0.12, 0.16, 'sine', 0.40]
    ],
    tetris: [
      [262, 0, 0.10, 'sine', 0.48],
      [311, 0.07, 0.10, 'sine', 0.48],
      [392, 0.14, 0.10, 'sine', 0.48],
      [523, 0.21, 0.28, 'sine', 0.52]
    ],
    tspin: [
      [415, 0, 0.09, 'triangle', 0.46],
      [554, 0.07, 0.09, 'triangle', 0.46],
      [740, 0.14, 0.22, 'triangle', 0.46]
    ],
    levelup: [
      [294, 0, 0.09, 'sine', 0.42],
      [370, 0.09, 0.09, 'sine', 0.42],
      [466, 0.18, 0.24, 'sine', 0.46]
    ],
    // Boss arrival: a low swell under a struck bell.
    boss: [
      [55, 0, 0.9, 'sawtooth', 0.34, 41],
      [220, 0.05, 0.5, 'sine', 0.34],
      [277, 0.16, 0.5, 'sine', 0.30],
      [330, 0.28, 0.6, 'sine', 0.28]
    ],
    // Telegraph before a garbage row rises.
    warn:     [[139, 0, 0.16, 'square', 0.26, 110]],
    garbage:  [[73, 0, 0.22, 'sawtooth', 0.42, 46]],
    surge:    [[311, 0, 0.30, 'sawtooth', 0.34, 622]],
    gameover: [
      [220, 0, 0.18, 'sawtooth', 0.38],
      [175, 0.18, 0.18, 'sawtooth', 0.38],
      [131, 0.36, 0.18, 'sawtooth', 0.38],
      [87, 0.54, 0.55, 'sawtooth', 0.42, 44]
    ]
  };

  function readMuted() {
    try { return localStorage.getItem(STORAGE_KEY) === '1'; }
    catch (e) { return false; }
  }

  /* `options.context` exists so tests can inject a stub. In the browser the
   * real AudioContext is built lazily on first use, because browsers refuse
   * to start audio before a user gesture. */
  function Sound(options) {
    options = options || {};
    this.ctx = options.context || null;
    this.master = null;
    this.volume = options.volume === undefined ? 0.2 : options.volume;
    this.muted = options.muted === undefined ? readMuted() : options.muted;
    this.played = [];
    if (this.ctx) this.connect();
  }

  Sound.prototype.connect = function () {
    if (this.master || !this.ctx.createGain) return;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
  };

  Sound.prototype.ensure = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume();
      return true;
    }
    if (typeof window === 'undefined') return false;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.connect();
    return true;
  };

  Sound.prototype.setMuted = function (muted) {
    this.muted = !!muted;
    try { localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0'); } catch (e) {}
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
    return this.muted;
  };

  Sound.prototype.toggleMute = function () { return this.setMuted(!this.muted); };

  Sound.prototype.voice = function (freq, at, duration, type, gain, sweepTo) {
    var osc = this.ctx.createOscillator();
    var env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, at + duration);

    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);

    osc.connect(env);
    env.connect(this.master);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  };

  Sound.prototype.play = function (name) {
    var cue = CUES[name];
    if (!cue) return false;
    this.played.push(name);
    if (this.muted) return false;
    if (!this.ensure() || !this.master) return false;

    var now = this.ctx.currentTime;
    for (var i = 0; i < cue.length; i++) {
      var v = cue[i];
      this.voice(v[0], now + v[1], v[2], v[3], v[4], v[5]);
    }
    return true;
  };

  return { Sound: Sound, CUES: CUES, STORAGE_KEY: STORAGE_KEY };
});
