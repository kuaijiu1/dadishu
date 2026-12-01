/**
 * 打地鼠核心游戏逻辑（双端通用）
 * 同时支持微信小程序（CommonJS）与浏览器（全局 GameCore）
 * 本模块不依赖任何 UI，只负责状态、计时、刷新调度与计分规则。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.GameCore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var BEST_KEY = 'whack_best_score';
  var HOLE_COUNT = 9;

  // 三档难度参数
  var DIFFICULTIES = {
    easy: {
      key: 'easy', name: '简单', duration: 60,
      spawnInterval: 900, visibleTime: 1400,
      bombRate: 0, goldRate: 0.10, lives: 5
    },
    normal: {
      key: 'normal', name: '普通', duration: 45,
      spawnInterval: 680, visibleTime: 1050,
      bombRate: 0.12, goldRate: 0.12, lives: 3
    },
    hard: {
      key: 'hard', name: '困难', duration: 30,
      spawnInterval: 480, visibleTime: 760,
      bombRate: 0.22, goldRate: 0.15, lives: 3
    }
  };

  var BASE_SCORE = { normal: 10, gold: 50, bomb: -20 };
  var COMBO_BONUS_STEP = 2;   // 每连击一级额外加分
  var COMBO_BONUS_CAP = 10;   // 连击加成上限
  var LEVEL_UP_COMBO = 8;     // 每 8 连击升一级
  var LEVEL_SPEED_FACTOR = 0.9; // 每级刷新间隔缩短系数

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function randomType(cfg) {
    var r = Math.random();
    if (r < cfg.bombRate) return 'bomb';
    if (r < cfg.bombRate + cfg.goldRate) return 'gold';
    return 'normal';
  }

  /**
   * @param {Object} opts
   *   storage   {get(key), set(key,value)} 存储适配器，可选
   *   onState   function(state) 状态变化回调（可选，用于调试）
   *   onTick    function(secondsLeft, state) 每秒计时回调
   *   onMoleShow function(holeIndex, mole) 地鼠出现回调
   *   onMoleHide function(holeIndex, mole, reason) 地鼠消失回调 reason: timeout|hit|bomb
   *   onHit     function(result) 命中回调 result:{type, points, combo, level, score}
   *   onEnd     function(summary) 结束回调 summary:{score,best,maxCombo,level,difficulty}
   */
  function GameEngine(opts) {
    opts = opts || {};
    this.storage = opts.storage || {
      get: function () { return 0; },
      set: function () {}
    };
    this.onState = opts.onState || function () {};
    this.onTick = opts.onTick || function () {};
    this.onMoleShow = opts.onMoleShow || function () {};
    this.onMoleHide = opts.onMoleHide || function () {};
    this.onHit = opts.onHit || function () {};
    this.onEnd = opts.onEnd || function () {};

    this._spawnTimer = null;
    this._tickTimer = null;
    this._hideTimers = {};
    this._ended = false;

    this.state = this._emptyState();
  }

  GameEngine.prototype._emptyState = function () {
    var best = Number(this.storage.get(BEST_KEY)) || 0;
    return {
      status: 'idle',
      difficulty: 'normal',
      duration: 0,
      timeLeft: 0,
      score: 0,
      lives: 0,
      combo: 0,
      maxCombo: 0,
      level: 1,
      best: best,
      moles: new Array(HOLE_COUNT).fill(null),
      hits: 0,
      misses: 0
    };
  };

  GameEngine.prototype._emitState = function () {
    this.onState(this.state);
  };

  GameEngine.prototype.getState = function () {
    return this.state;
  };

  GameEngine.prototype.getConfig = function () {
    return DIFFICULTIES[this.state.difficulty];
  };

  /** 开始新一局 */
  GameEngine.prototype.start = function (difficultyKey) {
    this.stop();
    var cfg = DIFFICULTIES[difficultyKey] || DIFFICULTIES.normal;
    var best = Number(this.storage.get(BEST_KEY)) || 0;

    this.state = {
      status: 'playing',
      difficulty: cfg.key,
      duration: cfg.duration,
      timeLeft: cfg.duration,
      score: 0,
      lives: cfg.lives,
      combo: 0,
      maxCombo: 0,
      level: 1,
      best: best,
      moles: new Array(HOLE_COUNT).fill(null),
      hits: 0,
      misses: 0
    };
    this._ended = false;
    this._emitState();

    var self = this;
    this._tickTimer = setInterval(function () { self._onTick(); }, 1000);
    this._scheduleNextSpawn();
  };

  GameEngine.prototype._onTick = function () {
    if (this.state.status !== 'playing') return;
    this.state.timeLeft -= 1;
    if (this.state.timeLeft <= 0) {
      this.state.timeLeft = 0;
      this._end();
      return;
    }
    this.onTick(this.state.timeLeft, this.state);
  };

  /** 动态刷新间隔：随关卡提升略微加快 */
  GameEngine.prototype._currentSpawnInterval = function () {
    var cfg = this.getConfig();
    var factor = Math.pow(LEVEL_SPEED_FACTOR, this.state.level - 1);
    return Math.max(260, Math.round(cfg.spawnInterval * factor));
  };

  GameEngine.prototype._scheduleNextSpawn = function () {
    var self = this;
    clearTimeout(this._spawnTimer);
    if (this.state.status !== 'playing') return;
    var delay = this._currentSpawnInterval();
    this._spawnTimer = setTimeout(function () {
      if (self.state.status !== 'playing') return;
      self._spawnMole();
      self._scheduleNextSpawn();
    }, delay);
  };

  GameEngine.prototype._spawnMole = function () {
    var empty = [];
    for (var i = 0; i < HOLE_COUNT; i++) {
      if (!this.state.moles[i]) empty.push(i);
    }
    if (!empty.length) return;
    var idx = empty[Math.floor(Math.random() * empty.length)];
    var cfg = this.getConfig();
    var type = randomType(cfg);
    var mole = { type: type, id: Date.now() + '-' + Math.random().toString(36).slice(2, 6) };

    // 关卡越高，短暂同时出现两只地鼠的概率越大
    this.state.moles[idx] = mole;
    this.onMoleShow(idx, mole);

    var self = this;
    this._hideTimers[mole.id] = setTimeout(function () {
      self._hideMole(idx, mole, 'timeout');
    }, cfg.visibleTime);

    if (this.state.level >= 2 && Math.random() < Math.min(0.35, (this.state.level - 1) * 0.1)) {
      var empty2 = [];
      for (var j = 0; j < HOLE_COUNT; j++) {
        if (!self.state.moles[j]) empty2.push(j);
      }
      if (empty2.length) {
        var idx2 = empty2[Math.floor(Math.random() * empty2.length)];
        var mole2 = { type: randomType(cfg), id: Date.now() + '-' + Math.random().toString(36).slice(2, 6) };
        self.state.moles[idx2] = mole2;
        self.onMoleShow(idx2, mole2);
        self._hideTimers[mole2.id] = setTimeout(function () {
          self._hideMole(idx2, mole2, 'timeout');
        }, cfg.visibleTime);
      }
    }
    this._emitState();
  };

  GameEngine.prototype._hideMole = function (idx, mole, reason) {
    clearTimeout(this._hideTimers[mole.id]);
    delete this._hideTimers[mole.id];
    if (this.state.moles[idx] && this.state.moles[idx].id === mole.id) {
      this.state.moles[idx] = null;
      this.onMoleHide(idx, mole, reason);
      this._emitState();
    }
  };

  /** 点击某个洞。返回本次命中结果或 null */
  GameEngine.prototype.whack = function (holeIndex) {
    if (this.state.status !== 'playing') return null;
    if (holeIndex < 0 || holeIndex >= HOLE_COUNT) return null;
    var mole = this.state.moles[holeIndex];
    if (!mole) {
      this.state.combo = 0;
      this.state.misses += 1;
      this._emitState();
      return null;
    }

    var points = 0;
    var gameOver = false;   // 先记下来，等 onHit / HUD 更新完再结束，避免在跳转途中 setData
    if (mole.type === 'bomb') {
      points = BASE_SCORE.bomb;
      // 之前这里漏了扣分：只扣了命、清了连击，分数没动
      this.state.score = Math.max(0, this.state.score + points);
      this.state.lives -= 1;
      this.state.combo = 0;
      this._hideMole(holeIndex, mole, 'bomb');
      if (this.state.lives <= 0) {
        this.state.lives = 0;
        gameOver = true;
      }
    } else {
      var bonus = Math.min(COMBO_BONUS_CAP, this.state.combo * COMBO_BONUS_STEP);
      points = BASE_SCORE[mole.type] + bonus;
      this.state.combo += 1;
      this.state.hits += 1;
      if (this.state.combo > this.state.maxCombo) this.state.maxCombo = this.state.combo;
      if (this.state.combo > 0 && this.state.combo % LEVEL_UP_COMBO === 0) {
        this.state.level += 1;
      }
      this.state.score += points;
      this._hideMole(holeIndex, mole, 'hit');
    }

    var result = {
      type: mole.type,
      points: points,
      combo: this.state.combo,
      level: this.state.level,
      score: this.state.score,
      lives: this.state.lives,
      holeIndex: holeIndex
    };
    this.onHit(result);
    this._emitState();
    if (gameOver) this._end();
    return result;
  };

  /** 暂停（切后台等边界场景） */
  GameEngine.prototype.pause = function () {
    if (this.state.status !== 'playing') return;
    this.state.status = 'paused';
    clearTimeout(this._spawnTimer);
    clearInterval(this._tickTimer);
    for (var k in this._hideTimers) { if (this._hideTimers.hasOwnProperty(k)) clearTimeout(this._hideTimers[k]); }
    this._emitState();
  };

  GameEngine.prototype.resume = function () {
    if (this.state.status !== 'paused') return;
    var self = this;
    this.state.status = 'playing';
    this._emitState();
    this._tickTimer = setInterval(function () { self._onTick(); }, 1000);
    this._scheduleNextSpawn();
    // 恢复后让当前地鼠重新计时消失
    for (var i = 0; i < HOLE_COUNT; i++) {
      (function (idx, mole) {
        if (!mole) return;
        self._hideTimers[mole.id] = setTimeout(function () {
          self._hideMole(idx, mole, 'timeout');
        }, self.getConfig().visibleTime);
      })(i, this.state.moles[i]);
    }
  };

  GameEngine.prototype._end = function () {
    if (this._ended) return;
    this._ended = true;
    this.state.status = 'ended';
    clearTimeout(this._spawnTimer);
    clearInterval(this._tickTimer);
    for (var k in this._hideTimers) { if (this._hideTimers.hasOwnProperty(k)) clearTimeout(this._hideTimers[k]); }
    this._hideTimers = {};
    this.state.moles = new Array(HOLE_COUNT).fill(null);

    var isNewRecord = this.state.score > this.state.best;
    if (isNewRecord) {
      this.state.best = this.state.score;
      this.storage.set(BEST_KEY, this.state.best);
    }
    this._emitState();
    this.onEnd({
      score: this.state.score,
      best: this.state.best,
      maxCombo: this.state.maxCombo,
      level: this.state.level,
      hits: this.state.hits,
      difficulty: this.state.difficulty,
      isNewRecord: isNewRecord
    });
  };

  /** 主动结束（如退出游戏） */
  GameEngine.prototype.stop = function () {
    clearTimeout(this._spawnTimer);
    clearInterval(this._tickTimer);
    for (var k in this._hideTimers) { if (this._hideTimers.hasOwnProperty(k)) clearTimeout(this._hideTimers[k]); }
    this._hideTimers = {};
  };

  GameEngine.prototype.destroy = function () {
    this.stop();
    this.state.status = 'idle';
  };

  return {
    GameEngine: GameEngine,
    DIFFICULTIES: DIFFICULTIES,
    BASE_SCORE: BASE_SCORE,
    BEST_KEY: BEST_KEY,
    HOLE_COUNT: HOLE_COUNT
  };
});
