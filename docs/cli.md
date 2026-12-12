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

This command saves a Chinese review and signals a regression to the caller.

```sh
node src/cli.js examples/before.mmd examples/after.mmd \
  --from order --via review --to ship --lang zh --fail-on-regression > review.md
```

This example intentionally exits **1** and still writes the report.
Diagnostics go to stderr. Run `node src/cli.js --help` for usage.

| Exit | Meaning |
| --- | --- |
| 0 | Report generated. Without the flag this includes all valid comparisons. With the flag, the chosen check found no regression. |
| 1 | With `--fail-on-regression`, a previously required step can be skipped or its route disappeared. In `--impact` mode, at least one previously reachable pair lost its path. |
| 2 | Invalid arguments, unreadable input, unsupported diagram, invalid UTF-8 or a parse failure. |

A route that already skips review does not count as a new regression. Make
sure the original diagram actually requires the selected step. If a selected
ID is absent, the report lists it. The checker uses directed connectivity only.
Arrow labels and branch conditions have no effect on reachability.

The report lists all newly skippable intermediate node IDs for the endpoint
pair, even if the selected step is still required. Only the selected step
controls the exit code. Both endpoints must be connected in each version for
the list to appear. Deleting an endpoint can fail this check.

## Compare all shared endpoints

Use `--impact` when you want to find broken routes without entering node IDs.
It checks every ordered pair of distinct IDs that exist in both diagrams.
Paths may pass through added or deleted intermediate nodes. Losing a path
from A to B counts separately from losing a path from B to A.

```sh
node src/cli.js examples/impact-before.mmd examples/impact-after.mmd --impact
```

The example redirects one arrow from Staging to Archive. Both Build and
Tests lose their paths to Staging and Production, so four pairs lose
reachability. Each gains a path to Archive, giving two newly reachable pairs.

The report counts all changed pairs and lists up to 20 shortest paths per
category. Long paths can reduce the displayed list. The exit code always
uses the full count. If fewer than two IDs are shared, the report indicates
that there are no comparable pairs and the check exits 0.
Add `--lang zh` for Chinese. Add `--fail-on-regression` to exit 1 if
any pair loses reachability, even when other pairs gain a path. A shortcut
that skips Review can leave all endpoints connected. Keep the three-ID
check for that case or when you need to catch a deleted endpoint. Run the
two checks separately.

To try the [original](../examples/impact-before.mmd) and
[proposed](../examples/impact-after.mmd) diagrams with GitHub Actions,
use this step after checkout on an Ubuntu runner.

```yaml
- name: Find newly reachable and disconnected pairs
  uses: gal111111/mermaid-route-diff@v0.4.0
  with:
    before: examples/impact-before.mmd
    after: examples/impact-after.mmd
    impact: 'true'
```

The Action writes the review to the job summary and sets the `regression`
output to `true` on any lost pair. To fail the job too, set
`fail-on-regression: 'true'`. Omit `from`, `via` and `to` in impact mode.
Both modes accept the same block numbers for multi-diagram Markdown.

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

Each file allows up to 24,000 UTF-16 code units including prose. The
selected graph can have up to 100 nodes and 200 directed arrows. A two-way
link counts twice. Nested subgraphs can group nodes visually. Connect arrows
to individual nodes and keep group IDs distinct from node IDs. Group names,
membership and layout do not affect routes. Remove click actions, image nodes,
HTML labels, configuration directives and undirected links before comparing.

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
