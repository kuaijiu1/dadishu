var app = getApp();
var core = require('../../utils/game-core.js');
var bgm = require('../../utils/bgm.js');
var sfx = require('../../utils/sfx.js');

// 与背景图中九个洞中心对应的百分比坐标
var HOLE_POS = [
  { left: 22.36, top: 41.09 }, { left: 48.75, top: 38.44 }, { left: 80.14, top: 41.33 },
  { left: 18.19, top: 53.98 }, { left: 51.39, top: 54.92 }, { left: 82.64, top: 54.30 },
  { left: 19.44, top: 68.98 }, { left: 50.97, top: 69.06 }, { left: 83.47, top: 69.06 }
];

Page({
  data: {
    holes: HOLE_POS,
    moles: [null, null, null, null, null, null, null, null, null],
    leaving: {},
    floatScores: {},
    score: 0,
    timeLeft: 60,
    lives: 3,
    combo: 0,
    level: 1,
    levelProgress: 0,
    paused: false,
    countdown: 3,
    lightningReady: true,
    difficulty: 'normal',
    hammerFx: []          // 敲击特效队列（纯视觉，不参与判定）
  },

  engine: null,

  // 面板内部点击不穿透到遮罩
  noop: function () {},

  _floatTimers: {},
  _leaveTimers: {},
  _hammerTimers: {},
  _fxSeq: 0,
  _lightningUsed: false,

  onLoad: function (options) {
    var difficulty = options.difficulty || app.globalData.selectedDifficulty || 'normal';
    if (!core.DIFFICULTIES[difficulty]) difficulty = 'normal';
    this.setData({ difficulty: difficulty, timeLeft: core.DIFFICULTIES[difficulty].duration });

    var self = this;
    this.engine = new core.GameEngine({
      storage: {
        get: function (k) { return wx.getStorageSync(k); },
        set: function (k, v) { wx.setStorageSync(k, v); }
      },
      onState: function (s) {
        self.setData({
          score: s.score,
          timeLeft: s.timeLeft,
          lives: s.lives,
          combo: s.combo,
          level: s.level,
          levelProgress: (s.combo % core.HOLE_COUNT) / core.HOLE_COUNT * 100
        });
      },
      onMoleShow: function (idx, mole) {
        var moles = self.data.moles.slice();
        moles[idx] = mole;
        // 同一洞位新地鼠出现时，立即清掉上一条消失动画，避免叠影
        var leaving = self.data.leaving;
        if (leaving[idx]) {
          var next = Object.assign({}, leaving);
          delete next[idx];
          clearTimeout(self._leaveTimers[idx]);
          self.setData({ moles: moles, leaving: next });
        } else {
          self.setData({ moles: moles });
        }
      },
      onMoleHide: function (idx, mole, reason) {
        var moles = self.data.moles.slice();
        // 只移除对应 id 的地鼠，避免竞态误删
        if (moles[idx] && moles[idx].id === mole.id) moles[idx] = null;
        // 保留一只副本地鼠播放消失动画，不参与玩法判断
        var leaving = Object.assign({}, self.data.leaving);
        leaving[idx] = { key: mole.id, type: mole.type, reason: reason };
        self.setData({ moles: moles, leaving: leaving });
        clearTimeout(self._leaveTimers[idx]);
        self._leaveTimers[idx] = setTimeout(function () {
          var cur = self.data.leaving;
          if (cur[idx] && cur[idx].key === mole.id) {
            var next = Object.assign({}, cur);
            delete next[idx];
            self.setData({ leaving: next });
          }
        }, 420);
      },
      onHit: function (result) {
        // 只有命中才会走到这里（空敲在 whack 里直接 return null）
        sfx.play(result.type);
        self._showFloat(result.holeIndex, result.points);
        if (wx.vibrateShort) wx.vibrateShort({ type: result.type === 'bomb' ? 'heavy' : 'light' });
      },
      onEnd: function (summary) {
        // 倒计时归零时先锁定分数，再跳转结算页（通过参数传递，保证进入时正确更新）
        app.globalData.lastResult = summary;
        wx.redirectTo({
          url: '/pages/result/result?score=' + summary.score +
               '&best=' + summary.best +
               '&maxCombo=' + summary.maxCombo +
               '&level=' + summary.level +
               '&hits=' + summary.hits +
               '&difficulty=' + summary.difficulty +
               '&newRecord=' + (summary.isNewRecord ? 1 : 0)
        });
      }
    });

    this._startCountdown();
  },

  _startCountdown: function () {
    var self = this;
    var n = 3;
    this.setData({ countdown: n });
    var timer = setInterval(function () {
      n -= 1;
      if (n <= 0) {
        clearInterval(timer);
        self.setData({ countdown: 0 });
        self.engine.start(self.data.difficulty);
      } else {
        self.setData({ countdown: n });
      }
    }, 700);
  },

  _showFloat: function (index, points) {
    var key = 'f' + index + '-' + Date.now();
    var obj = {};
    obj[index] = { text: (points >= 0 ? '+' : '') + points, negative: points < 0 };
    this.setData({ floatScores: obj });
    var self = this;
    clearTimeout(this._floatTimers[index]);
    this._floatTimers[index] = setTimeout(function () {
      var next = Object.assign({}, self.data.floatScores);
      delete next[index];
      self.setData({ floatScores: next });
    }, 720);
  },

  onWhack: function (e) {
    bgm.unlock();   // 首次交互时解除自动播放限制（被拦下时才有动作）
    if (this.data.paused || this.data.countdown > 0) return;
    var idx = Number(e.currentTarget.dataset.index);
    // 先出敲击反馈再判定，视觉与判定解耦：特效失败也不影响计分
    this._swingHammer(idx);
    this.engine.whack(idx);
  },

  // 在洞口播放一次挥锤动画。只追加一条数据，最多同时 3 个，320ms 后自动回收
  _swingHammer: function (idx) {
    var pos = HOLE_POS[idx];
    if (!pos) return;
    this._fxSeq += 1;
    var id = this._fxSeq;
    var list = this.data.hammerFx.concat([{ id: id, left: pos.left, top: pos.top }]);
    if (list.length > 3) list = list.slice(list.length - 3);
    this.setData({ hammerFx: list });

    var self = this;
    this._hammerTimers[id] = setTimeout(function () {
      delete self._hammerTimers[id];
      var cur = self.data.hammerFx;
      var next = [];
      for (var i = 0; i < cur.length; i++) {
        if (cur[i].id !== id) next.push(cur[i]);
      }
      if (next.length !== cur.length) self.setData({ hammerFx: next });
    }, 320);
  },

  onPause: function () {
    if (this.data.countdown > 0) return;
    if (this.data.paused) {
      this.setData({ paused: false });
      this.engine.resume();
    } else {
      this.setData({ paused: true });
      this.engine.pause();
    }
  },

  onQuit: function () {
    if (this._quitting) return;
    this._quitting = true;
    // 先彻底停掉刷新、倒计时与消失计时，再回首页
    if (this.engine) this.engine.destroy();
    var self = this;
    wx.reLaunch({
      url: '/pages/index/index',
      fail: function () {
        wx.navigateBack({
          delta: 1,
          fail: function () { self._quitting = false; }
        });
      }
    });
  },

  onLightning: function () {
    if (this._lightningUsed || this.data.paused || this.data.countdown > 0) return;
    this._lightningUsed = true;
    this.setData({ lightningReady: false });
    // 闪电：立即清空当前所有地鼠并短暂冻结刷新，给玩家喘息
    var self = this;
    var state = this.engine.getState();
    for (var i = 0; i < state.moles.length; i++) {
      if (state.moles[i]) self.engine._hideMole(i, state.moles[i], 'hit');
    }
    wx.showToast({ title: '闪电清场！', icon: 'none', duration: 900 });
    var timer = setInterval(function () {
      if (!self._lightningUsed) { clearInterval(timer); }
    }, 1000);
    setTimeout(function () { clearInterval(timer); }, 5000);
  },

  onHammerTip: function () {
    wx.showToast({ title: '点击冒出的地鼠即可敲击', icon: 'none', duration: 1200 });
  },

  // 左上角返回：直接退出，不依赖 wx.showModal
  // （部分运行环境不实现 showModal 的回调，会导致按钮看起来"点了没反应"且永久锁死）
  onBack: function () {
    if (this._leaving) return;
    this._leaving = true;
    if (this.engine) this.engine.destroy();
    var self = this;
    wx.navigateBack({
      delta: 1,
      fail: function () {
        // 从分享 / 应用卡直接进入本页时页栈只有一页，回退失败则回首页
        wx.reLaunch({
          url: '/pages/index/index',
          fail: function () { self._leaving = false; }
        });
      }
    });
  },

  onHide: function () {
    // 切后台暂停，避免倒计时在后台继续走
    if (this.engine && this.engine.state.status === 'playing') {
      this.engine.pause();
      this.setData({ paused: true });
    }
  },

  onUnload: function () {
    if (this.engine) this.engine.destroy();
    for (var k in this._floatTimers) { if (this._floatTimers.hasOwnProperty(k)) clearTimeout(this._floatTimers[k]); }
    for (var j in this._leaveTimers) { if (this._leaveTimers.hasOwnProperty(j)) clearTimeout(this._leaveTimers[j]); }
    for (var h in this._hammerTimers) { if (this._hammerTimers.hasOwnProperty(h)) clearTimeout(this._hammerTimers[h]); }
  }
});
