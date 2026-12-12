# RouteDiff · Mermaid 流程图对比

**订单能不能绕过审核直接发货？** 粘贴两个版本的 Mermaid 流程图，工具会找出一条跳过必经步骤的最短路径，标出增删的节点与连线，并生成中英文审查报告。

[**在线试用**](https://gal111111.github.io/mermaid-route-diff/) · [下载离线版](https://github.com/gal111111/mermaid-route-diff/releases/latest/download/RouteDiff.html) · [GitHub Action 配置](README.md#check-diagrams-in-github-actions) · [English](README.md)

[![绕过审核的加急订单路径](docs/preview-zh.png)](https://gal111111.github.io/mermaid-route-diff/)

## 三十秒试用

1. 打开示例，选择右上角的「中文」。从下单到发货，原来每条路径都经过审核。新版多了「下单 → 加急 → 打包 → 发货」，紫色高亮这条路径。
2. 把必经步骤从 Review 改为 Pack。两条路径都经过打包。点击「交换」，可以反向比较。选择「仅调整行序」可看到排版变化不会产生结构差异。
3. 粘贴你自己的流程图，或选取本地文件。按 Ctrl / ⌘ + Enter 对比，复制 Markdown 报告，或导出 SVG。ZIP 包含两份源码、报告和当前 SVG，分享前请检查内容。

浏览器版本无需账号或 API 密钥，下载单个 HTML 后可以断网运行。网页不上传输入，刷新后编辑内容会清空。方向与节点信息也可在「全部连线」中以文字阅读。

## 命令行与集成

使用 Node.js 24，在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts
node src/cli.js examples/before.mmd examples/after.mmd --from order --via review --to ship --lang zh
```

加上 `--fail-on-regression`，如果原先必经的步骤可以被绕过、起终点消失或原路径断开，命令会返回 1。输入或解析错误返回 2。也可以用 [GitHub Action](README.md#check-diagrams-in-github-actions) 在工作流摘要中显示报告。摘要会包含节点和标签，工作流的读者能看到这些信息。

## 适用范围

- 按 ID 识别同一个节点，比较节点标签、形状及有向边的方向、名称和数量。修改节点 ID 会被识别为删除旧节点并新增节点。
- 支持单个 `graph` 或 `flowchart`，每侧最多 100 个节点、200 条有向箭头和 24,000 个 UTF-16 单元。请先移除 Markdown 代码围栏、子图、配置指令、点击动作、图片、HTML 和无向边。
- 只检查图的连通性，箭头上的业务条件不会被执行。叠加视图同时展示两个版本，程序分别在各自版本中判断可达性。图中部分形状会简化，长标签会缩短。

由 [gal111111](https://github.com/gal111111) 独立开发，基于 [Mermaid](https://github.com/mermaid-js/mermaid) 官方解析器、Dagre、fflate 和 jsdom，采用 [MIT 许可](LICENSE)。如果它帮你发现了流程问题，欢迎在 GitHub 上点 Star。反馈时请提供可公开的最小虚构样例。
