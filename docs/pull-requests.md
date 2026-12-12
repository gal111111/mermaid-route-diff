# Catch a skipped step in a Mermaid pull request

An order diagram lives in `docs/order.md`. A contributor adds express shipping.
Does every path to **Ship** still go through **Review**?

This workflow checks the same Markdown file at two commits and writes a
[review](example-review.md) to the Actions run summary. A new bypass fails
the job. [Try the example in your browser](https://gal111111.github.io/mermaid-route-diff/#order-en).

## 1. Establish a baseline

Start with this file on the target branch, or adapt the path and node IDs
to a diagram you already have. This workflow pins v0.2.0 for a single diagram.

For multiple diagrams, use [the block selection example](cli.md#pick-a-diagram-in-a-markdown-file)
with `gal111111/mermaid-route-diff@v0.3.0` or its commit SHA. Count top-level
Mermaid fences separately at each revision. Check the numbers again if a
pull request moves sections.

````markdown
# Order fulfillment

```mermaid
flowchart LR
  order[Order placed] --> review{Review}
  review -->|Approved| pack[Pack]
  review -->|Flagged| hold[On hold]
  pack --> ship([Ship])
```
````

## 2. Save the workflow

Add `.github/workflows/order-route.yml`. The three IDs are case-sensitive.
For `review{Review}`, use `review` as the `via` input.

```yaml
name: Order route
on: [pull_request]
permissions:
  contents: read

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803 # v6.1.0
        with:
          path: repo
          fetch-depth: 2
          persist-credentials: false
      - name: Read the diagram at both PR commits
        shell: bash
        env:
          BASE: ${{ github.event.pull_request.base.sha }}
          HEAD_SHA: ${{ github.event.pull_request.head.sha }}
        run: |
          set -euo pipefail
          git -C repo cat-file blob "$BASE:docs/order.md" > before.md
          git -C repo cat-file blob "$HEAD_SHA:docs/order.md" > after.md
      - name: Check that shipping still requires review
        uses: gal111111/mermaid-route-diff@c31f3d8b9bddfac53c8e91aec9ae59a290c490bf # v0.2.0
        with:
          before: before.md
          after: after.md
          from: order
          via: review
          to: ship
          fail-on-regression: 'true'
```

For a mergeable [pull request](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request),
GitHub checks out a test merge. A depth of two brings in both parents.
The two `git cat-file` commands read the base and head snapshots by SHA
and write plain files outside the checkout. The workflow runs no scripts
from the PR. RouteDiff installs its own dependencies on the runner.

## 3. Try a change and a fix

In a pull request, replace the `Flagged` line with these two lines.

```text
  order --> fast[Express]
  fast --> pack
```

Open the workflow run summary. **New bypass** shows the path
**Order placed → Express → Pack → Ship**. Change `fast --> pack` to
`fast --> review` and push again. Both branches now require review.

| Proposed change | Expected job result |
| --- | --- |
| Express goes directly to Pack | Fails with a new bypass |
| Express goes through Review | Passes |
| Remove Ship or disconnect it | Fails because the required route broke |
| Rename or delete the file | Fails while reading the snapshots |

## Adapt the check

- For a trial run, set `fail-on-regression` to `'false'`. The report still
  lists bypasses. Missing files and invalid diagrams still fail the job.
- Only the selected step controls regression failures. A bypass already
  present in the base does not fail this check. Change the base diagram
  first if it already allows a route around Review.
- A base branch that advanced independently can contribute differences.
  Update your PR branch before reviewing if you want to isolate your edits.
- RouteDiff follows arrows regardless of their labels. Check business rules
  separately. People with access to the run can read diagram labels and IDs
  in the summary. For private local review, use the [CLI](cli.md).
