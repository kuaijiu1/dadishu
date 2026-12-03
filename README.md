# 欢乐打地鼠 · Whack-a-Mole

一个竖屏 9:16 的 Q 版卡通打地鼠小游戏，同一套玩法逻辑同时提供**微信小程序**与**浏览器**两个版本。

纯原生实现，没有框架、没有构建步骤。

**在线试玩**：<https://kuaijiu1.github.io/dadishu/> （浏览器版，点开即玩）

本地运行：用微信开发者工具打开 `miniprogram/`，或用浏览器打开 `web/index.html`。

> 版本存档：见 [Releases](https://github.com/kuaijiu1/dadishu/releases)，每个 tag 对应一版可下载的完整快照。

![首页](screenshots/01-首页.jpg)

| 游戏页 | 击打反馈 | 结算页 | 声音设置 |
| --- | --- | --- | --- |
| ![游戏页](screenshots/02-游戏页.jpg) | ![击打反馈](screenshots/05-敲击反馈.jpg) | ![结算页](screenshots/04-结算页.jpg) | ![声音](screenshots/06-声音设置.jpg) |

---

## 一、项目简介

一款三档难度的休闲打地鼠游戏。地鼠分三类：普通（加分）、金色（高分）、炸弹（扣分扣命）。玩家在 9 个洞里敲击冒头的地鼠，连续命中会有连击加成，时间或生命耗尽即结算。

项目的主要特点是**双端同构**：计时、刷新调度、计分、连击、关卡这些规则全部集中在 `game-core.js` 一个 UMD 模块里，小程序和网页版共用同一份文件（`diff` 完全一致），差异只保留在渲染层。

另一处特色是**角色全部用 CSS 绘制**，不依赖任何图片素材，任意缩放都不会模糊。

- 三档难度、三类地鼠、连击加成、关卡递增
- 地鼠、按钮、面板均为纯 CSS 绘制，无角色图片素材
- 桌面端锤子光标 + 挥锤动画
- 背景音乐 + 三种击中音效（普通「咚」/ 金色「叮」/ 炸弹「爆炸」）
- 9:16 固定舞台，不同机型上热区坐标一致

---

## 二、主要功能

### 玩法

- 3 × 3 共 9 个洞口，地鼠随机冒出，超时自动缩回
- 三类地鼠：**普通 +10 分**、**金色 +50 分**、**炸弹 −20 分并扣 1 条命**
- **连击加成**：每连击一级额外 +2 分，上限 +10；每 8 连击升一级，每升一级刷新间隔缩短 10%
- 时间归零或生命耗尽 → 自动进入结算页，显示本局分数、最高分、最高连击
- 最高分本地持久化，新纪录会高亮提示

### 三档难度

| 难度 | 单局时长 | 生命 | 地鼠停留 | 刷新间隔 | 炸弹概率 | 金色概率 |
| --- | --- | --- | --- | --- | --- | --- |
| 简单 | 60s | 5 | 1400ms | 900ms | 0% | 10% |
| 普通 | 45s | 3 | 1050ms | 680ms | 12% | 12% |
| 困难 | 30s | 3 | 760ms | 480ms | 22% | 15% |

### 视听

- **背景音乐**：循环播放，支持播放 / 暂停 / 静音 / 音量调节；自动播放被浏览器拦下时，首次交互后自动开始
- **击中音效**：只有命中才响，敲空不响；三种地鼠各一个音效
- **击打反馈**：桌面端悬停显示锤子光标，点击播放「抬起 → 砸下 → 回弹」的挥锤动画
- **动效**：地鼠冒出回弹、待机呼吸、随机眨眼，以及命中压扁 / 超时缩回 / 爆炸抖动三种消失动画

---

## 三、技术栈

| 层 | 技术 |
| --- | --- |
| 小程序端 | 原生 WXML / WXSS / JS，无构建、无 npm 依赖，基础库 3.5.0 |
| 网页端 | 原生 HTML / CSS / JS，无框架、无打包，使用容器查询单位 `cqw` 跟随舞台缩放 |
| 核心逻辑 | `game-core.js`，UMD 写法，双端共用同一份文件 |
| 音频 | 小程序 `wx.createInnerAudioContext`；网页 `HTMLAudioElement` |
| 美术 | 角色与 UI 全部用 CSS 渐变 / 伪元素绘制；背景图为 AI 生成后压缩 |
| 工具 | Python（`numpy` + `wave` 合成占位音频） |

代码量约 4600 行：JS 2100+、WXSS/CSS 2100+、WXML 340。

---

## 四、适用场景

- 想做一个**不依赖引擎、体积极小**的微信小游戏 demo 或课程作业
- 需要一个**双端同构**的最小样例：一套规则同时跑在小程序和浏览器里
- 学习小程序 WXSS 布局、纯 CSS 角色绘制、`InnerAudioContext` 音频管理
- 作为打地鼠类玩法的原型，替换素材和音效后二次开发

不适合：需要复杂物理 / 大量角色 / 联网对战的项目。

---

## 五、目录结构

```
dadishu/
├── README.md
├── screenshots/                界面截图
├── miniprogram/                微信小程序项目（用开发者工具导入这一层）
│   ├── app.js / app.json / app.wxss
│   ├── project.config.json     项目配置（AppID 需替换）
│   ├── sitemap.json
│   ├── assets/
│   │   ├── home-bg.jpg / game-bg.jpg / result-bg.jpg
│   │   ├── bgm.wav                       背景音乐（占位）
│   │   └── sfx-normal/gold/bomb.wav      击中音效（占位）
│   ├── utils/
│   │   ├── game-core.js        核心玩法逻辑（与 web 端同源）
│   │   ├── bgm.js              背景音乐管理
│   │   └── sfx.js              击中音效管理
│   └── pages/
│       ├── index/              首页 · 难度选择 · 声音设置
│       ├── game/               游戏页 · 九宫格 · 暂停
│       └── result/             结算页
├── web/                        浏览器版本
│   ├── index.html
│   ├── css/style.css
│   ├── js/
│   │   ├── game-core.js        与小程序端完全一致
│   │   ├── bgm.js / sfx.js     音频管理（接口与小程序端一致）
│   │   └── app.js              页面切换与渲染
│   └── assets/
└── tools/
    ├── make-bgm.py             重新生成占位背景音乐
    └── make-sfx.py             重新生成三种击中音效
```

---

## 六、安装与运行

### 1. 网页版（最快，无需安装）

```bash
cd web
python -m http.server 8000
# 浏览器打开 http://localhost:8000
```

也可以用任意静态服务器（`npx serve`、VS Code Live Server 等）。直接双击 `index.html` 用 `file://` 打开也能跑，只是部分浏览器对本地音频更严格，建议起一个本地服务。

建议开开发者工具的手机模拟视图，视口设为 390 × 844 左右。

### 2. 微信小程序

1. 安装[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 「导入项目」→ 目录选择 `miniprogram/`
3. **AppID 填自己的**（当前是 `touristappid` 游客模式，只能本地预览，无法真机调试和上传）
4. 编译即可运行

项目没有 npm 依赖，不需要 `npm install`，也不需要「构建 npm」。

---

## 七、配置说明

### AppID

`miniprogram/project.config.json` → `appid` 字段。改成自己的小程序 AppID 后才能真机预览和上传。

### 音频文件

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `assets/bgm.wav` | 背景音乐 | 8 秒循环，16kHz / 16bit / 单声道 |
| `assets/sfx-normal.wav` | 普通地鼠 | 短促的「咚」 |
| `assets/sfx-gold.wav` | 金色地鼠 | 明亮的「叮」三连音 |
| `assets/sfx-bomb.wav` | 炸弹地鼠 | 爆炸 |

这四个都是**程序合成的占位音频**，能听但谈不上精致。换真实素材时直接覆盖同名文件；想换格式（比如 mp3），改对应路径常量：

- 小程序：`utils/bgm.js` 的 `BGM_SRC`、`utils/sfx.js` 的 `SOUNDS`
- 网页：`js/bgm.js` 的 `SRC`、`js/sfx.js` 的 `SRC`

重新生成占位音频：

```bash
python tools/make-bgm.py     # 需要 numpy
python tools/make-sfx.py
```

### 玩法参数

全部集中在 `utils/game-core.js` 顶部，改完两端同时生效：

```js
var DIFFICULTIES = {
  easy:   { duration: 60, spawnInterval: 900, visibleTime: 1400,
            bombRate: 0,    goldRate: 0.10, lives: 5 },
  normal: { duration: 45, spawnInterval: 680, visibleTime: 1050,
            bombRate: 0.12, goldRate: 0.12, lives: 3 },
  hard:   { duration: 30, spawnInterval: 480, visibleTime: 760,
            bombRate: 0.22, goldRate: 0.15, lives: 3 }
};

var BASE_SCORE = { normal: 10, gold: 50, bomb: -20 };
var COMBO_BONUS_STEP = 2;     // 每级连击额外加分
var COMBO_BONUS_CAP = 10;     // 连击加成上限
var LEVEL_UP_COMBO = 8;       // 每几连击升一级
var LEVEL_SPEED_FACTOR = 0.9; // 每级刷新间隔缩短系数
```

### 本地存储键

| 键 | 含义 |
| --- | --- |
| `whack_best_score` | 历史最高分 |
| `bgm_volume` / `bgm_muted` | 背景音乐音量（0~1）/ 是否静音 |
| `sfx_on` | 击中音效开关 |

网页版用 `localStorage`，键名多一个 `whack_` 前缀（如 `whack_bgm_volume`）。

---

## 八、使用示例

### 接入核心玩法引擎

`game-core.js` 不依赖任何 UI，只负责状态、计时、调度和计分，可以单独拿去做别的表现层：

```js
const core = require('./utils/game-core.js');

const engine = new core.GameEngine({
  storage: {
    get: k => wx.getStorageSync(k),
    set: (k, v) => wx.setStorageSync(k, v)
  },
  onState:    s => renderHud(s),                              // 分数/时间/生命/连击/关卡
  onMoleShow: (i, mole) => showMole(i, mole),
  onMoleHide: (i, mole, reason) => hideMole(i, mole, reason), // hit | timeout | bomb
  onHit:      r => { sfx.play(r.type); showFloat(r.holeIndex, r.points); },
  onEnd:      summary => goResult(summary)
});

engine.start('normal');   // easy | normal | hard
engine.whack(4);          // 敲第 5 个洞；洞里有地鼠才计分，否则只断连击
engine.pause();           // 切后台
engine.resume();
engine.destroy();         // 离开页面
```

`whack()` 的返回值就是本次命中的结果，敲空洞返回 `null`：

```js
{ type: 'bomb', points: -20, combo: 0, level: 2, score: 80, lives: 2, holeIndex: 4 }
```

### 播放声音

```js
const bgm = require('./utils/bgm.js');
bgm.init();                    // App.onLaunch 调一次
bgm.unlock();                  // 任意用户交互里调，解除自动播放限制
bgm.setVolume(0.6);            // 0~1
bgm.toggleMute();              // 静音（音量置 0，播放不中断）

const sfx = require('./utils/sfx.js');
sfx.init();
sfx.play('gold');              // normal | gold | bomb
```

---

## 九、已知限制

- **AppID 未替换**：`project.config.json` 里是 `touristappid`，真机预览和上传前必须换成自己的。
- **音频是占位素材**：四个 WAV 由脚本合成（16kHz 单声道），音质一般，正式发布建议换成真实音源。
- **网页版仍是旧视觉**：网页版主要用于「不装开发者工具时验证玩法」，它的地鼠造型和配色停留在早期版本，与小程序端不一致；两端玩法逻辑则完全一致。
- **锤子光标只在桌面端生效**：移动端没有鼠标指针。部分环境不支持 SVG data URI 光标，会自动回落成系统手型，不影响点击。
- **音量滑杆的拖动依赖坐标测量**：`boundingClientRect` 拿不到轨道位置时会失效，因此两端都另外提供了 `−` / `+` 步进按钮兜底。
- **分数下限为 0**：分数不够扣时停在 0，HUD 不会出现负数。
- **舞台比例固定 9:16**：不做响应式重排，长屏机型上下是渐变留白而非拉伸。
- **击中音效没有独立音量**：只有开关是独立的，音量跟随总音量滑杆。

---

## 十、注意事项

- **隐私**：本项目不含任何个人信息、密钥或第三方服务凭据，也不发起任何网络请求，全部离线运行；分数与音量设置只存在本机。
- **素材授权**：三张背景图由 AI 生成，占位音频由脚本合成。如果要商用或公开发布，请自行确认背景图的授权情况，或替换为自有素材。
- **许可证**：代码以 MIT 协议开源，见 [LICENSE](LICENSE)。素材（三张 AI 背景图）不在协议覆盖范围内。
- **AppID**：建议保持 `touristappid`，或使用自己的 AppID，不要把带真实 AppID 的配置提交到公开仓库。
- **不要只信开发者工具**：`cursor`、自定义组件、`width: 100%` 等在小程序里的行为与浏览器有差异，改完样式建议真机看一眼。

---

## 十一、实现要点（踩坑记录）

这些都是实际调试中踩出来、修改时容易回退的地方：

1. **地鼠结构不使用 `<template>`**：模板在部分渲染环境下会被整体丢弃，`wx:if` 为真、数据也对，但节点是空的，表现为「洞里什么都没有、点了没反应」。
2. **冒头动画不加 `animation-fill-mode: both`**：一旦运行环境冻结动画时间轴，`both` 会把元素钉在起始帧（正好在裁剪层之外），地鼠永久不可见。
3. **`<button>` 不要写 `width: 100%`**：在小程序里百分比宽度会解析成内容宽并整体左偏。需要撑满时用「固定高度容器 + 子元素 `position: absolute; left: 0; right: 0; width: auto`」。
4. **头顶配件宽度要按椭圆算**：帽子、眼罩、头巾都是矩形色块，宽度给大了会戳出圆形头部轮廓，可用宽度约为 `√(1 − ((y−50)/50)²)`。
5. **特效层必须 `pointer-events: none`**：挥锤动画有 300ms，否则会盖住洞口吃掉连续点击。
6. **原生 `<slider>` 在弹层里不渲染**：音量滑杆改为自绘轨道 + 可拖动圆钮，拖动靠 `createSelectorQuery` 量位置。
7. **iOS 静音键**：`InnerAudioContext` 默认遵守系统静音，需 `obeyMuteSwitch = false`，否则静音键打开时完全没声。
8. **自动播放判断要用 `onPlay` 回调**：有些环境 `play()` 既不报错也不出声，只看错误标志会以为一切正常，永远不再重试。
9. **`ignoreUploadUnusedFiles` 会误伤音频**：JS 里用字符串路径引用的本地音频可能被判成「无依赖文件」而过滤掉，需在 `project.config.json` 里关掉。

---

## 十二、许可证

代码采用 [MIT License](LICENSE) 开源，可自由使用、修改、分发，包括商业用途。

```
Copyright (c) 2026 kuaijiu1
```

需要注意：MIT 只覆盖**代码**（HTML / CSS / JS / WXML / WXSS）。`assets/` 里的三张背景图由 AI 生成，授权情况取决于生成平台的服务条款，若要商用请自行确认或替换为自有素材；占位音频由仓库内的 `tools/` 脚本合成，可随代码一同使用。

---

## 十三、致谢

地鼠造型参考了多张 AI 生成的概念图，最终用纯 CSS 重新实现；背景图由 AI 生成后压缩处理。
