## Mermaid 流程审查

**新增绕行路径。修改后可以跳过原本必经的步骤。**

起点 ` order ` · 必经步骤 ` review ` · 终点 ` ship `

- **修改前** 所有路径都经过所选步骤。 ` Order placed (order) → Review (review) → Pack (pack) → Ship (ship) `
- **修改后** 存在跳过所选步骤的路径。 ` Order placed (order) → Express (fast) → Pack (pack) → Ship (ship) `

**这两个端点之间现在可以跳过的原必经步骤 (1)** ` review `

> 只检查流程图结构。箭头标签仅作展示，不判断条件是否成立或实际运行结果。

### 流程图变更 (5)

- **新增** ` 节点 · Express (fast) · rect `
- **新增** ` 箭头 · Express (fast) → Pack (pack) `
- **新增** ` 箭头 · Order placed (order) → Express (fast) `
- **删除** ` 节点 · On hold (hold) · rect `
- **删除** ` 箭头 · Review (review) → On hold (hold) · Flagged `
