var app = getApp();

var DIFF_NAME = { easy: '简单', normal: '普通', hard: '困难' };

Page({
  data: {
    score: 0,
    best: 0,
    maxCombo: 0,
    level: 1,
    hits: 0,
    difficulty: 'normal',
    difficultyName: '普通',
    isNewRecord: false
  },

  onLoad: function (options) {
    // 分数通过参数传入，进入页面时立即 setData 更新，保证显示本局最终分数
    var score = Math.max(0, Number(options.score) || 0);
    var best = Math.max(0, Number(options.best) || score);
    var difficulty = DIFF_NAME[options.difficulty] ? options.difficulty : 'normal';

    this.setData({
      score: score,
      best: Math.max(best, score),
      maxCombo: Math.max(0, Number(options.maxCombo) || 0),
      level: Math.max(1, Number(options.level) || 1),
      hits: Math.max(0, Number(options.hits) || 0),
      difficulty: difficulty,
      difficultyName: DIFF_NAME[difficulty],
      isNewRecord: options.newRecord === '1'
    });
  },

  onReplay: function () {
    if (this._busy) return;
    this._busy = true;
    wx.redirectTo({ url: '/pages/game/game?difficulty=' + this.data.difficulty });
  },

  onHome: function () {
    if (this._busy) return;
    this._busy = true;
    // reLaunch 清空页面栈，避免多次跳转后页面叠层
    wx.reLaunch({ url: '/pages/index/index' });
  },

  onShareAppMessage: function () {
    return {
      title: '我在欢乐打地鼠得了 ' + this.data.score + ' 分！',
      path: '/pages/index/index'
    };
  }
});
