/**
 * 背景音乐管理器（浏览器版，与小程序端 utils/bgm.js 同一套接口）
 * ------------------------------------------------------------
 * 能力：循环播放 / 播放暂停 / 静音 / 音量调节 / 首次交互后解锁自动播放
 * 音频文件是占位路径：把文件放到 web/assets/bgm.mp3 即可，或改下面的 SRC。
 */
(function (global) {
  var SRC = 'assets/bgm.wav';
  var VOLUME_KEY = 'whack_bgm_volume';
  var MUTED_KEY = 'whack_bgm_muted';
  var DEFAULT_VOLUME = 0.6;

  var audio = null;
  var volume = DEFAULT_VOLUME;
  var muted = false;
  var paused = false;
  var blocked = false;
  var unlockBound = false;
  var listeners = [];

  function clamp(v) {
    if (typeof v !== 'number' || isNaN(v)) return DEFAULT_VOLUME;
    return Math.min(1, Math.max(0, v));
  }

  function state() {
    return {
      src: SRC,
      volume: volume,
      muted: muted,
      paused: paused,
      blocked: blocked,
      audible: !!audio && !paused && !muted && !blocked
    };
  }

  function emit() {
    var s = state();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](s); } catch (e) {}
    }
  }

  function applyVolume() {
    if (audio) audio.volume = muted ? 0 : volume;
  }

  function save() {
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
      localStorage.setItem(MUTED_KEY, muted ? '1' : '0');
    } catch (e) {}
  }

  /* 真正的播放尝试：浏览器会返回 rejected promise，据此判断是否被拦 */
  function attempt() {
    if (!audio) return;
    applyVolume();
    var p;
    try { p = audio.play(); } catch (e) { p = null; }
    if (p && typeof p.catch === 'function') {
      p.catch(function () {
        blocked = true;
        bindUnlock();
        emit();
      });
    }
  }

  /* 自动播放被拦下后，等用户第一次交互再播 */
  function bindUnlock() {
    if (unlockBound) return;
    unlockBound = true;
    var events = ['pointerdown', 'keydown', 'touchstart'];
    var handler = function () {
      events.forEach(function (ev) { document.removeEventListener(ev, handler, true); });
      unlockBound = false;
      unlock();
    };
    events.forEach(function (ev) { document.addEventListener(ev, handler, true); });
  }

  function init() {
    if (audio) return;
    try {
      var v = parseFloat(localStorage.getItem(VOLUME_KEY));
      if (!isNaN(v)) volume = clamp(v);
      if (localStorage.getItem(MUTED_KEY) === '1') muted = true;
    } catch (e) {}

    try {
      audio = new Audio();
    } catch (e) {
      blocked = true;
      emit();
      return;
    }
    audio.src = SRC;
    audio.loop = true;
    audio.preload = 'auto';
    audio.addEventListener('error', function () {
      // 占位文件还没替换：静默降级，不影响游戏
      blocked = true;
      emit();
    });
    attempt();
    emit();
  }

  function unlock() {
    if (!audio || paused) return;
    if (!audio.paused) return;   // 已经在播，不用再试
    blocked = false;
    attempt();
    emit();
  }

  function play() {
    paused = false;
    blocked = false;
    attempt();
    emit();
  }

  function pause() {
    paused = true;
    if (audio) audio.pause();
    emit();
  }

  function togglePause() {
    if (paused) play(); else pause();
  }

  function setMuted(next) {
    muted = !!next;
    applyVolume();
    save();
    emit();
  }

  function toggleMute() {
    setMuted(!muted);
  }

  function setVolume(v, persist) {
    volume = clamp(v);
    applyVolume();
    if (persist !== false) save();
    emit();
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      var i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  global.BGM = {
    src: SRC,
    init: init,
    unlock: unlock,
    play: play,
    pause: pause,
    togglePause: togglePause,
    setMuted: setMuted,
    toggleMute: toggleMute,
    setVolume: setVolume,
    getState: state,
    onChange: onChange
  };
})(window);
