var bgm = require('./utils/bgm.js');
var sfx = require('./utils/sfx.js');

App({
  globalData: {
    lastResult: null,
    selectedDifficulty: 'normal'
  },

  onLaunch: function () {
    // 背景音乐与击中音效都是全局单例；音频不可用时静默跳过
    try { bgm.init(); } catch (e) {}
    try {
      sfx.init();
      sfx.setVolume(bgm.getState().volume);   // 音效音量跟随面板滑杆
    } catch (e) {}
  },

  onShow: function () {
    // 回到前台：用户没有主动暂停就接上
    bgm.resumeIfNeeded();
  },

  onHide: function () {
    // 切到后台先停下，避免占用音频通道
    bgm.suspend();
  }
});
