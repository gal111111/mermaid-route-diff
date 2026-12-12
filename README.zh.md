# RouteDiff · Mermaid 流程图对比

**只加一条箭头，订单就能跳过审核和打包吗？** 粘贴两份 Mermaid 流程图或 Markdown 文档，选好起点和终点，RouteDiff 会列出所有新出现的可绕过步骤。点选其中一项，就能看到绕过它的最短路径。

[**在线试用**](https://gal111111.github.io/mermaid-route-diff/#order-zh) · [下载离线版](https://github.com/gal111111/mermaid-route-diff/releases/latest/download/RouteDiff.html) · [GitHub Action 配置](README.md#check-diagrams-in-github-actions) · [English](README.md)

[![绕过审核的加急订单路径](docs/route-check-zh.png)](https://gal111111.github.io/mermaid-route-diff/#order-zh)

## 三十秒试用

1. [打开加急订单](https://gal111111.github.io/mermaid-route-diff/#order-zh)。紫色高亮显示「下单 → 加急 → 打包 → 发货」。点击「试试修复」，加急订单也会经过审核。
2. [只新增一条直连](https://gal111111.github.io/mermaid-route-diff/#shortcut-zh)。从下单直接到发货，原本必经的「审核」和「打包」都可以跳过。逐项点击查看路径。若起终点在任一版本不连通，程序会单独显示路径状态。
3. 粘贴自己的两份流程图，或打开各含一个顶层 `mermaid` 代码块的 Markdown 文件。按 Ctrl / ⌘ + Enter 对比，复制报告或导出 SVG。[查看完整界面](docs/preview-zh.png)

「复制示例链接」只分享内置示例和语言，打开后使用默认选项。编辑任一输入框后，分享按钮就会停用。ZIP 含两份流程图源码、报告和当前 SVG，自动排除 Markdown 代码块外的正文。请先检查图内的文字和注释再分享。

浏览器版本无需账号或 API 密钥，下载单个 HTML 后可以断网运行。网页不上传输入，刷新后编辑内容会清空。方向与节点信息也可在「全部连线」中以文字阅读。

## 命令行与集成

使用 Node.js 24，在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts
node src/cli.js examples/before.mmd examples/after.mmd --from order --via review --to ship --lang zh
```

加上 `--fail-on-regression`，如果所选的原必经步骤可以被绕过、起终点消失或原路径断开，命令会返回 1。输入或解析错误返回 2。报告也会列出其他可绕过的原必经步骤，它们不改变退出码。也可以用 [GitHub Action](README.md#check-diagrams-in-github-actions) 在工作流摘要中显示报告。摘要会包含节点和标签，工作流的读者能看到这些信息。

## 适用范围

- 按 ID 识别同一个节点，比较节点标签、形状及有向边的方向、名称和数量。修改节点 ID 会被识别为删除旧节点并新增节点。
- 支持单个 `graph` 或 `flowchart`，每侧最多 100 个节点、200 条有向箭头和 24,000 个 UTF-16 单元（含 Markdown 全文）。请先移除子图、配置指令、点击动作、图片、HTML 和无向边。
- 只检查图的连通性，箭头上的业务条件不会被执行。叠加视图同时展示两个版本，程序分别在各自版本中判断可达性。图中部分形状会简化，长标签会缩短。

由 [gal111111](https://github.com/gal111111) 独立开发，基于 [Mermaid](https://github.com/mermaid-js/mermaid) 官方解析器、Dagre、fflate 和 jsdom，采用 [MIT 许可](LICENSE)。如果它帮你发现了流程问题，欢迎在 GitHub 上点 Star。反馈时请提供可公开的最小虚构样例。
