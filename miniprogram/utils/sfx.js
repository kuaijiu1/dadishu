/**
 * 击中音效管理器（单例）
 * ------------------------------------------------------------
 * 只有命中地鼠时才播放，空敲不响。三种地鼠各一个音效：
 *   normal 普通 → 短促的「咚」
 *   gold   金色 → 明亮的「叮」三连音
 *   bomb   炸弹 → 爆炸
 *
 * 音频是占位文件，替换方式：把同名文件放到 miniprogram/assets/ 下即可。
 * 音量跟随「声音」面板里的音量滑杆，开关是面板里的「击中音效」。
 */
var SOUNDS = {
  normal: '/assets/sfx-normal.wav',
  gold: '/assets/sfx-gold.wav',
  bomb: '/assets/sfx-bomb.wav'
};

// 各音效的基准响度：短音听感偏小，响度要单独配平
var BASE_VOLUME = { normal: 0.9, gold: 0.8, bomb: 1.0 };

var STORAGE_KEY = 'sfx_on';

var ctxs = {};
var enabled = true;
var volume = 1;
var ready = false;

function applyVolume() {
  for (var k in ctxs) {
    if (!ctxs.hasOwnProperty(k)) continue;
    var base = BASE_VOLUME[k] || 0.9;
    ctxs[k].volume = Math.min(1, Math.max(0, base * volume));
  }
}

function init() {
  if (ready) return;
  ready = true;

  try {
    var saved = wx.getStorageSync(STORAGE_KEY);
    if (typeof saved === 'boolean') enabled = saved;
  } catch (e) {}

  if (typeof wx.createInnerAudioContext !== 'function') return;

  for (var k in SOUNDS) {
    if (!SOUNDS.hasOwnProperty(k)) continue;
    try {
      var c = wx.createInnerAudioContext();
      c.src = SOUNDS[k];
      c.loop = false;
      c.obeyMuteSwitch = false;   // 和背景音乐保持一致：不受系统静音键限制
      ctxs[k] = c;
    } catch (e) {}
  }
  applyVolume();
}

/**
 * 播放一次音效。重复命中同一个音效时从头重放，不会越叠越轻。
 * type: normal | gold | bomb
 */
function play(type) {
  if (!enabled) return;
  var c = ctxs[type];
  if (!c) return;
  try {
    c.stop();     // 先把上一次停掉，保证这一下立刻从头响
    c.play();
  } catch (e) {}
}

function setEnabled(next) {
  enabled = !!next;
  try { wx.setStorageSync(STORAGE_KEY, enabled); } catch (e) {}
}

function isEnabled() {
  return enabled;
}

function setVolume(v) {
  if (typeof v !== 'number' || isNaN(v)) return;
  volume = Math.min(1, Math.max(0, v));
  applyVolume();
}

module.exports = {
  SOUNDS: SOUNDS,
  init: init,
  play: play,
  setEnabled: setEnabled,
  isEnabled: isEnabled,
  setVolume: setVolume
};
