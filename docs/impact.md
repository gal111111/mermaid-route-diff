## Mermaid route impact

Only distinct endpoints shared by both versions are compared. Each entry shows one shortest path.

### No longer reachable (4)

- ` build ` → ` live ` · Before ` Build (build) → Tests (test) → Staging (stage) → Production (live) `
- ` build ` → ` stage ` · Before ` Build (build) → Tests (test) → Staging (stage) `
- ` test ` → ` live ` · Before ` Tests (test) → Staging (stage) → Production (live) `
- ` test ` → ` stage ` · Before ` Tests (test) → Staging (stage) `

### Newly reachable (2)

- ` build ` → ` archive ` · After ` Build (build) → Tests (test) → Archive (archive) `
- ` test ` → ` archive ` · After ` Tests (test) → Archive (archive) `

> Structural check only. Arrow labels are shown as text. Conditions and runtime behavior are not evaluated.
