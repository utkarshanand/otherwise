# Evaluation
| Component | Evidence | Limitation |
|---|---|---|
| Shared store | 8 in-memory adapter checks passed | Browser persistence not tested |
| Retrieval | 4 mocked-vector checks passed | No live embedding benchmark |
| Capture lab | Implemented | Browser UI unverified; manual, not AI |
| Retrieval lab | Implemented | Browser/model loading unverified |
| RAG orchestration | 6 checks passed with mocked model and retrieval | Local model adapter and handoff wired; live inference unverified |

Commands: `node intent-signal/knowledge/tests.js`, `node intent-signal/knowledge/retrieval-tests.js`. Prior checks were executed against the same logic before relocation; relocated files have not been run.

Run `node intent-signal/knowledge/investigation-tests.js` for orchestration checks (query deduplication, follow-up, source aggregation, unresolved status, citation rejection, empty evidence). Next: verify model loading, browser persistence, new record discovery, paraphrases and irrelevant queries. Then evaluate actual RAG against labeled evidence: recall, valid citations, supported claims, meaningful gaps, latency and cost. Test external sharing; distinguish hypothetical email verification from approved decisions. Never claim measured improvement without results.

| Conversational draft and handoff | 6 validation checks executed | No browser or real model test |

Run `node intent-signal/knowledge/capture-tests.mjs`. Current experiment prioritizes usefulness, traceability and capture experience over latency. Minimum model quality must still be sufficient to avoid misleading findings. Compare structured versus flat representations of equivalent information with the same model and questions; record retrieval coverage and supported claims before attributing improvement to structure. Release gate: real browser full loop and existing URL verification.

## Latest verification — 2026-12-11
| Check | Result |
|---|---|
| Committed component suites rerun in JS harness | 24/24 passed (8 storage, 4 retrieval, 6 investigation, 6 capture) |
| Code-level round trip | Passed: keyword retrieval over five fixture records, mocked investigation, handoff validation, approved sixth record saved and found by next keyword search |
| Browser UI and real model inference | Not verified; test environment cannot resolve GitHub/download weights |

The integration used an in-memory storage adapter and mocked model output. No evidence yet of real semantic ranking quality, factual grounding or browser performance. Public release remains blocked pending live browser verification.

## Stability verification — 2026-12-21

The committed fixture now has eight records. The storage suite's original five-record assertion was stale; the test now uses fixture length and a stable decision ID. All eight storage, four retrieval, six investigation and six capture checks passed against the current source. No runtime behavior changed. Repository-level browser smoke covers the prepared Signal → Intent → Signal workflow using synthetic input and reload verification; execution is pending CI because the local Chromium binary was unavailable. Real model inference remains unverified.
