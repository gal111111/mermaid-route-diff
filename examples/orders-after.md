# Store workflows

## Order fulfillment

```mermaid
flowchart LR
  order[Order placed] --> review{Review}
  review -->|Approved| pack[Pack]
  order --> fast[Express]
  fast --> pack
  pack --> ship([Ship])
```

## Returns

```mermaid
flowchart LR
  request[Return request] --> refund[Refund]
```
