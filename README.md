# RouteDiff for Mermaid

**Can an express order reach shipping without review?** RouteDiff compares two Mermaid flowcharts, lists the steps a new route can skip, and draws a shortest path around each one.

[**Find broken routes**](https://gal111111.github.io/mermaid-route-diff/#impact-en) · [Try the order example](https://gal111111.github.io/mermaid-route-diff/#order-en) · [Download one offline HTML file](https://github.com/gal111111/mermaid-route-diff/releases/latest/download/RouteDiff.html) · [Check a pull request](docs/pull-requests.md) · [简体中文](README.zh.md)

[![RouteDiff compares the express lane, redirects it through Review, then finds a shortcut around both Review and Pack. Click to try the example.](docs/demo.gif)](https://gal111111.github.io/mermaid-route-diff/#order-en)

[14-second video](https://gal111111.github.io/mermaid-route-diff/guide/demo.mp4) · [Still image](docs/route-check.png) · [Full interface](docs/preview.png) · [Walkthrough](https://gal111111.github.io/mermaid-route-diff/guide/) · [Example report](docs/example-review.md)

## Find the missing review

In the original diagram, every order that reaches **Ship** goes through **Review**. Both nodes are still present after the edit. The difference is one destination.

```diff
  order --> fast[Express]
- fast --> pack
+ fast --> review
```

[Open the order example](https://gal111111.github.io/mermaid-route-diff/#order-en) and click **Try a fix** to apply this change. The express lane stays, and both routes now require review.

| Try an example | What to check |
| --- | --- |
| [Express shipping](https://gal111111.github.io/mermaid-route-diff/#order-en) | Follow Order placed → Express → Pack → Ship. It skips Review. |
| [Corrected express lane](https://gal111111.github.io/mermaid-route-diff/#fixed-en) | Every route to Ship visits Review again. |
| [One new arrow](https://gal111111.github.io/mermaid-route-diff/#shortcut-en) | A direct link skips **both** Review and Pack. Select either step to trace the bypass. |
| [Reordered Markdown sections](https://gal111111.github.io/mermaid-route-diff/#markdown-en) | Order fulfillment moved from block 2 to block 1. Compare it without including the returns diagram. |
| [Release pipeline](https://gal111111.github.io/mermaid-route-diff/#release-en) | Removing a shortcut makes CI tests mandatory. |
| [Refund loop](https://gal111111.github.io/mermaid-route-diff/#refund-en) | The destination still exists but can no longer be reached. |
| [Reordered lines](https://gal111111.github.io/mermaid-route-diff/#reorder-en) | A different layout and source order produce zero graph changes. |

## One redirected arrow, six affected pairs

[Try the release pipeline](https://gal111111.github.io/mermaid-route-diff/#impact-en) · [Read the generated review](docs/impact.md)

```diff
- test --> stage
+ test --> archive
```

Build and Tests each lose access to Staging and Production. Both can now reach Archive. **Route impact** checks all 30 ordered pairs across the six shared IDs and finds four losses and two gains. Pick any changed pair to highlight a shortest path in the revision where it exists. Download **JSON** for every changed pair.

[![RouteDiff highlights the old path from Build to Production, with four disconnected pairs and two new connections.](docs/impact-en.png)](https://gal111111.github.io/mermaid-route-diff/#impact-en)

Use **Required step** as well if a shortcut would matter. A path to Ship can still exist when a new route skips Review. Deleted endpoints are outside the shared set.

## Compare your own diagrams

1. Paste a flowchart on each side, or open two local files. For Markdown with several top-level Mermaid blocks, pick a diagram on each side by section heading and line number. Keep node IDs stable across versions.
2. Choose **Compare diagrams** or press Ctrl/⌘ + Enter. Set **Start**, **Required step** and **Destination**. Use **Before** and **After** to inspect the routes separately. The overlay combines both revisions.
3. Select another newly skippable step, inspect the text directions in **All connections**, or copy a Markdown review. Download the visible SVG or a ZIP containing both diagram sources, the SVG and the report.

The browser processes diagrams locally without an account, API key or remote renderer. **Copy demo link** shares only a built-in example and language with default selections. Editing either diagram disables it. ZIP files include only the selected diagrams, their comments, the SVG and the report. Review them before sharing.

## Check diagrams in GitHub Actions

**[Compare the same Markdown file at the base and head of a PR →](docs/pull-requests.md)**

Already have two files in a checked-out workspace? Add this step to an Ubuntu runner. Replace the paths and case-sensitive node IDs with your own.

```yaml
- name: Check the order diagram
  uses: gal111111/mermaid-route-diff@v0.4.0
  with:
    before: examples/before.mmd
    after: examples/after.mmd
    from: order
    via: review
    to: ship
    fail-on-regression: 'true'
```

The bundled example intentionally fails. The action writes a job summary and exposes a `regression` output. Omit `fail-on-regression` for a report-only trial. A previously required **selected** step triggers a regression if it becomes optional or its route breaks. Other newly skippable steps appear in the report. Existing bypasses do not trigger a regression.

For [Markdown with several diagrams](docs/cli.md#pick-a-diagram-in-a-markdown-file), set `before-block` and `after-block` under `with`. The [old file](examples/orders-before.md) and [new file](examples/orders-after.md) use `2` and `1` respectively. The CLI equivalents are `--before-block 2 --after-block 1`. An ambiguous selection stops the check.

The action installs Node.js 24 and locked dependencies. Diagram labels and IDs appear in the job summary. Anyone who can read the run can see them.

## Run locally

With Git and Node.js 24 installed, run the example from a fresh checkout.

```sh
git clone https://github.com/gal111111/mermaid-route-diff.git
cd mermaid-route-diff
npm ci --ignore-scripts
node src/cli.js examples/before.mmd examples/after.mmd --from order --via review --to ship
```

The report shows **New bypass** and the route through Express. Replace `examples/after.mmd` with `examples/fixed.mmd` to verify the fix. [CLI flags and exit codes](docs/cli.md) · [Run the tests or contribute](CONTRIBUTING.md)

To inspect the entire graph, omit the three node IDs and use [impact mode](docs/cli.md#compare-all-shared-endpoints).

```sh
node src/cli.js examples/impact-before.mmd examples/impact-after.mmd --impact
```

In GitHub Actions, use `impact: 'true'` instead of the three node IDs. With `fail-on-regression: 'true'`, a lost pair fails the check. Each Markdown section shows up to 20 changed pairs with full counts.

## What is compared?

- **Structure.** The [Mermaid](https://github.com/mermaid-js/mermaid) 12.4.1 parser supplies node IDs, labels, shapes and directed arrows. A new ID counts as a removal and an addition. Identical parallel labels cancel in pairs. Remaining labels pair in sorted order. Layout, styling, line weight and declaration order are ignored.
- **Paths.** For each revision, a breadth-first search excludes the selected step and looks for a shortest bypass. If none exists, a second search checks reachability with the step present. The list of newly skippable steps covers intermediate nodes, including removed ones, when both revisions connect the selected endpoints.
- **Limits.** Choose one `flowchart` or `graph` per side. Each selected diagram can have up to 100 nodes and 200 directed arrows. Each input can contain up to 24,000 UTF-16 units including Markdown. Supported arrows include `-->`, `-.->`, `==>` and `<-->`. Two-way links count twice. Nested subgraphs are flattened. Use distinct group IDs and connect arrows to individual nodes. Omit directives, click actions, images, HTML and undirected edges.

**A path is evidence about a diagram.** Arrow labels are text. Check the code or business rules to decide whether a route can actually run. The preview simplifies some shapes and shortens long labels.

## Project and credits

[Download videos, GIFs and bilingual introductions](https://github.com/gal111111/mermaid-route-diff/releases/latest/download/RouteDiff-press-kit.zip)

An independent [MIT-licensed](LICENSE) project by [gal111111](https://github.com/gal111111), built with [Mermaid](https://github.com/mermaid-js/mermaid), [Dagre](https://github.com/dagrejs/dagre), [fflate](https://github.com/101arrowz/fflate) and [jsdom](https://github.com/jsdom/jsdom). The offline file includes dependency notices under **Open-source licenses**.

[![Verify RouteDiff](https://github.com/gal111111/mermaid-route-diff/actions/workflows/ci.yml/badge.svg)](https://github.com/gal111111/mermaid-route-diff/actions/workflows/ci.yml)

[Report a missed route](https://github.com/gal111111/mermaid-route-diff/issues/new/choose) with a small fictional example, or [join the Mermaid discussion](https://github.com/orgs/mermaid-js/discussions/9196). If RouteDiff helped you catch a change, a GitHub star helps others find the project.
