## Mermaid 全图可达性

仅比较两个版本共有的不同起终点。每项展示一条最短路线。

### 不再可达 (4)

- ` build ` → ` live ` · 修改前 ` Build (build) → Tests (test) → Staging (stage) → Production (live) `
- ` build ` → ` stage ` · 修改前 ` Build (build) → Tests (test) → Staging (stage) `
- ` test ` → ` live ` · 修改前 ` Tests (test) → Staging (stage) → Production (live) `
- ` test ` → ` stage ` · 修改前 ` Tests (test) → Staging (stage) `

### 新增可达 (2)

- ` build ` → ` archive ` · 修改后 ` Build (build) → Tests (test) → Archive (archive) `
- ` test ` → ` archive ` · 修改后 ` Tests (test) → Archive (archive) `

> 只检查流程图结构。箭头标签仅作展示，不判断条件是否成立或实际运行结果。
