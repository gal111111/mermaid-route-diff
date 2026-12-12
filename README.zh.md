# RouteDiff · Mermaid 流程图对比

**加急订单能绕过审核直接发货吗？** 对比两版 Mermaid 流程图，RouteDiff 会列出原本必经、现在可以跳过的步骤，并画出绕过每一步的最短路径。

[**找出中断的路线**](https://gal111111.github.io/mermaid-route-diff/#impact-zh) · [打开订单示例](https://gal111111.github.io/mermaid-route-diff/#order-zh) · [下载单文件离线版](https://github.com/gal111111/mermaid-route-diff/releases/latest/download/RouteDiff.html) · [接入 GitHub Actions](docs/pull-requests.md) · [English](README.md)

[![加急订单绕过审核，修正后重新经过审核。再新增一条直连，审核和打包都能被跳过。点击打开交互示例。](docs/demo-zh.gif)](https://gal111111.github.io/mermaid-route-diff/#order-zh)

[14 秒演示视频](https://gal111111.github.io/mermaid-route-diff/zh/demo.mp4) · [静态图](docs/route-check-zh.png) · [完整界面](docs/preview-zh.png) · [图文教程](https://gal111111.github.io/mermaid-route-diff/zh/) · [中文报告](docs/example-review.zh.md)

## 哪一行改变了审核流程？

原流程规定，每个发货的订单都要经过审核。加上「加急」分支后，图里仍有「审核」这个节点，但多出一条路径，沿着「下单 → 加急 → 打包 → 发货」就能绕过去。

要保留加急选项，只需把加急分支的下一站改成审核。

```diff
  order --> fast[加急]
- fast --> pack
+ fast --> review
```

[打开订单示例](https://gal111111.github.io/mermaid-route-diff/#order-zh)，点击「试试修复」。再看两条路线，现在无论走哪一条都要经过审核。

| 点击试用 | 可以验证什么 |
| --- | --- |
| [加急发货](https://gal111111.github.io/mermaid-route-diff/#order-zh) | 加急订单可以跳过审核，但仍然必须打包。 |
| [修复后](https://gal111111.github.io/mermaid-route-diff/#fixed-zh) | 加急选项保留，两条分支重新汇合到审核。 |
| [只加一条箭头](https://gal111111.github.io/mermaid-route-diff/#shortcut-zh) | 下单直接连到发货，审核和打包都可以跳过。点击两项分别查看。 |
| [文档里有多张图](https://gal111111.github.io/mermaid-route-diff/#markdown-zh) | 订单履约从第 2 张图移到了第 1 张。只比较订单流程，排除退货流程。 |
| [代码发布](https://gal111111.github.io/mermaid-route-diff/#release-zh) | 移除直达部署的路径后，自动化测试重新成为必经步骤。 |
| [退款补件](https://gal111111.github.io/mermaid-route-diff/#refund-zh) | 「原路退款」仍在图里，但从起点已经走不到那里。 |
| [只改排版](https://gal111111.github.io/mermaid-route-diff/#reorder-zh) | 调整行序和布局方向，节点和连线的变更数仍为零。 |

## 改了一条箭头，影响六对起终点

[打开发布流程示例](https://gal111111.github.io/mermaid-route-diff/#impact-zh) · [查看实际生成的报告](docs/impact.zh.md)

```diff
- test --> stage
+ test --> archive
```

从「构建」和「测试」出发，都到不了「预发布」和「生产环境」了，却都能到达「归档」。**全图可达性**检查 6 个共有节点之间的 30 对起终点，发现 4 对断开、2 对新接通。选中任意一对，即可在有路可走的版本中查看最短路线。点 **JSON** 下载全部变化。

[![全图可达性模式显示四对起终点断开、两对新接通，并高亮从构建到归档的新路线。](docs/impact-zh.png)](https://gal111111.github.io/mermaid-route-diff/#impact-zh)

如果要查有没有捷径绕过审核，请同时检查「必经步骤」。新增捷径可能保留原有可达性。全图模式只比较两版共有的节点 ID，已删除的端点不计入统计。

## 比较自己的文档

1. 在两侧粘贴流程图，或分别打开本地文件。Markdown 文档有多张图时，按章节标题和行号分别选择要对比的顶层 Mermaid 代码块。同一个节点在两版中应使用相同 ID。
2. 点击「对比流程图」或按 Ctrl/⌘ + Enter，选择起点、必经步骤和终点。「叠加对比」展示所有变动，「修改前」和「修改后」各自展示实际存在的路线。
3. 点击任一新增可跳过的步骤，或打开「全部连线」阅读文字说明。可复制 Markdown 审查报告，下载当前 SVG，也可用 ZIP 保存两份图表源码、SVG 和报告。

网页在本地处理输入，无需登录或 API 密钥。下载单个 HTML 文件后即可断网使用。「复制示例链接」只分享内置示例和语言，编辑任一输入框后就会停用。ZIP 只收录选中两张图的源码（含注释）、SVG 和报告，转发前请检查内容。

## 让 GitHub 在评审时检查流程图

[多图文档示例](docs/cli.md#pick-a-diagram-in-a-markdown-file)里，订单流程在[旧版](examples/orders-before.md)排第 2，在[新版](examples/orders-after.md)排第 1。可在 `with` 下设置 `before-block: 2` 和 `after-block: 1`，或给命令行添加 `--before-block 2 --after-block 1`。文档有多张图却未指定序号时，检查会停止并提示选图。

[完整工作流](docs/pull-requests.md)会读取同一份 Markdown 文档在 PR 基准提交和提议提交中的内容。若工作目录里已有两个文件，可在 Ubuntu 工作流的检出步骤后加入以下配置。

```yaml
- name: 检查发货前是否仍需审核
  uses: gal111111/mermaid-route-diff@v0.4.0
  with:
    before: examples/before.mmd
    after: examples/after.mmd
    from: order
    via: review
    to: ship
    lang: zh
    fail-on-regression: 'true'
```

示例会刻意触发失败。实际使用时，请换成自己的文件路径和节点 ID。删去 `fail-on-regression` 即可先试用报告模式。Action 安装 Node.js 24 和锁定版本的依赖，写入任务摘要并输出 `regression`。能查看运行记录的人也能看到图中的标签与 ID。

只有**所选步骤**原本必经、现在能够绕过，或原本经过它的必经路线断开时，才会触发回归。原有的绕行路线不会触发。其他可跳过的步骤会出现在报告中。

## 在本机运行

安装 Git 和 Node.js 24 后，复制以下命令。

```sh
git clone https://github.com/gal111111/mermaid-route-diff.git
cd mermaid-route-diff
npm ci --ignore-scripts
node src/cli.js examples/before.mmd examples/after.mmd --from order --via review --to ship --lang zh
```

预期看到「新增绕行路径」。将 `examples/after.mmd` 换成 `examples/fixed.mmd`，即可验证修复。加上 `--fail-on-regression` 后，所选步骤发生回归时返回 1。输入、参数或解析错误返回 2。[命令行说明](docs/cli.md) · [参与开发](CONTRIBUTING.md)

检查全图时，省去三个节点参数，使用 [`--impact`](docs/cli.md#compare-all-shared-endpoints)。

```sh
node src/cli.js examples/impact-before.mmd examples/impact-after.mmd --impact --lang zh
```

在 GitHub Actions 中，用 `impact: 'true'` 替换三个节点参数。设置 `fail-on-regression: 'true'` 后，只要有一对共有节点失去连通，检查就会失败。Markdown 报告保留完整计数，每类最多展示 20 项。

## 如何判断，哪些情况要人工确认？

- 按节点 ID 匹配，比较标签、形状、有向边和重复边。改 ID 会显示为删除旧节点再新增一个节点。忽略布局、样式、线宽和声明顺序。
- 分别在两个版本里暂时移除所选步骤，用广度优先搜索寻找最短绕行路径。如果找不到，再检查原图能否到达终点。两个版本的起终点都连通时，还会检查所有原必经步骤，包括新图中已删除的节点。
- 每侧选择一个 `flowchart` 或 `graph`，每张图最多 100 个节点、200 条有向箭头。每份输入含 Markdown 全文最多 24,000 个 UTF-16 单元。可用 `-->`、`-.->`、`==>`、`<-->` 等箭头，双向箭头计两条。支持嵌套子图，按扁平结构比较。请为分组单独取 ID，箭头连接具体节点。请先移除配置指令、点击动作、图片、HTML 和无向边。

**流程图可达不代表业务上允许。** 箭头上的条件只作为文字显示，实际行为要对照系统代码和业务规则。预览会简化部分形状并缩短长标签。

本项目由 [gal111111](https://github.com/gal111111) 独立开发，使用 [Mermaid](https://github.com/mermaid-js/mermaid) 12.4.1 官方解析器、[Dagre](https://github.com/dagrejs/dagre)、[fflate](https://github.com/101arrowz/fflate) 和 [jsdom](https://github.com/jsdom/jsdom)，采用 [MIT 许可](LICENSE)。离线版的「开源许可」中可查看依赖声明。

[下载双语视频、动图与项目介绍](https://github.com/gal111111/mermaid-route-diff/releases/latest/download/RouteDiff-press-kit.zip)

如发现漏报，欢迎用虚构的最小流程图[反馈问题](https://github.com/gal111111/mermaid-route-diff/issues/new/choose)，或[参与 Mermaid 社区讨论](https://github.com/orgs/mermaid-js/discussions/9196)。如果它帮你发现了流程问题，欢迎在 GitHub 上点 Star。
