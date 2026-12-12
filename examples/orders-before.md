# Store workflows

## Returns

```mermaid
flowchart LR
  request[Return request] --> refund[Refund]
```

## Order fulfillment

```mermaid
flowchart LR
  order[Order placed] --> review{Review}
  review -->|Approved| pack[Pack]
  review -->|Flagged| hold[On hold]
  pack --> ship([Ship])
```
