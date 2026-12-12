# Contributing to RouteDiff

The most useful contribution is a diagram that produces a surprising result.
[Report a case](https://github.com/gal111111/mermaid-route-diff/issues/new/choose) with two small fictional graphs, the three selected IDs and the path you expected. Remove real names, private labels and comments. English and Chinese examples are welcome.

## Run the project

With Node.js 24, install the locked dependencies once and run the checks.

```sh
npm ci --ignore-scripts
npm test
npm run build
```

Open `dist/index.html` locally. With Chrome installed in an environment that permits browser launches, run `node test/browser.mjs` to test the parser, responsive layout and offline exports. Use a normal browser sandbox. An unavailable browser is a blocked check.

## Where to make a change

| Change | Code | Check |
| --- | --- | --- |
| Mermaid or fenced Markdown input | [parse.js](src/parse.js) | [Parser cases](test/parse-check.mjs) and [Markdown tests](test/markdown.test.js) |
| Matching arrows or finding paths | [compare.js](src/compare.js) and [required.js](src/required.js) | [Comparison tests](test/compare.test.js) and [required steps](test/required.test.js) |
| CLI or review output | [cli.js](src/cli.js) and [report.js](src/report.js) | [CLI tests](test/cli.test.js) and [report tests](test/report.test.js) |
| Interface and exports | [main.js](src/main.js) and [diagram.js](src/diagram.js) | [Offline browser checks](test/browser.mjs) |

Keep the browser build self-contained. Use a small failing example for behavior changes. Describe what changed in your pull request and include your test results. Update both [English](README.md) and [Chinese](README.zh.md) documentation when the user-facing behavior changes.
