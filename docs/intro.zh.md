# 加急订单能绕过审核吗？

同事在 Mermaid 流程图里加了一条加急通道。「审核」这个节点还在，订单就一定会经过它吗？

[打开示例，自己走一遍](https://gal111111.github.io/mermaid-route-diff/#order-zh)

## 沿着新路线走一次

原先每张订单都要先审核，再打包、发货。现在流程图里多了两行。

```text
order --> fast[加急]
fast --> pack
```

从下单出发，沿着 **下单 → 加急 → 打包 → 发货** 走到底，全程都没有经过审核。再把必经步骤换成「打包」，你会发现这一步仍然省不掉。

[RouteDiff](https://github.com/gal111111/mermaid-route-diff) 用来对比两版 Mermaid 流程图。它列出原本必经、现在可以跳过的步骤，点击其中一项，就能看到一条绕过它的最短路径。图表在浏览器本地处理，[下载单个 HTML 文件](https://github.com/gal111111/mermaid-route-diff/releases/latest/download/RouteDiff.html)后可以断网使用。

## 只改一行，保留加急选项

在[交互示例](https://gal111111.github.io/mermaid-route-diff/#order-zh)中点击「试试修复」。加急分支的下一站从打包变成了审核。

```diff
- fast --> pack
+ fast --> review
```

再做一个小实验。先确认流程可以走到发货，然后用手遮住「审核」节点。现在普通订单和加急订单都走不到终点了。RouteDiff 判断一个步骤是否必经，用的就是这个思路。

## 再试三个文档评审问题

| 问题 | 点击验证 |
| --- | --- |
| 新增一条箭头，能同时跳过哪两步？ | [从下单直接发货](https://gal111111.github.io/mermaid-route-diff/#shortcut-zh) |
| 退款节点还在，为什么钱退不回去？ | [检查退款补件流程](https://gal111111.github.io/mermaid-route-diff/#refund-zh) |
| 代码改了很多行，流程可能完全没变吗？ | [只调整行序和排版](https://gal111111.github.io/mermaid-route-diff/#reorder-zh) |

## 不指定节点，先查整张图

[打开发布流程](https://gal111111.github.io/mermaid-route-diff/#impact-zh)。把测试后的箭头从预发布改到归档，4 对起终点断开，另有 2 对新接通。打开「全图可达性」，逐一查看原来的路线和新增的路线。系统只比较两个版本共有的起终点，可下载完整 JSON 或复制附有示例路线的 Markdown 报告。

## 把检查用在自己的项目里

分别打开同一份 Markdown 文档修改前后的版本。文档有多张图时，按章节和行号[分别选出两个版本要比较的图](https://gal111111.github.io/mermaid-route-diff/#markdown-zh)，也可以直接粘贴流程图。保持节点 ID 一致，选好起点、必经步骤和终点，就能复制一份[中文审查报告](https://github.com/gal111111/mermaid-route-diff/blob/main/docs/example-review.zh.md)。

团队经常改流程图，可以把[这个 GitHub Actions 工作流](https://github.com/gal111111/mermaid-route-diff/blob/main/docs/pull-requests.md)加进项目。每次提交 PR 时，它会读出两次提交中的同一份文档。先用报告模式观察，团队确认规则后，再让所选步骤的回归触发检查失败。

**记得对照实际系统。** 图里能走通，说明读者能沿着箭头走到终点。线上是否允许这样做，还要看代码和业务规则。箭头上的「通过」只是标签。

[打开 RouteDiff](https://gal111111.github.io/mermaid-route-diff/#order-zh) · [查看源代码](https://github.com/gal111111/mermaid-route-diff) · [参与社区讨论](https://github.com/orgs/mermaid-js/discussions/9196)
