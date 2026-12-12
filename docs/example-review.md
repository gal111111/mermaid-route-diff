## Mermaid route review

**New bypass. The proposed route can skip a previously required step.**

Start ` order ` · Required step ` review ` · Destination ` ship `

- **Before** Every route passes through the selected step. ` Order placed (order) → Review (review) → Pack (pack) → Ship (ship) `
- **After** A route skips the selected step. ` Order placed (order) → Express (fast) → Pack (pack) → Ship (ship) `

**Newly skippable steps between these endpoints (1)** ` review `

> Structural check only. Arrow labels are shown as text. Conditions and runtime behavior are not evaluated.

### Graph changes (5)

- **Added** ` Node · Express (fast) · rect `
- **Added** ` Arrow · Express (fast) → Pack (pack) `
- **Added** ` Arrow · Order placed (order) → Express (fast) `
- **Removed** ` Node · On hold (hold) · rect `
- **Removed** ` Arrow · Review (review) → On hold (hold) · Flagged `
