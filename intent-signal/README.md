# Intent + Signal
One system, two applications. Intent captures why; Signal investigates what we know.

**Start here:** [Current state](docs/CONTEXT.json) · [Visual architecture](docs/ARCHITECTURE.md) · [Decision rationale](docs/DECISIONS.md) · [Evaluation](docs/EVALUATION.md)

```mermaid
flowchart LR
 Q[Question] --> S[Signal]
 K[(Knowledge)] --> S
 S --> H[Human judgment]
 H --> I[Intent]
 I --> K
```

## Workspace
| Folder | Responsibility |
|---|---|
| apps/intent | Capture and confirm knowledge |
| apps/signal | Retrieve and investigate |
| knowledge | Shared schema, store, retrieval, fixture and tests |
| docs | Current context, technical explanation, rationale and evidence |

## Run locally
From repository root: `python3 -m http.server 8000`. Open `http://localhost:8000/intent-signal/apps/intent/capture-lab.html` or `http://localhost:8000/intent-signal/apps/signal/retrieval-lab.html` on the same origin. Synthetic data only. Run `node intent-signal/knowledge/tests.js` and `node intent-signal/knowledge/retrieval-tests.js`.

Public prototype: curated fictional investigation, real decision capture, linked browser records, handoff and keyword search. No model downloads. Experimental AI modules remain for architecture exploration. Original URLs `/intent/` and `/signal/` redirect here. See [context](docs/CONTEXT.json) and [architecture](docs/ARCHITECTURE.md).
