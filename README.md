# RouteDiff for Mermaid

**One new arrow can skip two required steps.** Compare Mermaid flowcharts
in Markdown or standalone files. RouteDiff lists the steps a new route
can skip and traces a shortest bypass for each one.

[**Try the live demo**](https://gal111111.github.io/mermaid-route-diff/#order-en) ·
[Download offline HTML](https://github.com/gal111111/mermaid-route-diff/releases/latest/download/RouteDiff.html) ·
[GitHub Action](#check-diagrams-in-github-actions) · [中文](README.zh.md)

[![CI](https://github.com/gal111111/mermaid-route-diff/actions/workflows/ci.yml/badge.svg)](https://github.com/gal111111/mermaid-route-diff/actions/workflows/ci.yml)

[![RouteDiff showing an express path around the review step](docs/route-check.png)](https://gal111111.github.io/mermaid-route-diff/#order-en)

## Try the change in 30 seconds

Open the demo. The original order flow requires **Review** on every route to **Ship**.
The new Express option adds a route around it.

| Flowchart | One shortest route |
| --- | --- |
| [Before](examples/before.mmd) | Order placed → Review → Pack → Ship |
| [After](examples/after.mmd) | Order placed → **Express** → Pack → Ship |

Click **Try a fix** to redirect Express through Review. [Inspect the corrected
source](examples/fixed.mmd) or [see the full interface](docs/preview.png).

For a harder case, [add one arrow from Order placed to Ship](https://gal111111.github.io/mermaid-route-diff/#shortcut-en).
Both **Pack** and **Review** become optional. Click either step under
**Newly skippable steps** to inspect a route around it. The list covers
all previously required intermediate nodes between the selected endpoints,
including steps deleted from the new diagram. It requires reachable endpoints
in both versions. A disconnected destination has a separate warning.

- **Paste a README.** Each side accepts a plain flowchart or a Markdown
  document with one top-level fenced `mermaid` block. A second Mermaid block
  is rejected. The ZIP keeps diagram text and omits surrounding prose.
- **Share an example.** Copy demo link points to a built-in example in the
  current language with its default selections. Editing either input disables
  this control. Your own diagrams never go into the link.
- **Review the graph.** Use the overlay or inspect each revision separately.
  Added, removed and changed nodes and arrows appear in a text list. The
  **All connections** view spells out directions and labels for screen reader users.
- **Explain a change.** Copy the [Markdown review](docs/example-review.md) for a PR,
  export the visible SVG, or save both sources, the SVG and the report as a ZIP.
- **Keep inputs local.** Download the single HTML file and open it offline.
  No account, model, analytics script or remote renderer. Refreshing discards
  edits. Check exported files for private content before sharing.

## Check diagrams in GitHub Actions

Provide two local `.mmd` or `.md` files in the checked-out workspace and three node IDs.
The action writes a Markdown job summary and exposes a `regression` output.
It sends no PR comments. The default is report-only. Set `fail-on-regression`
to stop a job if the selected step was required and can now be skipped, or if that
previously required route breaks. Other newly skippable steps are reported
for review and do not change the exit code.

```yaml
name: Order diagram review
on: [pull_request]
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: gal111111/mermaid-route-diff@v0.2.0
        with:
          before: examples/before.mmd
          after: examples/after.mmd
          from: order
          via: review
          to: ship
          fail-on-regression: 'true'
```

This example intentionally fails on the bundled change. Adjust the paths and
IDs for your repository. Running the action installs Node 24 and locked npm
dependencies. Diagram labels and IDs appear in the job summary, visible to
people who can access that workflow run.

## Run the CLI

Use Node.js 24. From a checkout of this repository:

```sh
npm ci --ignore-scripts
node src/cli.js examples/before.mmd examples/after.mmd --from order --via review --to ship
```

Use `--lang zh` for Chinese output. See [CLI options and exit codes](docs/cli.md).
Run `npm test` for unit and CLI tests. `npm run build` produces
`dist/index.html`. Run `node test/browser.mjs` with Chrome installed to exercise
the parser, four viewport sizes and offline exports.

## What is compared?

1. The official [Mermaid](https://github.com/mermaid-js/mermaid) 12.4.1
   flowchart parser supplies node IDs, labels, shapes and directed edges.
   Keep IDs stable. A changed ID represents a removal and an addition.
2. Edges are matched by direction and endpoints. Identical parallel labels
   cancel one at a time. Remaining labels pair in sorted order. Reordering
   lines, layout direction and style edits do not count as graph changes.
3. A breadth-first search omits the required node to find a shortest bypass.
   If none exists, a second search checks that the destination is reachable.
   Each revision is evaluated independently. A bypass already in both
   versions is distinguished from a new one.

**Scope.** This checks graph structure. An arrow labeled “approved” is still
an arrow. Conditions, business rules and runtime behavior are outside this check.
The overlay combines both graphs and uses a normalized layout. Use Before
and After to inspect actual routes. The preview simplifies some node shapes
and abbreviates long labels.

Each input supports one `flowchart` or `graph`, up to 100 nodes,
200 directed arrows and 24,000 UTF-16 units including any Markdown. Use arrows such as `-->`,
`-.->`, `==>` or `<-->`. Remove subgraphs, directives,
click actions, embedded images, HTML and undirected links.

## Project and credits

RouteDiff is an independent tool by [gal111111](https://github.com/gal111111)
built on [Mermaid](https://github.com/mermaid-js/mermaid), with
[Dagre](https://github.com/dagrejs/dagre) for layout,
[fflate](https://github.com/101arrowz/fflate) for offline ZIP export and
[jsdom](https://github.com/jsdom/jsdom) for the CLI. RouteDiff is released
under [MIT](LICENSE). Bundled license texts are in the offline page under
**Open-source licenses**.

If RouteDiff helped with a real review, a star helps other Mermaid users find it.
For a missed change, [open a reproducible example](https://github.com/gal111111/mermaid-route-diff/issues/new/choose)
with synthetic diagrams and the expected route.
