/**
 * 背景音乐管理器（单例）
 * ------------------------------------------------------------
 * 能力：循环播放 / 播放暂停 / 静音 / 音量调节 / 首次交互后解锁自动播放
 *
 * 音频文件是占位路径，替换方式：
 *   1) 把音频放到 miniprogram/assets/bgm.mp3
 *   2) 如需换路径，只改下面的 BGM_SRC
 * 文件不存在时不会报错打断游戏，只是没有声音。
 *
 * 用法：
 *   var bgm = require('../../utils/bgm.js');
 *   bgm.init();                 // App.onLaunch 调一次
 *   bgm.unlock();               // 任意用户交互里调，解除自动播放限制
 *   bgm.toggleMute() / togglePause() / setVolume(0~1)
 *   bgm.onChange(fn)            // 状态变化回调，返回取消订阅函数
 */
var BGM_SRC = '/assets/bgm.wav';   // 换成 mp3 时同步改这里即可

var VOLUME_KEY = 'bgm_volume';
var MUTED_KEY = 'bgm_muted';
var DEFAULT_VOLUME = 0.6;

var ctx = null;
var volume = DEFAULT_VOLUME;
var muted = false;
var paused = false;          // 用户主动暂停
var blocked = false;         // 被自动播放策略或加载失败挡住
var playing = false;         // 以播放器回调为准，而不是"我们调过 play()"
var suspended = false;       // 因切后台而临时停下的
var retryLeft = 5;           // 解锁重试次数，避免文件缺失时反复触发
var listeners = [];

function clamp(v) {
  if (typeof v !== 'number' || isNaN(v)) return DEFAULT_VOLUME;
  return Math.min(1, Math.max(0, v));
}

function state() {
  return {
    src: BGM_SRC,
    volume: volume,
    muted: muted,
    paused: paused,
    blocked: blocked,
    playing: playing,
    // 是否正在出声：静音时仍在播放，只是音量为 0，取消静音可以立刻接上
    audible: !!ctx && playing && !paused && !muted
  };
}

function emit() {
  var s = state();
  for (var i = 0; i < listeners.length; i++) {
    try { listeners[i](s); } catch (e) {}
  }
}

function applyVolume() {
  if (ctx) ctx.volume = muted ? 0 : volume;
}

function saveState() {
  try {
    wx.setStorageSync(VOLUME_KEY, volume);
    wx.setStorageSync(MUTED_KEY, muted);
  } catch (e) {}
}

function start() {
  if (!ctx) return;
  applyVolume();
  try { ctx.play(); } catch (e) { blocked = true; }
}

function init() {
  if (ctx) return;

  try {
    var v = wx.getStorageSync(VOLUME_KEY);
    if (typeof v === 'number') volume = clamp(v);
    var m = wx.getStorageSync(MUTED_KEY);
    if (typeof m === 'boolean') {
      muted = m;
    } else {
      // 兼容旧版本的 sound_on（true = 有声），避免老用户设置丢失
      var legacy = wx.getStorageSync('sound_on');
      if (legacy === false) muted = true;
    }
  } catch (e) {}

  // 没有音频能力的运行环境（部分预览容器）直接跳过，不能让它拖垮 App 启动
  if (typeof wx.createInnerAudioContext !== 'function') {
    blocked = true;
    emit();
    return;
  }

  // iOS 开着静音键时，默认"遵守静音"= 一点声音都没有。
  // 游戏里我们有自己的静音开关，所以这里关掉系统的这条限制。
  if (typeof wx.setInnerAudioOption === 'function') {
    try { wx.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: true }); } catch (e) {}
  }

  try {
    ctx = wx.createInnerAudioContext();
  } catch (e) {
    blocked = true;
    emit();
    return;
  }

  ctx.src = BGM_SRC;
  ctx.loop = true;
  ctx.obeyMuteSwitch = false;   // 逐实例再设一次，兼容老版本基础库
  applyVolume();

  // 用播放器回调判断真实状态：有些环境 play() 既不报错也不出声，
  // 只看 blocked 会误以为一切正常，于是永远不再重试
  ctx.onPlay(function () {
    playing = true;
    blocked = false;
    retryLeft = 5;
    emit();
  });
  ctx.onPause(function () {
    playing = false;
    emit();
  });
  ctx.onStop(function () {
    playing = false;
    emit();
  });
  ctx.onError(function () {
    // 文件缺失、或被自动播放策略拦下：静默降级，等用户交互再试
    playing = false;
    blocked = true;
    emit();
  });

  start();
  emit();
}

/**
 * 用户第一次交互时调用。被拦下时重试播放，成功后不再触发。
 * 放在点击「开始游戏」「切换难度」等主操作里调用即可。
 */
function unlock() {
  if (!ctx) return;
  if (paused || suspended) return;
  if (playing) return;          // 已经在响，不用管
  if (retryLeft <= 0) return;
  retryLeft -= 1;
  blocked = false;
  start();
  emit();
}

function play() {
  paused = false;
  blocked = false;
  retryLeft = 5;
  start();
  emit();
}

function pause() {
  paused = true;
  if (ctx) ctx.pause();
  emit();
}

function togglePause() {
  if (paused) play();
  else pause();
}

function setMuted(next) {
  muted = !!next;
  applyVolume();
  saveState();
  emit();
}

function toggleMute() {
  setMuted(!muted);
}

/* persist 传 false 时只改音量不落盘：拖动过程中高频调用，避免反复写 storage */
function setVolume(v, persist) {
  volume = clamp(v);
  applyVolume();
  if (persist !== false) saveState();
  emit();
}

/* 切后台时静音暂停，回到前台且用户没有主动暂停时接上 */
function suspend() {
  if (!ctx || paused || suspended) return;
  suspended = true;
  ctx.pause();
  emit();
}

function resumeIfNeeded() {
  if (!ctx || !suspended) return;
  suspended = false;
  if (!paused && !blocked) start();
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

function destroy() {
  if (!ctx) return;
  try { ctx.destroy(); } catch (e) {}
  ctx = null;
  blocked = false;
  suspended = false;
  emit();
}

module.exports = {
  BGM_SRC: BGM_SRC,
  init: init,
  unlock: unlock,
  play: play,
  pause: pause,
  togglePause: togglePause,
  setMuted: setMuted,
  toggleMute: toggleMute,
  setVolume: setVolume,
  suspend: suspend,
  resumeIfNeeded: resumeIfNeeded,
  getState: state,
  onChange: onChange,
  destroy: destroy
};
