---
type: Decision Graph
title: Decision relationship graph
description: Every typed edge between the bundle's decision records
---

<!-- GENERATED from the bundle's *.yml by okf_render.py. Do not edit; regenerate. -->

# Decision relationship graph

56 decision records, 133 typed edges, in 14 groups.
Every edge comes from a record's `relates_to` block, so this view cannot drift from the records.

For an interactive view of the same graph, open [graph.html](graph.html).

```cytoscape
{ "data": "graph.json", "height": 620 }
```

## Edge vocabulary

| Relation | Inverse | Meaning |
|---|---|---|
| `extends` | `extended_by` | Adds a clause to an existing decision without replacing it |
| `split_from` | `split_to` | The record was carved out of another when one grew two decisions |
| `supersedes` | `superseded_by` | Replaces the earlier decision; the earlier record stays, marked superseded |
| `depends_on` | `depended_on_by` | The decision is only implementable because the other one holds |
| `tests` | `tested_by` | Names how the other decision is verified |
| `see_also` | `see_also` | Related reasoning, no dependency |

## Asymmetries

An edge whose inverse is missing on the far record.
These are gaps in the record set, not rendering artifacts.

* `SLOP-0044` declares `see_also SLOP-0026`, but `SLOP-0026` has no `see_also SLOP-0044`
* `SLOP-0044` declares `see_also SLOP-0028`, but `SLOP-0028` has no `see_also SLOP-0044`
* `SLOP-0045` declares `see_also SLOP-0031`, but `SLOP-0031` has no `see_also SLOP-0045`
* `SLOP-0046` declares `see_also SLOP-0026`, but `SLOP-0026` has no `see_also SLOP-0046`
* `SLOP-0046` declares `see_also SLOP-0028`, but `SLOP-0028` has no `see_also SLOP-0046`
* `SLOP-0047` declares `see_also SLOP-0040`, but `SLOP-0040` has no `see_also SLOP-0047`
* `SLOP-0049` declares `see_also SLOP-0046`, but `SLOP-0046` has no `see_also SLOP-0049`
* `SLOP-0049` declares `see_also SLOP-0028`, but `SLOP-0028` has no `see_also SLOP-0049`
* `SLOP-0051` declares `see_also SLOP-0046`, but `SLOP-0046` has no `see_also SLOP-0051`
* `SLOP-0051` declares `see_also SLOP-0028`, but `SLOP-0028` has no `see_also SLOP-0051`
* `SLOP-0055` declares `see_also SLOP-0046`, but `SLOP-0046` has no `see_also SLOP-0055`
* `SLOP-0056` declares `extends SLOP-0050`, but `SLOP-0050` has no `extended_by SLOP-0056`
* `SLOP-0056` declares `see_also SLOP-0053`, but `SLOP-0053` has no `see_also SLOP-0056`
* `SLOP-0058` declares `see_also SLOP-0046`, but `SLOP-0046` has no `see_also SLOP-0058`
* `SLOP-0058` declares `see_also SLOP-0051`, but `SLOP-0051` has no `see_also SLOP-0058`
