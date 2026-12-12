# Can an express order skip review?

A pull request adds an express lane to a Mermaid flowchart. The **Review** node is still there. Is every shipment still reviewed?

[Try the example](https://gal111111.github.io/mermaid-route-diff/#order-en)

## Follow the new route

The original process sends each order through review before packing and shipping. The new branch adds two arrows.

```text
order --> fast[Express]
fast --> pack
```

Now read the path from left to right. **Order placed → Express → Pack → Ship** reaches the destination without ever visiting Review. Change the required step to **Pack**. Both branches still need it.

[RouteDiff](https://github.com/gal111111/mermaid-route-diff) compares two versions of a Mermaid flowchart and traces a shortest bypass for each step that was required and is now optional. The browser runs locally, including when you [download the offline HTML](https://github.com/gal111111/mermaid-route-diff/releases/latest/download/RouteDiff.html).

## Fix one arrow

In the [interactive example](https://gal111111.github.io/mermaid-route-diff/#order-en), click **Try a fix**. The express branch now points to Review. Only its destination changes.

```diff
- fast --> pack
+ fast --> review
```

After the fix, temporarily remove Review in your head. Neither branch can reach Ship. That is the test RouteDiff performs on the graph, after first making sure the destination was reachable.

## Try three review questions

| Question | Try it |
| --- | --- |
| Which two steps can one arrow bypass? | [Add a direct link to Ship](https://gal111111.github.io/mermaid-route-diff/#shortcut-en) |
| What if the destination is still on the page but unreachable? | [Trace a refund loop](https://gal111111.github.io/mermaid-route-diff/#refund-en) |
| Can a large text diff leave every route intact? | [Reorder the source lines](https://gal111111.github.io/mermaid-route-diff/#reorder-en) |

## Check the whole diagram

[Try the release pipeline](https://gal111111.github.io/mermaid-route-diff/#impact-en). Redirecting one arrow from Staging to Archive disconnects four pairs and connects two others. Select **Route impact** to trace any of the six changes. The comparison uses only endpoints present in both versions. JSON includes all changed pairs, and the Markdown report includes a sample of paths.

## Use this in a pull request

Open the old and new versions of the same Markdown document. If the file has several Mermaid diagrams, [choose a block in each revision](https://gal111111.github.io/mermaid-route-diff/#markdown-en) using the heading and line number. A plain flowchart works too. Keep IDs stable, select the endpoints and a required step, then copy the [Markdown report](https://github.com/gal111111/mermaid-route-diff/blob/main/docs/example-review.md).

For a recurring check, [use this GitHub Actions workflow](https://github.com/gal111111/mermaid-route-diff/blob/main/docs/pull-requests.md). It reads the document at both PR commits. Start in report-only mode. When everyone agrees on the rule, enable failure for a regression of the selected step.

**One distinction matters.** A path in a diagram tells you what a reader can follow. An arrow marked “Approved” does not enforce approval in code. Verify the real rule with the team that owns it.

[Open RouteDiff](https://gal111111.github.io/mermaid-route-diff/#order-en) · [View the source](https://github.com/gal111111/mermaid-route-diff) · [Discuss the example](https://github.com/orgs/mermaid-js/discussions/9196)
