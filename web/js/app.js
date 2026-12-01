/* 本地 HTML 版界面层：复用 game-core.js 核心逻辑 */
(function () {
  'use strict';

  var HOLE_POS = [
    { left: 22.36, top: 41.09 }, { left: 48.75, top: 38.44 }, { left: 80.14, top: 41.33 },
    { left: 18.19, top: 53.98 }, { left: 51.39, top: 54.92 }, { left: 82.64, top: 54.30 },
    { left: 19.44, top: 68.98 }, { left: 50.97, top: 69.06 }, { left: 83.47, top: 69.06 }
  ];
  var DIFF_NAME = { easy: '简单', normal: '普通', hard: '困难' };

  var $ = function (id) { return document.getElementById(id); };
  var screens = { home: $('screen-home'), game: $('screen-game'), result: $('screen-result') };
  var selectedDifficulty = 'normal';
  var engine = null;
  var floatTimers = {};
  var lightningUsed = false;
  var paused = false;

  var storage = {
    get: function (k) { var v = localStorage.getItem(k); return v === null ? 0 : v; },
    set: function (k, v) { localStorage.setItem(k, String(v)); }
  };

  function show(name) {
    Object.keys(screens).forEach(function (k) { screens[k].classList.toggle('active', k === name); });
  }

  /* ---------- 首页 ---------- */
  document.querySelectorAll('.diff-card').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.diff-card').forEach(function (b) { b.classList.remove('selected'); });
      btn.classList.add('selected');
      selectedDifficulty = btn.dataset.key;
    });
  });

  /* ---------- 背景音乐 ---------- */
  var soundOverlay = $('sound-overlay');
  var btnMute = $('btn-mute');
  var btnPlay = $('btn-play');
  var volumeInput = $('bgm-volume');

  var btnSfx = $('btn-sfx');

  function syncSound(s) {
    btnMute.classList.toggle('on', !s.muted);
    btnSfx.classList.toggle('on', SFX.isEnabled());
    btnPlay.textContent = s.paused ? '继续播放' : '暂停播放';
    if (document.activeElement !== volumeInput) {
      volumeInput.value = Math.round(s.volume * 100);
    }
    // 按钮上的音符同步反映状态，沿用原来的 ♪ / ×
    $('btn-sound').textContent = (s.muted || s.paused) ? '×' : '♪';
  }

  BGM.init();
  SFX.init();
  SFX.setVolume(BGM.getState().volume);
  BGM.onChange(function (s) {
    SFX.setVolume(s.volume);
    syncSound(s);
  });
  syncSound(BGM.getState());

  $('btn-sound').addEventListener('click', function () {
    BGM.unlock();
    soundOverlay.hidden = false;
    syncSound(BGM.getState());
  });

  soundOverlay.addEventListener('click', function () { soundOverlay.hidden = true; });
  document.querySelector('.sound-card').addEventListener('click', function (e) { e.stopPropagation(); });
  $('btn-sound-close').addEventListener('click', function () { soundOverlay.hidden = true; });

  btnMute.addEventListener('click', function () { BGM.toggleMute(); });

  btnSfx.addEventListener('click', function () {
    var next = !SFX.isEnabled();
    SFX.setEnabled(next);
    if (next) SFX.play('normal');
    syncSound(BGM.getState());
  });

  btnPlay.addEventListener('click', function () { BGM.togglePause(); });

  volumeInput.addEventListener('input', function () { BGM.setVolume(Number(this.value) / 100, false); });
  volumeInput.addEventListener('change', function () { BGM.setVolume(Number(this.value) / 100); });

  $('btn-start').addEventListener('click', function () {
    startGame(selectedDifficulty);
  });

  /* ---------- 游戏页 ---------- */
  function buildHoles() {
    var html = '';
    HOLE_POS.forEach(function (p, i) {
      html += '<div class="hole" data-index="' + i + '" style="left:' + p.left + '%;top:' + p.top + '%"><div class="mole-clip"></div></div>';
    });
    $('holes').innerHTML = html;
    $('holes').querySelectorAll('.hole').forEach(function (hole) {
      hole.addEventListener('click', function () {
        if (paused || !engine) return;
        var index = Number(this.dataset.index);
        // 先出反馈再判定：特效挂在 .holes（pointer-events: none）下，不会拦截点击
        playHammer(index);
        engine.whack(index);
      });
    });
  }

  /* 敲击反馈：在洞口上方播放一次挥锤，只做视觉，不参与任何判定 */
  function playHammer(index) {
    var box = $('holes');
    var hole = box.querySelectorAll('.hole')[index];
    if (!hole) return;
    var fx = document.createElement('div');
    fx.className = 'hammer-fx';
    fx.style.left = hole.style.left;
    fx.style.top = hole.style.top;
    fx.innerHTML = '<div class="fx-mallet"><div class="fx-handle"></div><div class="fx-head"></div></div>' +
                   '<div class="fx-burst"></div>';
    box.appendChild(fx);
    setTimeout(function () { if (fx.parentNode) fx.parentNode.removeChild(fx); }, 320);
  }

  function renderMoles(moles) {
    var holes = $('holes').querySelectorAll('.hole');
    holes.forEach(function (hole, i) {
      var mole = moles[i];
      var clip = hole.querySelector('.mole-clip');
      if (!clip) return;
      var existing = clip.querySelector('.mole');
      if (mole) {
        if (!existing || existing.dataset.id !== mole.id) {
          if (existing) existing.remove();
          var stale = clip.querySelector('.mole-exit');
          if (stale) stale.remove();
          clip.insertAdjacentHTML('beforeend', moleHTML(mole));
        }
      } else if (existing) {
        existing.remove();
      }
    });
  }

  /* 命中 / 缩回 时保留原地鼠播放消失动画，再移除；不参与状态渲染 */
  function playMoleExit(index, mole, reason) {
    var hole = $('holes').querySelectorAll('.hole')[index];
    if (!hole) return;
    var clip = hole.querySelector('.mole-clip');
    var el = clip && clip.querySelector('.mole');
    if (!el) return;
    el.classList.remove('mole');
    el.classList.add('mole-exit');
    if (reason === 'hit') el.classList.add('exit-hit');
    else if (reason === 'bomb') el.classList.add('exit-bomb');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 420);
  }

  function moleHTML(mole) {
    var type = mole.type;
    var extra = '';
    if (type === 'gold') extra = '<div class="mole-star">✦</div>';
    if (type === 'bomb') extra = '<div class="mole-fuse"><div class="fuse-spark"></div></div>';
    return '<div class="mole" data-id="' + mole.id + '">' +
      '<div class="mole-figure mole-' + type + '">' +
        '<div class="mole-ear left"></div><div class="mole-ear right"></div>' +
        '<div class="mole-body">' +
          '<div class="mole-tuft"></div>' +
          '<div class="mole-brow left"></div><div class="mole-brow right"></div>' +
          '<div class="mole-muzzle"></div>' +
          '<div class="mole-blush left"></div><div class="mole-blush right"></div>' +
          '<div class="mole-eye left"></div><div class="mole-eye right"></div>' +
          '<div class="mole-nose"></div>' +
          '<div class="mole-mouth"><div class="mole-teeth"></div><div class="mole-tongue"></div></div>' +
          '<div class="mole-whisker left"></div><div class="mole-whisker right"></div>' +
          extra +
          '<div class="mole-shade"></div>' +
        '</div>' +
      '</div></div>';
  }

  function showFloat(index, points) {
    var holes = $('holes').querySelectorAll('.hole');
    var hole = holes[index];
    if (!hole) return;
    var el = document.createElement('div');
    el.className = 'float-score' + (points < 0 ? ' neg' : '');
    el.textContent = (points >= 0 ? '+' : '') + points;
    hole.appendChild(el);
    setTimeout(function () { el.remove(); }, 720);
  }

  function updateHUD(s) {
    $('hud-score').textContent = s.score;
    $('hud-time').textContent = s.timeLeft + 's';
    $('hud-time').classList.toggle('danger', s.timeLeft <= 10);
    $('hud-lives').textContent = s.lives;
    $('hud-combo').textContent = '连击 ' + s.combo;
    $('hud-level').textContent = '关卡 ' + s.level;
    $('level-fill').style.width = (s.combo % 9) / 9 * 100 + '%';
  }

  function startGame(difficulty) {
    buildHoles();
    lightningUsed = false;
    paused = false;
    $('pause-overlay').hidden = true;
    $('btn-pause').textContent = '';
    $('btn-pause').classList.remove('paused-mark');
    show('game');

    engine = new GameCore.GameEngine({
      storage: storage,
      onState: function (s) { updateHUD(s); renderMoles(s.moles); },
      onHit: function (r) {
        SFX.play(r.type);   // 只有命中才会走到这里
        showFloat(r.holeIndex, r.points);
      },
      onMoleHide: function (idx, mole, reason) { playMoleExit(idx, mole, reason); },
      onEnd: function (summary) { gotoResult(summary); }
    });

    // 开场倒计时
    var n = 3;
    $('countdown-overlay').hidden = false;
    $('countdown-num').textContent = n;
    var timer = setInterval(function () {
      n -= 1;
      if (n <= 0) {
        clearInterval(timer);
        $('countdown-overlay').hidden = true;
        engine.start(difficulty);
      } else {
        $('countdown-num').textContent = n;
        $('countdown-num').style.animation = 'none';
        void $('countdown-num').offsetWidth;
        $('countdown-num').style.animation = '';
      }
    }, 700);
  }

  $('btn-pause').addEventListener('click', function () {
    if (!engine || engine.state.status === 'idle') return;
    paused = !paused;
    $('pause-overlay').hidden = !paused;
    this.textContent = paused ? '▶' : '';
    this.classList.toggle('paused-mark', paused);
    if (paused) engine.pause(); else engine.resume();
  });

  $('pause-overlay').addEventListener('click', function () {
    $('btn-pause').click();
  });

  $('btn-lightning').addEventListener('click', function () {
    if (!engine || lightningUsed) return;
    lightningUsed = true;
    var state = engine.getState();
    for (var i = 0; i < state.moles.length; i++) {
      if (state.moles[i]) engine._hideMole(i, state.moles[i], 'hit');
    }
    this.style.opacity = '0.4';
    setTimeout(function () { $('btn-lightning').style.opacity = ''; }, 3000);
  });

  $('btn-hammer').addEventListener('click', function () {
    alert('提示：点击从洞里冒出的地鼠即可敲击。金色地鼠加分更多，炸弹别打！');
  });

  $('btn-back').addEventListener('click', function () {
    if (engine) engine.stop();
    show('home');
  });

  /* ---------- 结算页 ---------- */
  function gotoResult(s) {
    $('res-score').textContent = s.score;
    $('res-best').textContent = s.best;
    $('res-combo').textContent = s.maxCombo;
    $('res-record').hidden = !s.isNewRecord;
    $('res-extra').textContent = '难度 ' + DIFF_NAME[s.difficulty] + ' · 关卡 ' + s.level + ' · 命中 ' + s.hits;
    window._lastSummary = s;
    show('result');
  }

  $('btn-replay').addEventListener('click', function () {
    startGame((window._lastSummary && window._lastSummary.difficulty) || selectedDifficulty);
  });

  $('btn-home').addEventListener('click', function () {
    show('home');
  });

  // 切后台暂停
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && engine && engine.state.status === 'playing' && !paused) {
      paused = true;
      $('pause-overlay').hidden = false;
      $('btn-pause').textContent = '▶';
      $('btn-pause').classList.add('paused-mark');
      engine.pause();
    }
  });

  buildHoles();
  show('home');
})();
