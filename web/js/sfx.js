/**
 * 击中音效管理器（浏览器版，与小程序的 utils/sfx.js 同一套接口）
 * 每种音效预建 3 个 Audio 对象轮转使用，连续命中时可以叠着响。
 */
(function (global) {
  var SRC = {
    normal: 'assets/sfx-normal.wav',
    gold: 'assets/sfx-gold.wav',
    bomb: 'assets/sfx-bomb.wav'
  };
  var BASE_VOLUME = { normal: 0.9, gold: 0.8, bomb: 1.0 };
  var STORAGE_KEY = 'whack_sfx_on';
  var POOL_SIZE = 3;

  var pools = {};
  var cursor = {};
  var enabled = true;
  var volume = 1;
  var ready = false;

  function applyVolume() {
    Object.keys(pools).forEach(function (k) {
      var base = BASE_VOLUME[k] || 0.9;
      pools[k].forEach(function (a) {
        a.volume = Math.min(1, Math.max(0, base * volume));
      });
    });
  }

  function init() {
    if (ready) return;
    ready = true;

    try {
      if (localStorage.getItem(STORAGE_KEY) === '0') enabled = false;
    } catch (e) {}

    Object.keys(SRC).forEach(function (k) {
      var arr = [];
      for (var i = 0; i < POOL_SIZE; i++) {
        try {
          var a = new Audio(SRC[k]);
          a.preload = 'auto';
          arr.push(a);
        } catch (e) {}
      }
      pools[k] = arr;
      cursor[k] = 0;
    });
    applyVolume();
  }

  function play(type) {
    if (!enabled) return;
    var arr = pools[type];
    if (!arr || !arr.length) return;
    var i = cursor[type] = ((cursor[type] || 0) + 1) % arr.length;
    var a = arr[i];
    try {
      a.currentTime = 0;
      var p = a.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) {}
  }

  function setEnabled(next) {
    enabled = !!next;
    try { localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0'); } catch (e) {}
  }

  function isEnabled() {
    return enabled;
  }

  function setVolume(v) {
    if (typeof v !== 'number' || isNaN(v)) return;
    volume = Math.min(1, Math.max(0, v));
    applyVolume();
  }

  global.SFX = {
    src: SRC,
    init: init,
    play: play,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    setVolume: setVolume
  };
})(window);
