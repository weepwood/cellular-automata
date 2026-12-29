# 元胞自动机工程化平台 · Cellular Automata Workbench

一个基于**元胞自动机**的工程化程序，采用插件化规则引擎架构，内置康威生命游戏及其衍生规则（兰顿蚂蚁等），并提供可视化的网格交互界面与模版库。

## 在线预览

**站点地址：** https://cellular-automata-348.netlify.app

## 功能模块

| 模块 | 说明 |
|------|------|
| **生命游戏模块** | 完整实现康威生命游戏：网格初始化、状态迭代、规则配置。存活/出生规则以 `B/S` 字符串自定义（如 `B3/S23`、`23/3` 简写）。 |
| **衍生游戏模块** | 在统一规则引擎接口上扩展支持其他元胞自动机，已内置**兰顿蚂蚁**（agent 类规则，支持广义多色转向序列如 `RL`/`RLR`/`LLRR`），以及 `Seeds` / `HighLife` / `Day & Night` 等生命游戏变体。新规则可**插件化**接入。 |
| **模版库模块** | 内置经典固定模式（静物、振荡器、飞船、发射机），一键生成到网格；支持把当前图案**保存为自定义模版**（localStorage 持久化）并复用、删除。 |
| **可视化与交互** | Canvas 网格渲染（支持多色规则、网格线开关），暂停/继续、单步、调速（1–60 步/秒）、清空、随机、**鼠标点击/拖拽绘制单元格**。 |

## 运行方式

无需构建步骤，纯前端（HTML + 原生 JS）。

**方式一：直接打开**
双击 `index.html` 即可在浏览器运行（使用全局 `CA` 命名空间，无 ES Module / CORS 限制）。

**方式二：本地静态服务器（推荐，自定义模版持久化更可靠）**
```bash
cd cellular-automata
python -m http.server 8080      # 然后访问 http://localhost:8080
# 或
npx serve .
```

**运行引擎自检测试（Node，无需浏览器）**
```bash
node tools/selftest.js
node tools/dom_smoke.js
```
> 自测覆盖：邻居计数、生命游戏周期/静止特性、高斯帕枪发射滑翔机、兰顿蚂蚁运行、B/S 规则解析、全部规则实例化、模版库完整性。

## 目录结构

```
cellular-automata/
├── index.html              # 界面与脚本入口（按依赖顺序加载）
├── styles/main.css         # 暗色主题样式
├── src/
│   ├── core/               # 核心引擎（与具体规则无关）
│   │   ├── Grid.js         # 网格数据结构（Uint8Array、邻居计数、随机化）
│   │   ├── RuleEngine.js   # 规则引擎抽象基类 + 元数据/配置契约
│   │   └── Automaton.js    # 自动机控制器（网格+规则+状态 粘合层）
│   ├── rules/              # 规则实现（均为插件）
│   │   ├── registry.js     # 规则注册表（插件入口）
│   │   ├── LifeGameRule.js # 康威生命游戏（可配置 B/S）
│   │   ├── LangtonsAntRule.js  # 兰顿蚂蚁（agent 类，多色转向）
│   │   └── LifeLikeVariants.js # Seeds / HighLife / Day & Night
│   ├── templates/          # 模版库
│   │   ├── library.js      # 内置经典图案（含高斯帕枪精确坐标）
│   │   └── TemplateManager.js  # 自定义模版持久化（localStorage）
│   └── ui/                 # 视图层
│       ├── Renderer.js     # Canvas 渲染 + 鼠标坐标换算
│       └── App.js          # 主控制器（交互、动态配置面板）
└── tools/                  # 引擎、图案和浏览器测试，静态预览打包
```

## 架构与可扩展性

整个系统依赖一条清晰的主线：**`Automaton` 只通过 `RuleEngine` 的公共接口（`step` / `meta` / `createState`）与规则交互**，UI 只依赖 `Automaton` / `Renderer` / `RuleRegistry` / `Templates`，不直接感知任何具体规则。

### 新增一种规则（插件化）

1. 新建 `src/rules/MyRule.js`，继承 `CA.RuleEngine`：
   ```js
   class MyRule extends CA.RuleEngine {
     static get id() { return 'my-rule'; }
     static get meta() {
       return {
         id: 'my-rule',
         name: '我的规则',
         description: '一句话描述',
         states: 2,                 // 支持的状态数（多色规则可随配置变化）
         configSchema: [            // 驱动 UI 自动生成配置面板
           { key: 'param', label: '参数', type: 'text', default: '...', help: '...' },
         ],
       };
     }
     createState(w, h) { return {}; }      // 规则私有状态（如 agent 位置）
     step(grid, state, opts) { /* 推进一代，直接修改 grid */ }
   }
   CA.RuleRegistry.register(MyRule);        // 自我注册，被系统发现
   ```
2. 在 `index.html` 的脚本列表中引入该文件即可——**无需改动任何 UI 代码**。

> `step(grid, state, opts)` 同时支持两类模型：
> - **基于邻域**（生命游戏）：读 `grid.get` / `grid.countLiveNeighbors` 算下一代；
> - **基于 agent**（兰顿蚂蚁）：在 `state` 中维护私有状态（位置/朝向）后原地修改网格。

### 新增一个内置模版

在 `src/templates/library.js` 的 `Templates` 数组追加一项即可（支持字符画 `fromAscii` 或精确坐标 `fromCoords`）：
```js
{ id: 'my-pattern', name: '我的图案', category: '自定义分类', cells: CA.templateFromAscii('OO\nOO') }
```

## 交互说明

- **规则下拉框**：切换生命游戏 / 兰顿蚂蚁 / 各变体；切换后右侧自动出现对应配置项（如 B/S 规则、转向序列、边界环绕）。
- **模版库**：选取内置或自定义模版 → 「生成到网格」放置到中心；「保存当前」把当前图案存为自定义模版；「删除选中」仅对自定义模版生效。
- **运行控制**：继续/暂停、单步、重置（清空并重置规则状态）、清空、随机；速度滑块实时调速。
- **绘制**：在网格上点击切换单元格，按住拖拽可连续绘制（首次点击决定本次是“画”还是“擦”）。
- **网格设置**：列数和行数由窗口与单元格大小决定，支持显示或隐藏网格线。

## 已验证

- 生命游戏：闪烁器周期 2、方块静止、轻型飞船每 4 代向右移动 2 格。高斯帕枪在非环绕、留足边距的棋盘上从 36 格开始，每 30 代枪体复原，第 30 至 34 代检出首个滑翔机的对角平移。
- 兰顿蚂蚁：在空白网格上运行后形成对称生长轨迹，支持广义多色转向。
- 全部 5 条规则可正常实例化与迭代；B/S 规则解析（含 `23/3` 简写）正确。

## 交互增强

支持触屏与鼠标连续绘制、随机填充密度、空格运行/暂停与右方向键步进。规则切换时归一化颜色状态；窗口尺寸不变时不重置代数。后台恢复限制补算时间。

## 浏览器回归与预览

运行时零依赖。浏览器回归单独使用 Playwright Core，CI 在推送及 PR 时测试打包后的静态站点。

```sh
npm install --no-save --package-lock=false --ignore-scripts playwright-core@1.55.0
node node_modules/playwright-core/cli.js install chromium
node tools/build.js
node tools/browser.js dist
```

请在干净的提交上运行打包命令。默认输出到空的 `dist/`，也可指定新的目录，如 `node tools/build.js dist/preview-2`。预览包含 `version.json` 和 HTML 的 `build-commit` 元数据，可与目标 Git 提交核对。构建不会发布。手动上传时只选本次输出的目录。
