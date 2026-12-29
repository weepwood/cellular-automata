# 元胞自动机实验台 · Cellular Automata Workbench

用原生 JavaScript 和 Canvas 观察经典图案，编辑生命类规则，或运行多色兰顿蚂蚁。当前开发版本为 v0.3。浏览器运行时无需依赖或构建。

## 启动

双击 `index.html` 即可使用。需要长期保留自定义图案时，建议在仓库目录启动静态服务器并固定使用同一地址。

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

打开 [本地实验台](http://127.0.0.1:8080/)。[在线预览](https://cellular-automata-348.netlify.app/) 由站点独立发布，可能落后于本分支。浏览器存储按来源隔离，切换域名、端口或打开方式时不会自动同步。

## 从一个实验开始

1. 选择「观察滑翔机」，点击「暂停」，再用「单步」观察。每 4 代，滑翔机向右下移动一格。也可以选择「从空白开始」，点按和拖动绘制或擦除。
2. 「设置」可以展开或收起规则和图案库。手机上打开底部面板，点击「完成」、背景或按 Esc 关闭。在画布上按空格切换运行状态，按 → 单步。按钮和输入框保留原有键盘操作。
3. 修改 B/S 或转向序列后，选择「应用规则」或按回车。编辑中的半条规则不会改变棋盘。边界环绕独立生效，保留蚂蚁的位置、朝向和代数。减少颜色数时，若格值会改变，先提示影响范围。确认后可在下一次编辑、切换或演化前撤销。
4. 「清空」只擦去格值，「重置」还会将代数归零并重建规则状态。两者都会暂停。随机填充密度为 0–100%，运行速度为 1–60 步/秒。

### 棋盘与视图

- 初始逻辑棋盘为 80 × 50，宽度不超过 820 像素的竖屏首次打开为 50 × 80。缩放、转屏、面板开合和调整窗口只改变视图。
- 放大后选择「平移」拖动画面，也可用 Shift 加拖动或鼠标中键拖动。「适应窗口」恢复完整视图。单格不足 3 像素时自动隐去网格线。
- 图案在棋盘中心叠加，放置后暂停并显示完整棋盘。超出逻辑边界时需确认扩展，取消会保留原状。扩展保留现有细胞、代数和蚂蚁状态，上限为 1,048,576 格。

### 规则与图案

| 规则 | 默认配置 |
|---|---|
| 生命游戏 | `B3/S23`，也可输入 `23/3` |
| Seeds | `B2/S` |
| HighLife | `B36/S23` |
| Day & Night | `B3678/S34678` |
| 兰顿蚂蚁 | `RL`，可用 `LLRR` 等序列，支持 R 右转、L 左转、U 掉头、N 直行，长度 1–256 |

内置 5 个静物、4 个振荡器、2 艘飞船和 1 座滑翔机枪。轻型飞船每 4 代向右平移 2 格。高斯帕枪从 36 格开始，在非环绕且留足边距的棋盘上每 30 代枪体复原。长时间观察时注意环绕边界可能使发射的滑翔机返回。

「保存图案」只记录相对坐标和格值等图案信息。恢复多色图案前先选择兼容的颜色数。图案不包含完整实验进度、规则参数、代数或蚂蚁位置与朝向。

- 自定义图案通过 localStorage 保存。旧键 `ca_templates_v1` 保持只读，未出现新版键时从旧键加载，二元坐标按格值 1 处理。保存或删除成功后使用 `ca_templates_v2`。
- 碰到存储异常、损坏记录或其他标签页已修改数据时，查看图案库的警告。空间不足时可清理空间后重试。未保存的数据在关闭页面前请先点「导出图案备份」。JSON 文件可用于保留或人工恢复有效图案，当前版本尚无导入界面。

## 模块

| 目录 | 职责 |
|---|---|
| `src/core` | Grid 管理扁平网格，Automaton 管理推进与规则状态，RuleEngine 定义插件契约。 |
| `src/rules` | 注册表、生命类规则和兰顿蚂蚁。 |
| `src/templates` | 内置图案，以及自定义图案读取、校验与持久化。 |
| `src/ui` | Renderer 负责坐标变换，Controls 负责规则与图案表单，App 调度交互和播放。 |
| `tools` | 图案行为、引擎、存储与浏览器回归，静态预览构建。 |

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

## 回归测试

使用 Node.js 22 或更新版本。在项目根目录执行以下命令，无需安装应用依赖。

```sh
node tools/selftest.js
node --test tools/regression.test.js
node tools/dom_smoke.js
```

自检逐格验证 12 个图案，包括高斯帕枪在第 30、60、90、120 代的枪体复原，以及第 30 到 34 代发射图案的平移。专项测试覆盖邻域规则、状态转换、缩放和存储。DOM 测试使用模拟环境。

### 浏览器与预览

浏览器验收使用单独的 Playwright Core。若已提供相同依赖和浏览器，可直接运行后续测试。CI 在推送和 PR 时运行以下流程，并检查打包后的站点。

```sh
npm install --no-save --package-lock=false --ignore-scripts playwright-core@1.55.0
node node_modules/playwright-core/cli.js install chromium firefox webkit
node tools/build.js
node tools/browser.js dist
BROWSER=firefox node tools/browser.js dist
BROWSER=webkit node tools/browser.js dist
```

省略 `dist` 时测试当前源码。浏览器测试使用隔离的临时配置和本地随机端口，覆盖本地文件与 HTTP、键鼠触控、颜色转换、存储异常和 6 种窗口尺寸。

从干净的提交打包。默认输出到空目录 `dist/`，也可指定新目录，例如 `node tools/build.js dist/preview-2`。预览的 `version.json` 和 HTML 的 `build-commit` 记录目标提交。只发布本次输出目录，发布后应重新核对提交号和静态资源。构建及回归测试本身不会发布站点。
