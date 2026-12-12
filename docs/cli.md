# Check Mermaid routes in a terminal

Use Node.js 24 and run these commands from a RouteDiff checkout. Install the
locked dependencies once. Subsequent checks read local files and run offline.
The CLI uses the same Mermaid parser, route checker and Markdown output as the
browser tool. A blank jsdom document handles text labels.

```sh
npm ci --ignore-scripts
node src/cli.js examples/before.mmd examples/after.mmd \
  --from order --via review --to ship
```

The example adds an express route that skips review. Compare the two witness
paths in the report. Use node IDs such as `review` from `review[Review]`, with
the original capitalization. Label edits do not rename IDs.

To save a Chinese review and signal a regression to a calling program, run:

```sh
node src/cli.js examples/before.mmd examples/after.mmd \
  --from order --via review --to ship --lang zh --fail-on-regression > review.md
```

This example intentionally exits **1** and still writes the report.
Diagnostics go to stderr. Run `node src/cli.js --help` for usage.

| Exit | Meaning |
| --- | --- |
| 0 | Report generated. Without the flag this includes all valid comparisons. With the flag, the selected step did not regress. |
| 1 | With `--fail-on-regression`, every route in the original diagram needed the step and the proposed diagram no longer meets that condition. A new bypass, a missing endpoint or a disconnected destination can cause this. |
| 2 | Invalid arguments, unreadable input, unsupported diagram, invalid UTF-8 or a parse failure. |

A route that already skips review does not count as a new regression. Make
sure the original diagram actually requires the selected step. If a selected
ID is absent, the report lists it. The checker uses directed connectivity only.
Arrow labels and branch conditions have no effect on reachability.

The report lists all newly skippable intermediate node IDs for the endpoint
pair, even if the selected step is still required. Only the selected step
controls the exit code. Both endpoints must be connected in each version for
the list to appear.

## Pick a diagram in a Markdown file

The order diagram moved from the second Mermaid block in
[the original document](../examples/orders-before.md) to the first block in
[the proposal](../examples/orders-after.md). Compare that pair directly.

```sh
node src/cli.js examples/orders-before.md examples/orders-after.md \
  --before-block 2 --after-block 1 --from order --via review --to ship
```

The report shows a new route around Review. Add `--fail-on-regression` to
exit with status 1. In a GitHub Actions step, use the same numbers in
the action's `with` section.

```yaml
with:
  before: examples/orders-before.md
  before-block: '2'
  after: examples/orders-after.md
  after-block: '1'
  from: order
  via: review
  to: ship
```

Count top-level fenced `mermaid` blocks in document order starting at 1.
Other code languages do not count. Choose a number independently for
each file with multiple Mermaid blocks. An ambiguous selection or a number
outside the file's range exits with status 2. Omit the option for a single
block or a plain Mermaid `flowchart` or `graph`. If a document is reorganized,
check both positions again.

Each file allows up to 24,000 UTF-16 code units including prose, 100
nodes and 200 directed arrows. A two-way link counts twice. Remove subgraphs,
click actions, image nodes, HTML labels, configuration directives and
undirected links before running the comparison.

## Local CI step

Add this step to a job that already has the RouteDiff source, Node.js 24,
and two local diagrams. Set the file paths and IDs to your project's own
baseline and proposal. No API key, posting permission or PR bot is needed.

```yaml
- name: Check the required review step
  shell: bash
  run: |
    npm ci --ignore-scripts
    status=0
    node src/cli.js diagrams/baseline.mmd diagrams/proposed.mmd \
      --from order --via review --to ship --fail-on-regression \
      > "$RUNNER_TEMP/route-review.md" || status=$?
    exit "$status"
```

The review stays in the runner's temporary directory. You can inspect that
file in a subsequent local step that runs even on failure. The CLI never
posts comments, sends diagrams to a service or modifies either input.
