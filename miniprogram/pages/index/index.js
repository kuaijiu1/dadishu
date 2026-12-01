var app = getApp();
var core = require('../../utils/game-core.js');
var bgm = require('../../utils/bgm.js');
var sfx = require('../../utils/sfx.js');

Page({
  data: {
    selected: 'normal',
    // 背景音乐：bgmOn = 没有静音；bgmPaused = 用户主动暂停；bgmVolume 是 0~100 的整数
    bgmOn: true,
    bgmPaused: false,
    bgmVolume: 60,
    sfxOn: true,
    showSound: false,
    showTip: false,
    tipConfig: {}
  },

  // 面板内部点击不穿透到遮罩
  noop: function () {},

  onLoad: function () {
    this._syncBgm();
    var savedDiff = app.globalData.selectedDifficulty;
    if (savedDiff) this.setData({ selected: savedDiff });
    app.globalData.selectedDifficulty = this.data.selected;
  },

  onShow: function () {
    // 从游戏页返回时解除跳转锁，并同步一次音乐状态
    this._starting = false;
    this._syncBgm();
  },

  /* 把播放器的状态同步到界面 */
  _syncBgm: function () {
    var s = bgm.getState();
    this.setData({
      bgmOn: !s.muted,
      bgmPaused: s.paused,
      bgmVolume: Math.round(s.volume * 100),
      sfxOn: sfx.isEnabled()
    });
  },

  onSelectDifficulty: function (e) {
    bgm.unlock();   // 任意一次交互都尝试解除自动播放限制
    var key = e.currentTarget.dataset.key;
    this.setData({ selected: key });
    app.globalData.selectedDifficulty = key;
    wx.vibrateShort && wx.vibrateShort({ type: 'light' });
  },

  onStart: function () {
    // 防重复点击：避免快速连点造成多个游戏页叠加
    if (this._starting) return;
    this._starting = true;
    bgm.unlock();
    var key = this.data.selected;
    app.globalData.selectedDifficulty = key;
    // 直接进入游戏，难度说明以轻提示呈现，避免打断流程
    wx.navigateTo({ url: '/pages/game/game?difficulty=' + key });
  },

  /* ---------- 声音设置 ---------- */
  onOpenSound: function () {
    bgm.unlock();
    this._syncBgm();
    var self = this;
    // 面板渲染出来之后量一次；入场动画带 scale(.92)，动画结束再补量一次修正误差
    this.setData({ showSound: true }, function () { self._measureTrack(); });
    clearTimeout(this._trackTimer);
    this._trackTimer = setTimeout(function () { self._measureTrack(); }, 260);
  },

  onCloseSound: function () {
    this.setData({ showSound: false });
  },

  onToggleMute: function () {
    bgm.toggleMute();
    this._syncBgm();
  },

  onTogglePlay: function () {
    bgm.togglePause();
    this._syncBgm();
  },

  onToggleSfx: function () {
    var next = !this.data.sfxOn;
    sfx.setEnabled(next);
    this.setData({ sfxOn: next });
    if (next) sfx.play('normal');   // 打开时给一声样例，马上能听出效果
    wx.vibrateShort && wx.vibrateShort({ type: 'light' });
  },

  /* ---------- 音量（步进按钮 + 自绘滑杆） ---------- */
  _measureTrack: function () {
    var self = this;
    wx.createSelectorQuery()
      .select('#vol-track')
      .boundingClientRect(function (r) { if (r && r.width > 0) self._trackRect = r; })
      .exec();
  },

  // 步进按钮：不依赖坐标测量，点一下 ±5%
  _stepVolume: function (delta) {
    var v = Math.min(100, Math.max(0, this.data.bgmVolume + delta));
    if (v === this.data.bgmVolume) return;
    this.setData({ bgmVolume: v });
    bgm.setVolume(v / 100);
    sfx.setVolume(v / 100);
    wx.vibrateShort && wx.vibrateShort({ type: 'light' });
  },

  onVolumeDown: function () {
    this._stepVolume(-5);
  },

  onVolumeUp: function () {
    this._stepVolume(5);
  },

  // 把触点的横坐标换算成 0~100 的音量，步进 5
  _volumeAt: function (clientX) {
    var rect = this._trackRect;
    if (!rect || typeof clientX !== 'number') return null;
    var ratio = (clientX - rect.left) / rect.width;
    ratio = Math.min(1, Math.max(0, ratio));
    return Math.round(ratio * 20) * 5;
  },

  // 返回是否真的改了值：没量到轨道时返回 false，这样随后的 tap 不会被挡掉
  _applyVolume: function (clientX, persist) {
    var v = this._volumeAt(clientX);
    if (v === null) return false;
    if (v !== this.data.bgmVolume) this.setData({ bgmVolume: v });
    bgm.setVolume(v / 100, persist);
    sfx.setVolume(v / 100);
    return true;
  },

  onVolumeTouch: function (e) {
    if (!this._trackRect) this._measureTrack();
    var t = e.touches && e.touches[0];
    if (!t) return;
    // 只有真的生效了才屏蔽紧随其后的 tap，否则点按也一起失效
    if (this._applyVolume(t.clientX, false)) this._lastTouch = Date.now();
  },

  onVolumeTouchEnd: function () {
    if (!this._lastTouch) return;
    // 松手才落盘，拖动过程中不反复写 storage
    bgm.setVolume(this.data.bgmVolume / 100);
  },

  // 直接点击轨道（PC 端鼠标点按走的是 tap）。坐标来源按可靠性依次回退：
  // changedTouches → touches → detail.x，不同运行环境给的字段不一样
  onVolumeTap: function (e) {
    if (Date.now() - (this._lastTouch || 0) < 400) return;
    var t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
    var x = t ? t.clientX : (e.detail && e.detail.x);
    if (typeof x !== 'number') return;
    if (!this._applyVolume(x, true)) this._measureTrack();
  },

  onCloseTip: function () {
    this.setData({ showTip: false });
  },

  onShareAppMessage: function () {
    return {
      title: '欢乐打地鼠 - 来比比谁手快！',
      path: '/pages/index/index'
    };
  }
});
